import { Request, Response } from 'express';
import { confirmPendingAction, cancelPendingAction } from '../services/pendingAction.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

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
