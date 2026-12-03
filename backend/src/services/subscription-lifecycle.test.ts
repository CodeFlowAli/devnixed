import { describe, expect, it } from 'vitest';
import {
  addDaysUtc,
  addMonthsUtc,
  getRemainingSubscriptionDays,
  isSchoolApprovedAndActivated,
  isSchoolExpiredReadOnly,
  planSubscriptionRenewal,
  planSubscriptionTransition,
  resolveEffectiveSubscriptionStatus,
  SubscriptionLifecycleSchool,
} from './subscription-lifecycle.ts';

const now = new Date('2026-12-02T10:00:00.000Z');

function makeSchool(
  overrides: Partial<SubscriptionLifecycleSchool> = {}
): SubscriptionLifecycleSchool {
  return {
    status: 'Trial',
    subscription_status: 'pending_approval',
    payment_status: 'Pending',
    billing_cycle: 'Monthly',
    subscription_start: '2026-12-02',
    subscription_end: '2026-12-02',
    approved_at: null,
    approved_by: null,
    activated_at: null,
    activated_by: null,
    suspended_at: null,
    rejection_reason: null,
    ...overrides,
  };
}

describe('subscription-lifecycle engine', () => {
  it('enforces strict Super Admin approval lock across all unapproved states', () => {
    expect(isSchoolApprovedAndActivated(makeSchool({ subscription_status: 'pending_approval' }), now)).toBe(false);
    expect(isSchoolApprovedAndActivated(makeSchool({ subscription_status: 'approved' }), now)).toBe(false);
    expect(isSchoolApprovedAndActivated(makeSchool({ subscription_status: 'rejected' }), now)).toBe(false);
    expect(isSchoolApprovedAndActivated(makeSchool({ subscription_status: 'inactive' }), now)).toBe(false);
    expect(isSchoolApprovedAndActivated(makeSchool({ subscription_status: 'suspended', status: 'Suspended' }), now)).toBe(false);

    // Unapproved schools must NEVER enter expired read-only mode
    expect(isSchoolExpiredReadOnly(makeSchool({ subscription_status: 'pending_approval', subscription_end: '2026-01-01' }), now)).toBe(false);
    expect(isSchoolExpiredReadOnly(makeSchool({ subscription_status: 'rejected', subscription_end: '2026-01-01' }), now)).toBe(false);
    expect(isSchoolExpiredReadOnly(makeSchool({ subscription_status: 'inactive', subscription_end: '2026-01-01' }), now)).toBe(false);
  });

  it('activates a pending school with custom duration days and marks approved/activated metadata', () => {
    const pending = makeSchool();
    const res = planSubscriptionTransition({
      school: pending,
      action: 'activate',
      durationDays: 45,
      markPaid: true,
      actorUserId: 'super-admin-1',
      now,
    });

    expect(res.nextSubscriptionStatus).toBe('active');
    expect(res.nextSchoolStatus).toBe('Active');
    expect(res.nextPaymentStatus).toBe('Paid');
    expect(res.nextSubscriptionStart).toBe('2026-12-02');
    expect(res.nextSubscriptionEnd).toBe('2027-01-16');
    expect(res.patch.approved_by).toBe('super-admin-1');
    expect(res.patch.activated_by).toBe('super-admin-1');

    const activated = { ...pending, ...res.patch } as SubscriptionLifecycleSchool;
    expect(isSchoolApprovedAndActivated(activated, now)).toBe(true);
    expect(isSchoolExpiredReadOnly(activated, now)).toBe(false);
  });

  it('immediately expires an active school when remaining days is set to 0', () => {
    const active = makeSchool({
      status: 'Active',
      subscription_status: 'active',
      payment_status: 'Paid',
      subscription_start: '2026-11-01',
      subscription_end: '2027-01-15',
    });

    const zeroResult = planSubscriptionTransition({
      school: active,
      action: 'set_duration',
      durationDays: 0,
      actorUserId: 'super-admin-1',
      now,
    });

    expect(zeroResult.nextSubscriptionStatus).toBe('expired');
    expect(zeroResult.nextSubscriptionEnd).toBe('2026-12-01');
    const expiredSchool = { ...active, ...zeroResult.patch } as SubscriptionLifecycleSchool;

    expect(resolveEffectiveSubscriptionStatus(expiredSchool, now)).toBe('expired');
    expect(isSchoolApprovedAndActivated(expiredSchool, now)).toBe(true);
    expect(isSchoolExpiredReadOnly(expiredSchool, now)).toBe(true);
    expect(getRemainingSubscriptionDays(expiredSchool.subscription_end, now)).toBe(0);
  });

  it('supports increase_days, decrease_days down to 0, and exact set_expiry_date', () => {
    const active = makeSchool({
      status: 'Active',
      subscription_status: 'active',
      payment_status: 'Paid',
      subscription_start: '2026-12-01',
      subscription_end: '2026-12-12', // 10 days remaining from 2026-12-02
    });

    const increased = planSubscriptionTransition({
      school: active,
      action: 'increase_days',
      deltaDays: 5,
      actorUserId: 'super-admin-1',
      now,
    });
    expect(increased.nextSubscriptionEnd).toBe('2026-12-17');
    expect(increased.nextSubscriptionStatus).toBe('active');

    const decreasedToZero = planSubscriptionTransition({
      school: active,
      action: 'decrease_days',
      deltaDays: 15,
      actorUserId: 'super-admin-1',
      now,
    });
    expect(decreasedToZero.nextSubscriptionStatus).toBe('expired');
    expect(decreasedToZero.nextSubscriptionEnd).toBe('2026-12-01');

    const exactPast = planSubscriptionTransition({
      school: active,
      action: 'set_expiry_date',
      expiryDate: '2026-11-30',
      actorUserId: 'super-admin-1',
      now,
    });
    expect(exactPast.nextSubscriptionStatus).toBe('expired');
    expect(exactPast.nextSubscriptionEnd).toBe('2026-11-30');

    const exactFuture = planSubscriptionTransition({
      school: { ...active, ...exactPast.patch } as SubscriptionLifecycleSchool,
      action: 'set_expiry_date',
      expiryDate: '2027-02-01',
      actorUserId: 'super-admin-1',
      now,
    });
    expect(exactFuture.nextSubscriptionStatus).toBe('active');
    expect(exactFuture.nextSubscriptionEnd).toBe('2027-02-01');
  });

  it('supports rejecting a pending school application with a reason', () => {
    const pending = makeSchool();
    const rejected = planSubscriptionTransition({
      school: pending,
      action: 'reject',
      reason: 'Missing registration certificate',
      actorUserId: 'super-admin-1',
      now,
    });
    expect(rejected.nextSubscriptionStatus).toBe('rejected');
    expect(rejected.nextSchoolStatus).toBe('Suspended');
    expect(rejected.patch.rejection_reason).toBe('Missing registration certificate');
  });

  it('renews active or expired schools and blocks renewal on unapproved schools', () => {
    const pending = makeSchool({ subscription_status: 'pending_approval' });
    expect(() =>
      planSubscriptionRenewal({
        school: pending,
        monthsToAdd: 1,
        actorUserId: 'super-admin-1',
        now,
      })
    ).toThrow(/before initial Super Admin activation/i);

    const expired = makeSchool({
      status: 'Active',
      subscription_status: 'expired',
      payment_status: 'Paid',
      subscription_start: '2026-09-01',
      subscription_end: '2026-11-20',
    });
    const renewed = planSubscriptionRenewal({
      school: expired,
      monthsToAdd: 3,
      billingCycle: 'Monthly',
      actorUserId: 'super-admin-1',
      now,
    });
    expect(renewed.nextSubscriptionStatus).toBe('active');
    expect(renewed.nextPaymentStatus).toBe('Paid');
    expect(renewed.nextSubscriptionEnd).toBe('2027-03-02');
  });

  it('computes UTC date offsets accurately', () => {
    expect(addDaysUtc('2026-12-02', 30)).toBe('2027-01-01');
    expect(addMonthsUtc('2026-12-02', 1)).toBe('2027-01-02');
  });
});
