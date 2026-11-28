import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { confirmPendingAction } from '../src/services/pendingAction.service.js';
import { PendingAction } from '../src/models/PendingAction.js';
import { ActionLog } from '../src/models/ActionLog.js';
import { ApiError } from '../src/utils/ApiError.js';

describe('PendingAction Confirmation & Expiration Rules', () => {
  it('blocks double confirmation atomically', async () => {
    let callCount = 0;
    const originalFindOneAndUpdate = PendingAction.findOneAndUpdate;
    const originalFindById = PendingAction.findById;
    const originalActionLogCreate = ActionLog.create;

    (ActionLog as any).create = async function () {
      return {};
    };

    (PendingAction as any).findOneAndUpdate = async function (filter: any, update: any) {
      callCount += 1;
      if (callCount === 1) {
        return {
          _id: 'action_123',
          userId: 'demo_user',
          task: 'book_cab',
          slots: { pickup: 'Home', drop: 'Station', ac: false, fareEstimate: 180 },
          readbackText: 'Book cab?',
          language: 'en',
          status: 'pending',
          expiresAt: new Date(Date.now() + 60000),
        };
      }
      return null;
    };

    (PendingAction as any).findById = async function () {
      return {
        _id: 'action_123',
        status: 'confirmed',
      };
    };

    try {
      // First confirm: succeeds
      const res1 = await confirmPendingAction('action_123', 'demo_user');
      assert.equal(res1.task, 'book_cab');
      assert.ok(res1.summary.includes('Demo'));

      // Second confirm (e.g. accidental double tap): MUST fail with 409 Conflict
      await assert.rejects(
        async () => {
          await confirmPendingAction('action_123', 'demo_user');
        },
        (err: any) => {
          return err instanceof ApiError && err.statusCode === 409;
        },
        'Expected double-confirm to be blocked with 409 Conflict'
      );
    } finally {
      PendingAction.findOneAndUpdate = originalFindOneAndUpdate;
      PendingAction.findById = originalFindById;
      ActionLog.create = originalActionLogCreate;
    }
  });

  it('rejects expired pending action even before MongoDB TTL collection cleans it up', async () => {
    const originalFindOneAndUpdate = PendingAction.findOneAndUpdate;
    const originalFindByIdAndUpdate = PendingAction.findByIdAndUpdate;

    (PendingAction as any).findOneAndUpdate = async function () {
      // Returns an action that expired 2 minutes ago
      return {
        _id: 'expired_123',
        userId: 'demo_user',
        task: 'pay_bill',
        slots: { consumerId: 'CESC-700019', amount: 1420 },
        readbackText: 'Pay CESC bill?',
        language: 'en',
        status: 'pending',
        expiresAt: new Date(Date.now() - 120000), // 2 mins ago
      };
    };

    (PendingAction as any).findByIdAndUpdate = async function () {
      return {};
    };

    try {
      await assert.rejects(
        async () => {
          await confirmPendingAction('expired_123', 'demo_user');
        },
        (err: any) => {
          return err instanceof ApiError && err.statusCode === 400 && err.message.includes('expired');
        },
        'Expected expired action to be rejected with 400 Bad Request'
      );
    } finally {
      PendingAction.findOneAndUpdate = originalFindOneAndUpdate;
      PendingAction.findByIdAndUpdate = originalFindByIdAndUpdate;
    }
  });
});
