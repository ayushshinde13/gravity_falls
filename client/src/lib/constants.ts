import type { SavedContact, SavedEssential } from '../types/intent';

export const WAKE_WORDS = ['sahayak', 'sahay', 'সহায়ক', 'সাহায্য', 'सहायक'];

export const SILENCE_TIMEOUT_MS = 6000;
export const LOW_CONFIDENCE_THRESHOLD = 0.65;
export const MAX_VOICE_FAILURES = 3;
export const FIXED_DEMO_USER_ID = 'demo_user_kolkata';

export const DEMO_CONTACTS: SavedContact[] = [
  {
    id: 'c1',
    name: 'Riya',
    relation: 'Daughter',
    phoneMask: '+91 98300 •••21',
    aliases: ['riya', 'riyah', 'রিয়া', 'रिया', 'daughter', 'meye', 'beti'],
    isEmergency: true,
  },
  {
    id: 'c2',
    name: 'Rahul',
    relation: 'Son',
    phoneMask: '+91 98310 •••45',
    aliases: ['rahul', 'chele', 'beta', 'son', 'রাহুল', 'राहुल'],
    isEmergency: true,
  },
  {
    id: 'c3',
    name: 'Dr. Sen',
    relation: 'Neighbour & Family Doctor',
    phoneMask: '+91 98301 •••65',
    aliases: ['dr sen', 'doctor sen', 'sen', 'daktar', 'doctor', 'neighbour', 'ডাক্তার', 'डॉक्टर'],
    isEmergency: true,
  },
  {
    id: 'c4',
    name: 'Ananya',
    relation: 'Niece',
    phoneMask: '+91 98304 •••23',
    aliases: ['ananya', 'অনন্যা', 'अनन्या'],
    isEmergency: false,
  },
];

export const DEMO_ESSENTIALS: SavedEssential[] = [
  {
    id: 'e1',
    label: 'BP & Sugar Medicines (30-day strip)',
    price: 540,
    aliases: ['bp', 'sugar', 'medicine', 'medicines', 'oshudh', 'dawai', 'tablet', 'ওষুধ', 'दवाई', 'metformin'],
  },
  {
    id: 'e2',
    label: 'Milk, Bread & Darjeeling Tea',
    price: 210,
    aliases: ['milk', 'bread', 'tea', 'groceries', 'dudh', 'cha', 'রুটি', 'দুধ', 'चाय'],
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
    aliases: ['eye', 'drops', 'inhaler', 'chokh'],
  },
];

export const DEMO_CESC_BILL = {
  provider: 'CESC Limited (Kolkata)',
  consumerId: 'CESC-700019',
  amount: 1420,
  dueDate: '15th of this month',
};

export interface DestinationPreset {
  name: string;
  aliases: string[];
  baseFare: number;
}

export const KOLKATA_DESTINATIONS: DestinationPreset[] = [
  {
    name: 'Station',
    aliases: ['station', 'howrah station', 'howrah', 'হাওড়া', 'স্টেশন', 'स्टेशन', 'हावड़ा'],
    baseFare: 180,
  },
  {
    name: 'Sealdah Station',
    aliases: ['sealdah', 'শিয়ালদহ', 'सियालदह'],
    baseFare: 140,
  },
  {
    name: 'Kolkata Airport',
    aliases: ['airport', 'dum dum', 'dumdum', 'এয়ারপোর্ট', 'एयरपोर्ट'],
    baseFare: 420,
  },
  {
    name: 'Park Street',
    aliases: ['park street', 'পার্ক স্ট্রিট', 'पार्क स्ट्रीट'],
    baseFare: 130,
  },
  {
    name: 'Salt Lake',
    aliases: ['salt lake', 'bidhannagar', 'সল্ট লেক', 'सॉल्ट लेक'],
    baseFare: 220,
  },
  {
    name: 'Apollo Hospital',
    aliases: ['hospital', 'apollo', 'amri', 'হাসপাতাল', 'अस्पताल'],
    baseFare: 210,
  },
  {
    name: 'Kalighat Temple',
    aliases: ['kalighat', 'temple', 'কালীঘাট', 'कालीघाट'],
    baseFare: 110,
  },
  {
    name: 'Gariahat Market',
    aliases: ['gariahat', 'market', 'bazar', 'গড়িয়াহাট', 'गरियाहाट'],
    baseFare: 95,
  },
];
