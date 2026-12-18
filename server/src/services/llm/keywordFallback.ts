import { LlmUnderstandOutput, TaskId } from './schema.js';

export type ActiveTaskId = Exclude<TaskId, 'unknown'>;

export interface FallbackContact {
  name: string;
  relation: string;
  phone?: string;
  phoneMask?: string;
  aliases: string[];
  isEmergency?: boolean;
}

export interface FallbackFavourite {
  label: string;
  price?: number;
  aliases: string[];
}

export interface MultiTurnContext {
  existingTask?: ActiveTaskId | null;
  existingSlots?: Record<string, any> | null;
  missingField?: string | null;
  inConfirmationPhase?: boolean;
}

export interface FallbackContext {
  userHome?: string;
  userConsumerId?: string;
  contacts?: FallbackContact[];
  favourites?: FallbackFavourite[];
  multiTurn?: MultiTurnContext;
}

const YES_WORDS = new Set([
  'yes',
  'yeah',
  'yep',
  'haan',
  'han',
  'haanji',
  'hanji',
  'ha',
  'okay',
  'ok',
  'ji',
  'thik',
  'theek',
  'जी',
  'हाँ',
  'हां',
  'जीहाँ',
]);

const YES_PHRASES = [
  'theek hai',
  'thik hai',
  'bilkul',
  'kar do',
  'bhej do',
  'ठीक है',
  'सब ठीक है',
  'जी हां',
];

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
  'mat',
  'नहीं',
  'ना',
  'रद्द',
  'रुको',
  'रोको',
]);

const NO_PHRASES = [
  'not now',
  'chahiye nahi',
  'nahi chahiye',
  'mat karo',
  'नहीं चाहिए',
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

export function isExplicitYes(text: string): boolean {
  const norm = normalizeSpeechText(text);
  if (!norm) return false;

  for (const phrase of YES_PHRASES) {
    if (
      norm === phrase ||
      norm.startsWith(`${phrase} `) ||
      norm.endsWith(` ${phrase}`) ||
      norm.includes(` ${phrase} `)
    ) {
      return true;
    }
  }

  const tokens = norm.split(' ').filter(Boolean);
  return tokens.some((t) => YES_WORDS.has(t));
}

export function isExplicitNo(text: string): boolean {
  const norm = normalizeSpeechText(text);
  if (!norm) return false;

  for (const phrase of NO_PHRASES) {
    if (
      norm === phrase ||
      norm.startsWith(`${phrase} `) ||
      norm.endsWith(` ${phrase}`) ||
      norm.includes(` ${phrase} `)
    ) {
      return true;
    }
  }

  const tokens = norm.split(' ').filter(Boolean);
  return tokens.some((t) => NO_WORDS.has(t));
}

export function maskPhone(phone?: string): string {
  if (!phone) return '+91 ••••• •••00';
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, '');
  const lastTwo = digits.slice(-2) || '00';
  const lastSpace = trimmed.lastIndexOf(' ');
  if (lastSpace > 0) {
    return `${trimmed.slice(0, lastSpace)} •••${lastTwo}`;
  }
  return `+91 ••••• •••${lastTwo}`;
}

const DEFAULT_CONTACTS: FallbackContact[] = [
  {
    name: 'Rahul',
    relation: 'Son',
    phone: '+91 98110 12345',
    phoneMask: '+91 98110 •••45',
    aliases: ['rahul', 'beta', 'son', 'बेटा', 'राहुल'],
    isEmergency: true,
  },
  {
    name: 'Riya',
    relation: 'Daughter',
    phone: '+91 98100 54321',
    phoneMask: '+91 98100 •••21',
    aliases: ['riya', 'riyah', 'beti', 'daughter', 'बेटी', 'रिया'],
    isEmergency: true,
  },
  {
    name: 'Dr. Sharma',
    relation: 'Neighbour & Family Doctor',
    phone: '+91 98101 98765',
    phoneMask: '+91 98101 •••65',
    aliases: ['dr sharma', 'sharma', 'doctor', 'neighbour', 'डॉक्टर'],
    isEmergency: true,
  },
  {
    name: 'Ananya',
    relation: 'Niece',
    phone: '+91 98104 11223',
    phoneMask: '+91 98104 •••23',
    aliases: ['ananya', 'अनन्या'],
    isEmergency: false,
  },
];

const DEFAULT_FAVOURITES: FallbackFavourite[] = [
  {
    label: 'BP & Sugar Medicines (Metformin & Amlodipine)',
    price: 540,
    aliases: ['bp', 'sugar', 'medicine', 'medicines', 'dawai', 'metformin', 'amlodipine', 'दवाई'],
  },
  {
    label: 'Milk, Brown Bread & Masala Chai',
    price: 210,
    aliases: ['milk', 'bread', 'tea', 'groceries', 'dudh', 'doodh', 'chai', 'चाय', 'दूध'],
  },
  {
    label: 'Adult Care Pack & Sanitizer Wipes',
    price: 490,
    aliases: ['care', 'wipes', 'diaper', 'diapers', 'hygiene', 'sanitizer'],
  },
  {
    label: 'Eye Drops & Asthma Inhaler',
    price: 320,
    aliases: ['eye', 'drops', 'inhaler', 'asthma'],
  },
];

