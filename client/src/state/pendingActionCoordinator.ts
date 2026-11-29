import { ApiHttpError } from '../lib/api/client';
import { isServerActionId } from '../lib/api/actions';
import {
  checkAlternativesYesNo,
  isExplicitNo,
  isExplicitYes,
  isPureExplicitNo,
} from '../lib/speech/yesNo';
import type { AssistantAction } from './assistantMachine';
import type { AppLanguage, AssistantPhase, TaskDetails } from '../types/intent';

export interface PendingActionRefs {
  actionEpoch: number;
  pendingActionId: string | null;
  pendingCreatePromise: Promise<string | null> | null;
  pendingCreateError: unknown;
  confirmingEpoch: number | null;
}

export function createPendingActionRefs(): PendingActionRefs {
  return {
    actionEpoch: 0,
    pendingActionId: null,
    pendingCreatePromise: null,
    pendingCreateError: null,
    confirmingEpoch: null,
  };
}

export function resetPendingActionRefs(refs: PendingActionRefs): void {
  refs.actionEpoch += 1;
  refs.pendingActionId = null;
  refs.pendingCreatePromise = null;
  refs.pendingCreateError = null;
  refs.confirmingEpoch = null;
}

export type ConfirmationFastPath = 'confirm' | 'cancel' | 'continue';

export function getConfirmationFastPath(
  phase: AssistantPhase,
  trimmedText: string,
  alternatives: string[] = []
): ConfirmationFastPath {
  if (phase !== 'confirmation' && phase !== 'emergency') {
    return 'continue';
  }
  const candidateList = alternatives.length > 0 ? alternatives : [trimmedText];
  const altDecision = checkAlternativesYesNo(candidateList);
  const explicitYes =
    !isExplicitNo(trimmedText) && (isExplicitYes(trimmedText) || altDecision === 'yes');
  if (explicitYes) {
    return 'confirm';
  }
  const pureNo =
    isPureExplicitNo(trimmedText) ||
    (!isExplicitNo(trimmedText) && candidateList.some((alt) => isPureExplicitNo(alt)));
  if (pureNo) {
    return 'cancel';
  }
  return 'continue';
}

export function queuePendingActionCreate(
  refs: PendingActionRefs,
  createFn: () => Promise<{ pendingActionId: string; isLocal?: boolean }>
): Promise<string | null> {
  refs.actionEpoch += 1;
  const epoch = refs.actionEpoch;
  refs.pendingActionId = null;
  refs.pendingCreateError = null;

  const promise = createFn()
    .then((res) => {
      if (refs.actionEpoch === epoch) {
        refs.pendingActionId = res.pendingActionId;
      }
      return res.pendingActionId;
    })
    .catch((err) => {
      if (refs.actionEpoch === epoch) {
        refs.pendingCreateError = err;
      }
      return null;
    })
    .finally(() => {
      if (refs.pendingCreatePromise === promise) {
        refs.pendingCreatePromise = null;
      }
    });

  refs.pendingCreatePromise = promise;
  return promise;
}

export interface ConfirmTaskDeps {
  confirmPendingAction: (
    actionId: string,
    summary: string
  ) => Promise<{ success: boolean; task: string; summary: string }>;
  summarizeTask: (details: TaskDetails | null) => string;
  formatTimeNow: (lang: AppLanguage) => string;
  makeId: () => string;
  dispatch: (action: AssistantAction) => void;
  speak: (text: string, lang: AppLanguage) => void;
}

