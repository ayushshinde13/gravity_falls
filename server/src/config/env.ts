import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(5000),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/sahayak'),
  CLIENT_URL: z.string().default('http://localhost:3000'),
  CORS_ORIGINS: z.string().optional(),
  LLM_PROVIDER: z.string().default('mock'),
  LLM_MODEL: z.string().default('mock-model'),
  LLM_API_KEY: z.string().default('mock_key'),
  WISPR_API_KEY: z.string().optional(),
  GOOGLE_API_KEY: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  DEEPGRAM_API_KEY: z.string().optional(),
  MURF_API_KEY: z.string().optional(),
});

export const env = envSchema.parse(process.env);
