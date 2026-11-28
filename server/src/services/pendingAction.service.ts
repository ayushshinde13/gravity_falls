import { PendingAction, IPendingAction } from '../models/PendingAction.js';
import { ActionLog } from '../models/ActionLog.js';
import { executeIntent, IntentExecutionResult } from './intents/index.js';
import { ApiError } from '../utils/ApiError.js';

const EXPIRY_MINUTES = 5;

export async function createPendingAction(
  userId: string,
  task: string,
  slots: Record<string, any>,
  readbackText: string,
  language = 'en'
): Promise<IPendingAction> {
  const expiresAt = new Date(Date.now() + EXPIRY_MINUTES * 60 * 1000);

  return PendingAction.create({
    userId,
    task,
    slots,
    readbackText,
    language,
    status: 'pending',
    expiresAt,
  });
}

export async function confirmPendingAction(
  id: string,
  userId: string
): Promise<{ task: string; summary: string; data: Record<string, any> }> {
  // 1. Atomic status transition from pending -> confirmed (prevents double confirmation)
  const action = await PendingAction.findOneAndUpdate(
    { _id: id, status: 'pending' },
    { status: 'confirmed' },
    { new: false }
  );

  if (!action) {
    // Check if it already exists in another status or doesn't exist
    const existing = await PendingAction.findById(id);
    if (existing) {
      if (existing.status === 'confirmed') {
        throw new ApiError(409, 'Action has already been confirmed (double execution blocked).');
      }
      if (existing.status === 'cancelled') {
        throw new ApiError(400, 'Action was previously cancelled.');
      }
    }
    throw ApiError.notFound('Pending action not found or already processed.');
  }

  // 2. Always check expiresAt in code (5 minute expiry) because Mongo TTL deletion is not instant
  if (new Date() > new Date(action.expiresAt)) {
    await PendingAction.findByIdAndUpdate(id, { status: 'expired' });
    throw ApiError.badRequest('This action has expired. Please speak your request again.');
  }

  // 3. Execute intent handler ONLY after atomic confirm succeeds
  const execution: IntentExecutionResult = await executeIntent(action.task, userId, action.slots);

  // 4. Record to ActionLog
  try {
    await ActionLog.create({
      userId,
      task: action.task,
      summary: execution.summary,
      metadata: execution.data,
      status: 'completed',
      createdAt: new Date(),
    });
  } catch {
    // If MongoDB logging is offline or buffered in test, proceed without crashing
  }

  return {
    task: action.task,
    summary: execution.summary,
    data: execution.data,
  };
}

export async function cancelPendingAction(
  id: string,
  userId: string
): Promise<{ success: boolean; message: string }> {
  const action = await PendingAction.findOneAndUpdate(
    { _id: id, status: 'pending' },
    { status: 'cancelled' },
    { new: true }
  );

  if (!action) {
    const existing = await PendingAction.findById(id);
    if (!existing) {
      throw ApiError.notFound('Action not found.');
    }
    return { success: true, message: `Action already in status: ${existing.status}` };
  }

  // Record cancellation in ActionLog
  try {
    await ActionLog.create({
      userId,
      task: action.task,
      summary: `Cancelled: ${action.task}`,
      metadata: action.slots,
      status: 'cancelled',
      createdAt: new Date(),
    });
  } catch {
    // proceed if db offline
  }

  return { success: true, message: 'Action cancelled successfully.' };
}
