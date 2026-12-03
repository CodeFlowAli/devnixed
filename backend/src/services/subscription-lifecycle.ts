import { AppError } from '../utils/errors.ts';

export type SubscriptionAction =
  | 'approve'
  | 'verify_payment'
  | 'toggle_payment'
  | 'activate'
  | 'reactivate'
  | 'deactivate'
  | 'suspend'
  | 'set_duration';

export interface SubscriptionRecord {
  status: string;
  subscription_status: string;
  payment_status: string;
  subscription_start: string;
  subscription_end: string;
  billing_cycle: string;
  approved_at: string | null;
  approved_by: string | null;
  payment_verified_at: string | null;
  payment_verified_by: string | null;
}

export function getSubscriptionActionUpdates(
  school: SubscriptionRecord,
  action: SubscriptionAction,
  actorId: string,
  now: Date,
  requestedDurationDays?: number,
  markPaid?: boolean
): Partial<SubscriptionRecord> {
  const nowIso = now.toISOString();
  const today = nowIso.slice(0, 10);
  const endDate = new Date(`${school.subscription_end}T00:00:00.000Z`);
  const validEndDate = Number.isFinite(endDate.getTime());
  const isExpired = !validEndDate || school.subscription_end < today;
  const isActive =
    school.subscription_status === 'active' &&
    school.status === 'Active' &&
    !isExpired;

  if (action === 'approve') {
    if (school.subscription_status !== 'pending_approval') return {};
    return {
      subscription_status: 'approved',
      approved_at: nowIso,
      approved_by: actorId,
    };
  }

  if (action === 'verify_payment') {
    if (school.payment_status === 'Paid') return {};
    return {
      payment_status: 'Paid',
      payment_verified_at: nowIso,
      payment_verified_by: actorId,
    };
  }

  if (action === 'toggle_payment') {
    const nextPaymentStatus =
      markPaid !== undefined
        ? markPaid
          ? 'Paid'
          : 'Pending'
        : school.payment_status === 'Paid'
        ? 'Pending'
        : 'Paid';
    if (school.payment_status === nextPaymentStatus) return {};
    return {
      payment_status: nextPaymentStatus,
      payment_verified_at: nextPaymentStatus === 'Paid' ? nowIso : null,
      payment_verified_by: nextPaymentStatus === 'Paid' ? actorId : null,
    };
  }

  if (action === 'deactivate') {
    if (school.subscription_status === 'inactive' && school.status !== 'Suspended') return {};
    return {
      subscription_status: 'inactive',
      status: school.status === 'Suspended' ? 'Active' : school.status,
    };
  }

  if (action === 'suspend') {
    if (school.subscription_status === 'suspended' && school.status === 'Suspended') return {};
    return { subscription_status: 'suspended', status: 'Suspended' };
  }

  if (action === 'set_duration') {
    const durationDays = requestedDurationDays;
    if (
      durationDays === undefined ||
      !Number.isInteger(durationDays) ||
      durationDays < 1 ||
      durationDays > 3650
    ) {
      throw new AppError(400, 'INVALID_SUBSCRIPTION_DURATION', 'Subscription duration must be 1–3650 days.');
    }
    const newEndDate = new Date(`${today}T00:00:00.000Z`);
    newEndDate.setUTCDate(newEndDate.getUTCDate() + durationDays);
    const subscriptionEnd = newEndDate.toISOString().slice(0, 10);
    const updates: Partial<SubscriptionRecord> = {};
    if (school.subscription_end !== subscriptionEnd) {
      updates.subscription_end = subscriptionEnd;
    }
    if (!school.subscription_start || school.subscription_start > subscriptionEnd) {
      updates.subscription_start = today;
    }
    return updates;
  }

  if (action === 'reactivate') {
    if (isActive) return {};
    const updates: Partial<SubscriptionRecord> = {
      subscription_status: 'active',
      status: 'Active',
      approved_at: school.approved_at || nowIso,
      approved_by: school.approved_by || actorId,
    };
    if (markPaid !== false && school.payment_status !== 'Paid') {
      updates.payment_status = 'Paid';
      updates.payment_verified_at = nowIso;
      updates.payment_verified_by = actorId;
    }
    if (isExpired || requestedDurationDays !== undefined) {
      const days = requestedDurationDays ?? (school.billing_cycle === 'Yearly' ? 365 : 30);
      if (!Number.isInteger(days) || days < 1 || days > 3650) {
        throw new AppError(400, 'INVALID_SUBSCRIPTION_DURATION', 'Subscription duration must be 1–3650 days.');
      }
      const newEndDate = new Date(`${today}T00:00:00.000Z`);
      newEndDate.setUTCDate(newEndDate.getUTCDate() + days);
      updates.subscription_start = today;
      updates.subscription_end = newEndDate.toISOString().slice(0, 10);
    }
    return updates;
  }

  // One-click 'activate' works from pending_approval, approved, inactive, suspended, or expired
  if (isActive) {
    if (markPaid === false && school.payment_status === 'Paid') {
      return {
        payment_status: 'Pending',
        payment_verified_at: null,
        payment_verified_by: null,
      };
    }
    if (markPaid === true && school.payment_status !== 'Paid') {
      return {
        payment_status: 'Paid',
        payment_verified_at: nowIso,
        payment_verified_by: actorId,
      };
    }
    return {};
  }

  const durationDays =
    requestedDurationDays ?? (school.billing_cycle === 'Yearly' ? 365 : 30);
  if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 3650) {
    throw new AppError(400, 'INVALID_SUBSCRIPTION_DURATION', 'Subscription duration must be 1–3650 days.');
  }

  const newEndDate = new Date(`${today}T00:00:00.000Z`);
  newEndDate.setUTCDate(newEndDate.getUTCDate() + durationDays);

  const startsNewPeriod =
    isExpired ||
    school.subscription_status === 'pending_approval' ||
    school.subscription_status === 'approved';

  const paymentUpdates: Partial<SubscriptionRecord> =
    markPaid === false
      ? {}
      : school.payment_status !== 'Paid'
      ? {
          payment_status: 'Paid',
          payment_verified_at: school.payment_verified_at || nowIso,
          payment_verified_by: school.payment_verified_by || actorId,
        }
      : {};

  return {
    subscription_status: 'active',
    status: 'Active',
    approved_at: school.approved_at || nowIso,
    approved_by: school.approved_by || actorId,
    ...paymentUpdates,
    ...(startsNewPeriod
      ? {
          subscription_start: today,
          subscription_end: newEndDate.toISOString().slice(0, 10),
        }
      : {}),
  };
}

export function addUtcMonths(dateIso: string, months: number): string {
  const date = new Date(`${dateIso}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime())) {
    throw new AppError(400, 'INVALID_SUBSCRIPTION_DATE', 'The existing subscription expiry date is invalid.');
  }

  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const day = date.getUTCDate();
  const targetMonthStart = new Date(Date.UTC(year, month, 1));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetMonthStart.getUTCFullYear(), targetMonthStart.getUTCMonth() + 1, 0)
  ).getUTCDate();
  targetMonthStart.setUTCDate(Math.min(day, lastDayOfTargetMonth));
  return targetMonthStart.toISOString().slice(0, 10);
}
