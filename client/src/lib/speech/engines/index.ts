export * from './types';
export * from './WisprEngine';
export * from './BrowserEngine';

import type { SpeechEngineName } from './types';

export function getDefaultEngineChoice(): SpeechEngineName {
  if (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_STT_ENGINE === 'browser') {
    return 'browser';
  }
  return 'wispr';
}
