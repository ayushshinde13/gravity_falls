import { z } from 'zod';

export const understandRequestSchema = z.object({
  transcript: z
    .string()
    .min(1, 'Transcript cannot be empty')
    .max(1000, 'Transcript is too long (maximum 1000 characters)'),
  language: z.enum(['bn', 'hi', 'en']).default('bn'),
  pendingActionId: z.string().optional(),
});

export type UnderstandRequest = z.infer<typeof understandRequestSchema>;
