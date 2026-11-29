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
  'जी',
  'हाँ',
  'हां',
  'जीहाँ',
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
  'thak',
  'stop',
  'ruko',
  'thamo',
  'না',
  'নাহ',
  'নয়',
  'থাক',
  'বাতিল',
  'রদ্দ',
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
    phone: '+91 98310 12345',
    phoneMask: '+91 98310 •••45',
    aliases: ['rahul', 'chele', 'beta', 'son', 'রাহুল', 'राहुल'],
    isEmergency: true,
  },
  {
    name: 'Riya',
    relation: 'Daughter',
    phone: '+91 98300 54321',
    phoneMask: '+91 98300 •••21',
    aliases: ['riya', 'riyah', 'meye', 'beti', 'daughter', 'রিয়া', 'रिया'],
    isEmergency: true,
  },
  {
    name: 'Dr. Sen',
    relation: 'Neighbour & Family Doctor',
    phone: '+91 98301 98765',
    phoneMask: '+91 98301 •••65',
    aliases: ['dr sen', 'sen', 'doctor', 'daktar', 'neighbour', 'ডাক্তার', 'डॉक्टर'],
    isEmergency: true,
  },
  {
    name: 'Ananya',
    relation: 'Niece',
    phone: '+91 98304 11223',
    phoneMask: '+91 98304 •••23',
    aliases: ['ananya', 'অনন্যা', 'अनन्या'],
    isEmergency: false,
  },
];

const DEFAULT_FAVOURITES: FallbackFavourite[] = [
  {
    label: 'BP & Sugar Medicines (Metformin & Amlodipine)',
    price: 540,
    aliases: ['bp', 'sugar', 'medicine', 'medicines', 'oshudh', 'dawai', 'metformin', 'amlodipine', 'ওষুধ', 'दवाई'],
  },
  {
    label: 'Milk, Brown Bread & Darjeeling Tea',
    price: 210,
    aliases: ['milk', 'bread', 'tea', 'groceries', 'dudh', 'cha', 'chai', 'দুধ', 'চা', 'রুটি', 'चाय', 'दूध'],
  },
  {
    label: 'Adult Care Pack & Sanitizer Wipes',
    price: 490,
    aliases: ['care', 'wipes', 'diaper', 'diapers', 'hygiene', 'sanitizer'],
  },
  {
    label: 'Eye Drops & Asthma Inhaler',
    price: 320,
    aliases: ['eye', 'drops', 'inhaler', 'chokh', 'asthma'],
  },
];

const KOLKATA_DESTINATIONS = [
  { name: 'Howrah Station', baseFare: 180, aliases: ['howrah', 'station', 'হাওড়া', 'স্টেশন', 'हावड़ा'] },
  { name: 'Sealdah Station', baseFare: 140, aliases: ['sealdah', 'শিয়ালদহ', 'सियालदह'] },
  { name: 'Kolkata Airport', baseFare: 420, aliases: ['airport', 'dumdum', 'dum dum', 'এয়ারপোর্ট', 'एयरपोर्ट'] },
  { name: 'Park Street', baseFare: 130, aliases: ['park street', 'পার্ক', 'पार्क स्ट्रीट'] },
  { name: 'Apollo Hospital', baseFare: 210, aliases: ['apollo', 'amri', 'hospital', 'হাসপাতাল', 'अस्पताल'] },
  { name: 'Salt Lake', baseFare: 220, aliases: ['salt lake', 'sector v', 'সল্ট লেক', 'सॉल्ट लेक'] },
  { name: 'Kalighat Temple', baseFare: 90, aliases: ['kalighat', 'temple', 'কালীঘাট', 'कालीघाट'] },
  { name: 'Gariahat Market', baseFare: 70, aliases: ['gariahat', 'market', 'গড়িয়াহাট', 'মার্কেট'] },
];

