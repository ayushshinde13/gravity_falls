import { Contact } from '../../models/Contact.js';

export interface CallContactResult {
  call: {
    contactName: string;
    relation: string;
    phone: string;
    action: string;
  };
  summary: string;
}

export async function handleCallContact(userId: string, slots: Record<string, any>): Promise<CallContactResult> {
  const contactName = slots.contactName || 'Rahul';
  const relation = slots.relation || 'Family';
  let phone = '+91 98310 12345';

  try {
    const found = await Contact.findOne({
      userId,
      $or: [
        { name: new RegExp(contactName, 'i') },
        { aliases: contactName.toLowerCase() },
      ],
    });
    if (found) {
      phone = found.phone;
    }
  } catch {
    // fallback
  }

  const summary = `Call placed to ${contactName} (${relation})`;
  return {
    call: {
      contactName,
      relation,
      phone,
      action: `tel:${phone.replace(/\s+/g, '')}`,
    },
    summary,
  };
}
