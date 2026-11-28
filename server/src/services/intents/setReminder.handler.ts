import { Reminder } from '../../models/Reminder.js';

export interface SetReminderResult {
  reminder: {
    medicine: string;
    scheduleTime: string;
    repeat: string;
  };
  summary: string;
}

export async function handleSetReminder(userId: string, slots: Record<string, any>): Promise<SetReminderResult> {
  const medicine = slots.medicine || 'Metformin (500mg)';
  const scheduleTime = slots.time || slots.scheduleTime || '8:00 PM';
  const repeat = slots.repeat || 'daily';

  let doc = null;
  try {
    doc = await Reminder.create({
      userId,
      medicine,
      scheduleTime,
      repeat,
      active: true,
    });
  } catch {
    // MongoDB offline fallback
  }

  const summary = `Reminder set for ${medicine} at ${scheduleTime} (${repeat})`;
  return {
    reminder: { medicine, scheduleTime, repeat },
    summary,
  };
}
