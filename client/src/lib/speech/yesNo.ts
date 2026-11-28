const YES_WORDS = new Set([
  'yes',
  'yeah',
  'yep',
  'haan',
  'han',
  'haanji',
  'ha',
  'hyan',
  'hya',
  'হ্যাঁ',
  'হ্যা',
  'হাঁ',
  'हाँ',
  'हां',
]);

const NO_WORDS = new Set([
  'no',
  'nope',
  'cancel',
  'na',
  'naa',
  'nahi',
  'nahin',
  'stop',
  'ruko',
  'thamo',
  'না',
  'বাতিল',
  'नहीं',
  'ना',
  'रद्द',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[.,!?;:'"()\-–—।]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function isExplicitYes(text: string): boolean {
  const tokens = tokenize(text);
  if (tokens.length === 0) return false;
  // Explicit spoken Haan / Yes / Hyan
  return tokens.some((t) => YES_WORDS.has(t));
}

export function isExplicitNo(text: string): boolean {
  const tokens = tokenize(text);
  if (tokens.length === 0) return false;
  return tokens.some((t) => NO_WORDS.has(t));
}
