export interface MockBillPayment {
  receiptId: string;
  provider: string;
  consumerId: string;
  amount: number;
  paidAt: string;
  status: 'paid';
  isDemo: true;
}

export function mockPayBill(consumerId: string, amount: number): MockBillPayment {
  return {
    receiptId: `CESC-REC-${Math.floor(100000 + Math.random() * 900000)}`,
    provider: 'CESC Limited (Kolkata)',
    consumerId,
    amount,
    paidAt: new Date().toISOString(),
    status: 'paid',
    isDemo: true,
  };
}