function detectLanguage(transcript: string, fallback: 'bn' | 'hi' | 'en'): 'bn' | 'hi' | 'en' {
  const text = transcript.toLowerCase();
  if (
    /[\u0980-\u09FF]/.test(transcript) ||
    /\b(ami|bari|jabo|korbo|hochhe|ekta|dorkar|lagbe|oshudh|sokal|shokal|mone|khete|korun|kothay|protidin|tay)\b/i.test(
      text
    )
  ) {
    return 'bn';
  }
  if (
    /[\u0900-\u097F]/.test(transcript) ||
    /\b(mujhe|kripya|bhejo|chahiye|karna|dawai|parivar|kahan|kitne|baje|bijli|mera|meri|aap|karo)\b/i.test(
      text
    )
  ) {
    return 'hi';
  }
  return fallback;
}

function detectDestination(text: string): { name: string; baseFare: number } | null {
  const lower = text.toLowerCase();
  for (const dest of KOLKATA_DESTINATIONS) {
    if (dest.aliases.some((a) => lower.includes(a))) {
      return { name: dest.name, baseFare: dest.baseFare };
    }
  }
  return null;
}

function detectAcPreference(text: string): boolean | undefined {
  const lower = text.toLowerCase();
  if (
    lower.includes('non-ac') ||
    lower.includes('non ac') ||
    lower.includes('without ac') ||
    lower.includes('ac lagbe na') ||
    lower.includes('ac nai') ||
    lower.includes('ac nahi') ||
    lower.includes('এসি লাগবে না') ||
    lower.includes('নন-এসি') ||
    lower.includes('নন এসি') ||
    lower.includes('एसी नहीं') ||
    lower.includes('नॉन एसी') ||
    lower.includes('नॉन-एसी')
  ) {
    return false;
  }
  if (/\bac\b/i.test(lower) || lower.includes('এসি') || lower.includes('एसी')) {
    return true;
  }
  return undefined;
}

function detectMedicine(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('bp') || lower.includes('pressure') || lower.includes('amlodipine') || lower.includes('প্রেসার') || lower.includes('बीपी')) {
    return 'BP Tablet (Amlodipine)';
  }
  if (lower.includes('sugar') || lower.includes('metformin') || lower.includes('diabetes') || lower.includes('insulin') || lower.includes('সুগার') || lower.includes('শুगर')) {
    return 'Sugar Tablet (Metformin)';
  }
  if (lower.includes('vitamin') || lower.includes('ভিটামিন') || lower.includes('विटामिन')) {
    return 'Vitamin D';
  }
  return undefined;
}

