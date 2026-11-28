import { Request, Response } from 'express';
import { understandUtterance } from '../services/llm/llm.service.js';
import { createPendingAction } from '../services/pendingAction.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const understand = asyncHandler(async (req: Request, res: Response) => {
  const { transcript, language, pendingActionId } = req.body;
  const userId = req.userId || 'demo_user_kolkata';
  const userHome = req.user?.homeAddress;
  const userConsumerId = req.user?.cescConsumerId;

  const result = await understandUtterance({
    transcript,
    language,
    userHome,
    userConsumerId,
  });

  let newPendingActionId: string | null = pendingActionId || null;

  if (result.needsConfirmation && result.task !== 'unknown') {
    try {
      const action = await createPendingAction(
        userId,
        result.task,
        result.slots,
        result.replyText,
        result.language
      );
      newPendingActionId = action._id.toString();
    } catch {
      // offline fallback action ID
      newPendingActionId = `local-${Date.now()}`;
    }
  }

  res.json({
    pendingActionId: newPendingActionId,
    language: result.language,
    task: result.task,
    details: {
      task: result.task,
      data: result.slots,
    },
    missingField: result.missingField,
    replyText: result.replyText,
    needsConfirmation: result.needsConfirmation,
    decisionSource: result.decisionSource || 'keywordFallback',
  });
});
