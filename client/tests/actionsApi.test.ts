import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cancelPendingAction,
  confirmPendingAction,
  createPendingAction,
  isLocalActionId,
  isServerActionId,
} from '../src/lib/api/actions';
import { ApiHttpError } from '../src/lib/api/client';
import { maskPhone } from '../src/lib/api/contacts';
import { getMeLive } from '../src/lib/api/users';

describe('actions API error handling & local vs server ID alignment', () => {
  it('correctly classifies local vs 24-hex server action IDs', () => {
    assert.equal(isLocalActionId('local-12345'), true);
    assert.equal(isLocalActionId('action-12345'), true);
    assert.equal(isLocalActionId('65f100000000000000000001'), false);
    assert.equal(isServerActionId('65f100000000000000000001'), true);
    assert.equal(isServerActionId('local-12345'), false);
    assert.equal(isServerActionId('action-12345'), false);
  });

  it('handles local- and action- IDs locally without making any server requests', async () => {
    const g = globalThis as Record<string, unknown>;
    const prevFetch = g.fetch;
    let fetchCalls = 0;

    g.fetch = async () => {
      fetchCalls += 1;
      throw new Error('Should not be called for local IDs');
    };

    try {
      const confirmRes = await confirmPendingAction('action-999', 'Test Summary');
      assert.equal(confirmRes.success, true);
      assert.equal(confirmRes.summary, 'Test Summary');

      const cancelRes = await cancelPendingAction('local-999');
      assert.equal(cancelRes.success, true);
      assert.equal(fetchCalls, 0);
    } finally {
      if (prevFetch === undefined) delete g.fetch;
      else g.fetch = prevFetch;
    }
  });

  it('rethrows ApiHttpError on HTTP 400/404/409/500 instead of masking as success', async () => {
    const g = globalThis as Record<string, unknown>;
    const prevFetch = g.fetch;

    for (const status of [400, 404, 409, 500]) {
      g.fetch = async () => ({
        ok: false,
        status,
        json: async () => ({ error: `Server rejected with ${status}` }),
      });

      try {
        await assert.rejects(
          () => confirmPendingAction('65f100000000000000000001', 'Summary'),
          (err: unknown) => err instanceof ApiHttpError && err.status === status
        );
        await assert.rejects(
          () => cancelPendingAction('65f100000000000000000001'),
          (err: unknown) => err instanceof ApiHttpError && err.status === status
        );
      } finally {
        if (prevFetch === undefined) delete g.fetch;
        else g.fetch = prevFetch;
      }
    }
  });

  it('createPendingAction POSTs /api/actions when online and falls back to local- on network error', async () => {
    const g = globalThis as Record<string, unknown>;
    const prevFetch = g.fetch;
    let capturedUrl = '';
    let capturedMethod = '';

    g.fetch = async (url: string, init?: { method?: string }) => {
      capturedUrl = url;
      capturedMethod = init?.method ?? '';
      return {
        ok: true,
        status: 201,
        json: async () => ({
          success: true,
          pendingActionId: '65f100000000000000000099',
        }),
      };
    };

    try {
      const online = await createPendingAction({
        task: 'pay_bill',
        slots: { amount: 1420 },
        readbackText: 'Pay CESC bill',
        language: 'en',
      });
      assert.ok(capturedUrl.endsWith('/api/actions'));
      assert.equal(capturedMethod, 'POST');
      assert.equal(online.pendingActionId, '65f100000000000000000099');
      assert.equal(online.isLocal, false);

      g.fetch = async () => {
        throw new Error('ECONNREFUSED');
      };

      const offline = await createPendingAction({
        task: 'pay_bill',
        slots: { amount: 1420 },
        readbackText: 'Pay CESC bill',
        language: 'en',
      });
      assert.equal(offline.isLocal, true);
      assert.ok(offline.pendingActionId.startsWith('local-'));
    } finally {
      if (prevFetch === undefined) delete g.fetch;
      else g.fetch = prevFetch;
    }
  });

  it('maskPhone handles single-space, multi-space, and short inputs safely without exposing digits', () => {
    assert.equal(maskPhone('+91 9831012345'), '+91 ••••• •••45');
    assert.equal(maskPhone('+91 98310 12345'), '+91 98310 •••45');
    assert.equal(maskPhone('+919831012345'), '+91 ••••• •••45');
    assert.equal(maskPhone('12 34'), '+91 ••••• •••••');
    assert.equal(maskPhone('5'), '+91 ••••• •••••');
    assert.equal(maskPhone(''), '+91 ••••• •••00');
  });

  it('getMeLive distinguishes live server responses from offline fallback', async () => {
    const g = globalThis as Record<string, unknown>;
    const prevFetch = g.fetch;
    try {
      g.fetch = async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            _id: 'demo_user_kolkata',
            name: 'Demo User (Gariahat)',
            preferredLanguage: 'en',
            homeAddress: 'Salt Lake, Kolkata',
            cescConsumerId: 'CESC-700019',
            voiceRate: 0.75,
          },
        }),
      });
      const live = await getMeLive();
      assert.equal(live.isFallback, false);
      assert.equal(live.profile.voiceRate, 0.75);

      g.fetch = async () => {
        throw new Error('offline');
      };
      const offline = await getMeLive();
      assert.equal(offline.isFallback, true);
    } finally {
      if (prevFetch === undefined) delete g.fetch;
      else g.fetch = prevFetch;
    }
  });
});
