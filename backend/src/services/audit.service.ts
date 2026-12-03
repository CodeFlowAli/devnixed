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

    await supabase.from('audit_logs').insert({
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
      metadata: safeMetadata,
    });
  } catch (err) {
    // Audit logging failures should never crash primary business transactions
    logger.warn('Audit log write skipped', {
      module: input.module,
      action: input.action,
      reason: err instanceof Error ? err.message : 'unknown',
    });
  }
}
