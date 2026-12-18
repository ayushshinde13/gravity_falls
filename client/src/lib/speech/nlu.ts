import {
  CAB_PROVIDERS,
  DEMO_CONTACTS,
  DEMO_ELECTRICITY_BILL,
  DEMO_ESSENTIALS,
  INDIA_DESTINATIONS,
  WAKE_WORDS,
  buildCabProviderQuotes,
  resolveCabProviderFare,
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
  for (const dest of INDIA_DESTINATIONS) {
    if (dest.aliases.some((a) => lower.includes(a.toLowerCase()))) {
      return { name: dest.name, baseFare: dest.baseFare };
    }
  }
  return null;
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

function normalizeCabLocation(raw: string, userHome?: string): string | undefined {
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

  // 4. Destination in remaining text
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

function detectCabProvider(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const p of CAB_PROVIDERS) {
    if (p.aliases.some((a) => lower.includes(a))) {
      return p.name;
    }
  }
  return undefined;
}

function formatCabProviderQuestion(details: Partial<CabDetails>, lang: AppLanguage): string {
  const pickup = details.pickup ?? 'Home';
  const drop = details.drop ?? 'Destination';
  const ac = Boolean(details.ac);
  const quotes =
    details.providerOptions && details.providerOptions.length > 0
      ? details.providerOptions
      : buildCabProviderQuotes(drop, ac);
  const optionsSummary = quotes.map((q) => `${q.provider} ₹${q.fare}`).join(', ');
  const acLabel = ac ? 'AC' : 'Non-AC';
  if (lang === 'hi') {
    return `${pickup} se ${drop} (${acLabel}) ke trip prices: ${optionsSummary}. Aap kaun-si cab book karna chahenge?`;
  }
  return `Trip prices from ${pickup} to ${drop} (${acLabel}): ${optionsSummary}. Which cab option would you like?`;
}

function detectTime(text: string): string | undefined {
  const match = text.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm|baje|बजे))/i);
  if (match) return match[1].trim();
  const lower = text.toLowerCase();
  if (lower.includes('morning') || lower.includes('subah') || lower.includes('सुबह')) {
    return '8:00 AM';
  }
  if (lower.includes('night') || lower.includes('raat') || lower.includes('रात')) {
    return '9:00 PM';
  }
  if (lower.includes('evening') || lower.includes('shaam') || lower.includes('शाम')) {
    return '6:00 PM';
  }
  return undefined;
}

