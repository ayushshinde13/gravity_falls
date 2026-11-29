import { z } from 'zod';
import mongoose from 'mongoose';

export const objectIdParamSchema = z.object({
  id: z
    .string()
    .min(1, 'ID is required')
    .refine((val) => mongoose.isValidObjectId(val), {
      message: 'Invalid ID format',
    }),
});

export const createContactSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  relation: z.string().min(1, 'Relation is required'),
  phone: z.string().min(5, 'Valid phone number is required'),
  aliases: z.array(z.string()).default([]),
  isEmergency: z.boolean().default(false),
});

export const createReminderSchema = z.object({
  medicine: z.string().min(1, 'Medicine is required'),
  scheduleTime: z.string().min(1, 'Schedule time is required'),
  repeat: z.string().default('daily'),
});

export const createFavouriteSchema = z.object({
  label: z.string().min(1, 'Label is required'),
  category: z.string().default('General'),
  price: z.number().min(0, 'Price must be positive'),
  aliases: z.array(z.string()).default([]),
});

export const updateUserSchema = z.object({
  name: z.string().optional(),
  preferredLanguage: z.enum(['bn', 'hi', 'en']).optional(),
  homeAddress: z.string().optional(),
  cescConsumerId: z.string().optional(),
  voiceRate: z.number().min(0.5).max(1.5).optional(),
});
