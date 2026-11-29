import {
  DEMO_CESC_BILL,
  DEMO_CONTACTS,
  DEMO_ESSENTIALS,
  KOLKATA_DESTINATIONS,
  WAKE_WORDS,
} from '../constants';
import { detectMixedLanguage } from './languages';
import { fuzzyMatchContact, fuzzyMatchEssentials } from './nameMatch';
import { isExplicitNo, isExplicitYes, normalizeSpeechText } from './yesNo';
import type {
  AppLanguage,
  BillDetails,
  CabDetails,
  CallDetails,
  OrderDetails,
  ReminderDetails,
  SavedContact,
  SavedEssential,
  TaskDetails,
  TaskId,
} from '../../types/intent';

export interface NluContext {
  contacts?: SavedContact[];
  essentials?: SavedEssential[];
  homeAddress?: string;
  consumerId?: string;
}

export interface NluResult {
  language: AppLanguage;
  task: TaskId | 'unknown';
  details: TaskDetails | null;
  missingField: string | null;
  replyText: string;
  needsConfirmation: boolean;
  triggerEmergency?: boolean;
}

export function containsWakeWord(text: string): boolean {
  const lower = text.toLowerCase();
  return WAKE_WORDS.some((w) => lower.includes(w));
}

export function stripWakeWord(text: string): string {
  let cleaned = text;
  for (const word of WAKE_WORDS) {
    cleaned = cleaned.replace(new RegExp(word, 'gi'), '');
  }
  return cleaned.trim();
}

function detectDestination(text: string): { name: string; baseFare: number } | null {
  const lower = text.toLowerCase();
  for (const dest of KOLKATA_DESTINATIONS) {
    if (dest.aliases.some((a) => lower.includes(a.toLowerCase()))) {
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

function detectTime(text: string): string | undefined {
  const match = text.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm|ta|baje|টা|বাজে|बजे))/i);
  if (match) return match[1].trim();
  const lower = text.toLowerCase();
  if (lower.includes('morning') || lower.includes('shokal') || lower.includes('সকাল') || lower.includes('सुबह')) {
    return '8:00 AM';
  }
  if (lower.includes('night') || lower.includes('raat') || lower.includes('রাত') || lower.includes('रात')) {
    return '9:00 PM';
  }
  if (lower.includes('evening') || lower.includes('sandhya') || lower.includes('shaam') || lower.includes('সন্ধ্যা') || lower.includes('शाम')) {
    return '6:00 PM';
  }
  return undefined;
}

function detectMedicine(text: string): string | undefined {
  const lower = text.toLowerCase();
  const known = [
    { match: ['metformin', 'মেটফরমিন', 'मेटफॉर्मिन'], label: 'Metformin' },
    { match: ['amlodipine', 'bp', 'pressure', 'প্রেসার', 'बीपी'], label: 'BP Tablet' },
    { match: ['sugar', 'diabetes', 'insulin', 'সুগার', 'ইনসুলিন', 'शुगर'], label: 'Sugar Medicine' },
    { match: ['vitamin', 'ভিটামিন', 'विटामिन'], label: 'Vitamin D' },
  ];
  for (const med of known) {
    if (med.match.some((m) => lower.includes(m))) {
      return med.label;
    }
  }
  return undefined;
}

