import { env } from '../../../config/env';
import {
  calculateRms,
  downsampleTo16k,
  encodeWav16k,
  float32ToInt16PCM,
} from '../audio/pcmEncoder';
import type { SpeechEngine, SpeechEngineCallbacks, SpeechEngineStartOptions } from './types';

const SPEECH_RMS_THRESHOLD = 0.015;
const END_OF_SPEECH_SILENCE_MS = 1300;
const MAX_UTTERANCE_MS = 15000;

export function resolveDeepgramLanguageParam(options?: SpeechEngineStartOptions): string {
  if (options?.overrideLocale) {
    return options.overrideLocale;
  }
  const lang = options?.language;
  if (lang === 'bn') return 'bn-IN';
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'en') return 'en-IN';
  if (lang === 'mixed') return 'multi';
  return 'bn-IN';
}

export class DeepgramEngine implements SpeechEngine {
  readonly engineName = 'deepgram' as const;

  private callbacks: SpeechEngineCallbacks;
  private startOptions?: SpeechEngineStartOptions;
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null;
  private endOfSpeechTimer: ReturnType<typeof setTimeout> | null = null;
  private maxUtteranceTimer: ReturnType<typeof setTimeout> | null = null;
  private uploadAbortController: AbortController | null = null;
  private pcmChunks: Int16Array[] = [];
  private listening = false;
  private aborted = false;
  private submitted = false;
  private hasSpeech = false;
  private sentInterimCue = false;

  constructor(callbacks: SpeechEngineCallbacks) {
    this.callbacks = callbacks;
  }

