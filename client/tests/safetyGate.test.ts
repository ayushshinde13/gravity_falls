import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  assistantReducer,
  buildLowConfidenceReadback,
  getEffectivePhase,
  initialAssistantState,
  resolveLowConfidenceCandidateReply,
  resolveUnderstandDecision,
  type AssistantAction,
} from '../src/state/assistantMachine';
import { getNextRetryLocale } from '../src/lib/speech/retryStrategy';
import {
  cancelPendingTaskFlow,
  confirmPendingTaskFlow,
  createPendingActionRefs,
  getConfirmationFastPath,
  queuePendingActionCreate,
} from '../src/state/pendingActionCoordinator';
import { ApiHttpError } from '../src/lib/api/client';
import { evaluateUtterance } from '../src/lib/speech/nlu';
import { isPureExplicitNo } from '../src/lib/speech/yesNo';
import type { TaskDetails } from '../src/types/intent';

describe('Client Safety Gate (resolveUnderstandDecision & confirmation NLU)', () => {
  it('never auto-confirms when task is unknown even if details is unexpectedly truthy', () => {
    const decision = resolveUnderstandDecision('confirmation', {
      language: 'en',
      task: 'unknown',
      details: { task: 'book_cab', data: { drop: 'Station' } } as unknown as TaskDetails,
      missingField: null,
      replyText: 'I did not understand.',
      needsConfirmation: false,
    });

    assert.equal(decision.action, 'reprompt_confirmation');
  });

  it('never auto-confirms or cancels on unclear unknown utterance during confirmation', () => {
    const decision = resolveUnderstandDecision('confirmation', {
      language: 'hi',
      task: 'unknown',
      details: null,
      missingField: null,
      replyText: 'Could not understand',
      needsConfirmation: false,
    });

    assert.equal(decision.action, 'reprompt_confirmation');
  });

  it('cancels during confirmation only on explicitNo', () => {
    const decision = resolveUnderstandDecision(
      'confirmation',
      {
        language: 'en',
        task: 'unknown',
        details: null,
        missingField: null,
        replyText: 'Okay, cancelled.',
        needsConfirmation: false,
      },
      { explicitNo: true }
    );

    assert.equal(decision.action, 'cancel');
  });

  it('never auto-confirms when missingField is set', () => {
    const decision = resolveUnderstandDecision('confirmation', {
      language: 'en',
      task: 'book_cab',
      details: { task: 'book_cab', data: { pickup: 'Home' } },
      missingField: 'drop',
      replyText: 'Where would you like to go?',
      needsConfirmation: false,
    });

    assert.equal(decision.action, 'clarify');
  });

  it('confirms only when in confirmation phase with valid task, details, no missingField, and needsConfirmation=false', () => {
    const decision = resolveUnderstandDecision('confirmation', {
      language: 'en',
      task: 'book_cab',
      details: { task: 'book_cab', data: { pickup: 'Home', drop: 'Station', ac: false } },
      missingField: null,
      replyText: 'Done!',
      needsConfirmation: false,
    });

    assert.equal(decision.action, 'confirm');
  });

  it('never auto-confirms on the first turn outside confirmation phase', () => {
    const decision = resolveUnderstandDecision('thinking', {
      language: 'en',
      task: 'book_cab',
      details: { task: 'book_cab', data: { pickup: 'Home', drop: 'Station', ac: false } },
      missingField: null,
      replyText: 'Confirm cab?',
      needsConfirmation: false,
    });

    assert.equal(decision.action, 'confirm_prompt');
  });

  it('local NLU preserves confirmation and re-prompts on unclear speech instead of falling through', () => {
    const existing: TaskDetails = {
      task: 'book_cab',
      data: { pickup: 'Home', drop: 'Station', ac: false, fareEstimate: 180 },
    };
    const res = evaluateUtterance('play some music please', 'en', existing, null, true);

    assert.equal(res.task, 'book_cab');
    assert.equal(res.needsConfirmation, true);
    assert.deepEqual(res.details, existing);
  });

  it('local NLU returns task unknown and null details on explicit no in confirmation', () => {
    const existing: TaskDetails = {
      task: 'book_cab',
      data: { pickup: 'Home', drop: 'Station', ac: false, fareEstimate: 180 },
    };
    const res = evaluateUtterance('no cancel it', 'en', existing, null, true);

    assert.equal(res.task, 'unknown');
    assert.equal(res.details, null);
    assert.equal(res.needsConfirmation, false);
  });

  it('assistantReducer SET_UNKNOWN clears details and missingField', () => {
    const next = assistantReducer(
      {
        ...initialAssistantState,
        phase: 'confirmation',
        details: { task: 'pay_bill', data: { amount: 1420 } },
        missingField: 'drop',
      },
      { type: 'SET_UNKNOWN', language: 'en', replyText: 'Try again' }
    );

    assert.equal(next.phase, 'home');
    assert.equal(next.details, null);
    assert.equal(next.missingField, null);
  });

  it('resolveUnderstandDecision reprompts during emergency on unclear speech without dropping to home', () => {
    const decision = resolveUnderstandDecision('emergency', {
      language: 'en',
      task: 'unknown',
      details: null,
      missingField: null,
      replyText: 'Did not understand',
      needsConfirmation: false,
    });

    assert.equal(decision.action, 'reprompt_confirmation');
  });

  it('isPureExplicitNo & getConfirmationFastPath cancel on pure no but route corrections like "no, make it AC" to NLU', () => {
    assert.equal(isPureExplicitNo('no'), true);
    assert.equal(isPureExplicitNo('no cancel'), true);
    assert.equal(isPureExplicitNo('nahi'), true);
    assert.equal(isPureExplicitNo('रद्द करो'), true);

    assert.equal(isPureExplicitNo('no, make it AC'), false);
    assert.equal(isPureExplicitNo('no, change drop to Airport'), false);
    assert.equal(isPureExplicitNo('no, call Dr. Sharma'), false);

    assert.equal(getConfirmationFastPath('confirmation', 'no'), 'cancel');
    assert.equal(getConfirmationFastPath('confirmation', 'Yes'), 'confirm');
    assert.equal(
      getConfirmationFastPath('confirmation', 'no, make it AC', ['no, make it AC', 'no']),
      'continue'
    );

    const cab: TaskDetails = {
      task: 'book_cab',
      data: { pickup: 'Home', drop: 'Station', ac: false, fareEstimate: 180 },
    };
    const corrected = evaluateUtterance('no, make it AC', 'en', cab, null, true);
    assert.equal(corrected.task, 'book_cab');
    assert.equal(corrected.needsConfirmation, true);
    if (corrected.details?.task === 'book_cab') {
      assert.equal(corrected.details.data.ac, true);
    }
  });

  it('never confirms polite mixed cancellations in fast-path, NLU, or resolveUnderstandDecision', () => {
    const cabDetails: TaskDetails = {
      task: 'book_cab',
      data: { pickup: 'Home', drop: 'Station', ac: false, fareEstimate: 180 },
    };
    const mixedCancellations = [
      'okay, cancel',
      'ok cancel it',
      'yes, cancel it',
      'theek hai, nahi chahiye',
      'not now',
      'no, not now',
    ];

    for (const phrase of mixedCancellations) {
      for (const phase of ['confirmation', 'emergency'] as const) {
        const fastPath = getConfirmationFastPath(phase, phrase);
        assert.notEqual(fastPath, 'confirm', `Fast-path must NEVER confirm "${phrase}" in ${phase}`);
        assert.equal(fastPath, 'cancel', `Expected "${phrase}" to cancel cleanly in ${phase}`);
      }

      const nluRes = evaluateUtterance(phrase, 'en', cabDetails, null, true);
      assert.equal(nluRes.task, 'unknown', `NLU must return unknown for "${phrase}"`);
      assert.equal(nluRes.details, null, `NLU must clear details for "${phrase}"`);
      assert.equal(nluRes.needsConfirmation, false, `NLU must not request confirmation for "${phrase}"`);
    }

    assert.equal(isPureExplicitNo('nahi, Rahul ko call karo'), false);
    assert.equal(getConfirmationFastPath('confirmation', 'nahi, Rahul ko call karo'), 'continue');

    const guardedDecision = resolveUnderstandDecision(
      'confirmation',
      {
        language: 'en',
        task: 'book_cab',
        details: cabDetails,
        missingField: null,
        replyText: 'Done!',
        needsConfirmation: false,
      },
      { explicitNo: false, hasExplicitNo: true }
    );
    assert.notEqual(guardedDecision.action, 'confirm');
    assert.equal(guardedDecision.action, 'reprompt_confirmation');
  });
});

