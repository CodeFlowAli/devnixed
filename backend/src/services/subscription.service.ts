import { getSupabaseClient } from '../config/supabase.ts';
import { AppError, forbidden, notFound } from '../utils/errors.ts';
import {
  getRemainingSubscriptionDays,
  getTodayUtcIso,
  resolveEffectiveSubscriptionStatus,
  SubscriptionStatus,
} from './subscription-lifecycle.ts';

export type { SubscriptionStatus };

export type SubscriptionPlan = 'Basic' | 'Standard' | 'Premium' | 'Custom';

export const SUBSCRIPTION_PLANS: Record<
  SubscriptionPlan,
  {
    maxStudents: number;
    monthlyStudentLimit: number;
    maxTeachers: number;
    maxStaff: number;
    maxUsers: number;
    maxAdditionalOwners: number;
    monthlyFeePKR: number;
  }
> = {
  Basic: {
    maxStudents: 300,
    monthlyStudentLimit: 100,
    maxTeachers: 25,
    maxStaff: 20,
    maxUsers: 5,
    maxAdditionalOwners: 5,
    monthlyFeePKR: 1999,
  },
  Standard: {
    maxStudents: 600,
    monthlyStudentLimit: 200,
    maxTeachers: 60,
    maxStaff: 40,
    maxUsers: 5,
    maxAdditionalOwners: 5,
    monthlyFeePKR: 3499,
  },
  Premium: {
    maxStudents: 1500,
    monthlyStudentLimit: 400,
    maxTeachers: 150,
    maxStaff: 100,
    maxUsers: 5,
    maxAdditionalOwners: 5,
    monthlyFeePKR: 4999,
  },
  Custom: {
    maxStudents: 2500,
    monthlyStudentLimit: 300,
    maxTeachers: 250,
    maxStaff: 150,
    maxUsers: 5,
    maxAdditionalOwners: 5,
    monthlyFeePKR: 7999,
  },
};

export type SchoolAccessMode = 'active' | 'read_only_expired';

export interface SchoolSubscriptionRecord {
  id: string;
  name: string;
  plan: string;
  billing_cycle?: string | null;
  status: string;
  subscription_status: SubscriptionStatus;
  payment_status: string;
  subscription_start: string | null;
  subscription_end: string | null;
  max_students: number;
  max_teachers: number;
  max_staff: number;
  max_users: number;
  monthly_student_limit?: number | null;
  max_additional_owners?: number | null;
  enabled_features?: string[] | null;
  disabled_features?: string[] | null;
  timezone?: string | null;
  students_count: number;
  teachers_count: number;
  staff_count: number;
  user_count: number;
  rejection_reason?: string | null;
  approved_at?: string | null;
  activated_at?: string | null;
}

export interface SchoolQuotaUsage {
  schoolId: string;
  plan: string;
  accessMode: SchoolAccessMode;
  effectiveSubscriptionStatus: SubscriptionStatus;
  subscriptionEnd: string | null;
  remainingDays: number;
  timezone: string;
  billingMonthStartIso: string;
  monthlyStudentsAdded: number;
  monthlyStudentLimit: number;
  monthlyStudentsRemaining: number;
  totalStudents: number;
  maxStudents: number;
  totalTeachers: number;
  maxTeachers: number;
  additionalOwnersUsed: number;
  maxAdditionalOwners: number;
  additionalOwnersRemaining: number;
  enabledFeatures: string[];
  disabledFeatures: string[];
}

export const OWNER_PARTNER_ROLES = new Set(['School Admin', 'School Owner', 'School Partner']);

export function isOwnerOrPartnerRole(roleName?: string | null): boolean {
  return Boolean(roleName && OWNER_PARTNER_ROLES.has(roleName));
}

export function getEffectiveSubscriptionStatus(
  school: Pick<SchoolSubscriptionRecord, 'subscription_status' | 'status' | 'subscription_end'>,
  now: Date = new Date()
): SubscriptionStatus {
  return resolveEffectiveSubscriptionStatus(school, now);
}

/**
 * Computes the UTC ISO timestamp of the first day of the current calendar month
 * in the school's configured timezone (defaults to Asia/Karachi).
 */
