import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { confirmPendingAction } from '../src/services/pendingAction.service.js';
import { PendingAction } from '../src/models/PendingAction.js';
import { ActionLog } from '../src/models/ActionLog.js';
import { ApiError } from '../src/utils/ApiError.js';

describe('PendingAction Confirmation & Expiration Rules', () => {
  it('blocks double confirmation atomically', async () => {
    let callCount = 0;
    const actionId = '65f100000000000000000001';
    const originalFindOneAndUpdate = PendingAction.findOneAndUpdate;
    const originalFindOne = PendingAction.findOne;
    const originalActionLogCreate = ActionLog.create;

    (ActionLog as any).create = async function () {
      return {};
    };

    (PendingAction as any).findOneAndUpdate = async function (filter: any) {
      if (filter.userId && filter.userId !== 'demo_user') return null;
      callCount += 1;
      if (callCount === 1) {
        return {
          _id: actionId,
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

    (PendingAction as any).findOne = async function (filter: any) {
      if (filter.userId && filter.userId !== 'demo_user') return null;
      return {
        _id: actionId,
        userId: 'demo_user',
        status: 'confirmed',
      };
    };

    try {
      // First confirm: succeeds
      const res1 = await confirmPendingAction(actionId, 'demo_user');
      assert.equal(res1.task, 'book_cab');
      assert.ok(res1.summary.includes('Demo'));

      // Second confirm (e.g. accidental double tap): MUST fail with 409 Conflict
      await assert.rejects(
        async () => {
          await confirmPendingAction(actionId, 'demo_user');
        },
        (err: any) => {
          return err instanceof ApiError && err.statusCode === 409;
        },
        'Expected double-confirm to be blocked with 409 Conflict'
      );
    } finally {
      PendingAction.findOneAndUpdate = originalFindOneAndUpdate;
      PendingAction.findOne = originalFindOne;
      ActionLog.create = originalActionLogCreate;
    }
  });

  it('rejects expired pending action even before MongoDB TTL collection cleans it up', async () => {
    const expiredId = '65f100000000000000000002';
    const originalFindOneAndUpdate = PendingAction.findOneAndUpdate;
    let expiryUpdateFilter: any = null;
    let expiryUpdateDoc: any = null;

    (PendingAction as any).findOneAndUpdate = async function (filter: any, update: any) {
      if (filter.userId && filter.userId !== 'demo_user') return null;
      if (filter.status === 'pending') {
        // Returns an action that expired 2 minutes ago
        return {
          _id: expiredId,
          userId: 'demo_user',
          task: 'pay_bill',
          slots: { consumerId: 'CESC-700019', amount: 1420 },
          readbackText: 'Pay CESC bill?',
          language: 'en',
          status: 'pending',
          expiresAt: new Date(Date.now() - 120000), // 2 mins ago
        };
      }
      expiryUpdateFilter = filter;
      expiryUpdateDoc = update;
      return { _id: expiredId, userId: 'demo_user', ...update };
    };

    try {
      await assert.rejects(
        async () => {
          await confirmPendingAction(expiredId, 'demo_user');
        },
        (err: any) => {
          return err instanceof ApiError && err.statusCode === 400 && err.message.includes('expired');
        },
        'Expected expired action to be rejected with 400 Bad Request'
      );
      assert.deepEqual(expiryUpdateFilter, { _id: expiredId, userId: 'demo_user' });
      assert.deepEqual(expiryUpdateDoc, { status: 'expired' });
    } finally {
      PendingAction.findOneAndUpdate = originalFindOneAndUpdate;
    }
  });
});