const INDIA_DESTINATIONS = [
  { name: 'Railway Station', baseFare: 180, aliases: ['station', 'railway station', 'train station', 'स्टेशन', 'रेलवे स्टेशन'] },
  { name: 'Metro Station', baseFare: 120, aliases: ['metro', 'metro station', 'bus stand', 'isbt', 'मेट्रो', 'बस स्टैंड'] },
  { name: 'Airport', baseFare: 420, aliases: ['airport', 'international airport', 'domestic airport', 'एयरपोर्ट', 'हवाई अड्डा'] },
  { name: 'City Hospital', baseFare: 210, aliases: ['apollo', 'aiims', 'max hospital', 'hospital', 'अस्पताल'] },
  { name: 'Temple / Mandir', baseFare: 110, aliases: ['temple', 'mandir', 'gurudwara', 'मंदिर'] },
  { name: 'Local Market', baseFare: 95, aliases: ['market', 'bazar', 'bazaar', 'mandi', 'मार्केट', 'बाज़ार', 'बाजार'] },
  { name: 'Bank / Post Office', baseFare: 100, aliases: ['bank', 'post office', 'बैंक', 'डाकघर'] },
  { name: 'Shopping Mall', baseFare: 150, aliases: ['mall', 'city center', 'shopping mall', 'मॉल'] },
];

function detectLanguage(transcript: string, fallback: 'hi' | 'en'): 'hi' | 'en' {
  const text = transcript.toLowerCase();
  if (
    /[\u0900-\u097F]/.test(transcript) ||
    /\b(mujhe|kripya|bhejo|chahiye|karna|dawai|parivar|kahan|kitne|baje|bijli|mera|meri|aap|karo|jaana|jana|hai|nahi|haan|thik|theek)\b/i.test(
      text
    )
  ) {
    return 'hi';
  }
  return fallback;
}

function detectDestination(text: string): { name: string; baseFare: number } | null {
  const lower = text.toLowerCase();
  for (const dest of INDIA_DESTINATIONS) {
    if (dest.aliases.some((a) => lower.includes(a))) {
      return { name: dest.name, baseFare: dest.baseFare };
    }
  }
  return null;
}

export interface CabProviderSpec {
  name: string;
  aliases: string[];
  priceOffset: number;
  etaMinutes: number;
}

export interface CabProviderQuote {
  provider: string;
  fare: number;
  etaMinutes: number;
}

export const CAB_PROVIDERS: CabProviderSpec[] = [
  { name: 'Ola', aliases: ['ola', 'ओला'], priceOffset: 0, etaMinutes: 4 },
  { name: 'Uber', aliases: ['uber', 'उबर', 'ऊबर'], priceOffset: 20, etaMinutes: 5 },
  { name: 'Rapido', aliases: ['rapido', 'रैपिडो'], priceOffset: -30, etaMinutes: 3 },
  { name: 'BluSmart', aliases: ['blusmart', 'blu smart', 'ब्लूस्मार्ट'], priceOffset: 40, etaMinutes: 6 },
  { name: 'inDrive', aliases: ['indrive', 'in drive', 'इन्ड्राइव'], priceOffset: -15, etaMinutes: 5 },
];

export function detectCabProvider(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const provider of CAB_PROVIDERS) {
    if (provider.aliases.some((alias) => lower.includes(alias))) {
      return provider.name;
    }
  }
  return undefined;
}

export function getRouteBaseFare(drop?: string): number {
  if (!drop) return 180;
  const normalized = drop.toLowerCase();
  const matched = INDIA_DESTINATIONS.find(
    (d) => d.name.toLowerCase() === normalized || d.aliases.some((a) => normalized.includes(a))
  );
  return matched?.baseFare ?? 180;
}

export function buildCabProviderQuotes(drop: string | undefined, ac: boolean): CabProviderQuote[] {
  const routeFare = getRouteBaseFare(drop) + (ac ? 40 : 0);
  return CAB_PROVIDERS.map((p) => ({
    provider: p.name,
    fare: Math.max(70, routeFare + p.priceOffset),
    etaMinutes: p.etaMinutes,
  }));
}

export function resolveCabProviderFare(
  providerName: string | undefined,
  drop: string | undefined,
  ac: boolean
): number {
  const quotes = buildCabProviderQuotes(drop, ac);
  const match = providerName
    ? quotes.find((q) => q.provider.toLowerCase() === providerName.toLowerCase())
    : undefined;
  return match?.fare ?? getRouteBaseFare(drop) + (ac ? 40 : 0);
}

export function formatCabProviderQuestion(
  slots: Record<string, any>,
  lang: 'hi' | 'en',
  userHome?: string
): string {
  const pickup = slots.pickup || userHome || 'Home';
  const drop = slots.drop || 'Destination';
  const ac = Boolean(slots.ac);
  const quotes: CabProviderQuote[] =
    Array.isArray(slots.providerOptions) && slots.providerOptions.length > 0
      ? slots.providerOptions
      : buildCabProviderQuotes(drop, ac);
  const listStr = quotes.map((q) => `${q.provider} ₹${q.fare}`).join(', ');
  const acLabel = ac ? 'AC' : 'Non-AC';
  if (lang === 'hi') {
    return `${pickup} se ${drop} (${acLabel}) ke trip prices: ${listStr}. Aap kaun-si cab book karna chahenge?`;
  }
  return `Trip prices from ${pickup} to ${drop} (${acLabel}): ${listStr}. Which cab option would you like?`;
}