export function getBillingMonthStartUtcIso(timezone = 'Asia/Karachi', now: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(now);
    const year = Number(parts.find((p) => p.type === 'year')?.value || now.getUTCFullYear());
    const month = Number(parts.find((p) => p.type === 'month')?.value || now.getUTCMonth() + 1);
    return new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0)).toISOString();
  } catch {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0)).toISOString();
  }
}

export function resolveMonthlyStudentLimit(school: {
  monthly_student_limit?: number | null;
  plan?: string | null;
}): number {
  if (typeof school.monthly_student_limit === 'number' && school.monthly_student_limit >= 0) {
    return school.monthly_student_limit;
  }
  switch (school.plan) {
    case 'Basic':
      return 100;
    case 'Standard':
      return 200;
    case 'Premium':
      return 400;
    default:
      return 300;
  }
}

export async function fetchSchoolSubscription(schoolId: string): Promise<SchoolSubscriptionRecord> {
  const supabase = getSupabaseClient();
  const { data: school, error } = await supabase
    .from('schools')
    .select('*')
    .eq('id', schoolId)
    .maybeSingle();

  if (error || !school) {
    throw notFound('Associated school workspace was not found.');
  }

  return school as SchoolSubscriptionRecord;
}

/**
 * CRITICAL SUPER ADMIN APPROVAL & SUBSCRIPTION ACCESS GUARD:
 * - Unapproved schools (`pending_approval`, `approved` [awaiting activation], `rejected`),
 *   `inactive`, and `suspended` schools are ALWAYS blocked with 403.
 * - Previously approved & activated schools whose subscription has expired (`expired` or
 *   `subscription_end < today`):
 *     - If `allowExpiredReadOnly === true` AND role is School Admin/Owner/Partner:
 *       returns `{ school, accessMode: 'read_only_expired', remainingDays: 0 }`.
 *     - Otherwise throws 403 `SUBSCRIPTION_EXPIRED_READ_ONLY` (or `SUBSCRIPTION_EXPIRED`).
 * - Active schools return `{ school, accessMode: 'active', remainingDays }`.
 */
export async function assertSchoolAccess(
  schoolId: string,
  options?: {
    allowExpiredReadOnly?: boolean;
    roleName?: string | null;
    now?: Date;
  }
): Promise<{
  school: SchoolSubscriptionRecord;
  accessMode: SchoolAccessMode;
  remainingDays: number;
}> {
  const now = options?.now ?? new Date();
  const school = await fetchSchoolSubscription(schoolId);
  const effective = getEffectiveSubscriptionStatus(school, now);

  if (effective === 'pending_approval') {
    throw new AppError(
      403,
      'SUBSCRIPTION_PENDING_APPROVAL',
      'Your school registration is pending Super Admin approval. You will be able to sign in once the Super Admin approves and activates your school.'
    );
  }

  if (effective === 'approved') {
    throw new AppError(
      403,
      'SUBSCRIPTION_PENDING_ACTIVATION',
      'Your school has been approved and is awaiting final activation by Super Admin.'
    );
  }

  if (effective === 'rejected') {
    throw new AppError(
      403,
      'SCHOOL_REJECTED',
      school.rejection_reason
        ? `Your school registration was rejected: ${school.rejection_reason}`
        : 'Your school registration was rejected by platform administration.'
    );
  }

  if (effective === 'inactive') {
    throw new AppError(
      403,
      'SUBSCRIPTION_INACTIVE',
      'Your school access has been deactivated by platform administration. Please contact support to reactivate.'
    );
  }

  if (effective === 'suspended') {
    throw new AppError(
      403,
      'SUBSCRIPTION_SUSPENDED',
      'Your school account is currently suspended. Please contact platform administration.'
    );
  }

  // Persist expired status lazily if subscription_end already passed while stored as 'active'
  if (effective === 'expired') {
    if (school.subscription_status === 'active') {
      const supabase = getSupabaseClient();
      await supabase
        .from('schools')
        .update({ subscription_status: 'expired' })
        .eq('id', school.id);
      school.subscription_status = 'expired';
    }

    if (options?.allowExpiredReadOnly && isOwnerOrPartnerRole(options?.roleName)) {
      return {
        school,
        accessMode: 'read_only_expired',
        remainingDays: 0,
      };
    }

    throw new AppError(
      403,
      'SUBSCRIPTION_EXPIRED_READ_ONLY',
      'Your school subscription has expired. Read-only access is enabled for School Administrators until renewal; adding records, editing data, and downloading reports are temporarily disabled.'
    );
  }

  return {
    school,
    accessMode: 'active',
    remainingDays: getRemainingSubscriptionDays(school.subscription_end, now),
  };
}