describe('PendingAction Coordinator Race-Condition & Error Invariants', () => {
  const cabDetails: TaskDetails = {
    task: 'book_cab',
    data: { pickup: 'Home', drop: 'Station', ac: false, fareEstimate: 180 },
  };
  const billDetails: TaskDetails = {
    task: 'pay_bill',
    data: { provider: 'CESC', consumerId: 'CESC-700019', amount: 1420 },
  };

  function makeDeferred<T>() {
    let resolve!: (val: T) => void;
    let reject!: (err: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  }

  it('tap -> voice "Yes" before POST /api/actions resolves preserves pendingCreatePromise and confirms real server ID', async () => {
    const refs = createPendingActionRefs();
    const deferredCreate = makeDeferred<{ pendingActionId: string }>();
    const confirmedIds: string[] = [];
    const dispatched: AssistantAction[] = [];

    queuePendingActionCreate(refs, () => deferredCreate.promise);
    assert.equal(getConfirmationFastPath('confirmation', 'Yes'), 'confirm');

    const confirmPromise = confirmPendingTaskFlow(
      refs,
      { details: cabDetails, replyLanguage: 'en' },
      {
        confirmPendingAction: async (id, summary) => {
          confirmedIds.push(id);
          return { success: true, task: 'book_cab', summary };
        },
        summarizeTask: () => 'Cab',
        formatTimeNow: () => '10:00 AM',
        makeId: () => 'h1',
        dispatch: (a) => dispatched.push(a),
        speak: () => {},
      }
    );

    deferredCreate.resolve({ pendingActionId: '65f100000000000000000011' });
    const outcome = await confirmPromise;

    assert.equal(outcome, 'confirmed');
    assert.deepEqual(confirmedIds, ['65f100000000000000000011']);
    assert.equal(dispatched.some((a) => a.type === 'SET_DONE'), true);
    assert.equal(refs.pendingActionId, null);
  });

  it('tap -> voice "No" before POST /api/actions resolves cancels real server ID in background', async () => {
    const refs = createPendingActionRefs();
    const deferredCreate = makeDeferred<{ pendingActionId: string }>();
    const cancelledIds: string[] = [];
    const dispatched: AssistantAction[] = [];

    queuePendingActionCreate(refs, () => deferredCreate.promise);
    assert.equal(getConfirmationFastPath('confirmation', 'No'), 'cancel');

    const cancelPromise = cancelPendingTaskFlow(
      refs,
      { phase: 'confirmation', details: cabDetails, replyLanguage: 'en' },
      { cancelledReply: 'Cancelled', emergencyCancelled: 'SOS Cancelled' },
      {
        cancelSpeech: () => {},
        cancelPendingAction: async (id) => {
          cancelledIds.push(id);
          return { success: true };
        },
        summarizeTask: () => 'Cab',
        formatTimeNow: () => '10:00 AM',
        makeId: () => 'h2',
        dispatch: (a) => dispatched.push(a),
        speak: () => {},
      }
    );

    // CANCEL_TASK must have fired synchronously before create resolves
    assert.equal(dispatched[0]?.type, 'CANCEL_TASK');
    assert.equal(refs.pendingCreatePromise, null);

    deferredCreate.resolve({ pendingActionId: '65f100000000000000000012' });
    await cancelPromise;

    assert.deepEqual(cancelledIds, ['65f100000000000000000012']);
  });

  it('Tap A -> Cancel -> Tap B does not let stale Cancel A clobber Task B state or pendingActionId', async () => {
    const refs = createPendingActionRefs();
    const deferredA = makeDeferred<{ pendingActionId: string }>();
    const deferredB = makeDeferred<{ pendingActionId: string }>();
    const cancelledIds: string[] = [];
    const dispatched: AssistantAction[] = [];

    queuePendingActionCreate(refs, () => deferredA.promise);

    const cancelAPromise = cancelPendingTaskFlow(
      refs,
      { phase: 'confirmation', details: cabDetails, replyLanguage: 'en' },
      { cancelledReply: 'Cancelled', emergencyCancelled: 'SOS Cancelled' },
      {
        cancelSpeech: () => {},
        cancelPendingAction: async (id) => {
          cancelledIds.push(id);
          return { success: true };
        },
        summarizeTask: () => 'Cab',
        formatTimeNow: () => '10:00 AM',
        makeId: () => 'hA',
        dispatch: (a) => dispatched.push(a),
        speak: () => {},
      }
    );

    // Immediately tap Task B while A's create is still pending
    queuePendingActionCreate(refs, () => deferredB.promise);
    deferredB.resolve({ pendingActionId: '65f1000000000000000000b2' });
    await Promise.resolve();

    // Now stale Task A's create finally resolves
    deferredA.resolve({ pendingActionId: '65f1000000000000000000a1' });
    await cancelAPromise;

    assert.equal(refs.pendingActionId, '65f1000000000000000000b2');
    assert.deepEqual(cancelledIds, ['65f1000000000000000000a1']);
    assert.equal(
      dispatched.filter((a) => a.type === 'CANCEL_TASK').length,
      1,
      'CANCEL_TASK must only dispatch once synchronously before Task B'
    );
    assert.equal(billDetails.task, 'pay_bill');
  });

  it('Tap -> Confirm -> Cancel before POST /api/actions resolves does not dispatch fake SET_DONE', async () => {
    const refs = createPendingActionRefs();
    const deferredCreate = makeDeferred<{ pendingActionId: string }>();
    const dispatched: AssistantAction[] = [];
    const confirmedIds: string[] = [];

    queuePendingActionCreate(refs, () => deferredCreate.promise);

    const confirmPromise = confirmPendingTaskFlow(
      refs,
      { details: cabDetails, replyLanguage: 'en' },
      {
        confirmPendingAction: async (id, summary) => {
          confirmedIds.push(id);
          return { success: true, task: 'book_cab', summary };
        },
        summarizeTask: () => 'Cab',
        formatTimeNow: () => '10:00 AM',
        makeId: () => 'h1',
        dispatch: (a) => dispatched.push(a),
        speak: () => {},
      }
    );

    const cancelPromise = cancelPendingTaskFlow(
      refs,
      { phase: 'confirmation', details: cabDetails, replyLanguage: 'en' },
      { cancelledReply: 'Cancelled', emergencyCancelled: 'SOS Cancelled' },
      {
        cancelSpeech: () => {},
        cancelPendingAction: async () => ({ success: true }),
        summarizeTask: () => 'Cab',
        formatTimeNow: () => '10:00 AM',
        makeId: () => 'h2',
        dispatch: (a) => dispatched.push(a),
        speak: () => {},
      }
    );

    deferredCreate.resolve({ pendingActionId: '65f100000000000000000013' });
    const outcome = await confirmPromise;
    await cancelPromise;

    assert.equal(outcome, 'stale');
    assert.equal(confirmedIds.length, 0);
    assert.equal(dispatched.some((a) => a.type === 'SET_DONE'), false);
    assert.equal(dispatched.some((a) => a.type === 'CANCEL_TASK'), true);
  });

  it('double-click Confirm guard sends only one POST /api/actions/:id/confirm request', async () => {
    const refs = createPendingActionRefs();
    refs.actionEpoch = 1;
    refs.pendingActionId = '65f100000000000000000014';

    const deferredConfirm = makeDeferred<{ success: boolean; task: string; summary: string }>();
    let confirmCalls = 0;

    const deps = {
      confirmPendingAction: async () => {
        confirmCalls += 1;
        return deferredConfirm.promise;
      },
      summarizeTask: () => 'Cab',
      formatTimeNow: () => '10:00 AM',
      makeId: () => 'h1',
      dispatch: () => {},
      speak: () => {},
    };

    const p1 = confirmPendingTaskFlow(refs, { details: cabDetails, replyLanguage: 'en' }, deps);
    const p2 = confirmPendingTaskFlow(refs, { details: cabDetails, replyLanguage: 'en' }, deps);

    deferredConfirm.resolve({ success: true, task: 'book_cab', summary: 'Cab' });
    const [r1, r2] = await Promise.all([p1, p2]);

    assert.equal(confirmCalls, 1);
    assert.equal(r1, 'confirmed');
    assert.equal(r2, 'skipped');
  });

  it('POST /api/actions ApiHttpError propagates to SHOW_FALLBACK instead of local- SET_DONE', async () => {
    const refs = createPendingActionRefs();
    const dispatched: AssistantAction[] = [];
    let confirmCalls = 0;

    await queuePendingActionCreate(refs, async () => {
      throw new ApiHttpError(400, 'Invalid action payload');
    });

    const outcome = await confirmPendingTaskFlow(
      refs,
      { details: cabDetails, replyLanguage: 'en' },
      {
        confirmPendingAction: async (_id, summary) => {
          confirmCalls += 1;
          return { success: true, task: 'book_cab', summary };
        },
        summarizeTask: () => 'Cab',
        formatTimeNow: () => '10:00 AM',
        makeId: () => 'h1',
        dispatch: (a) => dispatched.push(a),
        speak: () => {},
      }
    );

    assert.equal(outcome, 'error');
    assert.equal(confirmCalls, 0);
    assert.equal(dispatched.some((a) => a.type === 'SET_DONE'), false);
    const fallbackAction = dispatched.find((a) => a.type === 'SHOW_FALLBACK');
    assert.ok(fallbackAction && fallbackAction.type === 'SHOW_FALLBACK');
    assert.equal(fallbackAction.replyText, 'Invalid action payload');
  });

  it('low-confidence readback asks yes/no, never executes directly, and rotates hi-IN <-> en-IN', () => {
    const prompt = buildLowConfidenceReadback('station jana hai', 'hi');
    assert.match(prompt, /station jana hai/);
    assert.match(prompt, /Haan ya Na/);

    assert.deepEqual(resolveLowConfidenceCandidateReply('station jana hai', 'haan'), {
      kind: 'accept',
      transcript: 'station jana hai',
    });
    assert.deepEqual(resolveLowConfidenceCandidateReply('station jana hai', 'na'), {
      kind: 'reject',
    });
    assert.deepEqual(resolveLowConfidenceCandidateReply('station jana hai', 'pay electricity bill'), {
      kind: 'override',
    });
    assert.deepEqual(resolveLowConfidenceCandidateReply(null, 'yes'), { kind: 'none' });

    assert.equal(getNextRetryLocale('hi', 0), 'hi-IN');
    assert.equal(getNextRetryLocale('hi', 1), 'en-IN');
    assert.equal(getNextRetryLocale('hi', 2), 'hi-IN');
    assert.equal(getNextRetryLocale('en', 0), 'en-IN');
    assert.equal(getNextRetryLocale('en', 1), 'hi-IN');
  });

  it('preserves confirmation/emergency/clarifying phase across START_LISTENING and START_THINKING so spoken "Yes." confirms', () => {
    const cabDetails: TaskDetails = {
      task: 'book_cab',
      data: { pickup: 'Home', drop: 'Station', ac: false, fareEstimate: 180 },
    };
    const confirming = assistantReducer(initialAssistantState, {
      type: 'SET_CONFIRMATION',
      language: 'en',
      details: cabDetails,
      replyText: 'Book cab?',
    });
    const listening = assistantReducer(confirming, { type: 'START_LISTENING' });
    assert.equal(listening.phase, 'listening');
    assert.equal(getEffectivePhase(listening), 'confirmation');
    assert.equal(getConfirmationFastPath(getEffectivePhase(listening), 'Yes.', []), 'confirm');

    const thinking = assistantReducer(listening, { type: 'START_THINKING', transcript: 'Yes.' });
    assert.equal(thinking.phase, 'thinking');
    assert.equal(getEffectivePhase(thinking), 'confirmation');

    const cancelledMic = assistantReducer(listening, { type: 'CANCEL_LISTENING' });
    assert.equal(cancelledMic.phase, 'confirmation');
    assert.deepEqual(cancelledMic.details, cabDetails);
  });
});