const GENERIC_CAB_LOCATION_WORDS = new Set([
  'cab',
  'taxi',
  'gari',
  'gaadi',
  'ride',
  'auto',
  'car',
  'a cab',
  'ek cab',
  'my cab',
  'ac',
  'non-ac',
  'non ac',
  'without ac',
  'कैब',
  'टैक्सी',
  'गाड़ी',
  'एसी',
  'नॉन एसी',
  'नॉन-एसी',
]);

const HOME_LOCATION_RE =
  /^(?:home|my\s+home|my\s+house|my\s+address|ghar|mere\s+ghar|mera\s+ghar|ghar\s+par|घर|मेरा\s+घर|मेरे\s+घर)$/i;

const CURRENT_LOCATION_RE = /^(?:here|current\s+location|my\s+location|yahan|yaha|यहाँ|यहा)$/i;

const NON_DESTINATION_TO_VERBS_RE =
  /^(?:book|take|get|go|ride|order|call|travel|schedule|arrange|confirm|cancel|pick|go\s+out)\b/i;

function stripCabNoise(raw: string): string {
  return raw
    .trim()
    .replace(/^[\s,.:;!?-]+|[\s,.:;!?-]+$/g, '')
    .replace(
      /^(?:(?:please|kripya|kindly|mujhe|mujhko|mera|meri|mere|main|humko|hamko|ek|a|an|i\s+want\s+to|want\s+to|need\s+to|book|get|call|need|want|cab|taxi|gari|gaadi|ride|कैब|टैक्सी|गाड़ी|बुक|मुझे|मेरा|एक|कृपया)\s+)+/i,
      ''
    )
    .replace(
      /(?:\s+(?:please|kripya|jaana|jana|jaane|ke\s+liye|tak|hai|ho|chahiye|book|karo|karna|kar\s+do|kar\s+de|cab|taxi|gari|ride|ac|non-ac|non\s+ac|जाना|है|चाहिए|करो|बुक))+$/i,
      ''
    )
    .trim();
}

export function normalizeCabLocation(raw: string, userHome?: string): string | undefined {
  const cleaned = stripCabNoise(raw);
  if (!cleaned) return undefined;
  const lower = cleaned.toLowerCase();
  if (GENERIC_CAB_LOCATION_WORDS.has(lower)) return undefined;
  if (HOME_LOCATION_RE.test(cleaned)) {
    return userHome?.trim() || 'Home';
  }
  if (CURRENT_LOCATION_RE.test(cleaned)) {
    return 'Current Location';
  }
  return cleaned;
}

export function hasExplicitPickupCue(text: string, userHome?: string): boolean {
  const lower = text.toLowerCase();
  if (
    /\b(?:from|pickup|pick\s+up|pick\s+me\s+up|starting\s+from)\b/i.test(lower) ||
    /\b(?:home|ghar|here|yahan|yaha)\b/i.test(lower) ||
    /(?:^|\s)[a-z\u0900-\u097f]{2,}\s+(?:se|से)(?:\s|$)/i.test(lower) ||
    /(?:घर|यहाँ|पिकअप)/i.test(text)
  ) {
    return true;
  }
  if (userHome) {
    const homeTokens = userHome
      .toLowerCase()
      .split(/[\s,]+/)
      .filter((t) => t.length >= 4);
    if (homeTokens.some((tok) => lower.includes(tok))) {
      return true;
    }
  }
  return false;
}

function extractCabLocations(
  text: string,
  userHome?: string
): { pickup?: string; drop?: string; baseFare?: number } {
  let pickup: string | undefined;
  let drop: string | undefined;
  let baseFare: number | undefined;

  const resolveDropCandidate = (rawDrop: string) => {
    const cleaned = rawDrop.trim();
    if (!cleaned || NON_DESTINATION_TO_VERBS_RE.test(cleaned)) return;
    const dest = detectDestination(cleaned);
    if (dest) {
      drop = dest.name;
      baseFare = dest.baseFare;
      return;
    }
    const normalized = normalizeCabLocation(cleaned, userHome);
    if (normalized) {
      drop = normalized;
    }
  };

  // 1. English "from <pickup> to <drop>"
  const fromToMatch = text.match(
    /\bfrom\s+([^,.;!?]+?)\s+\bto\s+([^,.;!?]+?)(?=\s*(?:[,.;!?]|\b(?:without\s+ac|non-ac|non\s+ac|ac|cab|taxi|ride|please)\b|$))/i
  );
  if (fromToMatch) {
    pickup = normalizeCabLocation(fromToMatch[1], userHome);
    resolveDropCandidate(fromToMatch[2]);
    return { pickup, drop, baseFare };
  }

  // 2. Hindi/Hinglish "<pickup> se <drop>" or "<pickup> से ..."
  const seMatch = text.match(
    /([^,.;!?]+?)\s+(?:se|से)(?:\s+([^,.;!?]+?))?(?=\s*(?:[,.;!?]|\b(?:jaana|jana|jaane|tak|ke\s+liye|book|karo|karna|chahiye|ac|non-ac|non\s+ac|without\s+ac|cab|taxi|ride)\b|जाना|चाहिए|करो|बुक|$))/i
  );
  if (seMatch) {
    const sePickup = normalizeCabLocation(seMatch[1], userHome);
    if (sePickup) {
      pickup = sePickup;
      if (seMatch[2]) {
        resolveDropCandidate(seMatch[2]);
      }
      return { pickup, drop, baseFare };
    }
  }

  // 3. Standalone English pickup ("from X", "pickup from X", "pick me up at X")
  let textWithoutPickup = text;
  const pickupOnlyMatch =
    text.match(
      /\b(?:pick(?:\s+me)?\s*up|starting)(?:\s+(?:from|at|is))?\s+([^,.;!?]+?)(?=\s*(?:[,.;!?]|\b(?:to|drop|and|without\s+ac|non-ac|non\s+ac|ac|cab|taxi|ride|please)\b|$))/i
    ) ||
    text.match(
      /\bfrom\s+([^,.;!?]+?)(?=\s*(?:[,.;!?]|\b(?:to|drop|without\s+ac|non-ac|non\s+ac|ac|cab|taxi|ride|please)\b|$))/i
    );
  if (pickupOnlyMatch) {
    pickup = normalizeCabLocation(pickupOnlyMatch[1], userHome) ?? pickup;
    textWithoutPickup = text.replace(pickupOnlyMatch[0], ' ');
  }

  // 4. Destination in remaining text ("Railway Station", "to Connaught Place", etc.)
  const knownDest = detectDestination(textWithoutPickup);
  if (knownDest) {
    drop = knownDest.name;
    baseFare = knownDest.baseFare;
  } else {
    const toOnlyMatch = textWithoutPickup.match(
      /\bto\s+([^,.;!?]+?)(?=\s*(?:[,.;!?]|\b(?:from|pickup|without\s+ac|non-ac|non\s+ac|ac|cab|taxi|ride|please)\b|$))/i
    );
    if (toOnlyMatch) {
      resolveDropCandidate(toOnlyMatch[1]);
    }
  }

  return { pickup, drop, baseFare };
}

