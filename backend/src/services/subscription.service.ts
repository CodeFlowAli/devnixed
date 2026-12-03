import { getSupabaseClient } from '../config/supabase.ts';
import { env } from '../config/env.ts';
import { AppError, sanitizePostgrestError } from '../utils/errors.ts';

export const SUBSCRIPTION_PLANS = {
  Basic: { maxStudents: 150, maxTeachers: 15, maxStaff: 10, maxUsers: 5, monthlyFeePKR: 1999 },
  Standard: { maxStudents: 400, maxTeachers: 40, maxStaff: 25, maxUsers: 15, monthlyFeePKR: 3499 },
  Premium: { maxStudents: 800, maxTeachers: 80, maxStaff: 50, maxUsers: 30, monthlyFeePKR: 5999 },
  Custom: { maxStudents: 1500, maxTeachers: 150, maxStaff: 100, maxUsers: 60, monthlyFeePKR: 9999 },
} as const;

export type SubscriptionPlan = keyof typeof SUBSCRIPTION_PLANS;
export type SubscriptionAccessStatus =
  | 'pending_approval'
  | 'approved'
  | 'active'
  | 'inactive'
  | 'suspended'
  | 'expired';

interface SchoolSubscription {
  id: string;
  name: string;
  subscription_status: SubscriptionAccessStatus;
  subscription_end: string;
}

function getSubscriptionError(status: SubscriptionAccessStatus, schoolName: string): AppError | null {
  switch (status) {
    case 'pending_approval':
      return new AppError(
        403,
        'SUBSCRIPTION_PENDING',
        `${schoolName}'s subscription request is awaiting Super Admin approval. Our team will contact you using the details submitted.`
      );
    case 'approved':
      return new AppError(
        403,
        'SUBSCRIPTION_AWAITING_PAYMENT',
        `${schoolName}'s request is approved and is awaiting payment verification and activation.`
      );
    case 'inactive':
      return new AppError(
        403,
        'SUBSCRIPTION_INACTIVE',
        `${schoolName}'s subscription is inactive. Contact support to renew access.`
      );
    case 'suspended':
      return new AppError(
        403,
        'SUBSCRIPTION_SUSPENDED',
        `${schoolName}'s subscription is suspended. Contact support for assistance.`
      );
    case 'expired':
      return new AppError(
        403,
        'SUBSCRIPTION_EXPIRED',
        `${schoolName}'s subscription has expired. Renew it to restore access.`
      );
    case 'active':
      return null;
  }
}

export async function getSchoolSubscription(
  schoolId: string
): Promise<SchoolSubscription> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('schools')
    .select('id, name, subscription_status, subscription_end, status')
    .eq('id', schoolId)
    .maybeSingle();

  if (error) throw sanitizePostgrestError(error);
  if (!data) throw new AppError(404, 'SCHOOL_NOT_FOUND', 'School not found.');

  const expired = String(data.subscription_end) < new Date().toISOString().slice(0, 10);
  const status: SubscriptionAccessStatus =
    data.status === 'Suspended'
      ? 'suspended'
      : expired && data.subscription_status === 'active'
      ? 'expired'
      : (data.subscription_status as SubscriptionAccessStatus);

  return {
    id: String(data.id),
    name: String(data.name || 'School'),
    subscription_status: status,
    subscription_end: String(data.subscription_end),
  };
}

export async function assertSchoolSubscriptionActive(schoolId: string): Promise<void> {
  const subscription = await getSchoolSubscription(schoolId);
  const error = getSubscriptionError(subscription.subscription_status, subscription.name);
  if (error) throw error;
}

export async function assertUserSubscriptionActive(
  userId: string,
  email: string,
  preferredSchoolId?: string | null
): Promise<void> {
  const supabase = getSupabaseClient();
  const { data: memberships, error } = await supabase
    .from('school_memberships')
    .select('school_id, role_name, is_default')
    .eq('user_id', userId)
    .eq('status', 'Active');

  if (error) throw sanitizePostgrestError(error);

  const relevantMemberships = memberships || [];
  const isPlatformAdmin =
    email.trim().toLowerCase() === env.SUPER_ADMIN_EMAIL.trim().toLowerCase() &&
    relevantMemberships.some(
      (membership) =>
        !membership.school_id &&
        ['Super Admin', 'Platform Admin'].includes(String(membership.role_name))
    );
  if (isPlatformAdmin) return;

  const schoolMemberships = relevantMemberships.filter((membership) => membership.school_id);
  const activeMembership =
    (preferredSchoolId
      ? schoolMemberships.find((membership) => membership.school_id === preferredSchoolId)
      : undefined) ||
    schoolMemberships.find((membership) => membership.is_default) ||
    schoolMemberships[0];

  if (!activeMembership?.school_id) {
    throw new AppError(
      403,
      'SCHOOL_MEMBERSHIP_REQUIRED',
      'An active school subscription is required before signing in.'
    );
  }
  await assertSchoolSubscriptionActive(String(activeMembership.school_id));
}
