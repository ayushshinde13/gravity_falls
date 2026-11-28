export interface MockOrderResult {
  orderId: string;
  items: string[];
  totalAmount: number;
  estimatedDelivery: string;
  isDemo: true;
}

export function mockPlaceOrder(items: string[], total: number): MockOrderResult {
  return {
    orderId: `ORD-DEMO-${Math.floor(10000 + Math.random() * 90000)}`,
    items: items.length > 0 ? items : ['BP & Sugar Medicines'],
    totalAmount: total || 540,
    estimatedDelivery: 'Today by 4:00 PM',
    isDemo: true,
  };
}