function detectIntent(text: string): TaskId | 'unknown' {
  const norm = normalizeSpeechText(text);
  const tokens = norm.split(' ').filter(Boolean);
  const tokenSet = new Set(tokens);

  // 1. SOS / Emergency (Highest Priority)
  // Keywords: help, bachao, sos, emergency, alert, বাঁচাও, জরুরি, সাহায্য, বিপদ, बचाओ, मदद, इमरजेंसी
  const sosTokens = ['sos', 'emergency', 'bachao', 'help', 'alert', 'বাঁচাও', 'জরুরি', 'সাহায্য', 'বিপদ', 'बचाओ', 'मदद', 'इमरजेंसी', 'आपातकाल'];
  if (sosTokens.some((w) => tokenSet.has(w) || norm.includes(w))) {
    return 'send_sos';
  }

  // 2. Pay Bill
  // Keywords: bill, bijli, light, cesc, electric, electricity, বিল, বিদ্যুৎ, কারেন্ট, লাইট, बिजली, लाइट
  const billTokens = ['bill', 'bijli', 'light', 'cesc', 'electric', 'electricity', 'বিল', 'বিদ্যুৎ', 'কারেন্ট', 'লাইট', 'बिजली'];
  if (billTokens.some((w) => tokenSet.has(w) || norm.includes(w))) {
    return 'pay_bill';
  }

  // 3. Book Cab
  // Keywords: cab, taxi, station, hospital, auto, ride, jabo, jaana, airport, ক্যাব, ট্যাক্সি, স্টেশন, হাসপাতাল, যাব, कैब, टैक्सी, स्टेशन, अस्पताल, जाना
  const cabTokens = ['cab', 'taxi', 'station', 'hospital', 'auto', 'ride', 'jabo', 'jaana', 'airport', 'dumdum', 'ক্যাব', 'ট্যাক্সি', 'স্টেশন', 'হাসপাতাল', 'যাব', 'হাওড়া', 'শিয়ালদহ', 'গাড়ি', 'মার্কেট', 'কালীঘাট', 'कैब', 'टैक्सी', 'स्टेशन', 'अस्पताल', 'जाना', 'हावड़ा'];
  if (cabTokens.some((w) => tokenSet.has(w) || norm.includes(w))) {
    return 'book_cab';
  }

  // 4. Call Contact
  // Keywords: call, phone, ring, kake, ফোন, কল, ডাকো, फोन, कॉल, बात
  const callTokens = ['call', 'phone', 'ring', 'kake', 'ফোন', 'কল', 'ডাকো', 'फोन', 'कॉल'];
  if (callTokens.some((w) => tokenSet.has(w) || norm.includes(w))) {
    return 'call_contact';
  }

  // 5. Medicine Reminder vs Order
  // Keywords: reminder, remind, alarm, medicine, dawai, oshudh, মনে, রিমাইন্ডার, ওষুধ, ঔষধ, याद, रिमाइंडर, दवाई
  const reminderExplicit = ['remind', 'reminder', 'alarm', 'রিমাইন্ডার', 'মনে', 'রিमाइंडर', 'याद'];
  if (reminderExplicit.some((w) => tokenSet.has(w) || norm.includes(w))) {
    return 'set_reminder';
  }

  // If medicine/dawai/oshudh is spoken with time or baje or morning/night -> reminder
  const medWords = ['medicine', 'dawai', 'oshudh', 'tablet', 'metformin', 'insulin', 'ওষুধ', 'ঔষধ', 'দবাই', 'दवाई', 'दवा'];
  const hasMed = medWords.some((w) => tokenSet.has(w) || norm.includes(w));
  const timeWords = ['time', 'baje', 'ta', 'pm', 'am', 'shokal', 'raat', 'সন্ধ্যা', 'রাত', 'সকাল', 'বাজে', 'টা', 'सुबह', 'रात', 'बजे'];
  const hasTime = timeWords.some((w) => tokenSet.has(w) || norm.includes(w));

  if (hasMed && hasTime) {
    return 'set_reminder';
  }

  // 6. Order items / Essentials
  // Keywords: order, reorder, essential, grocery, medicine, dawai, oshudh, pack, milk, bread, chai, অর্ডার, কেনা, আনাও, অর্ডার, खरीद, मंगवा
  const orderTokens = ['order', 'reorder', 'essential', 'grocer', 'grocery', 'dudh', 'cha', 'chai', 'milk', 'bread', 'অর্ডার', 'কেনা', 'আনাও', 'দুধ', 'রুটি', 'চা', 'ऑर्डर', 'मंगवा', 'खरीद', 'चाय'];
  if (orderTokens.some((w) => tokenSet.has(w) || norm.includes(w)) || hasMed) {
    return 'order_items';
  }

  return 'unknown';
}

