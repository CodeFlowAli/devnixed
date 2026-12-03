import { logger } from './logger.ts';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function badRequest(message: string, details?: unknown, code = 'BAD_REQUEST') {
  return new AppError(400, code, message, details);
}

export function unauthorized(message = 'Authentication required.', code = 'UNAUTHORIZED') {
  return new AppError(401, code, message);
}

export function forbidden(message = 'You do not have permission to perform this action.', code = 'FORBIDDEN') {
  return new AppError(403, code, message);
}

export function notFound(message = 'Requested resource was not found.', code = 'NOT_FOUND') {
  return new AppError(404, code, message);
}

export function conflict(message: string, code = 'CONFLICT') {
  return new AppError(409, code, message);
}

export function tooManyRequests(message = 'Too many requests. Please try again shortly.') {
  return new AppError(429, 'RATE_LIMITED', message);
}

export function sanitizePostgrestError(err: {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}): AppError {
  const code = String(err?.code || '');
  const rawMessage = String(err?.message || '');

  logger.error('Database query error', {
    pgCode: code || 'unknown',
    message: rawMessage.slice(0, 400),
    details: err?.details ? String(err.details).slice(0, 300) : undefined,
    hint: err?.hint ? String(err.hint).slice(0, 200) : undefined,
  });

  if (code === '23505') {
    if (rawMessage.includes('email')) {
      return conflict('An account or record with this email address already exists.');
    }
    if (rawMessage.includes('admission_no')) {
      return conflict('A student with this admission number already exists in your school.');
    }
    if (rawMessage.includes('employee_id')) {
      return conflict('A faculty or staff member with this employee ID already exists in your school.');
    }
    return conflict('A record with these unique details already exists.');
  }
  if (code === '23503') {
    return badRequest('Referenced record does not exist or belongs to another workspace.');
  }
  if (code === '23502') {
    return badRequest('One or more required fields are missing.');
  }
  if (code === '22P02') {
    return badRequest('Invalid identifier or input format.');
  }
  if (code === '23514') {
    return badRequest('Submitted value violates field validation rules.');
  }
  if (code === '22001') {
    return badRequest('One of the submitted text fields exceeds the maximum allowed length.');
  }
  if (code === '42703' || code === 'PGRST204') {
    return new AppError(
      500,
      'SCHEMA_OUT_OF_DATE',
      'Database schema is missing a required column. Please apply migration 008 in Supabase SQL Editor and retry.'
    );
  }
  if (code === '42P10') {
    return new AppError(
      500,
      'SCHEMA_CONSTRAINT_MISSING',
      'Database unique constraint is missing. Please apply migration 008 in Supabase SQL Editor and retry.'
    );
  }
  if (code === '42P01' || code === 'PGRST205') {
    return new AppError(
      500,
      'SCHEMA_TABLE_MISSING',
      'Required database table is missing. Please apply all SQL migrations in Supabase SQL Editor.'
    );
  }
  if (code === 'P0001') {
    const cleanMessage = rawMessage.replace(/^[A-Z0-9_]+:\s*/i, '').trim();
    if (rawMessage.includes('PLAN_LIMIT_REACHED')) {
      return forbidden(cleanMessage || 'Plan capacity limit reached for your current subscription.', 'PLAN_LIMIT_REACHED');
    }
    if (rawMessage.includes('SUBSCRIPTION_EXPIRED_READ_ONLY')) {
      return forbidden(
        cleanMessage || 'Your school subscription has expired. Renew your plan to add or edit records.',
        'SUBSCRIPTION_EXPIRED_READ_ONLY'
      );
    }
    if (rawMessage.includes('SUBSCRIPTION_INACTIVE')) {
      return forbidden(
        cleanMessage || 'School subscription is not active. Contact platform administration.',
        'SUBSCRIPTION_INACTIVE'
      );
    }
    if (rawMessage.includes('AUDIT_LOG_IMMUTABLE')) {
      return forbidden('Audit logs are immutable and cannot be altered or deleted.', 'AUDIT_LOG_IMMUTABLE');
    }
    return forbidden(cleanMessage || 'Action blocked by school subscription policy.');
  }
  if (code === 'P0002') {
    const cleanMessage = rawMessage.replace(/^[A-Z0-9_]+:\s*/i, '').trim();
    return notFound(cleanMessage || 'Requested record was not found.');
  }
  if (code === '22023') {
    const cleanMessage = rawMessage.replace(/^[A-Z0-9_]+:\s*/i, '').trim();
    return badRequest(cleanMessage || 'Invalid request parameters.');
  }

  return new AppError(
    500,
    'DATABASE_ERROR',
    'Database operation failed. Please check server logs or verify latest migrations are applied.'
  );
}

export interface PaginationQueryResult {
  page: number;
  limit: number;
  offset: number;
  search: string;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export function parsePagination(
  req: { query?: Record<string, unknown> },
  allowedSortFields: string[] = ['created_at'],
  defaultLimit = 25,
  maxLimit = 200
): PaginationQueryResult {
  const q = req.query || {};
  const page = Math.max(1, Number.parseInt(String(q.page || '1'), 10) || 1);
  const rawLimit = Number.parseInt(String(q.limit || String(defaultLimit)), 10) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(1, rawLimit));
  const offset = (page - 1) * limit;
  const search = typeof q.search === 'string' ? q.search.trim().slice(0, 120) : '';
  const requestedSort = typeof q.sortBy === 'string' ? q.sortBy.trim() : '';
  const sortBy = allowedSortFields.includes(requestedSort)
    ? requestedSort
    : allowedSortFields[0] || 'created_at';
  const sortOrder = String(q.sortOrder || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc';
  return { page, limit, offset, search, sortBy, sortOrder };
}

export function sendSuccess<T>(
  res: { status: (code: number) => { json: (body: unknown) => unknown } },
  data: T,
  message?: string,
  statusCode = 200
) {
  return res.status(statusCode).json({
    success: true,
    ...(message ? { message } : {}),
    data,
  });
}

export function sendPaginated<T>(
  res: { status: (code: number) => { json: (body: unknown) => unknown } },
  items: T[],
  total: number,
  pg: PaginationQueryResult,
  metaExtra?: Record<string, unknown>
) {
  return res.status(200).json({
    success: true,
    data: items,
    pagination: {
      page: pg.page,
      limit: pg.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / Math.max(1, pg.limit))),
      ...(metaExtra || {}),
    },
  });
}

