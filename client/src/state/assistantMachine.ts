import { isExplicitNo, isExplicitYes, isPureExplicitNo } from '../lib/speech/yesNo';
import type { UnderstandResponse } from '../types/api';
import type { AppLanguage, AssistantPhase, HistoryItem, TaskDetails } from '../types/intent';

export type LowConfidenceResolution =
  | { kind: 'none' }
  | { kind: 'accept'; transcript: string }
  | { kind: 'reject' }
  | { kind: 'override' };

export function buildLowConfidenceReadback(candidate: string, lang: AppLanguage): string {
  if (lang === 'bn') {
    return `Apni ki bolechhen "${candidate}"? Haan ba Na bolun.`;
  }
  if (lang === 'hi') {
    return `Kya aapne kaha "${candidate}"? Haan ya Na bolein.`;
  }
  return `Did you mean "${candidate}"? Say yes or no.`;
}

export function resolveLowConfidenceCandidateReply(
  candidate: string | null,
  utterance: string
): LowConfidenceResolution {
  if (!candidate) return { kind: 'none' };
  if (isExplicitYes(utterance) && !isExplicitNo(utterance)) {
    return { kind: 'accept', transcript: candidate };
  }
  if (isPureExplicitNo(utterance)) {
    return { kind: 'reject' };
  }
  return { kind: 'override' };
}

export type UnderstandDecision =
  | { action: 'emergency'; language: AppLanguage }
  | { action: 'confirm' }
  | { action: 'cancel' }
  | { action: 'reprompt_confirmation'; language: AppLanguage; replyText: string }
  | {
      action: 'clarify';
      language: AppLanguage;
      details: TaskDetails;
      missingField: string;
      replyText: string;
    }
  | {
      action: 'confirm_prompt';
      language: AppLanguage;
      details: TaskDetails;
      replyText: string;
    }
  | { action: 'unknown'; language: AppLanguage; replyText: string };

function getConfirmationReprompt(lang: AppLanguage): string {
  if (lang === 'bn') {
    return 'Bujhte parini. Confirm korte Haan bolun ba batil korte Na bolun.';
  }
  if (lang === 'hi') {
    return 'Samajh nahi aaya. Confirm karne ke liye Haan ya radd karne ke liye Na bolein.';
  }
  return "I didn't catch that. Please say yes to confirm or no to cancel.";
}

function getEmergencyReprompt(lang: AppLanguage): string {
  if (lang === 'bn') {
    return 'Bujhte parini. Emergency alert pathate Haan bolun ba batil korte Na bolun.';
  }
  if (lang === 'hi') {
    return 'Samajh nahi aaya. Emergency alert bhejne ke liye Haan ya radd karne ke liye Na bolein.';
  }
  return "I didn't catch that. Please say yes to send the emergency alert or no to cancel.";
}

export function resolveUnderstandDecision(
  phase: AssistantPhase,
  result: UnderstandResponse,
  options?: { explicitNo?: boolean; hasExplicitNo?: boolean }
): UnderstandDecision {
  if (phase === 'emergency') {
    if (options?.explicitNo) {
      return { action: 'cancel' };
    }
    return {
      action: 'reprompt_confirmation',
      language: result.language,
      replyText: getEmergencyReprompt(result.language),
    };
  }

  if (result.triggerEmergency || result.task === 'send_sos') {
    return { action: 'emergency', language: result.language };
  }

  if (phase === 'confirmation') {
    if (result.task === 'unknown') {
      if (options?.explicitNo) {
        return { action: 'cancel' };
      }
      return {
        action: 'reprompt_confirmation',
        language: result.language,
        replyText: getConfirmationReprompt(result.language),
      };
    }

    if (result.missingField && result.details) {
      return {
        action: 'clarify',
        language: result.language,
        details: result.details,
        missingField: result.missingField,
        replyText: result.replyText,
      };
    }

    if (!result.needsConfirmation && !result.missingField && result.details) {
      if (options?.hasExplicitNo) {
        return {
          action: 'reprompt_confirmation',
          language: result.language,
          replyText: getConfirmationReprompt(result.language),
        };
      }
      return { action: 'confirm' };
    }

    if (result.details) {
      return {
        action: 'confirm_prompt',
        language: result.language,
        details: result.details,
        replyText: result.replyText,
      };
    }

    if (options?.explicitNo) {
      return { action: 'cancel' };
    }

    return {
      action: 'reprompt_confirmation',
      language: result.language,
      replyText: getConfirmationReprompt(result.language),
    };
  }

  if (result.task === 'unknown' || !result.details) {
    return {
      action: 'unknown',
      language: result.language,
      replyText: result.replyText,
    };
  }

  if (result.missingField) {
    return {
      action: 'clarify',
      language: result.language,
      details: result.details,
      missingField: result.missingField,
      replyText: result.replyText,
    };
  }

  return {
    action: 'confirm_prompt',
    language: result.language,
    details: result.details,
    replyText: result.replyText,
  };
}

