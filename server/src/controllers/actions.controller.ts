import { Request, Response } from 'express';
import {
  createPendingAction,
  confirmPendingAction,
  cancelPendingAction,
} from '../services/pendingAction.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createAction = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const { task, slots, readbackText, language } = req.body;

  const action = await createPendingAction(
    userId,
    task,
    slots ?? {},
    readbackText || task,
    language || 'en',
    null
  );

  res.status(201).json({
    success: true,
    pendingActionId: action._id.toString(),
    task: action.task,
    details: {
      task: action.task,
      data: action.slots,
    },
  });
});

export const confirmAction = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const userId = req.userId || 'demo_user_kolkata';

  const result = await confirmPendingAction(id, userId);
  res.json({
    success: true,
    task: result.task,
    summary: result.summary,
    data: result.data,
  });
});

export const cancelAction = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const userId = req.userId || 'demo_user_kolkata';

  const result = await cancelPendingAction(id, userId);
  res.json(result);
});
