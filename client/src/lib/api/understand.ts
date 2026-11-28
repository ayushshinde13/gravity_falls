import { apiRequest } from './client';
import { evaluateUtterance } from '@/lib/speech/nlu';
import type { UnderstandResponse } from '@/types/api';
import type { AppLanguage, TaskDetails } from '@/types/intent';

export async function understandUtterance(
  transcript: string,
  language: AppLanguage,
  existingTask: TaskDetails | null = null,
  missingField: string | null = null,
  inConfirmationPhase = false,
  pendingActionId?: string | null
): Promise<UnderstandResponse> {
  try {
    const data = await apiRequest<UnderstandResponse>('/api/understand', {
      method: 'POST',
      body: JSON.stringify({
        transcript,
        language,
        pendingActionId: pendingActionId ?? undefined,
      }),
    });
    return data;
  } catch {
    // Graceful offline fallback using battle-tested local NLU
    const local = evaluateUtterance(
      transcript,
      language,
      existingTask,
      missingField,
      inConfirmationPhase
    );
    return {
      pendingActionId: local.task !== 'unknown' ? `local-${Date.now()}` : null,
      language: local.language,
      task: local.task,
      details: local.details,
      missingField: local.missingField,
      replyText: local.replyText,
      needsConfirmation: local.needsConfirmation,
      triggerEmergency: local.triggerEmergency,
    };
  }
}
