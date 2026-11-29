import type { AppLanguage } from '../../types/intent';

export const SPEECH_LOCALES: Record<AppLanguage, string> = {
  bn: 'bn-IN',
  hi: 'hi-IN',
  en: 'en-IN',
};

const BENGALI_SCRIPT_RE = /[\u0980-\u09FF]/;
const DEVANAGARI_SCRIPT_RE = /[\u0900-\u097F]/;

const ROMAN_BENGALI_WORDS = [
  'ami',
  'amar',
  'amake',
  'bari',
  'theke',
  'jabo',
  'koro',
  'korbo',
  'kore',
  'lagbe',
  'ekta',
  'ektu',
  'aste',
  'bolben',
  'bhara',
  'proy',
  'oshudh',
  'taka',
  'kake',
  'hyan',
  'kothay',
  'kotar',
  'somoy',
  'ache',
  'debo',
  'dao',
  'baje',
  'din',
  'khub',
];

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
];

export function detectMixedLanguage(text: string, fallback: AppLanguage): AppLanguage {
  if (!text.trim()) return fallback;
  if (BENGALI_SCRIPT_RE.test(text)) return 'bn';
  if (DEVANAGARI_SCRIPT_RE.test(text)) return 'hi';

  const tokens = text
    .toLowerCase()
    .replace(/[.,!?;:'"()\-–—।]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let bnScore = 0;
  let hiScore = 0;

  for (const token of tokens) {
    if (ROMAN_BENGALI_WORDS.includes(token)) bnScore += 1;
    if (ROMAN_HINDI_WORDS.includes(token)) hiScore += 1;
  }

  if (bnScore > hiScore && bnScore > 0) return 'bn';
  if (hiScore > bnScore && hiScore > 0) return 'hi';

  return fallback;
}
