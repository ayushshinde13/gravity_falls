import { z } from 'zod';

export const TaskIdSchema = z.enum([
  'book_cab',
  'pay_bill',
  'call_contact',
  'set_reminder',
  'order_items',
  'send_sos',
  'unknown',
]);

export type TaskId = z.infer<typeof TaskIdSchema>;

export const LlmUnderstandOutputSchema = z.object({
  language: z.enum(['bn', 'hi', 'en']),
  task: TaskIdSchema,
  slots: z.record(z.any()).default({}),
  missingField: z.string().nullable().default(null),
  replyText: z.string(),
  needsConfirmation: z.boolean().default(false),
  decisionSource: z.enum(['llm', 'keywordFallback']).optional(),
});

export type LlmUnderstandOutput = z.infer<typeof LlmUnderstandOutputSchema>;
