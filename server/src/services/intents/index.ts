import { handleBookCab } from './bookCab.handler.js';
import { handlePayBill } from './payBill.handler.js';
import { handleSetReminder } from './setReminder.handler.js';
import { handleCallContact } from './callContact.handler.js';
import { handleOrderItems } from './orderItems.handler.js';
import { handleSendSos } from './sendSos.handler.js';

export interface IntentExecutionResult {
  data: Record<string, any>;
  summary: string;
}

export async function executeIntent(
  task: string,
  userId: string,
  slots: Record<string, any>
): Promise<IntentExecutionResult> {
  switch (task) {
    case 'book_cab': {
      const res = await handleBookCab(userId, slots);
      return { data: res.booking, summary: res.summary };
    }
    case 'pay_bill': {
      const res = await handlePayBill(userId, slots);
      return { data: res.payment, summary: res.summary };
    }
    case 'set_reminder': {
      const res = await handleSetReminder(userId, slots);
      return { data: res.reminder, summary: res.summary };
    }
    case 'call_contact': {
      const res = await handleCallContact(userId, slots);
      return { data: res.call, summary: res.summary };
    }
    case 'order_items': {
      const res = await handleOrderItems(userId, slots);
      return { data: res.order, summary: res.summary };
    }
    case 'send_sos': {
      const res = await handleSendSos(userId, slots);
      return { data: res.sos, summary: res.summary };
    }
    default:
      throw new Error(`Unknown intent task: ${task}`);
  }
}
