import { badRequest } from '../utils/errors.ts';

export type SubscriptionStatus =
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'active'
  | 'inactive'
  | 'expired'
  | 'suspended';

export type SubscriptionAdminAction =
  | 'approve'
  | 'reject'
  | 'activate'
  | 'reactivate'
  | 'deactivate'
  | 'suspend'
  | 'set_duration'
  | 'increase_days'
  | 'decrease_days'
  | 'set_expiry_date'
  | 'toggle_payment';

export type PaymentStatus = 'Paid' | 'Pending' | 'Overdue';
export type SchoolStatus = 'Active' | 'Trial' | 'Suspended';
export type BillingCycle = 'Monthly' | 'Yearly';

export interface SubscriptionLifecycleSchool {
  subscription_status?: string | null;
  status?: string | null;
  payment_status?: string | null;
  billing_cycle?: string | null;
  subscription_start?: string | null;
  subscription_end?: string | null;
  approved_at?: string | null;
  approved_by?: string | null;
  activated_at?: string | null;
  activated_by?: string | null;
  suspended_at?: string | null;
  rejection_reason?: string | null;
}

export interface SubscriptionTransitionResult {
  effectiveStatusBefore: SubscriptionStatus;
  nextSubscriptionStatus: SubscriptionStatus;
  nextSchoolStatus: SchoolStatus;
  nextPaymentStatus: PaymentStatus;
  nextSubscriptionStart?: string;
  nextSubscriptionEnd?: string;
  durationDays?: number;
  patch: Record<string, unknown>;
}

const VALID_SUBSCRIPTION_STATUSES = new Set<SubscriptionStatus>([
  'pending_approval',
  'approved',
  'rejected',
  'active',
  'inactive',
  'expired',
  'suspended',
]);

