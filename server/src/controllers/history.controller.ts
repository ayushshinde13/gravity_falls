import { Request, Response } from 'express';
import { ActionLog } from '../models/ActionLog.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getHistory = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const history = await ActionLog.find({ userId }).sort({ createdAt: -1 }).limit(50);
  res.json({ success: true, count: history.length, data: history });
});

export const deleteHistory = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const result = await ActionLog.deleteMany({ userId });
  res.json({
    success: true,
    count: result.deletedCount ?? 0,
    message: 'History cleared successfully',
  });
});
