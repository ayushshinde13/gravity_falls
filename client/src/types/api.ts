import type { AppLanguage, TaskDetails, TaskId } from './intent';

export interface UnderstandResponse {
  language: AppLanguage;
  task: TaskId | 'unknown';
  details: TaskDetails | null;
  missingField: string | null;
  replyText: string;
  needsConfirmation: boolean;
}

export interface ActionConfirmResponse {
  ok: boolean;
  summary: string;
  spokenDone: string;
}
