import type { AppLanguage, AssistantPhase, HistoryItem, TaskDetails } from '@/types/intent';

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
  emergencySeconds: number;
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
      seconds: number;
    }
  | { type: 'TICK_EMERGENCY'; seconds: number }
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
  emergencySeconds: 5,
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
        emergencySeconds: action.seconds,
        missingField: null,
      };
    case 'TICK_EMERGENCY':
      return {
        ...state,
        emergencySeconds: action.seconds,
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