export interface AssistantState {
  phase: AssistantPhase;
  replyLanguage: AppLanguage;
  transcript: string;
  interimTranscript: string;
  replyText: string;
  details: TaskDetails | null;
  missingField: string | null;
  failureCount: number;
  showTapFallback: boolean;
  silenceAsked: boolean;
  history: HistoryItem[];
}

export type AssistantAction =
  | { type: 'START_LISTENING' }
  | { type: 'SET_INTERIM'; text: string }
  | { type: 'START_THINKING'; transcript: string }
  | {
      type: 'SET_CLARIFYING';
      language: AppLanguage;
      details: TaskDetails;
      missingField: string;
      replyText: string;
    }
  | {
      type: 'SET_CONFIRMATION';
      language: AppLanguage;
      details: TaskDetails;
      replyText: string;
    }
  | {
      type: 'SET_DONE';
      language: AppLanguage;
      replyText: string;
      historyItem?: HistoryItem;
    }
  | {
      type: 'START_EMERGENCY';
      language: AppLanguage;
      details: TaskDetails;
      replyText: string;
    }
  | { type: 'SET_UNKNOWN'; language: AppLanguage; replyText: string }
  | { type: 'RECORD_FAILURE'; replyText: string; showFallback: boolean }
  | { type: 'RECORD_SILENCE'; replyText: string }
  | { type: 'SHOW_FALLBACK'; replyText: string }
  | { type: 'CANCEL_TASK'; replyText: string; historyItem?: HistoryItem }
  | { type: 'RESET_HOME' }
  | { type: 'SET_HISTORY'; items: HistoryItem[] }
  | { type: 'CLEAR_HISTORY' };

export const initialAssistantState: AssistantState = {
  phase: 'home',
  replyLanguage: 'en',
  transcript: '',
  interimTranscript: '',
  replyText: '',
  details: null,
  missingField: null,
  failureCount: 0,
  showTapFallback: false,
  silenceAsked: false,
  history: [],
};

export function assistantReducer(state: AssistantState, action: AssistantAction): AssistantState {
  switch (action.type) {
    case 'START_LISTENING':
      return {
        ...state,
        phase: 'listening',
        interimTranscript: '',
        silenceAsked: false,
      };
    case 'SET_INTERIM':
      return {
        ...state,
        interimTranscript: action.text,
      };
    case 'START_THINKING':
      return {
        ...state,
        phase: 'thinking',
        transcript: action.transcript,
        interimTranscript: '',
      };
    case 'SET_CLARIFYING':
      return {
        ...state,
        phase: 'clarifying',
        replyLanguage: action.language,
        details: action.details,
        missingField: action.missingField,
        replyText: action.replyText,
        failureCount: 0,
        showTapFallback: false,
      };
    case 'SET_CONFIRMATION':
      return {
        ...state,
        phase: 'confirmation',
        replyLanguage: action.language,
        details: action.details,
        missingField: null,
        replyText: action.replyText,
        failureCount: 0,
        showTapFallback: false,
      };
    case 'SET_DONE':
      return {
        ...state,
        phase: 'done',
        replyLanguage: action.language,
        replyText: action.replyText,
        missingField: null,
        failureCount: 0,
        history: action.historyItem ? [action.historyItem, ...state.history] : state.history,
      };
    case 'START_EMERGENCY':
      return {
        ...state,
        phase: 'emergency',
        replyLanguage: action.language,
        details: action.details,
        replyText: action.replyText,
        missingField: null,
      };
    case 'SET_UNKNOWN':
      return {
        ...state,
        phase: 'home',
        replyLanguage: action.language,
        replyText: action.replyText,
        details: null,
        missingField: null,
        showTapFallback: true,
      };
    case 'RECORD_FAILURE':
      return {
        ...state,
        phase: 'home',
        failureCount: state.failureCount + 1,
        replyText: action.replyText,
        showTapFallback: action.showFallback,
      };
    case 'RECORD_SILENCE':
      return {
        ...state,
        phase: 'home',
        silenceAsked: true,
        replyText: action.replyText,
      };
    case 'SHOW_FALLBACK':
      return {
        ...state,
        phase: 'home',
        showTapFallback: true,
        replyText: action.replyText,
      };
    case 'CANCEL_TASK':
      return {
        ...state,
        phase: 'home',
        details: null,
        missingField: null,
        replyText: action.replyText,
        history: action.historyItem ? [action.historyItem, ...state.history] : state.history,
      };
    case 'RESET_HOME':
      return {
        ...state,
        phase: 'home',
        transcript: '',
        interimTranscript: '',
        replyText: '',
        details: null,
        missingField: null,
      };
    case 'CLEAR_HISTORY':
      return {
        ...state,
        history: [],
      };
    case 'SET_HISTORY':
      return {
        ...state,
        history: action.items,
      };
    default:
      return state;
  }
}
