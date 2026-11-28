import { apiRequest } from './client';
import { DEMO_ESSENTIALS } from '@/lib/constants';
import type { SavedEssential } from '@/types/intent';

export async function getFavourites(): Promise<SavedEssential[]> {
  try {
    const res = await apiRequest<{ success: boolean; data: any[] }>('/api/favourites');
    if (res.data && res.data.length > 0) {
      return res.data.map((f) => ({
        id: f._id || f.id,
        label: f.label,
        category: f.category,
        price: f.price,
        aliases: f.aliases || [],
      }));
    }
    return DEMO_ESSENTIALS;
  } catch {
    return DEMO_ESSENTIALS;
  }
}

export async function createFavourite(data: { label: string; category?: string; price: number; aliases?: string[] }): Promise<void> {
  await apiRequest('/api/favourites', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function deleteFavourite(id: string): Promise<void> {
  await apiRequest(`/api/favourites/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
