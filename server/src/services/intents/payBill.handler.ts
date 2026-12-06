import { mockPayBill, MockBillPayment } from '../mock/bill.mock.js';

export interface PayBillResult {
  payment: MockBillPayment;
  summary: string;
}

export async function handlePayBill(userId: string, slots: Record<string, any>): Promise<PayBillResult> {
  const consumerId = slots.consumerId || 'EB-700019';
  const amount = Number(slots.amount) || 1420;

  const payment = mockPayBill(consumerId, amount);
  const summary = `Paid Electricity Bill (${consumerId}) — ₹${amount} [Demo]`;

  return { payment, summary };
}
