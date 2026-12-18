import { mockBookCab, MockCabBooking } from '../mock/cab.mock.js';

export interface BookCabResult {
  booking: MockCabBooking;
  summary: string;
}

export async function handleBookCab(userId: string, slots: Record<string, any>): Promise<BookCabResult> {
  const pickup = slots.pickup || 'Home';
  const drop = slots.drop || 'Railway Station';
  const ac = Boolean(slots.ac);
  const provider = typeof slots.provider === 'string' && slots.provider.trim() ? slots.provider.trim() : 'Ola';
  const fareEstimate = Number(slots.fareEstimate) || (ac ? 220 : 180);

  const booking = mockBookCab(pickup, drop, ac, fareEstimate, provider);
  const summary = `${provider}: ${pickup} → ${drop} (${ac ? 'AC' : 'Non-AC'}, ₹${booking.fare}) [Demo]`;

  return { booking, summary };
}
