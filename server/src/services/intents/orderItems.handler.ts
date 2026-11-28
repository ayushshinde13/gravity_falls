import { mockPlaceOrder, MockOrderResult } from '../mock/order.mock.js';

export interface OrderItemsResult {
  order: MockOrderResult;
  summary: string;
}

export async function handleOrderItems(userId: string, slots: Record<string, any>): Promise<OrderItemsResult> {
  const items = Array.isArray(slots.items) ? slots.items : [slots.item || 'BP & Sugar Medicines'];
  const total = Number(slots.totalEstimate) || 540;

  const order = mockPlaceOrder(items, total);
  const summary = `Ordered ${items.join(', ')} (~₹${total}) [Demo]`;

  return { order, summary };
}
