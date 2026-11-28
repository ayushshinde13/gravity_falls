import { apiRequest } from './client';
import type { HistoryItem } from '@/types/intent';

export async function getHistory(): Promise<HistoryItem[]> {
  try {
    const res = await apiRequest<{ success: boolean; data: any[] }>('/api/history');
    return res.data.map((h) => ({
      id: h._id || h.id,
      task: h.task,
      summary: h.summary,
      timestamp: new Date(h.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: h.status === 'cancelled' ? 'cancelled' : 'completed',
    }));
  } catch {
    return [];
  }
}

export async function deleteHistory(): Promise<void> {
  try {
    await apiRequest('/api/history', { method: 'DELETE' });
  } catch {
    // ignore
  }
}
