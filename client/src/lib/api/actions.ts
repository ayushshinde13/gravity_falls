import { ApiHttpError, apiRequest } from './client';
import type { ActionConfirmResponse } from '../../types/api';
import type { AppLanguage, TaskId } from '../../types/intent';

export function isServerActionId(id: string | null | undefined): id is string {
  return Boolean(id && /^[a-f0-9]{24}$/i.test(id));
}

export function isLocalActionId(id: string | null | undefined): boolean {
  if (!id) return false;
  return id.startsWith('local-') || id.startsWith('action-') || !isServerActionId(id);
}

export async function createPendingAction(input: {
  task: TaskId;
  slots: Record<string, unknown>;
  readbackText: string;
  language: AppLanguage;
}): Promise<{ pendingActionId: string; isLocal: boolean }> {
  try {
    const res = await apiRequest<{ success: boolean; pendingActionId: string }>('/api/actions', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return { pendingActionId: res.pendingActionId, isLocal: false };
  } catch (err) {
    if (err instanceof ApiHttpError) {
      throw err;
    }
    return {
      pendingActionId: `local-${Date.now()}`,
      isLocal: true,
    };
  }
}

export async function confirmPendingAction(
  actionId: string,
  summary: string
): Promise<ActionConfirmResponse> {
  if (!isServerActionId(actionId)) {
    return {
      success: true,
      task: 'local',
      summary,
    };
  }

  try {
    const res = await apiRequest<{
      success: boolean;
      task: string;
      summary: string;
      data?: Record<string, unknown>;
    }>(`/api/actions/${encodeURIComponent(actionId)}/confirm`, { method: 'POST' });
    return {
      success: res.success,
      task: res.task,
      summary: res.summary || summary,
      data: res.data,
    };
  } catch (err) {
    if (err instanceof ApiHttpError) {
      throw err;
    }
    // Local offline confirmation fallback when network is unreachable
    return {
      success: true,
      task: 'action',
      summary,
    };
  }
}

export async function cancelPendingAction(actionId: string): Promise<{ success: boolean }> {
  if (!isServerActionId(actionId)) {
    return { success: true };
  }

  try {
    return await apiRequest<{ success: boolean }>(
      `/api/actions/${encodeURIComponent(actionId)}/cancel`,
      { method: 'POST' }
    );
  } catch (err) {
    if (err instanceof ApiHttpError) {
      throw err;
    }
    return { success: true };
  }
}