/**
 * Backwards-compatible strict active check (blocks unapproved, inactive, suspended, AND expired).
 */
export async function assertSchoolSubscriptionActive(
  schoolId: string
): Promise<SchoolSubscriptionRecord> {
  const { school } = await assertSchoolAccess(schoolId, { allowExpiredReadOnly: false });
  return school;
}

export async function assertSchoolFeatureEnabled(
  schoolId: string,
  featureKey: string
): Promise<void> {
  const school = await fetchSchoolSubscription(schoolId);
  const disabled = Array.isArray(school.disabled_features) ? school.disabled_features : [];
  if (disabled.includes(featureKey)) {
    throw forbidden(
      `The "${featureKey}" feature is disabled on your current subscription plan. Contact platform administration to upgrade.`,
      'FEATURE_DISABLED_BY_PLAN'
    );
  }
}

export async function assertMonthlyStudentQuota(
  schoolId: string,
  incomingCount = 1
): Promise<void> {
  const { school } = await assertSchoolAccess(schoolId, { allowExpiredReadOnly: false });
  const supabase = getSupabaseClient();

  // 1. Check total active capacity cap
  const { count: totalCount } = await supabase
    .from('students')
    .select('id', { count: 'exact', head: true })
    .eq('school_id', schoolId);

  const currentTotal = totalCount ?? 0;
  if (school.max_students > 0 && currentTotal + incomingCount > school.max_students) {
    throw forbidden(
      `Total student limit reached (${currentTotal}/${school.max_students}) on your ${school.plan} plan. Contact platform administration to upgrade.`,
      'PLAN_LIMIT_REACHED'
    );
  }

  // 2. Check monthly billing-month student addition limit (in school timezone)
  const monthlyLimit = resolveMonthlyStudentLimit(school);
  if (monthlyLimit > 0) {
    const monthStartIso = getBillingMonthStartUtcIso(school.timezone || 'Asia/Karachi');
    const { count: monthlyCount } = await supabase
      .from('students')
      .select('id', { count: 'exact', head: true })
      .eq('school_id', schoolId)
      .gte('created_at', monthStartIso);

    const addedThisMonth = monthlyCount ?? 0;
    if (addedThisMonth + incomingCount > monthlyLimit) {
      throw forbidden(
        `Monthly student addition limit reached (${addedThisMonth}/${monthlyLimit} added this month on your ${school.plan} plan). Contact Super Admin to increase your monthly limit or upgrade your plan.`,
        'MONTHLY_STUDENT_LIMIT_REACHED'
      );
    }
  }
}

export async function assertTeacherQuota(schoolId: string, incomingCount = 1): Promise<void> {
  const { school } = await assertSchoolAccess(schoolId, { allowExpiredReadOnly: false });
  const supabase = getSupabaseClient();

  const { count } = await supabase
    .from('teachers')
    .select('id', { count: 'exact', head: true })
    .eq('school_id', schoolId);

  const current = count ?? 0;
  if (school.max_teachers > 0 && current + incomingCount > school.max_teachers) {
    throw forbidden(
      `Teacher limit reached (${current}/${school.max_teachers}) on your ${school.plan} plan. Contact Super Admin to increase your teacher limit.`,
      'PLAN_LIMIT_REACHED'
    );
  }
}

