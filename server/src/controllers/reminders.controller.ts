import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Reminder } from '../models/Reminder.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

export const getReminders = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const reminders = await Reminder.find({ userId }).sort({ active: -1 });
  res.json({ success: true, count: reminders.length, data: reminders });
});

export const addReminder = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const reminder = await Reminder.create({
    userId,
    ...req.body,
  });
  res.status(201).json({ success: true, data: reminder });
});

export const deleteReminder = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_kolkata';
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw ApiError.badRequest('Invalid ID format');
  }
  const deleted = await Reminder.findOneAndDelete({ _id: id, userId });
  if (!deleted) {
    throw ApiError.notFound('Reminder not found');
  }
  res.json({ success: true, message: 'Reminder deleted successfully' });
});
