import { apiRequest } from './client';
import { DEMO_CONTACTS } from '@/lib/constants';
import type { SavedContact } from '@/types/intent';

export async function getContacts(): Promise<SavedContact[]> {
  try {
    const res = await apiRequest<{ success: boolean; data: any[] }>('/api/contacts');
    if (res.data && res.data.length > 0) {
      return res.data.map((c) => ({
        id: c._id || c.id,
        name: c.name,
        relation: c.relation,
        phoneMask: c.phone,
        aliases: c.aliases || [],
        isEmergency: Boolean(c.isEmergency),
      }));
    }
    return DEMO_CONTACTS;
  } catch {
    return DEMO_CONTACTS;
  }
}

export async function createContact(contact: Omit<SavedContact, 'id'>): Promise<void> {
  await apiRequest('/api/contacts', {
    method: 'POST',
    body: JSON.stringify({
      name: contact.name,
      relation: contact.relation,
      phone: contact.phoneMask,
      aliases: contact.aliases,
      isEmergency: contact.isEmergency,
    }),
  });
}

export async function deleteContact(id: string): Promise<void> {
  await apiRequest(`/api/contacts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
