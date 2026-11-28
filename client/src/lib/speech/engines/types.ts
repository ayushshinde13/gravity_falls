export type SpeechEngineName = 'wispr' | 'browser';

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
  onSwitchToBackup?: (reason: string) => void;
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