function detectTime(text: string): string | undefined {
  const timeMatch = text.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm|tay|ta|baje|টা|বাজে|बजे))/i);
  if (timeMatch) return timeMatch[1].trim();
  const lower = text.toLowerCase();
  if (lower.includes('shokal') || lower.includes('sokal') || lower.includes('morning') || lower.includes('সকাল') || lower.includes('सुबह')) {
    return '8:00 AM';
  }
  if (lower.includes('raat') || lower.includes('night') || lower.includes('রাত') || lower.includes('रात')) {
    return '9:00 PM';
  }
  if (lower.includes('evening') || lower.includes('sandhya') || lower.includes('shaam') || lower.includes('সন্ধ্যা') || lower.includes('शाम')) {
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

function askQuestion(missingField: string, lang: 'bn' | 'hi' | 'en'): string {
  const map: Record<string, Record<'bn' | 'hi' | 'en', string>> = {
    drop: {
      bn: 'Apni kothay jaben?',
      hi: 'Aap kahan jana chahte hain?',
      en: 'Where would you like to go?',
    },
    ac: {
      bn: 'AC cab neben na non-AC cab?',
      hi: 'AC cab chahiye ya non-AC cab?',
      en: 'Would you like an AC cab or a Non-AC cab?',
    },
    contactName: {
      bn: 'Poribarer kake phone korbo?',
      hi: 'Parivar mein kise phone lagaaun?',
      en: 'Who would you like me to call?',
    },
    medicine: {
      bn: 'Kon oshudher kotha mone koriye debo?',
      hi: 'Kis dawai ka reminder lagaaun?',
      en: 'Which medicine should I remind you about?',
    },
    time: {
      bn: 'Kotar somoy reminder debo?',
      hi: 'Kitne baje ka reminder set karoon?',
      en: 'At what time should I set the reminder?',
    },
    items: {
      bn: 'Saved talika theke kon jinish order korbo?',
      hi: 'Saved list se kaun-sa saman order karoon?',
      en: 'Which saved essentials would you like to order?',
    },
  };
  return map[missingField]?.[lang] ?? map[missingField]?.en ?? 'Please share one more detail.';
}

function formatReadbackReply(
  task: ActiveTaskId,
  slots: Record<string, any>,
  lang: 'bn' | 'hi' | 'en',
  context: FallbackContext
): string {
  switch (task) {
    case 'book_cab': {
      const pickup = slots.pickup || context.userHome || 'Home';
      const drop = slots.drop || 'Station';
      const acStr = slots.ac ? 'AC' : 'Non-AC';
      const finalFare = slots.fareEstimate ?? 180;
      if (lang === 'bn') {
        return `${pickup} theke ${drop}, ${acStr} cab, bhara proy ₹${finalFare}. Ami ki book kore debo?`;
      }
      if (lang === 'hi') {
        return `${pickup} se ${drop}, ${acStr} cab, kiraya lagbhag ₹${finalFare}. Kya main book kar doon?`;
      }
      return `Cab from ${pickup} to ${drop} (${acStr}), estimated fare ₹${finalFare}. Should I book it?`;
    }
    case 'pay_bill': {
      const amount = slots.amount ?? 1420;
      const consumerId = slots.consumerId || context.userConsumerId || 'CESC-700019';
      if (lang === 'bn') {
        return `Apnar CESC bill-er poriman ₹${amount}. Consumer ID ${consumerId}. Ami ki eita pay kore debo?`;
      }
      if (lang === 'hi') {
        return `Aapka CESC bill ₹${amount} hai. Consumer ID ${consumerId}. Kya main bhugtan kar doon?`;
      }
      return `Your CESC electricity bill is ₹${amount} for consumer ${consumerId}. Should I pay it now?`;
    }
    case 'set_reminder': {
      const medicine = slots.medicine || 'Medicine';
      const time = slots.time || '8:00 AM';
      if (lang === 'bn') {
        return `Protidin ${time}-e ${medicine} khawar reminder set korbo?`;
      }
      if (lang === 'hi') {
        return `Har roz ${time} baje ${medicine} lene ka reminder set karein?`;
      }
      return `Set a daily reminder for ${medicine} at ${time}?`;
    }
    case 'call_contact': {
      const contactName = slots.contactName || 'Contact';
      const relation = slots.relation || 'Family';
      if (lang === 'bn') {
        return `${contactName}-ke (${relation}) ekhon phone korbo?`;
      }
      if (lang === 'hi') {
        return `${contactName} (${relation}) ko abhi call milayein?`;
      }
      return `Call ${contactName} (${relation}) now?`;
    }
    case 'order_items': {
      const items = Array.isArray(slots.items) ? slots.items.join(', ') : '';
      const total = slots.totalEstimate ?? 0;
      if (lang === 'bn') {
        return `Apnar dorkari jinish (${items}), mot bhara ₹${total}. Ami ki order kore debo?`;
      }
      if (lang === 'hi') {
        return `Aapki zaroori cheezein (${items}), kul ₹${total}. Kya main order kar doon?`;
      }
      return `Order ${items} for approximately ₹${total}. Shall I place this order?`;
    }
    case 'send_sos': {
      if (lang === 'bn') return 'Rahul aar apnar protibeshi-ke ekhon-i sahajyo alert pathabo? Haan bolun.';
      if (lang === 'hi') return 'Rahul aur aapke paradosi ko abhi emergency alert bhejein? Haan bolein.';
      return 'Send help alert to Rahul and your neighbour now? Say yes.';
    }
  }
}

function finalizeTaskState(
  task: ActiveTaskId,
  slots: Record<string, any>,
  lang: 'bn' | 'hi' | 'en',
  context: FallbackContext
): LlmUnderstandOutput {
  if (task === 'book_cab') {
    if (!slots.drop) {
      return {
        language: lang,
        task,
        slots,
        missingField: 'drop',
        replyText: askQuestion('drop', lang),
        needsConfirmation: false,
      };
    }
    if (typeof slots.ac !== 'boolean') {
      return {
        language: lang,
        task,
        slots,
        missingField: 'ac',
        replyText: askQuestion('ac', lang),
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
      replyText: askQuestion('contactName', lang),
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
        replyText: askQuestion('medicine', lang),
        needsConfirmation: false,
      };
    }
    if (!slots.time) {
      return {
        language: lang,
        task,
        slots,
        missingField: 'time',
        replyText: askQuestion('time', lang),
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
      replyText: askQuestion('items', lang),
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
  favourites: FallbackFavourite[]
): Record<string, any> | null {
  if (task === 'book_cab') {
    const dest = detectDestination(transcript);
    const ac = detectAcPreference(transcript);
    if (!dest && ac === undefined) return null;
    const nextDrop = dest?.name ?? existingSlots.drop;
    const nextAc = ac !== undefined ? ac : existingSlots.ac;
    const baseFare =
      dest?.baseFare ??
      KOLKATA_DESTINATIONS.find((d) => d.name === nextDrop)?.baseFare ??
      180;
    return {
      ...existingSlots,
      drop: nextDrop,
      ac: nextAc,
      fareEstimate: nextAc ? baseFare + 40 : baseFare,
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
  favourites: FallbackFavourite[]
): Record<string, any> {
  if (task === 'book_cab') {
    const nextSlots = { ...existingSlots };
    const dest = detectDestination(transcript);
    const ac = detectAcPreference(transcript);
    if (missingField === 'drop') {
      const cleaned = transcript.trim();
      const isGenericCabWord = /^(cab|taxi|gari|ride)$/i.test(cleaned);
      if (dest) {
        nextSlots.drop = dest.name;
        nextSlots.fareEstimate =
          typeof nextSlots.ac === 'boolean' ? (nextSlots.ac ? dest.baseFare + 40 : dest.baseFare) : dest.baseFare;
      } else if (cleaned && !isGenericCabWord) {
        nextSlots.drop = cleaned;
        nextSlots.fareEstimate = typeof nextSlots.ac === 'boolean' && nextSlots.ac ? 220 : 180;
      }
    }
    if (ac !== undefined) {
      nextSlots.ac = ac;
      const baseFare =
        dest?.baseFare ??
        KOLKATA_DESTINATIONS.find((d) => d.name === nextSlots.drop)?.baseFare ??
        180;
      nextSlots.fareEstimate = ac ? baseFare + 40 : baseFare;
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
  language: 'bn' | 'hi' | 'en' = 'en',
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
        replyText: lang === 'bn' ? 'Hoye geche!' : lang === 'hi' ? 'Ho gaya!' : 'Done!',
        needsConfirmation: false,
      };
    }

    const correctedSlots = applyCorrection(activeTask, activeSlots, transcript, contacts, favourites);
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
        replyText:
          lang === 'bn'
            ? 'Thik ache, cancel kora holo.'
            : lang === 'hi'
              ? 'Theek hai, radd kar diya gaya.'
              : 'Okay, cancelled.',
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
        lang === 'bn'
          ? 'Bujhte parini. Confirm korte Haan bolun ba batil korte Na bolun.'
          : lang === 'hi'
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

    // Allow "AC lagbe na" / "non-AC" to answer AC question instead of cancelling
    const isNegativeAcAnswer =
      activeTask === 'book_cab' && field === 'ac' && detectAcPreference(transcript) !== undefined;

    if (!isNegativeAcAnswer && isExplicitNo(transcript)) {
      return {
        language: lang,
        task: 'unknown',
        slots: {},
        missingField: null,
        replyText:
          lang === 'bn'
            ? 'Thik ache, cancel kora holo.'
            : lang === 'hi'
              ? 'Theek hai, radd kar diya gaya.'
              : 'Okay, cancelled.',
        needsConfirmation: false,
      };
    }

    const merged = fillMissingField(activeTask, activeSlots, field, transcript, contacts, favourites);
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
    text.includes('banchao') ||
    text.includes('sahajyo') ||
    text.includes('alert') ||
    text.includes('বিপদ') ||
    text.includes('বাঁচাও') ||
    text.includes('সাহায্য') ||
    text.includes('मदद') ||
    text.includes('बचाओ')
  ) {
    const emergencyNames = contacts.filter((c) => c.isEmergency).map((c) => c.name);
    const contactsNotified =
      emergencyNames.length > 0 ? emergencyNames : ['Rahul', 'Neighbour (Dr. Sen)'];

    return {
      language: lang,
      task: 'send_sos',
      slots: {
        locationLabel: context.userHome || 'Gariahat, Kolkata',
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
    text.includes('ট্যাক্সি') ||
    text.includes('গাড়ি') ||
    text.includes('ক্যাব') ||
    text.includes('टैक्सी') ||
    text.includes('गाड़ी') ||
    text.includes('कैब')
  ) {
    const dest = detectDestination(transcript);
    const ac = detectAcPreference(transcript);
    const cabSlots: Record<string, any> = {
      pickup: context.userHome || 'Home',
    };
    if (dest) {
      cabSlots.drop = dest.name;
      cabSlots.fareEstimate = ac ? dest.baseFare + 40 : dest.baseFare;
    }
    if (ac !== undefined) {
      cabSlots.ac = ac;
    }
    return finalizeTaskState('book_cab', cabSlots, lang, context);
  }

  // 3. Pay Bill (CESC)
  if (
    text.includes('bill') ||
    text.includes('cesc') ||
    text.includes('current') ||
    text.includes('bijli') ||
    text.includes('electric') ||
    text.includes('কারেন্ট') ||
    text.includes('বিল') ||
    text.includes('বিদ্যুৎ') ||
    text.includes('बिजली')
  ) {
    const slots = {
      provider: 'CESC Limited (Kolkata)',
      consumerId: context.userConsumerId || 'CESC-700019',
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
    text.includes('oshudh') ||
    text.includes('dawai') ||
    text.includes('মনে') ||
    text.includes('রিমাইন্ডার') ||
    text.includes('দাওয়াই') ||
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
    text.includes('ফোন') ||
    text.includes('কল') ||
    text.includes('ডাক্তার') ||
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
    text.includes('kinte') ||
    text.includes('kena') ||
    text.includes('খাবার') ||
    text.includes('কেনা') ||
    text.includes('অর্ডার') ||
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
      /\b(hello|hi|hey|namaskar|namaste|nomoshkar|sahayak|service|services|help)\b/i.test(text) ||
      text.includes('নমস্কার') ||
      text.includes('नमस्ते') ||
      text.includes('नमस्कार'))
  ) {
    const serviceMenuReply =
      lang === 'bn'
        ? 'Apni kon service chan? Bolun — cab book, CESC bijli bill dewa, poribar-ke phone, oshudher reminder, product order, na emergency alert?'
        : lang === 'hi'
          ? 'Aap kaunsi seva chahte hain? Batayein — cab book, CESC bijli bill bharna, parivar ko call, dawai ka reminder, saman order, ya emergency alert?'
          : 'Which service would you like? You can ask me to book a cab, pay your CESC bill, call family, set a medicine reminder, reorder essentials, or send an emergency alert.';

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
    lang === 'bn'
      ? 'Ami bujhte parini. Apni cab, bill, reminder ba emergency SOS bolte paren.'
      : lang === 'hi'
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
