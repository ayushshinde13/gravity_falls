import { Request, Response } from 'express';
import { User } from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const DEMO_USER_DEFAULTS = {
  name: 'Demo User (Gariahat)',
  preferredLanguage: 'bn' as const,
  homeAddress: 'Gariahat, Kolkata',
  cescConsumerId: 'CESC-700019',
  voiceRate: 0.86,
};

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  res.json({ success: true, data: req.user });
});

export const updateMe = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const setFields = (req.body || {}) as Record<string, unknown>;
  const setOnInsert: Record<string, unknown> = { _id: userId };

  for (const [key, value] of Object.entries(DEMO_USER_DEFAULTS)) {
    if (!(key in setFields)) {
      setOnInsert[key] = value;
    }
  }

  const updateDoc: Record<string, unknown> = { $setOnInsert: setOnInsert };
  if (Object.keys(setFields).length > 0) {
    updateDoc.$set = setFields;
  }

  const updated = await User.findOneAndUpdate({ _id: userId }, updateDoc, {
    new: true,
    upsert: true,
    runValidators: true,
    setDefaultsOnInsert: true,
  });

  res.json({ success: true, data: updated });
});
