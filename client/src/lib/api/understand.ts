import { evaluateUtterance } from '@/lib/speech/nlu';
import type { UnderstandResponse } from '@/types/api';
import type { AppLanguage, TaskDetails } from '@/types/intent';

export async function understandUtterance(
  transcript: string,
  language: AppLanguage,
  existingTask: TaskDetails | null = null,
  missingField: string | null = null,
  inConfirmationPhase = false
): Promise<UnderstandResponse> {
  const result = evaluateUtterance(
    transcript,
    language,
    existingTask,
    missingField,
    inConfirmationPhase
  );
  return {
    language: result.language,
    task: result.task,
    details: result.details,
    missingField: result.missingField,
    replyText: result.replyText,
    needsConfirmation: result.needsConfirmation,
  };
}