function detectAcPreference(text: string): boolean | undefined {
  const lower = text.toLowerCase();
  if (
    lower.includes('non-ac') ||
    lower.includes('non ac') ||
    lower.includes('without ac') ||
    lower.includes('ac nahi') ||
    lower.includes('bina ac') ||
    lower.includes('एसी नहीं') ||
    lower.includes('नॉन एसी') ||
    lower.includes('नॉन-एसी')
  ) {
    return false;
  }
  if (/\bac\b/i.test(lower) || lower.includes('एसी')) {
    return true;
  }
  return undefined;
}

function detectMedicine(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('bp') || lower.includes('pressure') || lower.includes('amlodipine') || lower.includes('बीपी')) {
    return 'BP Tablet (Amlodipine)';
  }
  if (lower.includes('sugar') || lower.includes('metformin') || lower.includes('diabetes') || lower.includes('insulin') || lower.includes('शुगर')) {
    return 'Sugar Tablet (Metformin)';
  }
  if (lower.includes('vitamin') || lower.includes('विटामिन')) {
    return 'Vitamin D';
  }
  return undefined;
}

function detectTime(text: string): string | undefined {
  const timeMatch = text.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm|baje|बजे))/i);
  if (timeMatch) return timeMatch[1].trim();
  const lower = text.toLowerCase();
  if (lower.includes('morning') || lower.includes('subah') || lower.includes('सुबह')) {
    return '8:00 AM';
  }
  if (lower.includes('raat') || lower.includes('night') || lower.includes('रात')) {
    return '9:00 PM';
  }
  if (lower.includes('evening') || lower.includes('shaam') || lower.includes('शाम')) {
    return '6:00 PM';
  }
  return undefined;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchContact(text: string, contacts: FallbackContact[]): FallbackContact | null {
  const norm = normalizeSpeechText(text);
  if (!norm) return null;
  const tokens = norm.split(' ').filter(Boolean);

  for (const contact of contacts) {
    const candidates = [contact.name, contact.relation, ...(contact.aliases || [])]
      .map((c) => normalizeSpeechText(c))
      .filter(Boolean);

    for (const candidate of candidates) {
      const boundaryRegex = new RegExp(`(?:^|\\s)${escapeRegExp(candidate)}(?:$|\\s)`);
      if (norm === candidate || boundaryRegex.test(norm)) {
        return contact;
      }
      if (candidate.length >= 4 && tokens.some((t) => t.length >= 4 && levenshtein(t, candidate) <= 1)) {
        return contact;
      }
    }
  }
  return null;
}

function matchFavourites(text: string, favourites: FallbackFavourite[]): FallbackFavourite[] {
  const norm = normalizeSpeechText(text);
  if (!norm) return [];
  const tokens = new Set(norm.split(' ').filter(Boolean));
  const matched: FallbackFavourite[] = [];

  for (const item of favourites) {
    const labelNorm = normalizeSpeechText(item.label);
    const aliases = (item.aliases || []).map((a) => normalizeSpeechText(a)).filter(Boolean);
    const isHit =
      (labelNorm && norm.includes(labelNorm)) ||
      aliases.some((a) => tokens.has(a) || (a.length >= 3 && norm.includes(a)));
    if (isHit) {
      matched.push(item);
    }
  }
  return matched;
}

