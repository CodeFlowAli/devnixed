import { Request } from 'express';
import { getSupabaseClient } from '../config/supabase.ts';
import { AuthRequest } from '../types/express.ts';
import { logger, redactSensitive } from '../utils/logger.ts';

export interface AuditLogInput {
  schoolId?: string | null;
  actorUserId?: string | null;
  actorName: string;
  actorRole: string;
  module: string;
  action: string;
  targetEntity?: string;
  targetId?: string;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  metadata?: Record<string, unknown>;
  req?: Request | AuthRequest;
}

export function extractClientIp(req?: Request): string {
  if (!req) return '';
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '';
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  try {
    const supabase = getSupabaseClient();
    const safeMetadata = input.metadata
      ? (redactSensitive(input.metadata) as Record<string, unknown>)
      : {};
    const safeOldValue = input.oldValue
      ? (redactSensitive(input.oldValue) as Record<string, unknown>)
      : null;
    const safeNewValue = input.newValue
      ? (redactSensitive(input.newValue) as Record<string, unknown>)
      : null;

    const basePayload = {
      school_id: input.schoolId ?? null,
      actor_user_id: input.actorUserId ?? null,
      actor_name: input.actorName,
      actor_role: input.actorRole,
      module: input.module,
      action: input.action,
      target_entity: input.targetEntity ?? null,
      target_id: input.targetId ?? null,
      ip_address: extractClientIp(input.req),
      user_agent: String(input.req?.headers['user-agent'] || '').slice(0, 250),
      metadata: {
        ...safeMetadata,
        ...(safeOldValue ? { oldValue: safeOldValue } : {}),
        ...(safeNewValue ? { newValue: safeNewValue } : {}),
      },
    };

    const { error } = await supabase.from('audit_logs').insert({
      ...basePayload,
      old_value: safeOldValue,
      new_value: safeNewValue,
    });

    if (error && (error.code === '42703' || error.code === 'PGRST204')) {
      // Fallback if migration 008 old_value/new_value columns are not yet applied
      await supabase.from('audit_logs').insert(basePayload);
    }
  } catch (err) {
    logger.warn('Audit log write skipped', {
      module: input.module,
      action: input.action,
      reason: err instanceof Error ? err.message : 'unknown',
    });
  }
}
