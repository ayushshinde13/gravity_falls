import { downsampleTo16k, float32ToInt16PCM, int16ToBase64 } from '../audio/pcmEncoder';
import type { SpeechEngine, SpeechEngineCallbacks, SpeechEngineStartOptions } from './types';
import { env } from '../../../config/env';

const DEFAULT_COMMIT_GRACE_MS = 2000;
const DEFAULT_INACTIVITY_TIMEOUT_MS = 8000;
const SPEECH_RMS_THRESHOLD = 0.015;

export function buildWisprLanguageList(options?: SpeechEngineStartOptions): string[] {
  const overrideLang = options?.overrideLocale?.trim().split(/[-_]/)[0]?.toLowerCase();
  const baseLang = options?.language?.trim().split(/[-_]/)[0]?.toLowerCase();
  const primary = overrideLang || baseLang;
  const preferred = primary ? [primary, 'en', 'bn', 'hi'] : ['en', 'bn', 'hi'];
  return Array.from(new Set(preferred));
}

export interface WisprEngineConfig {
  commitGraceMs?: number;
  inactivityTimeoutMs?: number;
}

export class WisprEngine implements SpeechEngine {
  readonly engineName = 'wispr' as const;

  private callbacks: SpeechEngineCallbacks;
  private readonly commitGraceMs: number;
  private readonly inactivityTimeoutMs: number;
  private ws: WebSocket | null = null;
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null;
  private flushAudioBuffer: (() => void) | null = null;
  private listening = false;
  private committing = false;
  private aborted = false;
  private packetIndex = 0;
  private timeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private commitTimer: ReturnType<typeof setTimeout> | null = null;
  private gotFinal = false;

  constructor(callbacks: SpeechEngineCallbacks, config?: WisprEngineConfig) {
    this.callbacks = callbacks;
    this.commitGraceMs = config?.commitGraceMs ?? DEFAULT_COMMIT_GRACE_MS;
    this.inactivityTimeoutMs = config?.inactivityTimeoutMs ?? DEFAULT_INACTIVITY_TIMEOUT_MS;
  }

  isListening(): boolean {
    return this.listening;
  }

