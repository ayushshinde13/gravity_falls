import type { AppLanguage } from '../../types/intent';

export const SPEECH_LOCALES: Record<AppLanguage, string> = {
  hi: 'hi-IN',
  en: 'en-IN',
};

const DEVANAGARI_SCRIPT_RE = /[\u0900-\u097F]/;

const ROMAN_HINDI_WORDS = [
  'mujhe',
  'mera',
  'meri',
  'ghar',
  'jaana',
  'jana',
  'hai',
  'karo',
  'kijiye',
  'chahiye',
  'nahi',
  'haan',
  'dawai',
  'paise',
  'kisko',
  'bhejo',
  'jaldi',
  'kitna',
  'baje',
  'lagao',
  'batao',
  'aap',
  'kahan',
  'ruko',
  'thik',
  'theek',
  'samajh',
  'madad',
  'seva',
];

export function detectMixedLanguage(text: string, fallback: AppLanguage): AppLanguage {
  if (!text.trim()) return fallback;
  if (DEVANAGARI_SCRIPT_RE.test(text)) return 'hi';

  const tokens = text
    .toLowerCase()
    .replace(/[.,!?;:'"()\-–—।]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  for (const token of tokens) {
    if (ROMAN_HINDI_WORDS.includes(token)) {
      return 'hi';
    }
  }

  return fallback;
}