export function formatReadbackReply(details: TaskDetails, lang: AppLanguage): string {
  switch (details.task) {
    case 'book_cab': {
      const pickup = details.data.pickup ?? 'Home';
      const drop = details.data.drop ?? 'Station';
      const isAc = Boolean(details.data.ac);
      const fare = details.data.fareEstimate ?? 180;
      if (lang === 'bn') {
        return `${pickup === 'Home' ? 'Bari' : pickup} theke ${drop}, ${
          isAc ? 'AC cab' : 'non-AC cab'
        }, bhara proy ₹${fare}. Ami ki book kore debo?`;
      }
      if (lang === 'hi') {
        return `${pickup === 'Home' ? 'Ghar' : pickup} se ${drop}, ${
          isAc ? 'AC cab' : 'non-AC cab'
        }, kiraya lagbhag ₹${fare}. Kya main book kar doon?`;
      }
      return `${pickup} to ${drop}, ${isAc ? 'AC cab' : 'non-AC cab'}, fare about ₹${fare}. Is this right? Should I confirm?`;
    }
    case 'pay_bill': {
      const amount = details.data.amount ?? DEMO_CESC_BILL.amount;
      const cid = details.data.consumerId ?? DEMO_CESC_BILL.consumerId;
      if (lang === 'bn') {
        return `CESC electric bill, Consumer ID ${cid}, poriman ₹${amount}. Eta thik ache? Ami ki pay kore debo?`;
      }
      if (lang === 'hi') {
        return `CESC bijli bill, Consumer ID ${cid}, rashi ₹${amount}. Kya yeh sahi hai? Kya main pay kar doon?`;
      }
      return `CESC electricity bill, Consumer ID ${cid}, amount ₹${amount}. Is this right? Should I pay now?`;
    }
    case 'call_contact': {
      const name = details.data.contactName ?? 'Riya';
      const rel = details.data.relation ?? 'Family';
      if (lang === 'bn') {
        return `${name} (${rel})-ke phone korbo. Eta thik ache? Ami ki call korbo?`;
      }
      if (lang === 'hi') {
        return `${name} (${rel}) ko phone laga raha hoon. Kya yeh sahi hai? Kya main call karoon?`;
      }
      return `Calling ${name} (${rel}). Is this right? Should I place the call?`;
    }
    case 'set_reminder': {
      const med = details.data.medicine ?? 'Medicine';
      const time = details.data.time ?? '8:00 PM';
      if (lang === 'bn') {
        return `${med} khawar reminder ${time}-e set korbo. Eta thik ache?`;
      }
      if (lang === 'hi') {
        return `${med} dawai ka reminder ${time} par set karoon. Kya yeh sahi hai?`;
      }
      return `Set a reminder for ${med} at ${time}. Is this right?`;
    }
    case 'order_items': {
      const items = details.data.items?.join(', ') ?? DEMO_ESSENTIALS[0].label;
      const total = details.data.totalEstimate ?? DEMO_ESSENTIALS[0].price;
      if (lang === 'bn') {
        return `${items}, mot proy ₹${total}. Ami ki order kore debo?`;
      }
      if (lang === 'hi') {
        return `${items}, kul lagbhag ₹${total}. Kya main order kar doon?`;
      }
      return `Reorder ${items}, total about ₹${total}. Is this right?`;
    }
    case 'send_sos': {
      if (lang === 'bn') return 'Rahul aar apnar protibeshi-ke ekhon-i sahajyo alert pathabo? Haan bolun.';
      if (lang === 'hi') return 'Rahul aur aapke paradosi ko abhi emergency alert bhejein? Haan bolein.';
      return 'Send help alert to Rahul and your neighbour now? Say yes.';
    }
  }
}

function askQuestion(task: TaskId, missingField: string, lang: AppLanguage): string {
  const map: Record<string, Record<AppLanguage, string>> = {
    drop: {
      bn: 'Apni kothay jaben?',
      hi: 'Aapko kahan jaana hai?',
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
      bn: 'Saved talika theke kon jinish abar order korbo?',
      hi: 'Saved list se kaun-sa saman phir se order karoon?',
      en: 'Which saved essentials would you like to reorder?',
    },
  };
  return map[missingField]?.[lang] ?? map[missingField]?.en ?? 'Please share one more detail.';
}

