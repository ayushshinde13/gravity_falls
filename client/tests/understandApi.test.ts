import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { understandUtterance } from '../src/lib/api/understand';
import type { SavedContact } from '../src/types/intent';

describe('understandUtterance multi-turn payload & offline fallback', () => {
  it('transmits existingTask, existingSlots, missingField, inConfirmationPhase, and valid server pendingActionId', async () => {
    const g = globalThis as Record<string, unknown>;
    const prevFetch = g.fetch;
    let capturedUrl = '';
    let capturedMethod = '';
    let capturedBody: Record<string, unknown> = {};

    g.fetch = async (url: string, init?: { method?: string; body?: string }) => {
      capturedUrl = url;
      capturedMethod = init?.method ?? '';
      capturedBody = JSON.parse(init?.body ?? '{}');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          pendingActionId: '65f100000000000000000001',
          language: 'en',
          task: 'book_cab',
          details: { task: 'book_cab', data: { pickup: 'Home', drop: 'Station' } },
          missingField: 'ac',
          replyText: 'AC or Non-AC?',
          needsConfirmation: false,
        }),
      };
    };

    try {
      await understandUtterance(
        'Howrah Station',
        'en',
        { task: 'book_cab', data: { pickup: 'Home' } },
        'drop',
        false,
        '65f100000000000000000001'
      );

      assert.ok(capturedUrl.endsWith('/api/understand'));
      assert.equal(capturedMethod, 'POST');
      assert.equal(capturedBody.transcript, 'Howrah Station');
      assert.equal(capturedBody.language, 'en');
      assert.equal(capturedBody.pendingActionId, '65f100000000000000000001');
      assert.equal(capturedBody.existingTask, 'book_cab');
      assert.deepEqual(capturedBody.existingSlots, { pickup: 'Home' });
      assert.equal(capturedBody.missingField, 'drop');
      assert.equal(capturedBody.inConfirmationPhase, false);
    } finally {
      if (prevFetch === undefined) delete g.fetch;
      else g.fetch = prevFetch;
    }
  });

  it('omits non-24-hex local pendingActionId and sends inConfirmationPhase=true during confirmation', async () => {
    const g = globalThis as Record<string, unknown>;
    const prevFetch = g.fetch;
    let capturedBody: Record<string, unknown> = {};

    g.fetch = async (_url: string, init?: { body?: string }) => {
      capturedBody = JSON.parse(init?.body ?? '{}');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          pendingActionId: null,
          language: 'en',
          task: 'book_cab',
          details: { task: 'book_cab', data: { pickup: 'Home', drop: 'Station', ac: true } },
          missingField: null,
          replyText: 'Confirm?',
          needsConfirmation: true,
        }),
      };
    };

    try {
      await understandUtterance(
        'make it AC',
        'en',
        { task: 'book_cab', data: { pickup: 'Home', drop: 'Station', ac: false } },
        null,
        true,
        'local-12345'
      );

      assert.equal(capturedBody.pendingActionId, undefined);
      assert.equal(capturedBody.inConfirmationPhase, true);
      assert.equal(capturedBody.existingTask, 'book_cab');
    } finally {
      if (prevFetch === undefined) delete g.fetch;
      else g.fetch = prevFetch;
    }
  });

  it('falls back to local NLU with loaded context when fetch fails', async () => {
    const g = globalThis as Record<string, unknown>;
    const prevFetch = g.fetch;
    g.fetch = async () => {
      throw new Error('Network offline');
    };

    const customContacts: SavedContact[] = [
      {
        id: 'c99',
        name: 'Koushik',
        relation: 'Brother',
        phoneMask: '+91 98300 •••99',
        aliases: ['koushik'],
      },
    ];

    try {
      const res = await understandUtterance('Call Koushik', 'en', null, null, false, null, {
        contacts: customContacts,
        homeAddress: 'Salt Lake, Kolkata',
      });

      assert.equal(res.source, 'offline');
      assert.equal(res.task, 'call_contact');
      assert.equal(res.details?.task, 'call_contact');
      if (res.details?.task === 'call_contact') {
        assert.equal(res.details.data.contactName, 'Koushik');
      }
      assert.ok(res.pendingActionId?.startsWith('local-'));
    } finally {
      if (prevFetch === undefined) delete g.fetch;
      else g.fetch = prevFetch;
    }
  });
});
