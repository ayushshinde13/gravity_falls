import { apiRequest } from './client';
import { isServerActionId } from './actions';
import { evaluateUtterance, type NluContext } from '../speech/nlu';
import type { UnderstandResponse } from '../../types/api';
import type { AppLanguage, TaskDetails } from '../../types/intent';

export async function understandUtterance(
  transcript: string,
  language: AppLanguage,
  existingTask: TaskDetails | null = null,
  missingField: string | null = null,
  inConfirmationPhase = false,
  pendingActionId?: string | null,
  nluContext?: NluContext
): Promise<UnderstandResponse> {
  try {
    const data = await apiRequest<UnderstandResponse>('/api/understand', {
      method: 'POST',
      body: JSON.stringify({
        transcript,
        language,
        pendingActionId: isServerActionId(pendingActionId) ? pendingActionId : undefined,
        existingTask: existingTask?.task ?? undefined,
        existingSlots: existingTask?.data ?? undefined,
        missingField: missingField ?? undefined,
        inConfirmationPhase,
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
      inConfirmationPhase,
      nluContext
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
      source: 'offline',
    };
  }
}
