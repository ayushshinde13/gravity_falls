import { z } from 'zod';

export const actionParamSchema = z.object({
  id: z.string().min(1, 'Action ID is required'),
});

export type ActionParam = z.infer<typeof actionParamSchema>;