export function askCabOrTaskQuestion(missingField: string, lang: 'hi' | 'en'): string {
  const map: Record<string, Record<'hi' | 'en', string>> = {
    pickup: {
      hi: 'Cab aapko kahan se leni hai?',
      en: 'Where should the cab pick you up from?',
    },
    drop: {
      hi: 'Aap kahan jana chahte hain?',
      en: 'Where would you like to go?',
    },
    ac: {
      hi: 'AC cab chahiye ya non-AC cab?',
      en: 'Would you like an AC cab or a Non-AC cab?',
    },
    contactName: {
      hi: 'Parivar mein kise phone lagaaun?',
      en: 'Who would you like me to call?',
    },
    medicine: {
      hi: 'Kis dawai ka reminder lagaaun?',
      en: 'Which medicine should I remind you about?',
    },
    time: {
      hi: 'Kitne baje ka reminder set karoon?',
      en: 'At what time should I set the reminder?',
    },
    items: {
      hi: 'Saved list se kaun-sa saman order karoon?',
      en: 'Which saved essentials would you like to order?',
    },
  };
  return map[missingField]?.[lang] ?? map[missingField]?.en ?? 'Please share one more detail.';
}

function formatReadbackReply(
  task: ActiveTaskId,
  slots: Record<string, any>,
  lang: 'hi' | 'en',
  context: FallbackContext
): string {
  switch (task) {
    case 'book_cab': {
      const pickup = slots.pickup || context.userHome || 'Home';
      const drop = slots.drop || 'Railway Station';
      const acStr = slots.ac ? 'AC' : 'Non-AC';
      const providerPrefix = slots.provider ? `${slots.provider} ` : '';
      const finalFare =
        slots.fareEstimate ?? resolveCabProviderFare(slots.provider, drop, Boolean(slots.ac));
      if (lang === 'hi') {
        return `${providerPrefix}${acStr} cab, ${pickup} se ${drop}, trip price ₹${finalFare}. Kya main book kar doon?`;
      }
      return `${providerPrefix}${acStr} cab from ${pickup} to ${drop}, trip price ₹${finalFare}. Should I book it?`;
    }
    case 'pay_bill': {
      const amount = slots.amount ?? 1420;
      const consumerId = slots.consumerId || context.userConsumerId || 'EB-700019';
      if (lang === 'hi') {
        return `Aapka bijli bill ₹${amount} hai. Consumer ID ${consumerId}. Kya main bhugtan kar doon?`;
      }
      return `Your electricity bill is ₹${amount} for consumer ${consumerId}. Should I pay it now?`;
    }
    case 'set_reminder': {
      const medicine = slots.medicine || 'Medicine';
      const time = slots.time || '8:00 AM';
      if (lang === 'hi') {
        return `Har roz ${time} baje ${medicine} lene ka reminder set karein?`;
      }
      return `Set a daily reminder for ${medicine} at ${time}?`;
    }
    case 'call_contact': {
      const contactName = slots.contactName || 'Contact';
      const relation = slots.relation || 'Family';
      if (lang === 'hi') {
        return `${contactName} (${relation}) ko abhi call milayein?`;
      }
      return `Call ${contactName} (${relation}) now?`;
    }
    case 'order_items': {
      const items = Array.isArray(slots.items) ? slots.items.join(', ') : '';
      const total = slots.totalEstimate ?? 0;
      if (lang === 'hi') {
        return `Aapki zaroori cheezein (${items}), kul ₹${total}. Kya main order kar doon?`;
      }
      return `Order ${items} for approximately ₹${total}. Shall I place this order?`;
    }
    case 'send_sos': {
      if (lang === 'hi') return 'Rahul aur aapke padosi ko abhi emergency alert bhejein? Haan bolein.';
      return 'Send help alert to Rahul and your neighbour now? Say yes.';
    }
  }
}

function finalizeTaskState(
  task: ActiveTaskId,
  slots: Record<string, any>,
  lang: 'hi' | 'en',
  context: FallbackContext
): LlmUnderstandOutput {
  if (task === 'book_cab') {
    if (!slots.pickup) {
      return {
        language: lang,
        task,
        slots,
        missingField: 'pickup',
        replyText: askCabOrTaskQuestion('pickup', lang),
        needsConfirmation: false,
      };
    }
    if (!slots.drop) {
      return {
        language: lang,
        task,
        slots,
        missingField: 'drop',
        replyText: askCabOrTaskQuestion('drop', lang),
        needsConfirmation: false,
      };
    }
    if (typeof slots.ac !== 'boolean') {
      return {
        language: lang,
        task,
        slots,
        missingField: 'ac',
        replyText: askCabOrTaskQuestion('ac', lang),
        needsConfirmation: false,
      };
    }
    if (!slots.provider) {
      const providerOptions = buildCabProviderQuotes(slots.drop, slots.ac);
      const nextSlots = {
        ...slots,
        providerOptions,
        fareEstimate: slots.fareEstimate ?? providerOptions[0]?.fare ?? 180,
      };
      return {
        language: lang,
        task,
        slots: nextSlots,
        missingField: 'provider',
        replyText: formatCabProviderQuestion(nextSlots, lang, context.userHome),
        needsConfirmation: false,
      };
    }
  }

  if (task === 'call_contact' && !slots.contactName) {
    return {
      language: lang,
      task,
      slots,
      missingField: 'contactName',
      replyText: askCabOrTaskQuestion('contactName', lang),
      needsConfirmation: false,
    };
  }

  if (task === 'set_reminder') {
    if (!slots.medicine) {
      return {
        language: lang,
        task,
        slots,
        missingField: 'medicine',
        replyText: askCabOrTaskQuestion('medicine', lang),
        needsConfirmation: false,
      };
    }
    if (!slots.time) {
      return {
        language: lang,
        task,
        slots,
        missingField: 'time',
        replyText: askCabOrTaskQuestion('time', lang),
        needsConfirmation: false,
      };
    }
  }

  if (task === 'order_items' && (!Array.isArray(slots.items) || slots.items.length === 0)) {
    return {
      language: lang,
      task,
      slots,
      missingField: 'items',
      replyText: askCabOrTaskQuestion('items', lang),
      needsConfirmation: false,
    };
  }

  return {
    language: lang,
    task,
    slots,
    missingField: null,
    replyText: formatReadbackReply(task, slots, lang, context),
    needsConfirmation: true,
  };
}

