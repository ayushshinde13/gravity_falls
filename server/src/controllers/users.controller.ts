import { Request, Response } from 'express';
import { User } from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  res.json({ success: true, data: req.user });
});

export const updateMe = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const updated = await User.findByIdAndUpdate(userId, req.body, { new: true });
  if (!updated) {
    throw ApiError.notFound('User not found');
  }
  res.json({ success: true, data: updated });
});
