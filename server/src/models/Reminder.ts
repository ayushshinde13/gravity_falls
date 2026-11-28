import mongoose, { Schema, Document } from 'mongoose';

export interface IReminder extends Document {
  userId: string;
  medicine: string;
  scheduleTime: string;
  repeat: string;
  active: boolean;
}

const reminderSchema = new Schema<IReminder>(
  {
    userId: { type: String, required: true, index: true },
    medicine: { type: String, required: true },
    scheduleTime: { type: String, required: true },
    repeat: { type: String, default: 'daily' },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Reminder = mongoose.model<IReminder>('Reminder', reminderSchema);
