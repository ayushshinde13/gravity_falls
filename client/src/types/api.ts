import type { AppLanguage, TaskDetails, TaskId } from './intent';

export interface UnderstandResponse {
  pendingActionId?: string | null;
  language: AppLanguage;
  task: TaskId | 'unknown';
  details: TaskDetails | null;
  missingField: string | null;
  replyText: string;
  needsConfirmation: boolean;
  triggerEmergency?: boolean;
  decisionSource?: 'llm' | 'keywordFallback';
  source?: 'llm' | 'fallback' | 'offline';
}

export interface ActionConfirmResponse {
  success: boolean;
  task: string;
  summary: string;
  data?: Record<string, any>;
}

export interface SummaryData {
  nextReminder: {
    medicine: string;
    time: string;
    repeat: string;
  };
  dueBill: {
    provider: string;
    consumerId: string;
    amount: number;
    dueDate: string;
    status: string;
    isDemo: boolean;
  };
}

export interface UserProfile {
  _id: string;
  name: string;
  preferredLanguage: AppLanguage;
  homeAddress: string;
  cescConsumerId: string;
  voiceRate: number;
}
