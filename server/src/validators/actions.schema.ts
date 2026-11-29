import { z } from 'zod';
import mongoose from 'mongoose';
import { TaskIdSchema } from '../services/llm/schema.js';

export const actionParamSchema = z.object({
  id: z
    .string()
    .min(1, 'Action ID is required')
    .refine((val) => mongoose.isValidObjectId(val), {
      message: 'Invalid action ID format',
    }),
});

export const createActionSchema = z.object({
  task: TaskIdSchema.exclude(['unknown']),
  slots: z.record(z.any()).default({}),
  readbackText: z.string().min(1).optional(),
  language: z.enum(['bn', 'hi', 'en']).default('en'),
});

export type ActionParam = z.infer<typeof actionParamSchema>;
export type CreateActionInput = z.infer<typeof createActionSchema>;
