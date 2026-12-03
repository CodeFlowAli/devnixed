import { Request, Response } from 'express';
import { PaginationParams } from '../types/express.ts';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  message = 'OK',
  statusCode = 200
): Response {
  return res.status(statusCode).json({
    ok: true,
    message,
    data,
  });
}

export function sendPaginated<T>(
  res: Response,
  items: T[],
  total: number,
  pagination: PaginationParams,
  message = 'OK'
): Response {
  const totalPages = Math.max(1, Math.ceil(total / pagination.limit));
  return res.status(200).json({
    ok: true,
    message,
    data: items,
    meta: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages,
      hasNext: pagination.page < totalPages,
      hasPrev: pagination.page > 1,
    },
  });
}

export function parsePagination(
  req: Request,
  allowedSortFields: string[] = ['created_at'],
  defaultSort = 'created_at'
): PaginationParams {
  const rawPage = Number.parseInt(String(req.query.page || '1'), 10);
  const rawLimit = Number.parseInt(String(req.query.limit || '25'), 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 200) : 25;
  const offset = (page - 1) * limit;
  const search = String(req.query.search || '').trim();
  const requestedSort = String(req.query.sortBy || defaultSort).trim();
  const sortBy = allowedSortFields.includes(requestedSort) ? requestedSort : defaultSort;
  const sortOrder = String(req.query.sortOrder || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc';

  return { page, limit, offset, search, sortBy, sortOrder };
}

export function sanitizePostgrestError(
  err: { message?: string; code?: string; details?: string | null } | null
): AppError {
  if (!err) {
    return new AppError(500, 'DATABASE_ERROR', 'Unexpected database error.');
  }
  if (
    err.code === 'PGRST205' ||
    (err.message || '').includes('Could not find the table') ||
    (err.message || '').includes('Could not find the function')
  ) {
    return new AppError(
      503,
      'DATABASE_MIGRATIONS_REQUIRED',
      'Database migrations have not been applied. Run backend/supabase/migrations/001 through 006 in the Supabase SQL editor.'
    );
  }
  if (err.code === '23505') {
    return new AppError(409, 'DUPLICATE_RECORD', 'A record with these unique details already exists.');
  }
  if (err.code === '23503') {
    return new AppError(400, 'INVALID_REFERENCE', 'Referenced parent record does not exist.');
  }
  if (err.code === '23514' || err.code === '22P02') {
    return new AppError(400, 'VALIDATION_ERROR', 'Invalid data value or format supplied.');
  }
  if (err.code === 'P0001' && err.message === 'PLAN_LIMIT_REACHED') {
    return new AppError(
      409,
      'PLAN_LIMIT_REACHED',
      'Your current subscription plan limit has been reached.',
      err.details
    );
  }
  if (err.code === 'P0001' && err.message === 'PLAN_LIMIT_BELOW_CURRENT_USAGE') {
    return new AppError(
      409,
      'PLAN_LIMIT_BELOW_CURRENT_USAGE',
      'Selected plan limits cannot be lower than current school usage.',
      err.details
    );
  }
  if (err.code === 'P0001' && err.message === 'SUBSCRIPTION_INACTIVE') {
    return new AppError(403, 'SUBSCRIPTION_INACTIVE', 'School subscription is not active.');
  }
  return new AppError(500, 'DATABASE_ERROR', 'Database operation failed. Please check migrations and try again.');
}
