import cors from 'cors';
import { env } from './env.js';

const LOCAL_DEV_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
const DEFAULT_DEPLOYED_ORIGINS = ['https://gravity-falls-bice.vercel.app'];

export function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

export function parseAllowedOrigins(clientUrlRaw: string, extraOriginsRaw?: string): Set<string> {
  const allowed = new Set<string>(DEFAULT_DEPLOYED_ORIGINS.map(normalizeOrigin));
  for (const raw of [clientUrlRaw, extraOriginsRaw ?? '']) {
    for (const part of raw.split(',')) {
      const normalized = normalizeOrigin(part);
      if (normalized) {
        allowed.add(normalized);
      }
    }
  }
  return allowed;
}

export function isOriginAllowed(origin: string | undefined, allowedOrigins: Set<string>): boolean {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);
  return allowedOrigins.has(normalized) || LOCAL_DEV_ORIGIN_RE.test(normalized);
}

const allowedOrigins = parseAllowedOrigins(env.CLIENT_URL, env.CORS_ORIGINS);

export const corsMiddleware = cors({
  origin: (origin, callback) => {
    if (isOriginAllowed(origin, allowedOrigins)) {
      callback(null, true);
      return;
    }
    callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
});