  private clearInactivityTimer(): void {
    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = null;
    }
  }

  private resetInactivityTimer(): void {
    this.clearInactivityTimer();
    this.timeoutTimer = setTimeout(() => {
      if (this.listening && !this.gotFinal && !this.committing) {
        this.callbacks.onError({
          type: 'timeout',
          message: 'Wispr response timed out (8s)',
        });
        this.cleanup();
      }
    }, this.inactivityTimeoutMs);
  }

  async start(options?: SpeechEngineStartOptions): Promise<void> {
    this.cleanup();
    this.aborted = false;
    this.gotFinal = false;
    this.committing = false;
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
      if (this.aborted) return;
      if (!res.ok) {
        throw new Error(`Token fetch responded with ${res.status}`);
      }
      const data = (await res.json()) as { token?: string };
      if (this.aborted) return;
      if (!data.token) {
        throw new Error('No token in response');
      }
      token = data.token;
    } catch (err) {
      if (this.aborted) return;
      this.callbacks.onError({
        type: 'token-error',
        message: 'Wispr Flow authentication failed to acquire token',
        originalError: err,
      });
      throw err;
    }

    if (this.aborted) return;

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
      if (this.aborted) {
        for (const track of stream.getTracks()) {
          try {
            track.stop();
          } catch {
            // Ignore
          }
        }
        return;
      }
      this.mediaStream = stream;
    } catch (err: unknown) {
      if (this.aborted) return;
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

    if (this.aborted) {
      this.cleanup();
      return;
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

    // 8-second inactivity timeout (reset on open, interim transcripts, and active speech energy)
    this.resetInactivityTimer();

    socket.onopen = () => {
      if (this.aborted) {
        this.cleanup();
        return;
      }
      this.resetInactivityTimer();
      // Send initial 'start' session message honoring overrideLocale
      const uniqueLanguages = buildWisprLanguageList(options);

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
            this.committing = false;
            this.callbacks.onFinal(transcript, [transcript], 0.95);
            this.cleanup();
          } else if (this.committing) {
            this.committing = false;
            this.cleanup();
          }
        } else if (transcript) {
          this.resetInactivityTimer();
          this.callbacks.onInterim(transcript);
        }
      } catch {
        // Ignore unparseable frames
      }
    };

    socket.onerror = (event) => {
      if (!this.gotFinal) {
        this.committing = false;
        this.callbacks.onError({
          type: 'socket-error',
          message: 'Wispr Flow streaming WebSocket encountered an error',
          originalError: event,
        });
        this.cleanup();
      }
    };

    socket.onclose = () => {
      if (this.committing) {
        this.committing = false;
        this.cleanup();
        return;
      }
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

    // Route through a silent GainNode (gain = 0) to keep ScriptProcessorNode active without speaker feedback
    const silentGain = audioCtx.createGain();
    silentGain.gain.value = 0;
    this.silentGain = silentGain;

    let pcmChunkBuffer: Float32Array[] = [];
    let bufferedSampleCount = 0;
    const targetChunkSamples = 16000; // ~1 second chunk at 16kHz

    const sendMergedBuffer = (merged: Float32Array, checkSpeechEnergy: boolean) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

      if (checkSpeechEnergy && merged.length > 0) {
        let sumSq = 0;
        for (let i = 0; i < merged.length; i += 1) {
          sumSq += merged[i] * merged[i];
        }
        const rms = Math.sqrt(sumSq / merged.length);
        if (rms > SPEECH_RMS_THRESHOLD) {
          this.resetInactivityTimer();
        }
      }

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
    };

    this.flushAudioBuffer = () => {
      if (bufferedSampleCount === 0) return;
      const merged = new Float32Array(bufferedSampleCount);
      let offset = 0;
      for (const chunk of pcmChunkBuffer) {
        merged.set(chunk, offset);
        offset += chunk.length;
      }
      pcmChunkBuffer = [];
      bufferedSampleCount = 0;
      sendMergedBuffer(merged, false);
    };

    processor.onaudioprocess = (e) => {
      if (!this.listening || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;

      const inputData = e.inputBuffer.getChannelData(0);
      const resampled = downsampleTo16k(inputData, audioCtx.sampleRate, 16000);

      pcmChunkBuffer.push(new Float32Array(resampled));
      bufferedSampleCount += resampled.length;

      if (bufferedSampleCount >= targetChunkSamples) {
        const merged = new Float32Array(bufferedSampleCount);
        let offset = 0;
        for (const chunk of pcmChunkBuffer) {
          merged.set(chunk, offset);
          offset += chunk.length;
        }
        pcmChunkBuffer = [];
        bufferedSampleCount = 0;
        sendMergedBuffer(merged, true);
      }
    };

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(audioCtx.destination);
  }

  private stopAudioCapture(flushTrailing: boolean): void {
    if (flushTrailing) {
      try {
        this.flushAudioBuffer?.();
      } catch {
        // Ignore flush failures during teardown
      }
    }
    this.flushAudioBuffer = null;

    if (this.processor) {
      try {
        this.processor.disconnect();
      } catch {
        // Ignore
      }
      this.processor = null;
    }

    if (this.silentGain) {
      try {
        this.silentGain.disconnect();
      } catch {
        // Ignore
      }
      this.silentGain = null;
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
  }

  stop(): void {
    this.clearInactivityTimer();

    if (this.gotFinal || !this.listening || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.cleanup();
      return;
    }

    this.listening = false;
    this.stopAudioCapture(true);
    this.committing = true;

    try {
      const commitMsg = {
        type: 'commit',
        total_packets: this.packetIndex,
      };
      this.ws.send(JSON.stringify(commitMsg));
    } catch {
      this.committing = false;
      this.cleanup();
      return;
    }

    if (this.commitTimer) {
      clearTimeout(this.commitTimer);
    }
    this.commitTimer = setTimeout(() => {
      this.committing = false;
      this.cleanup();
    }, this.commitGraceMs);
  }

  abort(): void {
    this.aborted = true;
    this.committing = false;
    this.cleanup();
  }

  private cleanup(): void {
    this.aborted = true;
    this.listening = false;
    this.committing = false;

    this.clearInactivityTimer();

    if (this.commitTimer) {
      clearTimeout(this.commitTimer);
      this.commitTimer = null;
    }

    this.stopAudioCapture(false);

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