export async function confirmPendingTaskFlow(
  refs: PendingActionRefs,
  current: { details: TaskDetails | null; replyLanguage: AppLanguage },
  deps: ConfirmTaskDeps
): Promise<'confirmed' | 'skipped' | 'stale' | 'error'> {
  if (!current.details) return 'skipped';
  const epoch = refs.actionEpoch;
  if (refs.confirmingEpoch === epoch) {
    return 'skipped';
  }
  refs.confirmingEpoch = epoch;

  const lang = current.replyLanguage;
  const details = current.details;
  const isSos = details.task === 'send_sos';

  try {
    if (refs.pendingCreateError) {
      throw refs.pendingCreateError;
    }

    if (!refs.pendingActionId && refs.pendingCreatePromise) {
      await refs.pendingCreatePromise;
      if (refs.actionEpoch !== epoch) {
        return 'stale';
      }
      if (refs.pendingCreateError) {
        throw refs.pendingCreateError;
      }
    }

    const actionId = refs.pendingActionId || `local-${Date.now()}`;
    const initialSummary = deps.summarizeTask(details);
    let finalSummary = initialSummary;

    const res = await deps.confirmPendingAction(actionId, initialSummary);
    if (refs.actionEpoch !== epoch) {
      return 'stale';
    }
    if (res?.summary) {
      finalSummary = res.summary;
    }

    refs.pendingActionId = null;
    refs.pendingCreateError = null;

    const doneWord = isSos
      ? lang === 'bn'
        ? 'Hoye geche. Emergency alert pathano hoyeche.'
        : lang === 'hi'
          ? 'Ho gaya. Emergency alert bhej diya gaya hai.'
          : 'Done. Emergency alert has been sent.'
      : lang === 'bn'
        ? 'Hoye geche!'
        : lang === 'hi'
          ? 'Ho gaya!'
          : 'Done!';

    deps.dispatch({
      type: 'SET_DONE',
      language: lang,
      replyText: doneWord,
      historyItem: {
        id: deps.makeId(),
        task: details.task,
        summary: finalSummary,
        timestamp: deps.formatTimeNow(lang),
        status: 'completed',
      },
    });
    deps.speak(doneWord, lang);
    return 'confirmed';
  } catch (err) {
    if (refs.actionEpoch !== epoch) {
      return 'stale';
    }
    refs.pendingActionId = null;
    refs.pendingCreateError = null;
    refs.actionEpoch += 1;
    const errMsg =
      err instanceof ApiHttpError
        ? err.message
        : lang === 'bn'
          ? 'Action confirm kora jayni. Abar chesta korun.'
          : lang === 'hi'
            ? 'Action confirm nahi ho paya. Kripya phir se koshish karein.'
            : 'Could not confirm that action. Please try again.';
    deps.dispatch({ type: 'SHOW_FALLBACK', replyText: errMsg });
    deps.speak(errMsg, lang);
    return 'error';
  } finally {
    if (refs.confirmingEpoch === epoch) {
      refs.confirmingEpoch = null;
    }
  }
}

export interface CancelTaskDeps {
  cancelSpeech: () => void;
  cancelPendingAction: (actionId: string) => Promise<{ success: boolean }>;
  summarizeTask: (details: TaskDetails | null) => string;
  formatTimeNow: (lang: AppLanguage) => string;
  makeId: () => string;
  dispatch: (action: AssistantAction) => void;
  speak: (text: string, lang: AppLanguage) => void;
}

export async function cancelPendingTaskFlow(
  refs: PendingActionRefs,
  current: {
    phase: AssistantPhase;
    details: TaskDetails | null;
    replyLanguage: AppLanguage;
  },
  messages: { cancelledReply: string; emergencyCancelled: string },
  deps: CancelTaskDeps
): Promise<void> {
  deps.cancelSpeech();
  refs.actionEpoch += 1;

  const existingActionId = refs.pendingActionId;
  const inFlight = refs.pendingCreatePromise;
  refs.pendingActionId = null;
  refs.pendingCreatePromise = null;
  refs.pendingCreateError = null;

  const lang = current.replyLanguage;
  const msg =
    current.phase === 'emergency' ? messages.emergencyCancelled : messages.cancelledReply;

  deps.dispatch({
    type: 'CANCEL_TASK',
    replyText: msg,
    historyItem: current.details
      ? {
          id: deps.makeId(),
          task: current.details.task,
          summary: deps.summarizeTask(current.details),
          timestamp: deps.formatTimeNow(lang),
          status: 'cancelled',
        }
      : undefined,
  });
  deps.speak(msg, lang);

  const idToCancel = existingActionId ?? (inFlight ? await inFlight.catch(() => null) : null);
  if (isServerActionId(idToCancel)) {
    void deps.cancelPendingAction(idToCancel).catch(() => {});
  }
}
