import { downsampleTo16k, float32ToInt16PCM, int16ToBase64 } from '../audio/pcmEncoder';
import type { SpeechEngine, SpeechEngineCallbacks, SpeechEngineStartOptions } from './types';
import { env } from '../../../config/env';

export class WisprEngine implements SpeechEngine {
  readonly engineName = 'wispr' as const;

  private callbacks: SpeechEngineCallbacks;
  private ws: WebSocket | null = null;
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private listening = false;
  private packetIndex = 0;
  private timeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private gotFinal = false;

  constructor(callbacks: SpeechEngineCallbacks) {
    this.callbacks = callbacks;
  }

  isListening(): boolean {
    return this.listening;
  }

  async start(options?: SpeechEngineStartOptions): Promise<void> {
    this.cleanup();
    this.gotFinal = false;
    this.packetIndex = 0;

    // Check mediaDevices support
    if (
      typeof window === 'undefined' ||
      !window.navigator?.mediaDevices?.getUserMedia ||
      typeof WebSocket === 'undefined'
    ) {
      this.callbacks.onError({
        type: 'unsupported',
        message: 'Microphone or WebSocket API not supported in browser',
      });
      throw new Error('Unsupported');
    }

    // 1. Fetch short-lived client token from backend
    let token = '';
    try {
      const res = await fetch(`${env.apiUrl}/api/voice/token`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`Token fetch responded with ${res.status}`);
      }
      const data = (await res.json()) as { token?: string };
      if (!data.token) {
        throw new Error('No token in response');
      }
      token = data.token;
    } catch (err) {
      this.callbacks.onError({
        type: 'token-error',
        message: 'Wispr Flow authentication failed to acquire token',
        originalError: err,
      });
      throw err;
    }

    // 2. Request user microphone
    let stream: MediaStream;
    try {
      stream = await window.navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      this.mediaStream = stream;
    } catch (err: unknown) {
      const errorObj = err as { name?: string; message?: string };
      if (errorObj.name === 'NotAllowedError' || errorObj.name === 'PermissionDeniedError') {
        this.callbacks.onError({
          type: 'not-allowed',
          message: 'Microphone permission was denied by the user',
          originalError: err,
        });
        throw err;
      }
      this.callbacks.onError({
        type: 'audio-capture',
        message: 'Microphone audio capture failed',
        originalError: err,
      });
      throw err;
    }

    // 3. Connect to Wispr WebSocket
    const encodedToken = encodeURIComponent(`Bearer ${token}`);
    const wsUrl = `wss://platform-api.wisprflow.ai/api/v1/dash/client_ws?client_key=${encodedToken}`;

    let socket: WebSocket;
    try {
      socket = new WebSocket(wsUrl);
      this.ws = socket;
    } catch (err) {
      this.callbacks.onError({
        type: 'socket-error',
        message: 'Failed to establish connection to Wispr WebSocket',
        originalError: err,
      });
      this.cleanup();
      throw err;
    }

    // 8-second safety timeout per prompt rule
    this.timeoutTimer = setTimeout(() => {
      if (this.listening && !this.gotFinal) {
        this.callbacks.onError({
          type: 'timeout',
          message: 'Wispr response timed out (8s)',
        });
        this.cleanup();
      }
    }, 8000);

    socket.onopen = () => {
      // Send initial 'start' session message
      const preferred = options?.language ? [options.language, 'en', 'bn', 'hi'] : ['en', 'bn', 'hi'];
      const uniqueLanguages = Array.from(new Set(preferred));

      const startMsg = {
        type: 'start',
        language: uniqueLanguages,
        context: {
          app: {
            name: 'Sahayak',
            type: 'ai',
          },
        },
      };

      try {
        socket.send(JSON.stringify(startMsg));
        this.startAudioStreaming(stream);
        this.listening = true;
      } catch (err) {
        this.callbacks.onError({
          type: 'socket-error',
          message: 'Wispr initial handshake message failed',
          originalError: err,
        });
        this.cleanup();
      }
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data as string) as {
          type?: string;
          status?: string;
          transcript?: string;
          is_final?: boolean;
          is_last?: boolean;
        };

        const transcript = data.transcript?.trim() || '';

        if (data.is_final || data.is_last) {
          if (transcript) {
            this.gotFinal = true;
            this.callbacks.onFinal(transcript, [transcript], 0.95);
            this.stop();
          }
        } else if (transcript) {
          this.callbacks.onInterim(transcript);
        }
      } catch {
        // Ignore unparseable frames
      }
    };

    socket.onerror = (event) => {
      if (!this.gotFinal) {
        this.callbacks.onError({
          type: 'socket-error',
          message: 'Wispr Flow streaming WebSocket encountered an error',
          originalError: event,
        });
        this.cleanup();
      }
    };

    socket.onclose = () => {
      if (this.listening && !this.gotFinal) {
        this.callbacks.onError({
          type: 'socket-error',
          message: 'Wispr Flow socket closed prematurely',
        });
        this.cleanup();
      }
    };
  }

  private startAudioStreaming(stream: MediaStream) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      throw new Error('AudioContext unsupported');
    }

    const audioCtx = new AudioCtx();
    this.audioContext = audioCtx;
    const source = audioCtx.createMediaStreamSource(stream);

    // Buffer 4096 samples per callback
    const processor = audioCtx.createScriptProcessor(4096, 1, 1);
    this.processor = processor;

    let pcmChunkBuffer: Float32Array[] = [];
    let bufferedSampleCount = 0;
    const targetChunkSamples = 16000; // ~1 second chunk at 16kHz

    processor.onaudioprocess = (e) => {
      if (!this.listening || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;

      const inputData = e.inputBuffer.getChannelData(0);
      const resampled = downsampleTo16k(inputData, audioCtx.sampleRate, 16000);

      pcmChunkBuffer.push(new Float32Array(resampled));
      bufferedSampleCount += resampled.length;

      if (bufferedSampleCount >= targetChunkSamples) {
        // Merge buffered chunks
        const merged = new Float32Array(bufferedSampleCount);
        let offset = 0;
        for (const chunk of pcmChunkBuffer) {
          merged.set(chunk, offset);
          offset += chunk.length;
        }
        pcmChunkBuffer = [];
        bufferedSampleCount = 0;

        const int16 = float32ToInt16PCM(merged);
        const base64Audio = int16ToBase64(int16);

        const appendMsg = {
          type: 'append',
          audio: base64Audio,
          position: this.packetIndex++,
        };

        try {
          this.ws.send(JSON.stringify(appendMsg));
        } catch {
          // Socket write error handled by onerror/onclose
        }
      }
    };

    source.connect(processor);
    processor.connect(audioCtx.destination);
  }

  stop(): void {
    if (this.listening && this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        const commitMsg = {
          type: 'commit',
          total_packets: this.packetIndex,
        };
        this.ws.send(JSON.stringify(commitMsg));
      } catch {
        // Ignore
      }
    }
    this.cleanup();
  }

  abort(): void {
    this.cleanup();
  }

  private cleanup(): void {
    this.listening = false;

    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = null;
    }

    if (this.processor) {
      try {
        this.processor.disconnect();
      } catch {
        // Ignore
      }
      this.processor = null;
    }

    if (this.audioContext) {
      try {
        void this.audioContext.close();
      } catch {
        // Ignore
      }
      this.audioContext = null;
    }

    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore
        }
      }
      this.mediaStream = null;
    }

    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }
}
