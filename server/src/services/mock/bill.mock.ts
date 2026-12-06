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
    receiptId: `BBPS-REC-${Math.floor(100000 + Math.random() * 900000)}`,
    provider: 'State Electricity Board (BBPS)',
    consumerId,
    amount,
    paidAt: new Date().toISOString(),
    status: 'paid',
    isDemo: true,
  };
}
