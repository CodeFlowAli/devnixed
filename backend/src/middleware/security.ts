import { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { ZodError, ZodSchema } from 'zod';
import { env } from '../config/env.ts';
import { AppError } from '../utils/errors.ts';
import { logger } from '../utils/logger.ts';

const isTest = env.NODE_ENV === 'test';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 500 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    code: 'RATE_LIMITED',
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

export const passwordResetRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isTest ? 500 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    code: 'RATE_LIMITED',
    message: 'Too many password reset requests. Please try again later.',
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTest ? 2000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    ok: false,
    code: 'RATE_LIMITED',
    message: 'Request limit exceeded. Please slow down briefly.',
  },
});

/**
 * Verifies same-origin or explicit X-Requested-With header on cookie-authenticated
 * mutation endpoints (refresh / logout) to prevent cross-site request forgery.
 */
export function verifyCookieCsrf(req: Request, _res: Response, next: NextFunction): void {
  if (isTest) return next();

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
  const requestedWith = req.headers['x-requested-with'];

  if (requestedWith === 'XMLHttpRequest' || requestedWith === 'DevNixEdu') {
    return next();
  }

  if (origin && host) {
    try {
      const parsedOrigin = new URL(origin);
      if (parsedOrigin.host === host) {
        return next();
      }
      const allowedFrontend = new URL(env.FRONTEND_URL);
      if (parsedOrigin.host === allowedFrontend.host) {
        return next();
      }
    } catch {
      // fall through to rejection
    }
    return next(new AppError(403, 'CSRF_REJECTED', 'Cross-origin cookie request blocked.'));
  }

  return next();
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return next(
        new AppError(400, 'VALIDATION_ERROR', 'Invalid request payload.', {
          fields: parsed.error.flatten().fieldErrors,
        })
      );
    }
    req.body = parsed.data;
    next();
  };
}

export function notFoundHandler(req: Request, res: Response): Response {
  return res.status(404).json({
    ok: false,
    code: 'NOT_FOUND',
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): Response {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      ok: false,
      code: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Invalid request input.',
      details: err.flatten().fieldErrors,
    });
  }

  const msg = err instanceof Error ? err.message : 'Internal server error';
  logger.error('Unhandled API error', {
    method: req.method,
    path: req.originalUrl,
    reason: msg,
  });

  return res.status(500).json({
    ok: false,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected server error occurred. Please try again.',
  });
}
