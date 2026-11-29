import { Request, Response, NextFunction } from 'express';
import { ZodError, ZodTypeAny } from 'zod';
import { ApiError } from '../utils/ApiError.js';

type ValidationTarget = 'body' | 'params' | 'query';

export const validate = (schema: ZodTypeAny, target: ValidationTarget = 'body') => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = await schema.parseAsync(req[target]);
      (req as unknown as Record<ValidationTarget, unknown>)[target] = parsed;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(ApiError.badRequest('Validation failed', err.errors));
      } else {
        next(err);
      }
    }
  };
};

export const validateParams = (schema: ZodTypeAny) => validate(schema, 'params');
