import mongoose, { Schema, Document } from 'mongoose';

export interface IPendingAction extends Document {
  userId: string;
  task: string;
  slots: Record<string, unknown>;
  missingField?: string | null;
  readbackText: string;
  language: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'expired';
  expiresAt: Date;
}

const pendingActionSchema = new Schema<IPendingAction>(
  {
    userId: { type: String, required: true, index: true },
    task: { type: String, required: true },
    slots: { type: Schema.Types.Mixed, default: {} },
    missingField: { type: String, default: null },
    readbackText: { type: String, required: true },
    language: { type: String, default: 'en' },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'expired'],
      default: 'pending',
    },
    expiresAt: {
      type: Date,
      required: true,
      expires: 0, // MongoDB TTL index (expires at the date specified)
    },
  },
  { timestamps: true }
);

export const PendingAction = mongoose.model<IPendingAction>('PendingAction', pendingActionSchema);