function detectMedicine(text: string): string | undefined {
  const lower = text.toLowerCase();
  const known = [
    { match: ['metformin', 'मेटफॉर्मिन'], label: 'Metformin' },
    { match: ['amlodipine', 'bp', 'pressure', 'बीपी'], label: 'BP Tablet' },
    { match: ['sugar', 'diabetes', 'insulin', 'शुगर'], label: 'Sugar Medicine' },
    { match: ['vitamin', 'विटामिन'], label: 'Vitamin D' },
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
  const sosTokens = ['sos', 'emergency', 'bachao', 'help', 'alert', 'बचाओ', 'मदद', 'इमरजेंसी', 'आपातकाल'];
  if (sosTokens.some((w) => tokenSet.has(w) || norm.includes(w))) {
    return 'send_sos';
  }

  // 2. Pay Bill
  const billTokens = ['bill', 'bijli', 'light', 'electricity', 'electric', 'bbps', 'बिजली'];
  if (billTokens.some((w) => tokenSet.has(w) || norm.includes(w))) {
    return 'pay_bill';
  }

  // 3. Book Cab
  const cabTokens = ['cab', 'taxi', 'station', 'hospital', 'auto', 'ride', 'ola', 'uber', 'rapido', 'blusmart', 'indrive', 'jaana', 'jana', 'airport', 'metro', 'कैब', 'टैक्सी', 'स्टेशन', 'अस्पताल', 'जाना'];
  if (cabTokens.some((w) => tokenSet.has(w) || norm.includes(w))) {
    return 'book_cab';
  }

  // 4. Call Contact
  const callTokens = ['call', 'phone', 'ring', 'फोन', 'कॉल'];
  if (callTokens.some((w) => tokenSet.has(w) || norm.includes(w))) {
    return 'call_contact';
  }

  // 5. Medicine Reminder vs Order
  const reminderExplicit = ['remind', 'reminder', 'alarm', 'रिमाइंडर', 'याद'];
  if (reminderExplicit.some((w) => tokenSet.has(w) || norm.includes(w))) {
    return 'set_reminder';
  }

  const medWords = ['medicine', 'dawai', 'tablet', 'metformin', 'insulin', 'दवाई', 'दवा'];
  const hasMed = medWords.some((w) => tokenSet.has(w) || norm.includes(w));
  const timeWords = ['time', 'baje', 'pm', 'am', 'subah', 'raat', 'सुबह', 'रात', 'बजे'];
  const hasTime = timeWords.some((w) => tokenSet.has(w) || norm.includes(w));

  if (hasMed && hasTime) {
    return 'set_reminder';
  }

  // 6. Order items / Essentials
  const orderTokens = ['order', 'reorder', 'essential', 'grocer', 'grocery', 'dudh', 'doodh', 'chai', 'milk', 'bread', 'ऑर्डर', 'मंगवा', 'खरीद', 'चाय'];
  if (orderTokens.some((w) => tokenSet.has(w) || norm.includes(w)) || hasMed) {
    return 'order_items';
  }

  return 'unknown';
}

export function formatReadbackReply(details: TaskDetails, lang: AppLanguage): string {
  switch (details.task) {
    case 'book_cab': {
      const pickup = details.data.pickup ?? 'Home';
      const drop = details.data.drop ?? 'Railway Station';
      const isAc = Boolean(details.data.ac);
      const providerPrefix = details.data.provider ? `${details.data.provider} ` : '';
      const fare =
        details.data.fareEstimate ??
        resolveCabProviderFare(details.data.provider, drop, isAc);
      if (lang === 'hi') {
        return `${providerPrefix}${isAc ? 'AC' : 'non-AC'} cab, ${pickup === 'Home' ? 'Ghar' : pickup} se ${drop}, trip price ₹${fare}. Kya main book kar doon?`;
      }
      return `${providerPrefix}${isAc ? 'AC' : 'non-AC'} cab from ${pickup} to ${drop}, trip price ₹${fare}. Is this right? Should I confirm?`;
    }
    case 'pay_bill': {
      const amount = details.data.amount ?? DEMO_ELECTRICITY_BILL.amount;
      const cid = details.data.consumerId ?? DEMO_ELECTRICITY_BILL.consumerId;
      if (lang === 'hi') {
        return `Bijli bill, Consumer ID ${cid}, rashi ₹${amount}. Kya yeh sahi hai? Kya main pay kar doon?`;
      }
      return `Electricity bill, Consumer ID ${cid}, amount ₹${amount}. Is this right? Should I pay now?`;
    }
    case 'call_contact': {
      const name = details.data.contactName ?? 'Riya';
      const rel = details.data.relation ?? 'Family';
      if (lang === 'hi') {
        return `${name} (${rel}) ko phone laga raha hoon. Kya yeh sahi hai? Kya main call karoon?`;
      }
      return `Calling ${name} (${rel}). Is this right? Should I place the call?`;
    }
    case 'set_reminder': {
      const med = details.data.medicine ?? 'Medicine';
      const time = details.data.time ?? '8:00 PM';
      if (lang === 'hi') {
        return `${med} dawai ka reminder ${time} par set karoon. Kya yeh sahi hai?`;
      }
      return `Set a reminder for ${med} at ${time}. Is this right?`;
    }
    case 'order_items': {
      const items = details.data.items?.join(', ') ?? DEMO_ESSENTIALS[0].label;
      const total = details.data.totalEstimate ?? DEMO_ESSENTIALS[0].price;
      if (lang === 'hi') {
        return `${items}, kul lagbhag ₹${total}. Kya main order kar doon?`;
      }
      return `Reorder ${items}, total about ₹${total}. Is this right?`;
    }
    case 'send_sos': {
      if (lang === 'hi') return 'Rahul aur aapke padosi ko abhi emergency alert bhejein? Haan bolein.';
      return 'Send help alert to Rahul and your neighbour now? Say yes.';
    }
  }
}

function askQuestion(task: TaskId, missingField: string, lang: AppLanguage): string {
  const map: Record<string, Record<AppLanguage, string>> = {
    pickup: {
      hi: 'Cab aapko kahan se leni hai?',
      en: 'Where should the cab pick you up from?',
    },
    drop: {
      hi: 'Aapko kahan jaana hai?',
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
        replyText: lang === 'hi' ? 'Ho gaya!' : 'Done!',
        needsConfirmation: false,
      };
    }

    // Check if user is correcting a detail instead of plain "Cancel" / "Na"
    const updated = applyCorrection(existingTask, cleaned, contacts, essentials, context?.homeAddress);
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
        replyText: lang === 'hi' ? 'Theek hai, radd kar diya gaya.' : 'Okay, cancelled.',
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
        lang === 'hi'
          ? 'Samajh nahi aaya. Confirm karne ke liye Haan ya radd karne ke liye Na bolein.'
          : "I didn't catch that. Please say yes to confirm or no to cancel.",
      needsConfirmation: true,
    };
  }

  // Handle clarifying answer to one missing question
  if (existingTask && existingMissingField) {
    const filled = fillMissingField(
      existingTask,
      existingMissingField,
      cleaned,
      contacts,
      essentials,
      context?.homeAddress
    );
    return finalizeTaskState(filled, lang);
  }

  // Fresh utterance
  const intent = detectIntent(cleaned);

  if (intent === 'send_sos') {
    const emergencyNames = contacts.filter((c) => c.isEmergency).map((c) => c.name);
    const sosDetails: TaskDetails = {
      task: 'send_sos',
      data: {
        locationLabel: context?.homeAddress || 'Green Park, New Delhi',
        contactsNotified: emergencyNames.length > 0 ? emergencyNames : ['Rahul', 'Dr. Sharma'],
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
    const route = extractCabLocations(cleaned, context?.homeAddress);
    const ac = detectAcPreference(cleaned);
    const provider = detectCabProvider(cleaned);
    const cab: Partial<CabDetails> = {
      pickup: route.pickup,
      drop: route.drop,
      ac,
      provider,
      providerOptions: ac !== undefined ? buildCabProviderQuotes(route.drop, ac) : undefined,
      fareEstimate:
        route.drop || provider
          ? resolveCabProviderFare(provider, route.drop, Boolean(ac))
          : undefined,
    };
    return finalizeTaskState({ task: 'book_cab', data: cab }, lang);
  }

  if (intent === 'pay_bill') {
    const bill: Partial<BillDetails> = {
      ...DEMO_ELECTRICITY_BILL,
      consumerId: context?.consumerId || DEMO_ELECTRICITY_BILL.consumerId,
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
    /\b(hello|hi|hey|namaskar|namaste|sahayak|service|services)\b/i.test(cleaned) ||
    cleaned.includes('नमस्ते') ||
    cleaned.includes('नमस्कार')
  ) {
    return {
      language: lang,
      task: 'unknown',
      details: null,
      missingField: null,
      replyText:
        lang === 'hi'
          ? 'Aap kaunsi seva chahte hain? Batayein — cab book, bijli bill bharna, parivar ko call, dawai ka reminder, saman order, ya emergency alert?'
          : 'Which service would you like? You can ask me to book a cab, pay your electricity bill, call family, set a medicine reminder, reorder essentials, or send an emergency alert.',
      needsConfirmation: false,
    };
  }

  return {
    language: lang,
    task: 'unknown',
    details: null,
    missingField: null,
    replyText:
      lang === 'hi'
        ? 'Main cab book, bijli bill, call, dawai reminder, order ya SOS mein madad kar sakta hoon. Neeche se chunein.'
        : 'I can help you book a cab, pay an electricity bill, call family, set a medicine reminder, reorder essentials, or send an SOS. Choose one below.',
    needsConfirmation: false,
  };
}

function applyCorrection(
  existing: TaskDetails,
  text: string,
  contacts: SavedContact[] = DEMO_CONTACTS,
  essentials: SavedEssential[] = DEMO_ESSENTIALS,
  userHome?: string
): TaskDetails | null {
  if (existing.task === 'book_cab') {
    const route = extractCabLocations(text, userHome);
    const ac = detectAcPreference(text);
    const provider = detectCabProvider(text);
    if (!route.pickup && !route.drop && ac === undefined && !provider) return null;
    const nextPickup = route.pickup ?? existing.data.pickup;
    const nextDrop = route.drop ?? existing.data.drop ?? 'Railway Station';
    const nextAc = ac !== undefined ? ac : Boolean(existing.data.ac);
    const nextProvider = provider ?? existing.data.provider;
    const providerOptions = buildCabProviderQuotes(nextDrop, nextAc);
    return {
      task: 'book_cab',
      data: {
        ...existing.data,
        pickup: nextPickup,
        drop: nextDrop,
        ac: nextAc,
        provider: nextProvider,
        providerOptions,
        fareEstimate: resolveCabProviderFare(nextProvider, nextDrop, nextAc),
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
  essentials: SavedEssential[] = DEMO_ESSENTIALS,
  userHome?: string
): TaskDetails {
  if (existing.task === 'book_cab') {
    const route = extractCabLocations(answer, userHome);
    const acPref = detectAcPreference(answer);
    const nextData: Partial<CabDetails> = { ...existing.data };

    if (missingField === 'pickup') {
      const candidate =
        route.pickup ??
        normalizeCabLocation(answer.replace(/^(?:from|at|pickup)\s+/i, ''), userHome);
      if (candidate) {
        nextData.pickup = candidate;
      }
      if (!nextData.drop && route.drop) {
        nextData.drop = route.drop;
        const base = route.baseFare ?? 180;
        nextData.fareEstimate = nextData.ac ? base + 40 : base;
      }
    }

    if (missingField === 'drop') {
      const dest = detectDestination(answer);
      if (dest) {
        nextData.drop = dest.name;
        nextData.fareEstimate = nextData.ac ? dest.baseFare + 40 : dest.baseFare;
      } else if (route.drop) {
        nextData.drop = route.drop;
        const base = route.baseFare ?? 180;
        nextData.fareEstimate = nextData.ac ? base + 40 : base;
      } else {
        const directDrop = normalizeCabLocation(
          answer.replace(/^(?:to|drop(?:\s+at)?)\s+/i, ''),
          userHome
        );
        if (directDrop) {
          nextData.drop = directDrop;
          nextData.fareEstimate = nextData.ac ? 220 : 180;
        }
      }
    }

    if (missingField === 'ac' || acPref !== undefined) {
      const isAc = acPref !== undefined ? acPref : !answer.toLowerCase().includes('non');
      nextData.ac = isAc;
    }

    const provider = detectCabProvider(answer);
    if (provider) {
      nextData.provider = provider;
    }

    if (nextData.ac !== undefined) {
      nextData.providerOptions = buildCabProviderQuotes(nextData.drop, Boolean(nextData.ac));
    }

    if (nextData.drop || nextData.provider) {
      nextData.fareEstimate = resolveCabProviderFare(
        nextData.provider,
        nextData.drop,
        Boolean(nextData.ac)
      );
    }

    return {
      task: 'book_cab',
      data: nextData,
    };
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
    if (!details.data.pickup) {
      return {
        language: lang,
        task: 'book_cab',
        details,
        missingField: 'pickup',
        replyText: askQuestion('book_cab', 'pickup', lang),
        needsConfirmation: false,
      };
    }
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
    if (!details.data.provider) {
      const providerOptions = buildCabProviderQuotes(details.data.drop, details.data.ac);
      const nextDetails: TaskDetails = {
        task: 'book_cab',
        data: {
          ...details.data,
          providerOptions,
          fareEstimate: details.data.fareEstimate ?? providerOptions[0]?.fare ?? 180,
        },
      };
      return {
        language: lang,
        task: 'book_cab',
        details: nextDetails,
        missingField: 'provider',
        replyText: formatCabProviderQuestion(nextDetails.data, lang),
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