  async start(options?: SpeechEngineStartOptions): Promise<void> {
    this.startOptions = options;
    this.aborted = false;
    this.submitted = false;
    this.hasSpeech = false;
    this.sentInterimCue = false;
    this.pcmChunks = [];

    if (
      typeof window === 'undefined' ||
      !window.navigator?.mediaDevices?.getUserMedia ||
      !(window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
    ) {
      this.callbacks.onError({
        type: 'unsupported',
        message: 'Microphone or Web Audio API not supported in this browser',
      });
      throw new Error('Unsupported');
    }

    // 1. Verify Deepgram STT is configured on backend (never touches keys in client)
    const baseUrl = env.apiUrl.replace(/\/+$/, '');
    const statusUrl = `${baseUrl}/api/voice/status`;
    let statusRes: Response | null = null;
    let lastStatusErr: unknown = null;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const res = await fetch(statusUrl, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        if (this.aborted) return;
        if (res.ok || res.status === 503) {
          statusRes = res;
          break;
        }
        lastStatusErr = new Error(`Voice status responded with ${res.status}`);
      } catch (err) {
        if (this.aborted) return;
        lastStatusErr = err;
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 300));
        if (this.aborted) return;
      }
    }

    if (!statusRes) {
      console.warn('[DeepgramEngine] Status check failed:', statusUrl, lastStatusErr);
      this.callbacks.onError({
        type: 'network',
        message: 'Unable to reach Deepgram voice service on this server',
        originalError: lastStatusErr,
      });
      throw lastStatusErr instanceof Error ? lastStatusErr : new Error('Voice service unreachable');
    }

    if (!statusRes.ok) {
      const err = new Error(`Voice status responded with ${statusRes.status}`);
      console.warn('[DeepgramEngine] Deepgram not configured on backend:', statusRes.status);
      this.callbacks.onError({
        type: 'token-error',
        message: 'Deepgram voice service is unavailable on this server',
        originalError: err,
      });
      throw err;
    }

    const statusJson = (await statusRes.json()) as { deepgramConfigured?: boolean };
    if (this.aborted) return;
    if (!statusJson.deepgramConfigured) {
      const err = new Error('Deepgram STT is not configured on backend');
      console.warn('[DeepgramEngine] deepgramConfigured=false');
      this.callbacks.onError({
        type: 'token-error',
        message: 'Deepgram voice service is unavailable on this server',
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
      const errorObj = err as { name?: string };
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
      this.cleanupCapture();
      return;
    }

    // 3. Capture audio frames -> 16kHz PCM chunks with automatic end-of-speech detection
    try {
      this.startAudioCapture(stream);
      this.listening = true;
    } catch (err) {
      this.cleanupCapture();
      this.callbacks.onError({
        type: 'audio-capture',
        message: 'Failed to initialize audio capture',
        originalError: err,
      });
      throw err;
    }
  }

  private startAudioCapture(stream: MediaStream) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioCtx = new AudioCtx();
    this.audioContext = audioCtx;

    const source = audioCtx.createMediaStreamSource(stream);
    const processor = audioCtx.createScriptProcessor(4096, 1, 1);
    this.processor = processor;

    const silentGain = audioCtx.createGain();
    silentGain.gain.value = 0;
    this.silentGain = silentGain;

    this.maxUtteranceTimer = setTimeout(() => {
      if (this.listening && !this.submitted && !this.aborted) {
        void this.finalizeAndTranscribe();
      }
    }, MAX_UTTERANCE_MS);

    processor.onaudioprocess = (event: AudioProcessingEvent) => {
      if (this.aborted || this.submitted) return;
      const input = event.inputBuffer.getChannelData(0);
      const copy = new Float32Array(input);
      const rms = calculateRms(copy);
      const downsampled = downsampleTo16k(copy, audioCtx.sampleRate, 16000);
      this.pcmChunks.push(float32ToInt16PCM(downsampled));

      if (rms >= SPEECH_RMS_THRESHOLD) {
        this.hasSpeech = true;
        if (!this.sentInterimCue) {
          this.sentInterimCue = true;
          this.callbacks.onInterim('...');
        }
        this.resetEndOfSpeechTimer();
      }
    };

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(audioCtx.destination);
  }

  private resetEndOfSpeechTimer() {
    if (this.endOfSpeechTimer) {
      clearTimeout(this.endOfSpeechTimer);
    }
    this.endOfSpeechTimer = setTimeout(() => {
      if (this.listening && this.hasSpeech && !this.submitted && !this.aborted) {
        void this.finalizeAndTranscribe();
      }
    }, END_OF_SPEECH_SILENCE_MS);
  }

  private async finalizeAndTranscribe(): Promise<void> {
    if (this.submitted || this.aborted) return;
    this.submitted = true;
    this.listening = false;
    const chunks = this.pcmChunks;
    this.pcmChunks = [];
    this.cleanupCapture();

    if (chunks.length === 0) {
      this.callbacks.onFinal('', [], 0);
      return;
    }

    const wavBytes = encodeWav16k(chunks, 16000);
    const dgLanguage = resolveDeepgramLanguageParam(this.startOptions);
    const baseUrl = env.apiUrl.replace(/\/+$/, '');
    const controller = new AbortController();
    this.uploadAbortController = controller;

    try {
      const res = await fetch(
        `${baseUrl}/api/voice/transcribe?language=${encodeURIComponent(dgLanguage)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'audio/wav',
          },
          body: new Blob([wavBytes.buffer as ArrayBuffer], { type: 'audio/wav' }),
          signal: controller.signal,
        }
      );

      if (this.aborted) return;

      if (!res.ok) {
        this.callbacks.onError({
          type: res.status === 503 ? 'token-error' : 'network',
          message: `Deepgram transcription failed with status ${res.status}`,
        });
        return;
      }

      const data = (await res.json()) as {
        transcript?: string;
        alternatives?: string[];
        confidence?: number;
      };
      if (this.aborted) return;

      const transcript = data.transcript?.trim() ?? '';
      const alternatives = Array.isArray(data.alternatives)
        ? data.alternatives
        : transcript
          ? [transcript]
          : [];
      const confidence = typeof data.confidence === 'number' ? data.confidence : 0;

      this.callbacks.onFinal(transcript, alternatives, confidence);
    } catch (err) {
      if (this.aborted) return;
      this.callbacks.onError({
        type: 'network',
        message: 'Failed to reach Deepgram transcription service',
        originalError: err,
      });
    } finally {
      if (this.uploadAbortController === controller) {
        this.uploadAbortController = null;
      }
    }
  }

  stop(): void {
    if (!this.listening || this.submitted || this.aborted) return;
    if (this.hasSpeech && this.pcmChunks.length > 0) {
      void this.finalizeAndTranscribe();
      return;
    }
    this.listening = false;
    this.cleanupCapture();
  }

  abort(): void {
    this.aborted = true;
    this.listening = false;
    this.pcmChunks = [];
    if (this.uploadAbortController) {
      try {
        this.uploadAbortController.abort();
      } catch {
        // Ignore
      }
      this.uploadAbortController = null;
    }
    this.cleanupCapture();
  }

  isListening(): boolean {
    return this.listening;
  }

  private cleanupCapture() {
    if (this.endOfSpeechTimer) {
      clearTimeout(this.endOfSpeechTimer);
      this.endOfSpeechTimer = null;
    }
    if (this.maxUtteranceTimer) {
      clearTimeout(this.maxUtteranceTimer);
      this.maxUtteranceTimer = null;
    }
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
}
