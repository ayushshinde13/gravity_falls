import type { CabProviderOption, SavedContact, SavedEssential } from '../types/intent';

export const WAKE_WORDS = ['sahayak', 'sahay', 'सहायक'];

export const SILENCE_TIMEOUT_MS = 6000;
export const LOW_CONFIDENCE_THRESHOLD = 0.65;
export const MAX_VOICE_FAILURES = 3;
export const FIXED_DEMO_USER_ID = 'demo_user_india';

export const DEMO_CONTACTS: SavedContact[] = [
  {
    id: 'c1',
    name: 'Riya',
    relation: 'Daughter',
    phoneMask: '+91 98100 •••21',
    aliases: ['riya', 'riyah', 'रिया', 'daughter', 'beti', 'बेटी'],
    isEmergency: true,
  },
  {
    id: 'c2',
    name: 'Rahul',
    relation: 'Son',
    phoneMask: '+91 98110 •••45',
    aliases: ['rahul', 'beta', 'son', 'बेटा', 'राहुल'],
    isEmergency: true,
  },
  {
    id: 'c3',
    name: 'Dr. Sharma',
    relation: 'Neighbour & Family Doctor',
    phoneMask: '+91 98101 •••65',
    aliases: ['dr sharma', 'doctor sharma', 'sharma', 'doctor', 'neighbour', 'डॉक्टर'],
    isEmergency: true,
  },
  {
    id: 'c4',
    name: 'Ananya',
    relation: 'Niece',
    phoneMask: '+91 98104 •••23',
    aliases: ['ananya', 'अनन्या'],
    isEmergency: false,
  },
];

export const DEMO_ESSENTIALS: SavedEssential[] = [
  {
    id: 'e1',
    label: 'BP & Sugar Medicines (30-day strip)',
    price: 540,
    aliases: ['bp', 'sugar', 'medicine', 'medicines', 'dawai', 'tablet', 'दवाई', 'metformin'],
  },
  {
    id: 'e2',
    label: 'Milk, Bread & Masala Chai',
    price: 210,
    aliases: ['milk', 'bread', 'tea', 'chai', 'groceries', 'dudh', 'doodh', 'चाय', 'दूध'],
  },
  {
    id: 'e3',
    label: 'Adult Care Pack & Wipes',
    price: 490,
    aliases: ['care', 'wipes', 'diaper', 'diapers', 'hygiene'],
  },
  {
    id: 'e4',
    label: 'Eye Drops & Inhaler',
    price: 320,
    aliases: ['eye', 'drops', 'inhaler'],
  },
];

export const DEMO_ELECTRICITY_BILL = {
  provider: 'State Electricity Board (BBPS)',
  consumerId: 'EB-700019',
  amount: 1420,
  dueDate: '15th of this month',
};

export interface DestinationPreset {
  name: string;
  aliases: string[];
  baseFare: number;
}

export const INDIA_DESTINATIONS: DestinationPreset[] = [
  {
    name: 'Railway Station',
    aliases: ['station', 'railway station', 'train station', 'स्टेशन', 'रेलवे स्टेशन'],
    baseFare: 180,
  },
  {
    name: 'Metro Station',
    aliases: ['metro', 'metro station', 'bus stand', 'isbt', 'मेट्रो', 'बस स्टैंड'],
    baseFare: 120,
  },
  {
    name: 'Airport',
    aliases: ['airport', 'international airport', 'domestic airport', 'एयरपोर्ट', 'हवाई अड्डा'],
    baseFare: 420,
  },
  {
    name: 'City Hospital',
    aliases: ['hospital', 'city hospital', 'aiims', 'apollo', 'max hospital', 'अस्पताल'],
    baseFare: 210,
  },
  {
    name: 'Temple / Mandir',
    aliases: ['temple', 'mandir', 'gurudwara', 'church', 'मंदिर'],
    baseFare: 110,
  },
  {
    name: 'Local Market',
    aliases: ['market', 'bazar', 'bazaar', 'mandi', 'मार्केट', 'बाज़ार', 'बाजार'],
    baseFare: 95,
  },
  {
    name: 'Bank / Post Office',
    aliases: ['bank', 'post office', 'बैंक', 'डाकघर'],
    baseFare: 100,
  },
  {
    name: 'Shopping Mall',
    aliases: ['mall', 'city center', 'shopping mall', 'मॉल'],
    baseFare: 150,
  },
];

export interface CabProviderConfig {
  name: string;
  aliases: string[];
  priceOffset: number;
  etaMinutes: number;
}

export const CAB_PROVIDERS: CabProviderConfig[] = [
  { name: 'Ola', aliases: ['ola', 'ओला'], priceOffset: 0, etaMinutes: 4 },
  { name: 'Uber', aliases: ['uber', 'उबर', 'ऊबर'], priceOffset: 20, etaMinutes: 5 },
  { name: 'Rapido', aliases: ['rapido', 'रैपिडो'], priceOffset: -30, etaMinutes: 3 },
  { name: 'BluSmart', aliases: ['blusmart', 'blu smart', 'ब्लूस्मार्ट'], priceOffset: 40, etaMinutes: 6 },
  { name: 'inDrive', aliases: ['indrive', 'in drive', 'इन्ड्राइव'], priceOffset: -15, etaMinutes: 5 },
];

export function getCabRouteBaseFare(drop?: string): number {
  if (!drop) return 180;
  const lower = drop.toLowerCase();
  const found = INDIA_DESTINATIONS.find(
    (d) => d.name.toLowerCase() === lower || d.aliases.some((a) => lower.includes(a.toLowerCase()))
  );
  return found?.baseFare ?? 180;
}

export function buildCabProviderQuotes(drop: string | undefined, ac: boolean): CabProviderOption[] {
  const routeFare = getCabRouteBaseFare(drop) + (ac ? 40 : 0);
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
  return match?.fare ?? getCabRouteBaseFare(drop) + (ac ? 40 : 0);
}
