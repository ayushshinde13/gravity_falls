import mongoose, { Schema, Document } from 'mongoose';

export interface IActionLog extends Document {
  userId: string;
  task: string;
  summary: string;
  metadata: Record<string, unknown>;
  status: 'completed' | 'cancelled';
  createdAt: Date;
}

const actionLogSchema = new Schema<IActionLog>(
  {
    userId: { type: String, required: true, index: true },
    task: { type: String, required: true },
    summary: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ['completed', 'cancelled'],
      default: 'completed',
    },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

actionLogSchema.index({ userId: 1, createdAt: -1 });

export const ActionLog = mongoose.model<IActionLog>('ActionLog', actionLogSchema);
