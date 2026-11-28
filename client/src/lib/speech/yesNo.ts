/**
 * Yes / No detection with full Unicode NFC normalization,
 * multi-script dictionary (Bengali, Devanagari, English/Roman),
 * and strict whole-word matching to prevent sub-string false positives (e.g. "na" in "nahi" or "ananya").
 */

const YES_WORDS = new Set([
  'yes',
  'yeah',
  'yep',
  'haan',
  'han',
  'haanji',
  'hanji',
  'ha',
  'hyan',
  'hya',
  'okay',
  'ok',
  'ji',
  'thik',
  'theek',
  // Bengali native script
  'হ্যাঁ',
  'হ্যা',
  'হাঁ',
  'হ্যাঁজি',
  // Hindi native script (Devanagari)
  'जी',
  'हाँ',
  'हां',
  'जीहाँ',
  'जी हां',
]);

const YES_PHRASES = [
  'thik ache',
  'thik aache',
  'theek ache',
  'theek hai',
  'ঠিক আছে',
  'ঠিক আচে',
  'ঠিক হে',
  'ठीक है',
  'सब ठीक है',
];

const NO_WORDS = new Set([
  'no',
  'nope',
  'cancel',
  'na',
  'naa',
  'nahi',
  'nahin',
  'thak',
  'stop',
  'ruko',
  'thamo',
  // Bengali native script
  'না',
  'নাহ',
  'নয়',
  'থাক',
  'বাতিল',
  'রদ্দ',
  // Hindi native script (Devanagari)
  'नहीं',
  'ना',
  'रद्द',
  'रुको',
  'रोको',
]);

const NO_PHRASES = [
  'dorkar nei',
  'lagbe na',
  'chahiye nahi',
  'nahi chahiye',
  'lagbe na',
  'লাগবে না',
  'দরকার নেই',
  'नहीं चाहिए',
  'বাতিল করো',
  'रद्द करो',
];

export function normalizeSpeechText(text: string): string {
  if (!text) return '';
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns true if text contains an explicit affirmative confirmation.
 * Strict whole-word token matching ensures no substring false positives.
 */
export function isExplicitYes(text: string): boolean {
  const norm = normalizeSpeechText(text);
  if (!norm) return false;

  for (const phrase of YES_PHRASES) {
    if (norm === phrase || norm.startsWith(`${phrase} `) || norm.endsWith(` ${phrase}`) || norm.includes(` ${phrase} `)) {
      return true;
    }
  }

  const tokens = norm.split(' ').filter(Boolean);
  return tokens.some((t) => YES_WORDS.has(t));
}

/**
 * Returns true if text contains an explicit negative / cancellation response.
 * Strict whole-word token matching ensures "na" does not match within "nahi", "ananya", etc.
 */
export function isExplicitNo(text: string): boolean {
  const norm = normalizeSpeechText(text);
  if (!norm) return false;

  for (const phrase of NO_PHRASES) {
    if (norm === phrase || norm.startsWith(`${phrase} `) || norm.endsWith(` ${phrase}`) || norm.includes(` ${phrase} `)) {
      return true;
    }
  }

  const tokens = norm.split(' ').filter(Boolean);
  return tokens.some((t) => NO_WORDS.has(t));
}

/**
 * Checks all speech recognition alternatives for an explicit confirmation or cancellation.
 * If any alternative is an explicit yes/no, returns it.
 */
export function checkAlternativesYesNo(alternatives: string[]): 'yes' | 'no' | null {
  for (const alt of alternatives) {
    if (isExplicitYes(alt)) return 'yes';
    if (isExplicitNo(alt)) return 'no';
  }
  return null;
}
