import type { AppLanguage } from '@/types/intent';
import { SPEECH_LOCALES } from './languages';

const RETRY_ORDER: AppLanguage[] = ['bn', 'hi', 'en'];

export function getNextRetryLocale(current: AppLanguage, attempt: number): string {
  const startIndex = RETRY_ORDER.indexOf(current);
  const idx = (startIndex + attempt) % RETRY_ORDER.length;
  return SPEECH_LOCALES[RETRY_ORDER[idx]];
}
