import { z } from 'zod';
import { TaskIdSchema } from '../services/llm/schema.js';

const ExistingTaskObjectSchema = z.object({
  task: TaskIdSchema.exclude(['unknown']),
  data: z.record(z.any()).optional(),
});

export const understandRequestSchema = z.object({
  transcript: z
    .string()
    .trim()
    .min(1, 'Transcript cannot be empty')
    .max(1000, 'Transcript is too long (maximum 1000 characters)'),
  language: z
    .enum(['bn', 'hi', 'en', 'mixed'])
    .default('bn')
    .transform((val): 'bn' | 'hi' | 'en' => (val === 'mixed' ? 'bn' : val)),
  pendingActionId: z.string().nullish(),
  existingTask: z.union([TaskIdSchema.exclude(['unknown']), ExistingTaskObjectSchema]).nullish(),
  existingSlots: z.record(z.any()).nullish(),
  missingField: z.string().nullish(),
  inConfirmationPhase: z.boolean().optional().default(false),
});

export type UnderstandRequest = z.infer<typeof understandRequestSchema>;
