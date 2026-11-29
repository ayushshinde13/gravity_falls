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
  'not now',
  'dorkar nei',
  'lagbe na',
  'chahiye nahi',
  'nahi chahiye',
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

const NO_FILLER_WORDS = new Set([
  'please',
  'plz',
  'it',
  'this',
  'that',
  'thanks',
  'thank',
  'you',
  'now',
  'abhi',
  'ekhon',
  'karo',
  'koro',
  'kijiye',
  'korbo',
  'korun',
]);

/**
 * Returns true ONLY when the utterance is a pure cancellation/rejection
 * without additional correction/slot words (e.g. "no", "no cancel", "nahi",
 * "বাতিল করো" -> true; "no, make it AC", "no, call Dr. Sen" -> false).
 */
export function isPureExplicitNo(text: string): boolean {
  if (!isExplicitNo(text)) return false;
  let remaining = normalizeSpeechText(text);
  if (!remaining) return false;

  for (const phrase of [...NO_PHRASES, ...YES_PHRASES]) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    remaining = remaining.replace(new RegExp(`(?:^|\\s)${escaped}(?=\\s|$)`, 'g'), ' ');
  }

  const leftoverTokens = remaining
    .split(' ')
    .map((t) => t.trim())
    .filter(
      (t) =>
        t.length > 0 &&
        !NO_WORDS.has(t) &&
        !NO_FILLER_WORDS.has(t) &&
        !YES_WORDS.has(t)
    );

  return leftoverTokens.length === 0;
}

/**
 * Checks all speech recognition alternatives for an explicit confirmation or cancellation.
 * If any alternative is an explicit yes/no, returns it.
 */
export function checkAlternativesYesNo(alternatives: string[]): 'yes' | 'no' | null {
  for (const alt of alternatives) {
    const isNo = isExplicitNo(alt);
    if (isExplicitYes(alt) && !isNo) return 'yes';
    if (isNo) return 'no';
  }
  return null;
}
