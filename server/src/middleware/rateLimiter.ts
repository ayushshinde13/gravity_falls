import rateLimit from 'express-rate-limit';

export const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path.startsWith('/api/voice') || req.path.startsWith('/voice'),
  message: { success: false, error: 'Too many requests, please try again later.' },
});
