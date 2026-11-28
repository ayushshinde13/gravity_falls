import { SPEECH_LOCALES } from '../languages';
import type { AppLanguage } from '@/types/intent';
import type { SpeechEngine, SpeechEngineCallbacks, SpeechEngineStartOptions, SpeechError } from './types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export class BrowserEngine implements SpeechEngine {
  readonly engineName = 'browser' as const;

  private callbacks: SpeechEngineCallbacks;
  private recognition: SpeechRecognitionLike | null = null;
  private listening = false;

  constructor(callbacks: SpeechEngineCallbacks) {
    this.callbacks = callbacks;
  }

  isListening(): boolean {
    return this.listening;
  }

  start(options?: SpeechEngineStartOptions): void {
    this.abort();

    const Ctor = getSpeechCtor();
    if (!Ctor) {
      this.callbacks.onError({
        type: 'unsupported',
        message: 'Web Speech API is not supported in this browser. Please use Google Chrome.',
      });
      return;
    }

    const rec = new Ctor();
    const appLang = (options?.language ?? 'bn') as AppLanguage;
    rec.lang = options?.overrideLocale ?? SPEECH_LOCALES[appLang] ?? 'bn-IN';
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 3;

    rec.onresult = (event) => {
      const lastIdx = event.results.length - 1;
      if (lastIdx < 0) return;
      const result = event.results[lastIdx];
      const alt0 = result[0];
      if (!alt0) return;

      const primaryText = alt0.transcript.trim();

      if (!result.isFinal) {
        if (primaryText) {
          this.callbacks.onInterim(primaryText);
        }
        return;
      }

      this.listening = false;

      // Extract all up to 3 alternatives
      const alternatives: string[] = [];
      for (let i = 0; i < result.length; i++) {
        const a = result[i];
        if (a && a.transcript.trim()) {
          alternatives.push(a.transcript.trim());
        }
      }

      const confidence = typeof alt0.confidence === 'number' ? alt0.confidence : 0;
      this.callbacks.onFinal(primaryText, alternatives, confidence);
    };

    rec.onerror = (event) => {
      this.listening = false;
      const rawError = event.error;

      let errorType: SpeechError['type'] = 'network';
      let message = 'Speech recognition error';

      if (rawError === 'not-allowed' || rawError === 'service-not-allowed') {
        errorType = 'not-allowed';
        message = 'Microphone permission denied or blocked';
      } else if (rawError === 'no-speech') {
        errorType = 'no-speech';
        message = 'No speech was detected before silence timeout';
      } else if (rawError === 'audio-capture') {
        errorType = 'audio-capture';
        message = 'No microphone was found or microphone is busy';
      } else if (rawError === 'network') {
        errorType = 'network';
        message = 'Network error occurred during speech recognition';
      } else if (rawError === 'aborted') {
        errorType = 'aborted';
        message = 'Listening was cancelled';
      } else if (rawError === 'language-not-supported') {
        errorType = 'language-not-supported';
        message = 'Language not supported by device speech service';
      }

      this.callbacks.onError({
        type: errorType,
        message,
        originalError: event,
      });
    };

    rec.onend = () => {
      this.listening = false;
    };

    this.recognition = rec;
    try {
      rec.start();
      this.listening = true;
    } catch (err) {
      this.listening = false;
      this.callbacks.onError({
        type: 'audio-capture',
        message: 'Could not start browser speech recognition',
        originalError: err,
      });
    }
  }

  stop(): void {
    if (this.recognition && this.listening) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore
      }
    }
    this.listening = false;
  }

  abort(): void {
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {
        // Ignore
      }
      this.recognition = null;
    }
    this.listening = false;
  }
}
