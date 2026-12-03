import { getSupabaseClient } from '../config/supabase.ts';
import { logger } from '../utils/logger.ts';
import { OWNER_PARTNER_ROLES } from './subscription.service.ts';

export interface NotificationCreateInput {
  schoolId: string | null;
  recipientUserId?: string | null;
  recipientRole?: string | null;
  audience: string;
  category: string;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  dedupeKey?: string | null;
}

/**
 * Low-level safe insert into public.notifications.
 * Respects dedupe_key uniqueness silently (idempotent) and degrades gracefully if migration 008 is pending.
 */
export async function insertNotifications(rows: NotificationCreateInput[]): Promise<number> {
  if (rows.length === 0) return 0;
  try {
    const supabase = getSupabaseClient();
    const payload = rows.map((r) => ({
      school_id: r.schoolId,
      recipient_user_id: r.recipientUserId ?? null,
      recipient_role: r.recipientRole ?? null,
      audience: r.audience,
      category: r.category,
      title: r.title.slice(0, 240),
      message: r.message.slice(0, 2000),
      metadata: r.metadata ?? {},
      dedupe_key: r.dedupeKey ?? null,
      is_read: false,
    }));

    const { data, error } = await supabase
      .from('notifications')
      .insert(payload)
      .select('id');

    if (error) {
      if (error.code === '23505') {
        // Deduplicated notification already exists; insert non-duplicate rows individually
        let inserted = 0;
        for (const row of payload) {
          const single = await supabase.from('notifications').insert(row).select('id');
          if (!single.error) inserted += 1;
        }
        return inserted;
      }
      if (error.code === '42P01' || error.code === 'PGRST205') {
        logger.warn('notifications table not yet present; apply migration 008');
        return 0;
      }
      logger.warn('Failed to insert notifications', {
        code: error.code,
        message: error.message,
      });
      return 0;
    }

    return data?.length ?? 0;
  } catch (err) {
    logger.warn('Notification insert skipped', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
    return 0;
  }
}

/**
 * Fetch all active authorized School Admin / Owner / Partner users for a single school.
 */
export async function getSchoolAdminRecipients(schoolId: string): Promise<
  Array<{ userId: string; email: string; fullName: string; roleName: string }>
> {
  const supabase = getSupabaseClient();
  const { data: memberships } = await supabase
    .from('school_memberships')
    .select('user_id, role_name, status, users:user_id (id, email, full_name, is_active, status)')
    .eq('school_id', schoolId)
    .eq('status', 'Active');

  const recipients: Array<{ userId: string; email: string; fullName: string; roleName: string }> = [];
  const seen = new Set<string>();

  for (const row of memberships || []) {
    if (!OWNER_PARTNER_ROLES.has(String(row.role_name || ''))) continue;
    const u = Array.isArray(row.users) ? row.users[0] : row.users;
    if (!u || !u.id || u.is_active === false || u.status === 'Suspended') continue;
    if (seen.has(u.id)) continue;
    seen.add(u.id);
    recipients.push({
      userId: u.id,
      email: String(u.email || ''),
      fullName: String(u.full_name || 'School Admin'),
      roleName: String(row.role_name || 'School Admin'),
    });
  }

  return recipients;
}

/**
 * Notify ONLY the authorized School Admin / Owner / Partner accounts of one specific school.
 * NEVER leaks to other schools or Super Admin.
 */
export async function notifySchoolAdmins(params: {
  schoolId: string;
  category: string;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  dedupeKeyPrefix?: string;
}): Promise<{ recipientCount: number; recipients: Array<{ userId: string; email: string; fullName: string }> }> {
  const recipients = await getSchoolAdminRecipients(params.schoolId);
  if (recipients.length === 0) {
    return { recipientCount: 0, recipients: [] };
  }

  const rows: NotificationCreateInput[] = recipients.map((r) => ({
    schoolId: params.schoolId,
    recipientUserId: r.userId,
    recipientRole: r.roleName,
    audience: 'school_admins',
    category: params.category,
    title: params.title,
    message: params.message,
    metadata: params.metadata ?? {},
    dedupeKey: params.dedupeKeyPrefix ? `${params.dedupeKeyPrefix}:${r.userId}` : null,
  }));

  const inserted = await insertNotifications(rows);
  return { recipientCount: inserted, recipients };
}

/**
 * Notify intended roles inside a single school (e.g., announcement or exam published).
 * STRICT ISOLATION: school_id is mandatory and Super Admin NEVER receives school announcements/exams.
 */
export async function notifySchoolAudience(params: {
  schoolId: string;
  audience: 'Everyone' | 'Teachers Only' | 'Parents & Students' | 'Staff';
  category: 'announcement' | 'exam' | 'invoice' | 'academic';
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
}): Promise<number> {
  const supabase = getSupabaseClient();
  const allowedRoles =
    params.audience === 'Teachers Only'
      ? ['Teacher', 'School Admin', 'School Owner', 'School Partner']
      : params.audience === 'Parents & Students'
      ? ['Parent', 'Student', 'School Admin', 'School Owner', 'School Partner']
      : params.audience === 'Staff'
      ? ['Staff', 'Accountant', 'Receptionist', 'School Admin', 'School Owner', 'School Partner']
      : [
          'School Admin',
          'School Owner',
          'School Partner',
          'Teacher',
          'Parent',
          'Student',
          'Staff',
          'Accountant',
          'Receptionist',
        ];

  const { data: memberships } = await supabase
    .from('school_memberships')
    .select('user_id, role_name, status')
    .eq('school_id', params.schoolId)
    .eq('status', 'Active')
    .in('role_name', allowedRoles);

  const uniqueUsers = new Map<string, string>();
  for (const m of memberships || []) {
    if (m.user_id && !uniqueUsers.has(m.user_id)) {
      uniqueUsers.set(m.user_id, String(m.role_name || 'Member'));
    }
  }

  const rows: NotificationCreateInput[] = Array.from(uniqueUsers.entries()).map(
    ([userId, roleName]) => ({
      schoolId: params.schoolId,
      recipientUserId: userId,
      recipientRole: roleName,
      audience: params.audience,
      category: params.category,
      title: params.title,
      message: params.message,
      metadata: params.metadata ?? {},
    })
  );

  return insertNotifications(rows);
}

/**
 * Notify ONLY Super Admin accounts for platform/system-level events (e.g. new school signup, demo enquiry).
 * school_id is ALWAYS null so no school tenant ever sees platform system alerts.
 */
export async function notifySuperAdmins(params: {
  category: string;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  dedupeKeyPrefix?: string;
}): Promise<number> {
  const supabase = getSupabaseClient();
  const { data: superMemberships } = await supabase
    .from('school_memberships')
    .select('user_id')
    .eq('role_name', 'Super Admin')
    .eq('status', 'Active');

  const uniqueIds = Array.from(
    new Set((superMemberships || []).map((m) => m.user_id).filter(Boolean) as string[])
  );
  if (uniqueIds.length === 0) return 0;

  const rows: NotificationCreateInput[] = uniqueIds.map((userId) => ({
    schoolId: null,
    recipientUserId: userId,
    recipientRole: 'Super Admin',
    audience: 'super_admins',
    category: params.category,
    title: params.title,
    message: params.message,
    metadata: params.metadata ?? {},
    dedupeKey: params.dedupeKeyPrefix ? `${params.dedupeKeyPrefix}:${userId}` : null,
  }));

  return insertNotifications(rows);
}