export async function assertAdditionalOwnerQuota(
  schoolId: string,
  excludeMembershipId?: string
): Promise<{ used: number; limit: number; remaining: number }> {
  const { school } = await assertSchoolAccess(schoolId, { allowExpiredReadOnly: false });
  const supabase = getSupabaseClient();
  const limit = Math.max(0, Number(school.max_additional_owners ?? 5));

  const { data: memberships } = await supabase
    .from('school_memberships')
    .select('id, role_name, status, is_primary_owner')
    .eq('school_id', schoolId)
    .eq('status', 'Active');

  const used = (memberships || []).filter((m) => {
    if (excludeMembershipId && m.id === excludeMembershipId) return false;
    const isOwnerRole = OWNER_PARTNER_ROLES.has(String(m.role_name || ''));
    const isPrimary = Boolean((m as Record<string, unknown>).is_primary_owner);
    return isOwnerRole && !isPrimary;
  }).length;

  if (used >= limit) {
    throw forbidden(
      `Additional School Owner / Partner seat limit reached (${used}/${limit}). Deactivate an existing partner account or ask Super Admin to expand your owner seat limit.`,
      'OWNER_SEAT_LIMIT_REACHED'
    );
  }

  return { used, limit, remaining: Math.max(0, limit - used) };
}

export async function assertSchoolPlanLimit(
  schoolId: string,
  resource: 'students' | 'teachers' | 'staff' | 'users',
  incomingCount = 1
): Promise<void> {
  if (resource === 'students') {
    await assertMonthlyStudentQuota(schoolId, incomingCount);
    return;
  }
  if (resource === 'teachers') {
    await assertTeacherQuota(schoolId, incomingCount);
    return;
  }
  if (resource === 'users') {
    await assertAdditionalOwnerQuota(schoolId);
    return;
  }

  const { school } = await assertSchoolAccess(schoolId, { allowExpiredReadOnly: false });
  const supabase = getSupabaseClient();
  const { count } = await supabase
    .from('staff_members')
    .select('id', { count: 'exact', head: true })
    .eq('school_id', schoolId);

  const current = count ?? 0;
  if (school.max_staff > 0 && current + incomingCount > school.max_staff) {
    throw forbidden(
      `Staff limit reached (${current}/${school.max_staff}) on your ${school.plan} plan.`,
      'PLAN_LIMIT_REACHED'
    );
  }
}

export async function getSchoolQuotaUsage(
  schoolId: string,
  now: Date = new Date()
): Promise<SchoolQuotaUsage> {
  const school = await fetchSchoolSubscription(schoolId);
  const supabase = getSupabaseClient();
  const effective = getEffectiveSubscriptionStatus(school, now);
  const timezone = school.timezone || 'Asia/Karachi';
  const billingMonthStartIso = getBillingMonthStartUtcIso(timezone, now);
  const monthlyStudentLimit = resolveMonthlyStudentLimit(school);
  const maxAdditionalOwners = Math.max(0, Number(school.max_additional_owners ?? 5));

  const [studentsTotalRes, studentsMonthRes, teachersRes, ownerMembershipsRes] = await Promise.all([
    supabase.from('students').select('id', { count: 'exact', head: true }).eq('school_id', schoolId),
    supabase
      .from('students')
      .select('id', { count: 'exact', head: true })
      .eq('school_id', schoolId)
      .gte('created_at', billingMonthStartIso),
    supabase.from('teachers').select('id', { count: 'exact', head: true }).eq('school_id', schoolId),
    supabase
      .from('school_memberships')
      .select('id, role_name, status, is_primary_owner')
      .eq('school_id', schoolId)
      .eq('status', 'Active'),
  ]);

  const totalStudents = studentsTotalRes.count ?? school.students_count ?? 0;
  const monthlyStudentsAdded = studentsMonthRes.count ?? 0;
  const totalTeachers = teachersRes.count ?? school.teachers_count ?? 0;
  const additionalOwnersUsed = (ownerMembershipsRes.data || []).filter((m) => {
    const isOwnerRole = OWNER_PARTNER_ROLES.has(String(m.role_name || ''));
    const isPrimary = Boolean((m as Record<string, unknown>).is_primary_owner);
    return isOwnerRole && !isPrimary;
  }).length;

  return {
    schoolId,
    plan: school.plan,
    accessMode: effective === 'expired' ? 'read_only_expired' : 'active',
    effectiveSubscriptionStatus: effective,
    subscriptionEnd: school.subscription_end,
    remainingDays: getRemainingSubscriptionDays(school.subscription_end, now),
    timezone,
    billingMonthStartIso,
    monthlyStudentsAdded,
    monthlyStudentLimit,
    monthlyStudentsRemaining: Math.max(0, monthlyStudentLimit - monthlyStudentsAdded),
    totalStudents,
    maxStudents: school.max_students,
    totalTeachers,
    maxTeachers: school.max_teachers,
    additionalOwnersUsed,
    maxAdditionalOwners,
    additionalOwnersRemaining: Math.max(0, maxAdditionalOwners - additionalOwnersUsed),
    enabledFeatures: Array.isArray(school.enabled_features) ? school.enabled_features : [],
    disabledFeatures: Array.isArray(school.disabled_features) ? school.disabled_features : [],
  };
}

