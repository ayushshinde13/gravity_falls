import { apiRequest } from './client';
import type { UserProfile } from '../../types/api';

export const DEFAULT_OFFLINE_PROFILE: UserProfile = {
  _id: 'demo_user_kolkata',
  name: 'Demo User (Gariahat)',
  preferredLanguage: 'bn',
  homeAddress: 'Gariahat, Kolkata',
  cescConsumerId: 'CESC-700019',
  voiceRate: 0.86,
};

export async function getMeLive(): Promise<{ profile: UserProfile; isFallback: boolean }> {
  try {
    const res = await apiRequest<{ success: boolean; data: UserProfile }>('/api/users/me');
    return { profile: res.data, isFallback: false };
  } catch {
    return {
      profile: { ...DEFAULT_OFFLINE_PROFILE },
      isFallback: true,
    };
  }
}

export async function getMe(): Promise<UserProfile> {
  const { profile } = await getMeLive();
  return profile;
}

export async function updateMe(updates: Partial<UserProfile>): Promise<UserProfile> {
  const res = await apiRequest<{ success: boolean; data: UserProfile }>('/api/users/me', {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
  return res.data;
}
