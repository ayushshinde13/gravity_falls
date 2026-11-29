export * from './types';
export * from './DeepgramEngine';
export * from './WisprEngine';

import type { SpeechEngineName } from './types';

export function getDefaultEngineChoice(): SpeechEngineName {
  return 'deepgram';
}