export function evaluateUtterance(
  rawText: string,
  fallbackLang: AppLanguage,
  existingTask: TaskDetails | null,
  existingMissingField: string | null,
  inConfirmationPhase: boolean,
  context?: NluContext
): NluResult {
  const cleaned = stripWakeWord(rawText);
  const lang = detectMixedLanguage(cleaned || rawText, fallbackLang);
  const contacts = context?.contacts && context.contacts.length > 0 ? context.contacts : DEMO_CONTACTS;
  const essentials =
    context?.essentials && context.essentials.length > 0 ? context.essentials : DEMO_ESSENTIALS;

  // Handle mid-confirmation corrections without cancelling
  if (inConfirmationPhase && existingTask) {
    if (isExplicitYes(cleaned) && !isExplicitNo(cleaned)) {
      return {
        language: lang,
        task: existingTask.task,
        details: existingTask,
        missingField: null,
        replyText: lang === 'bn' ? 'Hoye geche!' : lang === 'hi' ? 'Ho gaya!' : 'Done!',
        needsConfirmation: false,
      };
    }

    // Check if user is correcting a detail instead of plain "Cancel" / "Na"
    const updated = applyCorrection(existingTask, cleaned, contacts, essentials);
    if (updated) {
      return {
        language: lang,
        task: updated.task,
        details: updated,
        missingField: null,
        replyText: formatReadbackReply(updated, lang),
        needsConfirmation: true,
      };
    }

    if (isExplicitNo(cleaned)) {
      return {
        language: lang,
        task: 'unknown',
        details: null,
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

    // Unclear speech during confirmation MUST preserve confirmation state and re-prompt
    return {
      language: lang,
      task: existingTask.task,
      details: existingTask,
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

  // Handle clarifying answer to one missing question
  if (existingTask && existingMissingField) {
    const filled = fillMissingField(existingTask, existingMissingField, cleaned, contacts, essentials);
    return finalizeTaskState(filled, lang);
  }

  // Fresh utterance
  const intent = detectIntent(cleaned);

  if (intent === 'send_sos') {
    const emergencyNames = contacts.filter((c) => c.isEmergency).map((c) => c.name);
    const sosDetails: TaskDetails = {
      task: 'send_sos',
      data: {
        locationLabel: context?.homeAddress || 'Gariahat, Kolkata',
        contactsNotified: emergencyNames.length > 0 ? emergencyNames : ['Rahul', 'Dr. Sen'],
      },
    };
    return {
      language: lang,
      task: 'send_sos',
      details: sosDetails,
      missingField: null,
      replyText: formatReadbackReply(sosDetails, lang),
      needsConfirmation: false,
      triggerEmergency: true,
    };
  }

  if (intent === 'book_cab') {
    const dest = detectDestination(cleaned);
    const ac = detectAcPreference(cleaned);
    const cab: Partial<CabDetails> = {
      pickup: context?.homeAddress || 'Home',
      drop: dest?.name,
      ac,
      fareEstimate: dest ? (ac ? dest.baseFare + 40 : dest.baseFare) : undefined,
    };
    return finalizeTaskState({ task: 'book_cab', data: cab }, lang);
  }

  if (intent === 'pay_bill') {
    const bill: Partial<BillDetails> = {
      ...DEMO_CESC_BILL,
      consumerId: context?.consumerId || DEMO_CESC_BILL.consumerId,
    };
    return finalizeTaskState({ task: 'pay_bill', data: bill }, lang);
  }

  if (intent === 'call_contact') {
    const matched = fuzzyMatchContact(cleaned, contacts);
    const callData: Partial<CallDetails> = matched
      ? {
          contactName: matched.name,
          relation: matched.relation,
          phoneMask: matched.phoneMask,
        }
      : {};
    return finalizeTaskState({ task: 'call_contact', data: callData }, lang);
  }

  if (intent === 'set_reminder') {
    const med = detectMedicine(cleaned);
    const time = detectTime(cleaned);
    const reminderData: Partial<ReminderDetails> = {
      medicine: med,
      time,
    };
    return finalizeTaskState({ task: 'set_reminder', data: reminderData }, lang);
  }

  if (intent === 'order_items') {
    const matchedItems = fuzzyMatchEssentials(cleaned, essentials);
    const orderData: Partial<OrderDetails> =
      matchedItems.length > 0
        ? {
            items: matchedItems.map((i) => i.label),
            totalEstimate: matchedItems.reduce((sum, i) => sum + i.price, 0),
          }
        : {};
    return finalizeTaskState({ task: 'order_items', data: orderData }, lang);
  }

  if (
    isExplicitYes(cleaned) ||
    /\b(hello|hi|hey|namaskar|namaste|nomoshkar|sahayak|service|services)\b/i.test(cleaned) ||
    cleaned.includes('নমস্কার') ||
    cleaned.includes('नमस्ते') ||
    cleaned.includes('नमस्कार')
  ) {
    return {
      language: lang,
      task: 'unknown',
      details: null,
      missingField: null,
      replyText:
        lang === 'bn'
          ? 'Apni kon service chan? Bolun — cab book, CESC bijli bill dewa, poribar-ke phone, oshudher reminder, product order, na emergency alert?'
          : lang === 'hi'
            ? 'Aap kaunsi seva chahte hain? Batayein — cab book, CESC bijli bill bharna, parivar ko call, dawai ka reminder, saman order, ya emergency alert?'
            : 'Which service would you like? You can ask me to book a cab, pay your CESC bill, call family, set a medicine reminder, reorder essentials, or send an emergency alert.',
      needsConfirmation: false,
    };
  }

  return {
    language: lang,
    task: 'unknown',
    details: null,
    missingField: null,
    replyText:
      lang === 'bn'
        ? 'Ami cab book, CESC bill, poribar-ke call, oshudher reminder, product order ba SOS pathate pari. Niche theke ekta bachhun.'
        : lang === 'hi'
          ? 'Main cab book, CESC bill, call, dawai reminder, order ya SOS mein madad kar sakta hoon. Neeche se chunein.'
          : 'I can help you book a cab, pay a CESC bill, call family, set a medicine reminder, reorder essentials, or send an SOS. Choose one below.',
    needsConfirmation: false,
  };
}

function applyCorrection(
  existing: TaskDetails,
  text: string,
  contacts: SavedContact[] = DEMO_CONTACTS,
  essentials: SavedEssential[] = DEMO_ESSENTIALS
): TaskDetails | null {
  if (existing.task === 'book_cab') {
    const dest = detectDestination(text);
    const ac = detectAcPreference(text);
    if (!dest && ac === undefined) return null;
    const nextDrop = dest?.name ?? existing.data.drop ?? 'Station';
    const nextAc = ac !== undefined ? ac : Boolean(existing.data.ac);
    const base =
      dest?.baseFare ??
      KOLKATA_DESTINATIONS.find((d) => d.name === nextDrop)?.baseFare ??
      180;
    return {
      task: 'book_cab',
      data: {
        ...existing.data,
        drop: nextDrop,
        ac: nextAc,
        fareEstimate: nextAc ? base + 40 : base,
      },
    };
  }
  if (existing.task === 'call_contact') {
    const matched = fuzzyMatchContact(text, contacts);
    if (!matched) return null;
    return {
      task: 'call_contact',
      data: {
        contactName: matched.name,
        relation: matched.relation,
        phoneMask: matched.phoneMask,
      },
    };
  }
  if (existing.task === 'set_reminder') {
    const med = detectMedicine(text);
    const time = detectTime(text);
    if (!med && !time) return null;
    return {
      task: 'set_reminder',
      data: {
        medicine: med ?? existing.data.medicine,
        time: time ?? existing.data.time,
      },
    };
  }
  if (existing.task === 'order_items') {
    const items = fuzzyMatchEssentials(text, essentials);
    if (items.length === 0) return null;
    return {
      task: 'order_items',
      data: {
        items: items.map((i) => i.label),
        totalEstimate: items.reduce((s, i) => s + i.price, 0),
      },
    };
  }
  return null;
}

function fillMissingField(
  existing: TaskDetails,
  missingField: string,
  answer: string,
  contacts: SavedContact[] = DEMO_CONTACTS,
  essentials: SavedEssential[] = DEMO_ESSENTIALS
): TaskDetails {
  if (existing.task === 'book_cab') {
    if (missingField === 'drop') {
      const dest = detectDestination(answer);
      const dropName = dest?.name ?? (answer.trim() || 'Station');
      const base = dest?.baseFare ?? 180;
      const ac = existing.data.ac;
      return {
        task: 'book_cab',
        data: {
          ...existing.data,
          drop: dropName,
          fareEstimate: ac ? base + 40 : base,
        },
      };
    }
    if (missingField === 'ac') {
      const acPref = detectAcPreference(answer);
      const isAc = acPref !== undefined ? acPref : !answer.toLowerCase().includes('non');
      const base = existing.data.fareEstimate ?? 180;
      return {
        task: 'book_cab',
        data: {
          ...existing.data,
          ac: isAc,
          fareEstimate: isAc ? base + 40 : base,
        },
      };
    }
  }
  if (existing.task === 'call_contact' && missingField === 'contactName') {
    const matched = fuzzyMatchContact(answer, contacts);
    if (matched) {
      return {
        task: 'call_contact',
        data: {
          contactName: matched.name,
          relation: matched.relation,
          phoneMask: matched.phoneMask,
        },
      };
    }
    return {
      task: 'call_contact',
      data: {
        contactName: answer.trim() || 'Riya',
        relation: 'Family',
        phoneMask: '+91 98300 •••21',
      },
    };
  }
  if (existing.task === 'set_reminder') {
    if (missingField === 'medicine') {
      const med = detectMedicine(answer) ?? (answer.trim() || 'BP Tablet');
      return {
        task: 'set_reminder',
        data: { ...existing.data, medicine: med },
      };
    }
    if (missingField === 'time') {
      const t = detectTime(answer) ?? (answer.trim() || '8:00 PM');
      return {
        task: 'set_reminder',
        data: { ...existing.data, time: t },
      };
    }
  }
  if (existing.task === 'order_items' && missingField === 'items') {
    const matched = fuzzyMatchEssentials(answer, essentials);
    if (matched.length > 0) {
      return {
        task: 'order_items',
        data: {
          items: matched.map((i) => i.label),
          totalEstimate: matched.reduce((s, i) => s + i.price, 0),
        },
      };
    }
    return {
      task: 'order_items',
      data: {
        items: [essentials[0].label],
        totalEstimate: essentials[0].price,
      },
    };
  }
  return existing;
}

function finalizeTaskState(details: TaskDetails, lang: AppLanguage): NluResult {
  if (details.task === 'book_cab') {
    if (!details.data.drop) {
      return {
        language: lang,
        task: 'book_cab',
        details,
        missingField: 'drop',
        replyText: askQuestion('book_cab', 'drop', lang),
        needsConfirmation: false,
      };
    }
    if (details.data.ac === undefined) {
      return {
        language: lang,
        task: 'book_cab',
        details,
        missingField: 'ac',
        replyText: askQuestion('book_cab', 'ac', lang),
        needsConfirmation: false,
      };
    }
  }

  if (details.task === 'call_contact' && !details.data.contactName) {
    return {
      language: lang,
      task: 'call_contact',
      details,
      missingField: 'contactName',
      replyText: askQuestion('call_contact', 'contactName', lang),
      needsConfirmation: false,
    };
  }

  if (details.task === 'set_reminder') {
    if (!details.data.medicine) {
      return {
        language: lang,
        task: 'set_reminder',
        details,
        missingField: 'medicine',
        replyText: askQuestion('set_reminder', 'medicine', lang),
        needsConfirmation: false,
      };
    }
    if (!details.data.time) {
      return {
        language: lang,
        task: 'set_reminder',
        details,
        missingField: 'time',
        replyText: askQuestion('set_reminder', 'time', lang),
        needsConfirmation: false,
      };
    }
  }

  if (details.task === 'order_items' && (!details.data.items || details.data.items.length === 0)) {
    return {
      language: lang,
      task: 'order_items',
      details,
      missingField: 'items',
      replyText: askQuestion('order_items', 'items', lang),
      needsConfirmation: false,
    };
  }

  return {
    language: lang,
    task: details.task,
    details,
    missingField: null,
    replyText: formatReadbackReply(details, lang),
    needsConfirmation: true,
  };
}
