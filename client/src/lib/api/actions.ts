import { apiRequest } from './client';
import type { ActionConfirmResponse } from '@/types/api';
import type { AppLanguage } from '@/types/intent';

export async function confirmPendingAction(
  actionId: string,
  summary: string,
  language: AppLanguage = 'en'
): Promise<ActionConfirmResponse> {
  try {
    const res = await apiRequest<{ success: boolean; task: string; summary: string; data?: any }>(
      `/api/actions/${encodeURIComponent(actionId)}/confirm`,
      { method: 'POST' }
    );
    return {
      success: res.success,
      task: res.task,
      summary: res.summary || summary,
      data: res.data,
    };
  } catch {
    // Local offline confirmation fallback
    return {
      success: true,
      task: 'action',
      summary,
    };
  }
}

export async function cancelPendingAction(actionId: string): Promise<{ success: boolean }> {
  try {
    return await apiRequest<{ success: boolean }>(
      `/api/actions/${encodeURIComponent(actionId)}/cancel`,
      { method: 'POST' }
    );
  } catch {
    return { success: true };
  }
}
