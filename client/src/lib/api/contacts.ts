import { apiRequest } from './client';
import { DEMO_CONTACTS } from '../constants';
import type { SavedContact } from '../../types/intent';

export function maskPhone(phone?: string): string {
  if (!phone) return '+91 ••••• •••00';
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '+91 ••••• •••00';
  if (trimmed.length < 4 || digits.length < 6) {
    return '+91 ••••• •••••';
  }
  const lastTwo = digits.slice(-2);
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 3) {
    return `${parts.slice(0, -1).join(' ')} •••${lastTwo}`;
  }
  if (parts.length === 2) {
    if (/^\+\d{1,3}$/.test(parts[0])) {
      return `${parts[0]} ••••• •••${lastTwo}`;
    }
    if (parts[0].replace(/\D/g, '').length >= 5) {
      return `${parts[0]} •••${lastTwo}`;
    }
  }
  return `+91 ••••• •••${lastTwo}`;
}

export async function getContacts(): Promise<SavedContact[]> {
  try {
    const res = await apiRequest<{ success: boolean; data: any[] }>('/api/contacts');
    if (res.data && res.data.length > 0) {
      return res.data.map((c) => ({
        id: c._id || c.id,
        name: c.name,
        relation: c.relation,
        phoneMask: c.phoneMask || maskPhone(c.phone),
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
