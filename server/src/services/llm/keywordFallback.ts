import { LlmUnderstandOutput, TaskId } from './schema.js';

interface FallbackContext {
  userHome?: string;
  userConsumerId?: string;
  contacts?: Array<{ name: string; relation: string; aliases: string[] }>;
  favourites?: Array<{ label: string; aliases: string[] }>;
}

export function keywordFallback(
  transcript: string,
  language: 'bn' | 'hi' | 'en' = 'en',
  context: FallbackContext = {}
): LlmUnderstandOutput {
  const text = transcript.toLowerCase();

  // Detect language if mixed
  let lang = language;
  if (/[\u0980-\u09FF]/.test(transcript) || /\b(ami|bari|jabo|korbo|hochhe|ekta|dorkar|lagbe|oshudh)\b/i.test(text)) {
    lang = 'bn';
  } else if (/[\u0900-\u097F]/.test(transcript) || /\b(mujhe|kripya|bhejo|chahiye|karna|dawai|parivar)\b/i.test(text)) {
    lang = 'hi';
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
    const reply =
      lang === 'bn'
        ? 'Rahul aar apnar protibeshi-ke ekhon-i sahajyo alert pathabo? Haan bolun.'
        : lang === 'hi'
          ? 'Rahul aur aapke paradosi ko abhi emergency alert bhejein? Haan bolein.'
          : 'Send help alert to Rahul and your neighbour now? Say yes.';

    return {
      language: lang,
      task: 'send_sos',
      slots: { locationLabel: context.userHome || 'Gariahat, Kolkata' },
      missingField: null,
      replyText: reply,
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
    text.includes('टैक्सी') ||
    text.includes('गाड़ी')
  ) {
    let drop: string | null = null;
    let fare = 180;
    if (text.includes('howrah') || text.includes('station') || text.includes('হাওড়া') || text.includes('স্টেশন')) {
      drop = 'Howrah Station';
      fare = 180;
    } else if (text.includes('sealdah') || text.includes('শিয়ালদহ')) {
      drop = 'Sealdah Station';
      fare = 140;
    } else if (text.includes('airport') || text.includes('dumdum') || text.includes('এয়ারপোর্ট')) {
      drop = 'Kolkata Airport';
      fare = 420;
    } else if (text.includes('park street') || text.includes('পার্ক')) {
      drop = 'Park Street';
      fare = 130;
    } else if (text.includes('hospital') || text.includes('apollo') || text.includes('amri')) {
      drop = 'Apollo Hospital';
      fare = 210;
    }

    if (!drop) {
      const q =
        lang === 'bn'
          ? 'Apni kothay jaben?'
          : lang === 'hi'
            ? 'Aap kahan jana chahte hain?'
            : 'Where would you like to go?';
      return {
        language: lang,
        task: 'book_cab',
        slots: { pickup: context.userHome || 'Home' },
        missingField: 'drop',
        replyText: q,
        needsConfirmation: false,
      };
    }

    const nonAc =
      text.includes('non-ac') ||
      text.includes('non ac') ||
      text.includes('ac lagbe na') ||
      text.includes('without ac') ||
      text.includes('এসি লাগবে না') ||
      text.includes('एसी नहीं');
    const ac = !nonAc && (/\bac\b/i.test(text) || text.includes('এসি') || text.includes('एसी'));
    const finalFare = ac ? fare + 40 : fare;
    const acStr = ac ? 'AC' : 'Non-AC';

    const reply =
      lang === 'bn'
        ? `${context.userHome || 'Home'} theke ${drop}, ${acStr} cab, bhara proy ₹${finalFare}. Ami ki book kore debo?`
        : lang === 'hi'
          ? `${context.userHome || 'Home'} se ${drop}, ${acStr} cab, kiraya lagbhag ₹${finalFare}. Kya main book kar doon?`
          : `Cab from ${context.userHome || 'Home'} to ${drop} (${acStr}), estimated fare ₹${finalFare}. Should I book it?`;

    return {
      language: lang,
      task: 'book_cab',
      slots: {
        pickup: context.userHome || 'Home',
        drop,
        ac,
        fareEstimate: finalFare,
      },
      missingField: null,
      replyText: reply,
      needsConfirmation: true,
    };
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
    text.includes('बिजली')
  ) {
    const amount = 1420;
    const consumerId = context.userConsumerId || 'CESC-700019';
    const reply =
      lang === 'bn'
        ? `Apnar CESC bill-er poriman ₹${amount}. Consumer ID ${consumerId}. Ami ki eita pay kore debo?`
        : lang === 'hi'
          ? `Aapka CESC bill ₹${amount} hai. Consumer ID ${consumerId}. Kya main bhugtan kar doon?`
          : `Your CESC electricity bill is ₹${amount} for consumer ${consumerId}. Should I pay it now?`;

    return {
      language: lang,
      task: 'pay_bill',
      slots: { provider: 'CESC Limited (Kolkata)', consumerId, amount },
      missingField: null,
      replyText: reply,
      needsConfirmation: true,
    };
  }

  // 4. Set Reminder
  if (
    text.includes('reminder') ||
    text.includes('medicine') ||
    text.includes('tablet') ||
    text.includes('oshudh') ||
    text.includes('dawai') ||
    text.includes('মনে') ||
    text.includes('দাওয়াই') ||
    text.includes('याद')
  ) {
    let medicine = 'Metformin';
    if (text.includes('bp') || text.includes('pressure') || text.includes('amlodipine')) {
      medicine = 'BP Tablet (Amlodipine)';
    } else if (text.includes('sugar') || text.includes('metformin')) {
      medicine = 'Sugar Tablet (Metformin)';
    }

    const timeMatch = text.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm|ta|baje|टा|বাজে|बजे))/i);
    let time = timeMatch ? timeMatch[1] : '8:00 PM';
    if (text.includes('shokal') || text.includes('morning') || text.includes('সকাল')) time = '8:00 AM';
    if (text.includes('raat') || text.includes('night') || text.includes('রাত')) time = '9:00 PM';

    const reply =
      lang === 'bn'
        ? `Protidin ${time}-e ${medicine} khawar reminder set korbo?`
        : lang === 'hi'
          ? `Har roz ${time} baje ${medicine} lene ka reminder set karein?`
          : `Set a daily reminder for ${medicine} at ${time}?`;

    return {
      language: lang,
      task: 'set_reminder',
      slots: { medicine, time, repeat: 'daily' },
      missingField: null,
      replyText: reply,
      needsConfirmation: true,
    };
  }

  // 5. Call Contact
  if (
    text.includes('call') ||
    text.includes('phone') ||
    text.includes('ring') ||
    text.includes('ফোন') ||
    text.includes('ডাক্তার') ||
    text.includes('कॉल') ||
    text.includes('फोन')
  ) {
    let contactName = 'Rahul';
    let relation = 'Son';
    let phoneMask = '+91 98310 •••45';

    if (text.includes('riya') || text.includes('meye') || text.includes('daughter') || text.includes('রিয়া')) {
      contactName = 'Riya';
      relation = 'Daughter';
      phoneMask = '+91 98300 •••12';
    } else if (text.includes('sen') || text.includes('doctor') || text.includes('daktar')) {
      contactName = 'Dr. Sen';
      relation = 'Neighbour & Doctor';
      phoneMask = '+91 98301 •••88';
    }

    const reply =
      lang === 'bn'
        ? `${contactName}-ke (${relation}) ekhon phone korbo?`
        : lang === 'hi'
          ? `${contactName} (${relation}) ko abhi call milayein?`
          : `Call ${contactName} (${relation}) now?`;

    return {
      language: lang,
      task: 'call_contact',
      slots: { contactName, relation, phoneMask },
      missingField: null,
      replyText: reply,
      needsConfirmation: true,
    };
  }

  // 6. Order Items
  if (
    text.includes('order') ||
    text.includes('buy') ||
    text.includes('kinte') ||
    text.includes('kena') ||
    text.includes('খাবার') ||
    text.includes('কেনা') ||
    text.includes('खरीद') ||
    text.includes('ऑर्डर')
  ) {
    const items = ['BP & Sugar Medicines'];
    const total = 540;

    const reply =
      lang === 'bn'
        ? `Apnar dorkari jinish (${items.join(', ')}), mot bhara ₹${total}. Ami ki order kore debo?`
        : lang === 'hi'
          ? `Aapki zaroori cheezein (${items.join(', ')}), kul ₹${total}. Kya main order kar doon?`
          : `Order ${items.join(', ')} for approximately ₹${total}. Shall I place this order?`;

    return {
      language: lang,
      task: 'order_items',
      slots: { items, totalEstimate: total },
      missingField: null,
      replyText: reply,
      needsConfirmation: true,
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