export async function refreshSchoolResourceCounts(schoolId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const [studentsRes, teachersRes, staffRes, membershipsRes] = await Promise.all([
    supabase.from('students').select('id', { count: 'exact', head: true }).eq('school_id', schoolId),
    supabase.from('teachers').select('id', { count: 'exact', head: true }).eq('school_id', schoolId),
    supabase.from('staff_members').select('id', { count: 'exact', head: true }).eq('school_id', schoolId),
    supabase
      .from('school_memberships')
      .select('id, role_name, status, is_primary_owner')
      .eq('school_id', schoolId)
      .eq('status', 'Active'),
  ]);

  const additionalOwnersCount = (membershipsRes.data || []).filter((m) => {
    const isOwnerRole = OWNER_PARTNER_ROLES.has(String(m.role_name || ''));
    const isPrimary = Boolean((m as Record<string, unknown>).is_primary_owner);
    return isOwnerRole && !isPrimary;
  }).length;

  await supabase
    .from('schools')
    .update({
      students_count: studentsRes.count ?? 0,
      teachers_count: teachersRes.count ?? 0,
      staff_count: staffRes.count ?? 0,
      user_count: additionalOwnersCount,
    })
    .eq('id', schoolId);
}

export const getSchoolSubscription = fetchSchoolSubscription;

export async function assertUserSubscriptionActive(
  userId: string,
  userEmail: string,
  preferredSchoolId?: string | null,
  options?: { allowExpiredReadOnly?: boolean }
): Promise<{ accessMode: SchoolAccessMode; schoolId: string | null }> {
  const configuredSuperAdmin = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase() || '';
  const supabase = getSupabaseClient();
  const { data: memberships } = await supabase
    .from('school_memberships')
    .select('school_id, role_name, is_default, status')
    .eq('user_id', userId)
    .eq('status', 'Active');

  const rows = memberships || [];
  const isSuper =
    Boolean(configuredSuperAdmin && userEmail.trim().toLowerCase() === configuredSuperAdmin) &&
    rows.some((r) => !r.school_id && (r.role_name === 'Super Admin' || r.role_name === 'Platform Admin'));

  if (isSuper) {
    return { accessMode: 'active', schoolId: preferredSchoolId ?? null };
  }

  const schoolMems = rows.filter((r) => Boolean(r.school_id));
  const chosen =
    (preferredSchoolId ? schoolMems.find((r) => r.school_id === preferredSchoolId) : undefined) ||
    schoolMems.find((r) => r.is_default) ||
    schoolMems[0];

  if (!chosen?.school_id) {
    throw new AppError(
      403,
      'SCHOOL_MEMBERSHIP_REQUIRED',
      'No active school membership is assigned to this account.'
    );
  }

  const { accessMode } = await assertSchoolAccess(String(chosen.school_id), {
    allowExpiredReadOnly: options?.allowExpiredReadOnly ?? true,
    roleName: String(chosen.role_name || ''),
  });

  return { accessMode, schoolId: String(chosen.school_id) };
}

export { getTodayUtcIso, getRemainingSubscriptionDays };
