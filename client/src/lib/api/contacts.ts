import { DEMO_CONTACTS } from '@/lib/constants';
import type { SavedContact } from '@/types/intent';

export async function getContacts(): Promise<SavedContact[]> {
  return DEMO_CONTACTS;
}
