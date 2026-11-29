import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Contact } from '../models/Contact.js';
import { FavouriteItem } from '../models/FavouriteItem.js';
import { PendingAction, IPendingAction } from '../models/PendingAction.js';
import { understandUtterance } from '../services/llm/llm.service.js';
import {
  ActiveTaskId,
  FallbackContact,
  FallbackFavourite,
  isExplicitNo,
  maskPhone,
} from '../services/llm/keywordFallback.js';
import {
  cancelPendingAction,
  createPendingAction,
  updatePendingAction,
} from '../services/pendingAction.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function canQueryModel(model: unknown, methodName: string): boolean {
  if (mongoose.connection.readyState === 1) return true;
  const modelFn = (model as Record<string, unknown>)[methodName];
  const baseFn = (mongoose.Model as unknown as Record<string, unknown>)[methodName];
  return typeof modelFn === 'function' && modelFn !== baseFn;
}

async function resolveQuery<T>(resultOrQuery: unknown): Promise<T> {
  if (
    resultOrQuery &&
    typeof (resultOrQuery as { lean?: () => Promise<T> }).lean === 'function'
  ) {
    return (resultOrQuery as { lean: () => Promise<T> }).lean();
  }
  return (await resultOrQuery) as T;
}

export const understand = asyncHandler(async (req: Request, res: Response) => {
  const {
    transcript,
    language,
    pendingActionId,
    existingTask,
    existingSlots,
    missingField,
    inConfirmationPhase,
  } = req.body;
  const userId = req.userId || 'demo_user_kolkata';
  const userHome = req.user?.homeAddress;
  const userConsumerId = req.user?.cescConsumerId;

  // 1. Load user's DB contacts & favourites (guarded against Mongoose buffering in no-Mongo unit tests)
  let contacts: FallbackContact[] = [];
  let favourites: FallbackFavourite[] = [];

  if (canQueryModel(Contact, 'find')) {
    try {
      const docs = await resolveQuery<Array<Record<string, any>>>(Contact.find({ userId }));
      if (Array.isArray(docs)) {
        contacts = docs.map((c) => ({
          name: String(c.name || ''),
          relation: String(c.relation || 'Family'),
          phone: c.phone ? String(c.phone) : undefined,
          phoneMask: maskPhone(c.phone ? String(c.phone) : undefined),
          aliases: Array.isArray(c.aliases) ? c.aliases.map(String) : [],
          isEmergency: Boolean(c.isEmergency),
        }));
      }
    } catch {
      contacts = [];
    }
  }

  if (canQueryModel(FavouriteItem, 'find')) {
    try {
      const docs = await resolveQuery<Array<Record<string, any>>>(
        FavouriteItem.find({ userId })
      );
      if (Array.isArray(docs)) {
        favourites = docs.map((f) => ({
          label: String(f.label || ''),
          price: typeof f.price === 'number' ? f.price : undefined,
          aliases: Array.isArray(f.aliases) ? f.aliases.map(String) : [],
        }));
      }
    } catch {
      favourites = [];
    }
  }

  // 2. Load active PendingAction if pendingActionId is valid and owned by userId
  let activeAction: IPendingAction | null = null;
  if (
    pendingActionId &&
    mongoose.isValidObjectId(pendingActionId) &&
    canQueryModel(PendingAction, 'findOne')
  ) {
    try {
      const found = await PendingAction.findOne({ _id: pendingActionId, userId });
      if (
        found &&
        found.userId === userId &&
        found.status === 'pending' &&
        new Date(found.expiresAt) > new Date()
      ) {
        activeAction = found;
      }
    } catch {
      activeAction = null;
    }
  }

  const bodyExistingTask =
    typeof existingTask === 'string'
      ? (existingTask as ActiveTaskId)
      : (existingTask?.task as ActiveTaskId | undefined);
  const bodyExistingSlots =
    (typeof existingTask === 'object' && existingTask?.data) || existingSlots || undefined;

  const effectiveTask =
    (activeAction?.task as ActiveTaskId | undefined) ?? bodyExistingTask ?? null;
  const effectiveSlots =
    (activeAction?.slots as Record<string, unknown> | undefined) ?? bodyExistingSlots ?? {};
  const effectiveMissingField = activeAction
    ? activeAction.missingField ?? null
    : missingField ?? null;
  const effectiveInConfirmation = Boolean(inConfirmationPhase) && Boolean(effectiveTask);

  // 3. Understand utterance with DB context & multi-turn state
  const result = await understandUtterance({
    transcript,
    language,
    userHome,
    userConsumerId,
    contacts,
    favourites,
    multiTurn: effectiveTask
      ? {
          existingTask: effectiveTask,
          existingSlots: effectiveSlots,
          missingField: effectiveMissingField,
          inConfirmationPhase: effectiveInConfirmation,
        }
      : undefined,
  });

  // 4. Create, update, or cancel PendingAction safely
  let newPendingActionId: string | null = null;
  const isUnknown = result.task === 'unknown';

  if (isUnknown) {
    if (activeAction && isExplicitNo(transcript) && canQueryModel(PendingAction, 'findOneAndUpdate')) {
      try {
        await cancelPendingAction(activeAction._id.toString(), userId);
      } catch {
        // ignore offline cancellation failure
      }
    }
    newPendingActionId = null;
  } else if (effectiveInConfirmation && !result.needsConfirmation) {
    // Explicit confirmation during confirmation phase: preserve verified active pendingActionId only
    newPendingActionId = activeAction ? activeAction._id.toString() : null;
  } else if (result.needsConfirmation || result.missingField) {
    if (
      activeAction &&
      activeAction.task === result.task &&
      canQueryModel(PendingAction, 'findOneAndUpdate')
    ) {
      try {
        await updatePendingAction(activeAction._id.toString(), userId, {
          slots: result.slots,
          missingField: result.missingField ?? null,
          readbackText: result.replyText,
          language: result.language,
        });
      } catch {
        // ignore offline update failure
      }
      newPendingActionId = activeAction._id.toString();
    } else if (canQueryModel(PendingAction, 'create')) {
      try {
        const action = await createPendingAction(
          userId,
          result.task,
          result.slots,
          result.replyText,
          result.language,
          result.missingField ?? null
        );
        newPendingActionId = action._id.toString();
      } catch {
        newPendingActionId = result.needsConfirmation ? `local-${Date.now()}` : null;
      }
    } else {
      newPendingActionId = result.needsConfirmation ? `local-${Date.now()}` : null;
    }
  }

  res.json({
    pendingActionId: isUnknown ? null : newPendingActionId,
    language: result.language,
    task: result.task,
    details: isUnknown
      ? null
      : {
          task: result.task,
          data: result.slots,
        },
    missingField: result.missingField ?? null,
    replyText: result.replyText,
    needsConfirmation: isUnknown ? false : result.needsConfirmation,
    decisionSource: result.decisionSource || 'keywordFallback',
    source: result.decisionSource === 'llm' ? 'llm' : 'fallback',
  });
});
