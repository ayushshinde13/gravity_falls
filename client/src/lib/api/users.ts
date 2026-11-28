import { apiRequest } from './client';
import type { UserProfile } from '@/types/api';

export async function getMe(): Promise<UserProfile> {
  try {
    const res = await apiRequest<{ success: boolean; data: UserProfile }>('/api/users/me');
    return res.data;
  } catch {
    return {
      _id: 'demo_user_kolkata',
      name: 'Demo User (Gariahat)',
      preferredLanguage: 'bn',
      homeAddress: 'Gariahat, Kolkata',
      cescConsumerId: 'CESC-700019',
      voiceRate: 0.86,
    };
  }
}

export async function updateMe(updates: Partial<UserProfile>): Promise<UserProfile> {
  const res = await apiRequest<{ success: boolean; data: UserProfile }>('/api/users/me', {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
  return res.data;
}
