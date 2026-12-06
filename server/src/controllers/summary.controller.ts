import { Request, Response } from 'express';
import { Reminder } from '../models/Reminder.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getSummary = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId || 'demo_user_india';
  const consumerId = req.user?.cescConsumerId || 'EB-700019';

  let nextReminder = null;
  try {
    nextReminder = await Reminder.findOne({ userId, active: true }).sort({ scheduleTime: 1 });
  } catch {
    // fallback
  }

  const dueBill = {
    provider: 'State Electricity Board (BBPS)',
    consumerId,
    amount: 1420,
    dueDate: '15th of this month',
    status: 'unpaid',
    isDemo: true,
  };

  res.json({
    success: true,
    data: {
      nextReminder: nextReminder
        ? {
            medicine: nextReminder.medicine,
            time: nextReminder.scheduleTime,
            repeat: nextReminder.repeat,
          }
        : {
            medicine: 'Metformin (500mg)',
            time: '8:00 PM',
            repeat: 'daily',
          },
      dueBill,
    },
  });
});