function applyCorrection(
  task: ActiveTaskId,
  existingSlots: Record<string, any>,
  transcript: string,
  contacts: FallbackContact[],
  favourites: FallbackFavourite[],
  userHome?: string
): Record<string, any> | null {
  if (task === 'book_cab') {
    const route = extractCabLocations(transcript, userHome);
    const ac = detectAcPreference(transcript);
    const provider = detectCabProvider(transcript);
    if (!route.pickup && !route.drop && ac === undefined && !provider) return null;
    const nextPickup = route.pickup ?? existingSlots.pickup;
    const nextDrop = route.drop ?? existingSlots.drop;
    const nextAc = ac !== undefined ? ac : Boolean(existingSlots.ac);
    const nextProvider = provider ?? existingSlots.provider;
    const providerOptions = buildCabProviderQuotes(nextDrop, nextAc);
    const fareEstimate = resolveCabProviderFare(nextProvider, nextDrop, nextAc);
    return {
      ...existingSlots,
      pickup: nextPickup,
      drop: nextDrop,
      ac: nextAc,
      provider: nextProvider,
      providerOptions,
      fareEstimate,
    };
  }

  if (task === 'call_contact') {
    const matched = matchContact(transcript, contacts);
    if (!matched) return null;
    return {
      contactName: matched.name,
      relation: matched.relation,
      phoneMask: matched.phoneMask || maskPhone(matched.phone),
    };
  }

  if (task === 'set_reminder') {
    const medicine = detectMedicine(transcript);
    const time = detectTime(transcript);
    if (!medicine && !time) return null;
    return {
      ...existingSlots,
      medicine: medicine ?? existingSlots.medicine,
      time: time ?? existingSlots.time,
      repeat: existingSlots.repeat || 'daily',
    };
  }

  if (task === 'order_items') {
    const matched = matchFavourites(transcript, favourites);
    if (matched.length === 0) return null;
    return {
      items: matched.map((m) => m.label),
      totalEstimate: matched.reduce((sum, m) => sum + (m.price ?? 200), 0),
    };
  }

  return null;
}

function fillMissingField(
  task: ActiveTaskId,
  existingSlots: Record<string, any>,
  missingField: string,
  transcript: string,
  contacts: FallbackContact[],
  favourites: FallbackFavourite[],
  userHome?: string
): Record<string, any> {
  if (task === 'book_cab') {
    const nextSlots = { ...existingSlots };
    const route = extractCabLocations(transcript, userHome);
    const ac = detectAcPreference(transcript);

    if (missingField === 'pickup') {
      const candidate =
        route.pickup ??
        normalizeCabLocation(transcript.replace(/^(?:from|at|pickup)\s+/i, ''), userHome);
      if (candidate) {
        nextSlots.pickup = candidate;
      }
      if (!nextSlots.drop && route.drop) {
        nextSlots.drop = route.drop;
        const base = route.baseFare ?? 180;
        nextSlots.fareEstimate = typeof nextSlots.ac === 'boolean' && nextSlots.ac ? base + 40 : base;
      }
    }

    if (missingField === 'drop') {
      const dest = detectDestination(transcript);
      if (dest) {
        nextSlots.drop = dest.name;
        nextSlots.fareEstimate =
          typeof nextSlots.ac === 'boolean' ? (nextSlots.ac ? dest.baseFare + 40 : dest.baseFare) : dest.baseFare;
      } else if (route.drop) {
        nextSlots.drop = route.drop;
        const base = route.baseFare ?? 180;
        nextSlots.fareEstimate = typeof nextSlots.ac === 'boolean' && nextSlots.ac ? base + 40 : base;
      } else {
        const directDrop = normalizeCabLocation(
          transcript.replace(/^(?:to|drop(?:\s+at)?)\s+/i, ''),
          userHome
        );
        if (directDrop) {
          nextSlots.drop = directDrop;
          nextSlots.fareEstimate = typeof nextSlots.ac === 'boolean' && nextSlots.ac ? 220 : 180;
        }
      }
    }

    if (ac !== undefined) {
      nextSlots.ac = ac;
    }

    const provider = detectCabProvider(transcript);
    if (provider) {
      nextSlots.provider = provider;
    }

    if (typeof nextSlots.ac === 'boolean') {
      nextSlots.providerOptions = buildCabProviderQuotes(nextSlots.drop, nextSlots.ac);
    }

    const resolvedFare = resolveCabProviderFare(
      nextSlots.provider,
      nextSlots.drop,
      Boolean(nextSlots.ac)
    );
    if (nextSlots.drop || nextSlots.provider) {
      nextSlots.fareEstimate = resolvedFare;
    }

    return nextSlots;
  }

  if (task === 'call_contact' && missingField === 'contactName') {
    const matched = matchContact(transcript, contacts);
    if (matched) {
      return {
        ...existingSlots,
        contactName: matched.name,
        relation: matched.relation,
        phoneMask: matched.phoneMask || maskPhone(matched.phone),
      };
    }
    const cleaned = transcript.trim();
    if (cleaned.length >= 2) {
      return {
        ...existingSlots,
        contactName: cleaned,
        relation: 'Family',
        phoneMask: '+91 ••••• •••00',
      };
    }
    return existingSlots;
  }

  if (task === 'set_reminder') {
    const nextSlots: Record<string, any> = { ...existingSlots, repeat: existingSlots.repeat || 'daily' };
    const med = detectMedicine(transcript);
    const time = detectTime(transcript);
    if (missingField === 'medicine') {
      const cleaned = transcript.trim();
      nextSlots.medicine = med ?? (cleaned || undefined);
    }
    if (missingField === 'time') {
      const cleaned = transcript.trim();
      nextSlots.time = time ?? (cleaned || undefined);
    } else if (time && !nextSlots.time) {
      nextSlots.time = time;
    }
    return nextSlots;
  }

  if (task === 'order_items' && missingField === 'items') {
    const matched = matchFavourites(transcript, favourites);
    if (matched.length > 0) {
      return {
        ...existingSlots,
        items: matched.map((m) => m.label),
        totalEstimate: matched.reduce((sum, m) => sum + (m.price ?? 200), 0),
      };
    }
    return existingSlots;
  }

  return existingSlots;
}

