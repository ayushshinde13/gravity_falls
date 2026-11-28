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
  'হ্যাঁ',
  'হ্যা',
  'হাঁ',
  'হ্যাঁজি',
  'हाँ',
  'हां',
  'जी',
  'जीहाँ',
]);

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
  'না',
  'থাক',
  'বাতিল',
  'नहीं',
  'ना',
  'रद्द',
  'रुको',
]);

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[.,!?;:'"()\-–—।]/g, ' ')
    .trim();
}

export function isExplicitYes(text: string): boolean {
  const norm = normalize(text);
  if (!norm) return false;
  // Multi-word / phrase match
  if (
    norm.includes('thik ache') ||
    norm.includes('thik aache') ||
    norm.includes('theek ache') ||
    norm.includes('theek hai') ||
    norm.includes('ঠিক আছে') ||
    norm.includes('ठीक है')
  ) {
    return true;
  }
  const tokens = norm.split(/\s+/).filter(Boolean);
  return tokens.some((t) => YES_WORDS.has(t));
}

export function isExplicitNo(text: string): boolean {
  const norm = normalize(text);
  if (!norm) return false;
  const tokens = norm.split(/\s+/).filter(Boolean);
  return tokens.some((t) => NO_WORDS.has(t));
}