export function getTodayUtcIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function addDaysUtc(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function addMonthsUtc(baseIso: string, months: number): string {
  const [y, m, d] = baseIso.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCMonth(dt.getUTCMonth() + months);
  return dt.toISOString().slice(0, 10);
}

export function getRemainingSubscriptionDays(
  subscriptionEnd: string | null | undefined,
  now: Date = new Date()
): number {
  if (!subscriptionEnd) return 0;
  const todayIso = getTodayUtcIso(now);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const [ey, em, ed] = String(subscriptionEnd).slice(0, 10).split('-').map(Number);
  const todayMs = Date.UTC(ty, (tm || 1) - 1, td || 1);
  const endMs = Date.UTC(ey, (em || 1) - 1, ed || 1);
  const diff = Math.round((endMs - todayMs) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

export function resolveEffectiveSubscriptionStatus(
  school: SubscriptionLifecycleSchool,
  now: Date = new Date()
): SubscriptionStatus {
  const raw = String(school.subscription_status || 'pending_approval').trim();
  const normalized: SubscriptionStatus = VALID_SUBSCRIPTION_STATUSES.has(raw as SubscriptionStatus)
    ? (raw as SubscriptionStatus)
    : 'pending_approval';

  if (normalized === 'rejected') return 'rejected';
  if (normalized === 'pending_approval') return 'pending_approval';
  if (normalized === 'approved') return 'approved';
  if (normalized === 'inactive') return 'inactive';
  if (normalized === 'suspended' || school.status === 'Suspended') return 'suspended';

  if (normalized === 'expired') return 'expired';

  if (normalized === 'active' && school.subscription_end) {
    const todayIso = getTodayUtcIso(now);
    if (String(school.subscription_end).slice(0, 10) < todayIso) {
      return 'expired';
    }
  }

  return normalized;
}

/**
 * CRITICAL SUPER ADMIN APPROVAL CHECK:
 * Returns true ONLY if the school has been explicitly approved & activated by Super Admin
 * (active or previously-active-now-expired).
 * Returns false for pending_approval, approved (not yet activated), rejected, inactive, suspended.
 */
export function isSchoolApprovedAndActivated(
  school: SubscriptionLifecycleSchool,
  now: Date = new Date()
): boolean {
  const effective = resolveEffectiveSubscriptionStatus(school, now);
  return effective === 'active' || effective === 'expired';
}

/**
 * Returns true ONLY when a previously approved & activated school's subscription has expired.
 * NEVER returns true for pending_approval, rejected, inactive, or suspended schools!
 */
export function isSchoolExpiredReadOnly(
  school: SubscriptionLifecycleSchool,
  now: Date = new Date()
): boolean {
  const effective = resolveEffectiveSubscriptionStatus(school, now);
  return effective === 'expired';
}

export function validateDurationDays(days: number, allowZero = true): number {
  const min = allowZero ? 0 : 1;
  if (!Number.isInteger(days) || days < min || days > 3650) {
    throw badRequest(`Subscription duration must be an integer between ${min} and 3650 days.`);
  }
  return days;
}

export function planSubscriptionTransition(params: {
  school: SubscriptionLifecycleSchool;
  action: SubscriptionAdminAction;
  durationDays?: number;
  deltaDays?: number;
  expiryDate?: string;
  markPaid?: boolean;
  reason?: string;
  actorUserId: string;
  now?: Date;
}): SubscriptionTransitionResult {
  const now = params.now ?? new Date();
  const nowIso = now.toISOString();
  const todayIso = getTodayUtcIso(now);
  const current = resolveEffectiveSubscriptionStatus(params.school, now);
  const currentPayment: PaymentStatus =
    params.school.payment_status === 'Paid'
      ? 'Paid'
      : params.school.payment_status === 'Overdue'
      ? 'Overdue'
      : 'Pending';

  if (params.action === 'approve') {
    if (!['pending_approval', 'rejected', 'inactive'].includes(current)) {
      throw badRequest(
        `Cannot approve subscription from "${current}". Only pending, rejected, or inactive schools can be approved.`
      );
    }
    return {
      effectiveStatusBefore: current,
      nextSubscriptionStatus: 'approved',
      nextSchoolStatus: 'Trial',
      nextPaymentStatus: currentPayment,
      patch: {
        subscription_status: 'approved',
        status: 'Trial',
        approved_at: nowIso,
        approved_by: params.actorUserId,
        rejection_reason: null,
      },
    };
  }

  if (params.action === 'reject') {
    return {
      effectiveStatusBefore: current,
      nextSubscriptionStatus: 'rejected',
      nextSchoolStatus: 'Suspended',
      nextPaymentStatus: currentPayment,
      patch: {
        subscription_status: 'rejected',
        status: 'Suspended',
        rejection_reason: params.reason?.trim() || 'Application rejected by Super Admin',
      },
    };
  }

  if (params.action === 'activate' || params.action === 'reactivate') {
    const defaultDays = params.school.billing_cycle === 'Yearly' ? 365 : 30;
    const days = validateDurationDays(params.durationDays ?? defaultDays, true);
    const nextPayment: PaymentStatus =
      params.markPaid === true ? 'Paid' : params.markPaid === false ? 'Pending' : currentPayment;

    const isZeroDays = days === 0;
    const endDate = isZeroDays ? addDaysUtc(todayIso, -1) : addDaysUtc(todayIso, days);
    const nextSubStatus: SubscriptionStatus = isZeroDays ? 'expired' : 'active';

    return {
      effectiveStatusBefore: current,
      nextSubscriptionStatus: nextSubStatus,
      nextSchoolStatus: 'Active',
      nextPaymentStatus: nextPayment,
      nextSubscriptionStart: todayIso,
      nextSubscriptionEnd: endDate,
      durationDays: days,
      patch: {
        subscription_status: nextSubStatus,
        status: 'Active',
        payment_status: nextPayment,
        subscription_start: todayIso,
        subscription_end: endDate,
        approved_at: params.school.approved_at || nowIso,
        approved_by: params.school.approved_by || params.actorUserId,
        activated_at: nowIso,
        activated_by: params.actorUserId,
        suspended_at: null,
        rejection_reason: null,
      },
    };
  }

  if (params.action === 'set_duration') {
    if (params.durationDays === undefined) {
      throw badRequest('durationDays is required when setting subscription days.');
    }
    const days = validateDurationDays(params.durationDays, true);
    const nextPayment: PaymentStatus =
      params.markPaid === true ? 'Paid' : params.markPaid === false ? 'Pending' : currentPayment;

    const isZeroDays = days === 0;
    const endDate = isZeroDays ? addDaysUtc(todayIso, -1) : addDaysUtc(todayIso, days);

    let nextSubStatus: SubscriptionStatus = current;
    if (isZeroDays) {
      if (current === 'active' || current === 'expired') {
        nextSubStatus = 'expired';
      }
    } else if (current === 'expired') {
      nextSubStatus = 'active';
    }

    const nextSchoolStatus: SchoolStatus =
      nextSubStatus === 'active' || nextSubStatus === 'expired'
        ? 'Active'
        : params.school.status === 'Trial'
        ? 'Trial'
        : 'Suspended';

    return {
      effectiveStatusBefore: current,
      nextSubscriptionStatus: nextSubStatus,
      nextSchoolStatus,
      nextPaymentStatus: nextPayment,
      nextSubscriptionEnd: endDate,
      durationDays: days,
      patch: {
        subscription_end: endDate,
        subscription_status: nextSubStatus,
        status: nextSchoolStatus,
        payment_status: nextPayment,
      },
    };
  }

  if (params.action === 'increase_days' || params.action === 'decrease_days') {
    const rawDelta = params.deltaDays ?? params.durationDays ?? 0;
    if (!Number.isInteger(rawDelta) || rawDelta < 1 || rawDelta > 3650) {
      throw badRequest('Days adjustment must be a positive integer between 1 and 3650.');
    }
    const currentRemaining = getRemainingSubscriptionDays(params.school.subscription_end, now);
    const nextDays =
      params.action === 'increase_days'
        ? Math.min(3650, currentRemaining + rawDelta)
        : Math.max(0, currentRemaining - rawDelta);

    return planSubscriptionTransition({
      ...params,
      action: 'set_duration',
      durationDays: nextDays,
    });
  }

  if (params.action === 'set_expiry_date') {
    const expiryIso = String(params.expiryDate || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryIso)) {
      throw badRequest('Valid expiryDate (YYYY-MM-DD) is required.');
    }
    let nextSubStatus: SubscriptionStatus = current;
    if (current === 'active' || current === 'expired') {
      nextSubStatus = expiryIso < todayIso ? 'expired' : 'active';
    }
    const nextSchoolStatus: SchoolStatus =
      nextSubStatus === 'active' || nextSubStatus === 'expired'
        ? 'Active'
        : params.school.status === 'Trial'
        ? 'Trial'
        : 'Suspended';

    return {
      effectiveStatusBefore: current,
      nextSubscriptionStatus: nextSubStatus,
      nextSchoolStatus,
      nextPaymentStatus: currentPayment,
      nextSubscriptionEnd: expiryIso,
      durationDays: getRemainingSubscriptionDays(expiryIso, now),
      patch: {
        subscription_end: expiryIso,
        subscription_status: nextSubStatus,
        status: nextSchoolStatus,
      },
    };
  }

  if (params.action === 'deactivate') {
    return {
      effectiveStatusBefore: current,
      nextSubscriptionStatus: 'inactive',
      nextSchoolStatus: 'Suspended',
      nextPaymentStatus: currentPayment,
      patch: {
        subscription_status: 'inactive',
        status: 'Suspended',
        suspended_at: nowIso,
      },
    };
  }

  if (params.action === 'suspend') {
    return {
      effectiveStatusBefore: current,
      nextSubscriptionStatus: 'suspended',
      nextSchoolStatus: 'Suspended',
      nextPaymentStatus: currentPayment,
      patch: {
        subscription_status: 'suspended',
        status: 'Suspended',
        suspended_at: nowIso,
      },
    };
  }

  if (params.action === 'toggle_payment') {
    const nextPayment: PaymentStatus =
      params.markPaid === true
        ? 'Paid'
        : params.markPaid === false
        ? 'Pending'
        : currentPayment === 'Paid'
        ? 'Pending'
        : 'Paid';

    return {
      effectiveStatusBefore: current,
      nextSubscriptionStatus: current,
      nextSchoolStatus:
        params.school.status === 'Active'
          ? 'Active'
          : params.school.status === 'Trial'
          ? 'Trial'
          : 'Suspended',
      nextPaymentStatus: nextPayment,
      patch: {
        payment_status: nextPayment,
      },
    };
  }

  throw badRequest(`Unsupported subscription action: ${String(params.action)}`);
}

export function planSubscriptionRenewal(params: {
  school: SubscriptionLifecycleSchool;
  monthsToAdd: number;
  billingCycle?: BillingCycle;
  actorUserId: string;
  now?: Date;
}): SubscriptionTransitionResult {
  const now = params.now ?? new Date();
  const todayIso = getTodayUtcIso(now);
  const current = resolveEffectiveSubscriptionStatus(params.school, now);

  if (current === 'pending_approval' || current === 'approved' || current === 'rejected') {
    throw badRequest(
      'Cannot renew a school before initial Super Admin activation. Activate the subscription first.'
    );
  }
  if (!Number.isInteger(params.monthsToAdd) || params.monthsToAdd < 1 || params.monthsToAdd > 60) {
    throw badRequest('monthsToAdd must be an integer between 1 and 60.');
  }

  const existingEnd = params.school.subscription_end
    ? String(params.school.subscription_end).slice(0, 10)
    : todayIso;
  const anchor = existingEnd >= todayIso ? existingEnd : todayIso;
  const nextEnd = addMonthsUtc(anchor, params.monthsToAdd);
  const nextCycle: BillingCycle =
    params.billingCycle || (params.school.billing_cycle === 'Yearly' ? 'Yearly' : 'Monthly');

  return {
    effectiveStatusBefore: current,
    nextSubscriptionStatus: 'active',
    nextSchoolStatus: 'Active',
    nextPaymentStatus: 'Paid',
    nextSubscriptionStart: params.school.subscription_start || todayIso,
    nextSubscriptionEnd: nextEnd,
    patch: {
      billing_cycle: nextCycle,
      subscription_status: 'active',
      status: 'Active',
      payment_status: 'Paid',
      subscription_end: nextEnd,
      activated_at: params.school.activated_at || now.toISOString(),
      activated_by: params.school.activated_by || params.actorUserId,
      suspended_at: null,
    },
  };
}
