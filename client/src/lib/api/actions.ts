import type { ActionConfirmResponse } from '@/types/api';
import type { AppLanguage } from '@/types/intent';

export async function confirmPendingAction(
  summary: string,
  language: AppLanguage
): Promise<ActionConfirmResponse> {
  return {
    ok: true,
    summary,
    spokenDone: language === 'bn' ? 'Hoye geche!' : language === 'hi' ? 'Ho gaya!' : 'Done!',
  };
}