export function keywordFallback(
  transcript: string,
  language: 'hi' | 'en' = 'en',
  context: FallbackContext = {}
): LlmUnderstandOutput {
  const text = transcript.toLowerCase();
  const lang = detectLanguage(transcript, language);
  const contacts =
    context.contacts && context.contacts.length > 0 ? context.contacts : DEFAULT_CONTACTS;
  const favourites =
    context.favourites && context.favourites.length > 0 ? context.favourites : DEFAULT_FAVOURITES;

  // Multi-turn branch 1: In confirmation phase (yes / edit / no / unclear)
  if (context.multiTurn?.inConfirmationPhase && context.multiTurn.existingTask) {
    const activeTask = context.multiTurn.existingTask;
    const activeSlots = context.multiTurn.existingSlots || {};

    if (isExplicitYes(transcript) && !isExplicitNo(transcript)) {
      return {
        language: lang,
        task: activeTask,
        slots: activeSlots,
        missingField: null,
        replyText: lang === 'hi' ? 'Ho gaya!' : 'Done!',
        needsConfirmation: false,
      };
    }

    const correctedSlots = applyCorrection(
      activeTask,
      activeSlots,
      transcript,
      contacts,
      favourites,
      context.userHome
    );
    if (correctedSlots) {
      return {
        language: lang,
        task: activeTask,
        slots: correctedSlots,
        missingField: null,
        replyText: formatReadbackReply(activeTask, correctedSlots, lang, context),
        needsConfirmation: true,
      };
    }

    if (isExplicitNo(transcript)) {
      return {
        language: lang,
        task: 'unknown',
        slots: {},
        missingField: null,
        replyText: lang === 'hi' ? 'Theek hai, radd kar diya gaya.' : 'Okay, cancelled.',
        needsConfirmation: false,
      };
    }

    // Unclear speech during confirmation MUST preserve active confirmation state (never auto-confirm!)
    return {
      language: lang,
      task: activeTask,
      slots: activeSlots,
      missingField: null,
      replyText:
        lang === 'hi'
          ? 'Samajh nahi aaya. Confirm karne ke liye Haan ya radd karne ke liye Na bolein.'
          : "I didn't catch that. Please say yes to confirm or no to cancel.",
      needsConfirmation: true,
    };
  }

  // Multi-turn branch 2: Filling a pending missingField
  if (context.multiTurn?.existingTask && context.multiTurn.missingField) {
    const activeTask = context.multiTurn.existingTask;
    const activeSlots = context.multiTurn.existingSlots || {};
    const field = context.multiTurn.missingField;

    // Allow "AC nahi" / "non-AC" to answer AC question instead of cancelling
    const isNegativeAcAnswer =
      activeTask === 'book_cab' && field === 'ac' && detectAcPreference(transcript) !== undefined;

    if (!isNegativeAcAnswer && isExplicitNo(transcript)) {
      return {
        language: lang,
        task: 'unknown',
        slots: {},
        missingField: null,
        replyText: lang === 'hi' ? 'Theek hai, radd kar diya gaya.' : 'Okay, cancelled.',
        needsConfirmation: false,
      };
    }

    const merged = fillMissingField(
      activeTask,
      activeSlots,
      field,
      transcript,
      contacts,
      favourites,
      context.userHome
    );
    return finalizeTaskState(activeTask, merged, lang, context);
  }

  // 1. SOS Emergency
  if (
    text.includes('sos') ||
    text.includes('emergency') ||
    text.includes('help') ||
    text.includes('fallen') ||
    text.includes('fall') ||
    text.includes('bachao') ||
    text.includes('alert') ||
    text.includes('मदद') ||
    text.includes('बचाओ')
  ) {
    const emergencyNames = contacts.filter((c) => c.isEmergency).map((c) => c.name);
    const contactsNotified =
      emergencyNames.length > 0 ? emergencyNames : ['Rahul', 'Neighbour (Dr. Sharma)'];

    return {
      language: lang,
      task: 'send_sos',
      slots: {
        locationLabel: context.userHome || 'Green Park, New Delhi',
        contactsNotified,
      },
      missingField: null,
      replyText: formatReadbackReply('send_sos', {}, lang, context),
      needsConfirmation: true,
    };
  }

  // 2. Book Cab
  if (
    text.includes('cab') ||
    text.includes('taxi') ||
    text.includes('gari') ||
    text.includes('ride') ||
    text.includes('ola') ||
    text.includes('uber') ||
    text.includes('rapido') ||
    text.includes('blusmart') ||
    text.includes('indrive') ||
    text.includes('टैक्सी') ||
    text.includes('गाड़ी') ||
    text.includes('कैब')
  ) {
    const route = extractCabLocations(transcript, context.userHome);
    const ac = detectAcPreference(transcript);
    const provider = detectCabProvider(transcript);
    const cabSlots: Record<string, any> = {};
    if (route.pickup) {
      cabSlots.pickup = route.pickup;
    }
    if (route.drop) {
      cabSlots.drop = route.drop;
    }
    if (ac !== undefined) {
      cabSlots.ac = ac;
      cabSlots.providerOptions = buildCabProviderQuotes(cabSlots.drop, ac);
    }
    if (provider) {
      cabSlots.provider = provider;
    }
    if (cabSlots.drop || cabSlots.provider) {
      cabSlots.fareEstimate = resolveCabProviderFare(
        cabSlots.provider,
        cabSlots.drop,
        Boolean(cabSlots.ac)
      );
    }
    return finalizeTaskState('book_cab', cabSlots, lang, context);
  }

  // 3. Pay Bill
  if (
    text.includes('bill') ||
    text.includes('bbps') ||
    text.includes('current') ||
    text.includes('bijli') ||
    text.includes('electric') ||
    text.includes('बिजली')
  ) {
    const slots = {
      provider: 'State Electricity Board (BBPS)',
      consumerId: context.userConsumerId || 'EB-700019',
      amount: 1420,
    };
    return finalizeTaskState('pay_bill', slots, lang, context);
  }

  // 4. Set Reminder
  if (
    text.includes('reminder') ||
    text.includes('remind') ||
    text.includes('medicine') ||
    text.includes('tablet') ||
    text.includes('dawai') ||
    text.includes('दवाई') ||
    text.includes('याद')
  ) {
    const medicine = detectMedicine(transcript);
    const time = detectTime(transcript);
    const reminderSlots: Record<string, any> = { repeat: 'daily' };
    if (medicine) reminderSlots.medicine = medicine;
    if (time) reminderSlots.time = time;
    return finalizeTaskState('set_reminder', reminderSlots, lang, context);
  }

  // 5. Call Contact
  if (
    text.includes('call') ||
    text.includes('phone') ||
    text.includes('ring') ||
    text.includes('कॉल') ||
    text.includes('फोन')
  ) {
    const matched = matchContact(transcript, contacts);
    const callSlots: Record<string, any> = matched
      ? {
          contactName: matched.name,
          relation: matched.relation,
          phoneMask: matched.phoneMask || maskPhone(matched.phone),
        }
      : {};
    return finalizeTaskState('call_contact', callSlots, lang, context);
  }

  // 6. Order Items
  if (
    text.includes('order') ||
    text.includes('reorder') ||
    text.includes('buy') ||
    text.includes('खरीद') ||
    text.includes('ऑर्डर')
  ) {
    const matched = matchFavourites(transcript, favourites);
    const orderSlots: Record<string, any> =
      matched.length > 0
        ? {
            items: matched.map((m) => m.label),
            totalEstimate: matched.reduce((sum, m) => sum + (m.price ?? 200), 0),
          }
        : {};
    return finalizeTaskState('order_items', orderSlots, lang, context);
  }

  // Greeting / affirmative without an active task -> ask which service the user wants
  if (
    !context.multiTurn?.inConfirmationPhase &&
    !context.multiTurn?.existingTask &&
    (isExplicitYes(transcript) ||
      /\b(hello|hi|hey|namaskar|namaste|sahayak|service|services|help)\b/i.test(text) ||
      text.includes('नमस्ते') ||
      text.includes('नमस्कार'))
  ) {
    const serviceMenuReply =
      lang === 'hi'
        ? 'Aap kaunsi seva chahte hain? Batayein — cab book, bijli bill bharna, parivar ko call, dawai ka reminder, saman order, ya emergency alert?'
        : 'Which service would you like? You can ask me to book a cab, pay your electricity bill, call family, set a medicine reminder, reorder essentials, or send an emergency alert.';

    return {
      language: lang,
      task: 'unknown',
      slots: {},
      missingField: null,
      replyText: serviceMenuReply,
      needsConfirmation: false,
    };
  }

  // Unknown fallback
  const unknownReply =
    lang === 'hi'
      ? 'Main samajh nahi paya. Aap cab, bill, reminder ya emergency SOS keh sakte hain.'
      : "I didn't quite catch that. You can ask to book a cab, pay a bill, set a reminder, or call for help.";

  return {
    language: lang,
    task: 'unknown',
    slots: {},
    missingField: null,
    replyText: unknownReply,
    needsConfirmation: false,
  };
}
