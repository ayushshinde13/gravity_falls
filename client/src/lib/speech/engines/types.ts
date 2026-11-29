export type SpeechEngineName = 'deepgram' | 'wispr';

export type SpeechErrorType =
  | 'no-speech'
  | 'audio-capture'
  | 'not-allowed'
  | 'service-not-allowed'
  | 'network'
  | 'language-not-supported'
  | 'aborted'
  | 'token-error'
  | 'socket-error'
  | 'timeout'
  | 'unsupported';

export interface SpeechError {
  type: SpeechErrorType;
  message: string;
  originalError?: unknown;
}

export interface SpeechEngineCallbacks {
  onInterim: (text: string) => void;
  onFinal: (transcript: string, alternatives: string[], confidence: number) => void;
  onError: (error: SpeechError) => void;
}

export interface SpeechEngineStartOptions {
  language?: string; // e.g. 'bn', 'hi', 'en'
  overrideLocale?: string; // e.g. 'bn-IN', 'hi-IN', 'en-IN'
}

export interface SpeechEngine {
  readonly engineName: SpeechEngineName;
  start: (options?: SpeechEngineStartOptions) => Promise<void> | void;
  stop: () => void;
  abort: () => void;
  isListening: () => boolean;
}

export type SpeechErrorAction =
  | 'permission-denied'
  | 'unsupported'
  | 'silence'
  | 'fatal-error'
  | 'retry-low-confidence'
  | 'ignore';

export function shouldScheduleSilenceOnInterim(params: {
  text: string;
  gotResult: boolean;
  isStopped: boolean;
}): boolean {
  return !params.isStopped && !params.gotResult && params.text.trim().length > 0;
}

export function classifySpeechErrorAction(type: SpeechErrorType): SpeechErrorAction {
  switch (type) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'permission-denied';
    case 'unsupported':
      return 'unsupported';
    case 'no-speech':
      return 'silence';
    case 'aborted':
      return 'ignore';
    case 'timeout':
      return 'retry-low-confidence';
    case 'token-error':
    case 'audio-capture':
    case 'language-not-supported':
    case 'network':
    case 'socket-error':
    default:
      return 'fatal-error';
  }
}
