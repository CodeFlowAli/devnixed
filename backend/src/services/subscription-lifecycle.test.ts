import { describe, expect, it } from 'vitest';
import {
  addUtcMonths,
  getSubscriptionActionUpdates,
  SubscriptionRecord,
} from './subscription-lifecycle.ts';

const startDate = new Date('2026-12-02T10:00:00.000Z');

function school(
  updates: Partial<SubscriptionRecord> = {}
): SubscriptionRecord {
  return {
    status: 'Onboarding',
    subscription_status: 'pending_approval',
    payment_status: 'Pending',
    subscription_start: '2026-12-02',
    subscription_end: '2026-12-02',
    billing_cycle: 'Monthly',
    approved_at: null,
    approved_by: null,
    payment_verified_at: null,
    payment_verified_by: null,
    ...updates,
  };
}

describe('subscription lifecycle', () => {
  it('supports one-click activation from pending_approval with custom days and avoids duplicating days on repeat', () => {
    const pending = school();
    const active = {
      ...pending,
      ...getSubscriptionActionUpdates(pending, 'activate', 'admin-1', startDate, 45, true),
    };
    expect(active).toMatchObject({
      status: 'Active',
      subscription_status: 'active',
      payment_status: 'Paid',
      subscription_start: '2026-12-02',
      subscription_end: '2027-01-16',
    });
    expect(
      getSubscriptionActionUpdates(
        active,
        'activate',
        'admin-1',
        new Date('2026-12-15T10:00:00.000Z'),
        60
      )
    ).toEqual({});

    const inactive = {
      ...active,
      ...getSubscriptionActionUpdates(active, 'deactivate', 'admin-1', startDate),
    };
    expect(inactive).toMatchObject({ status: 'Active', subscription_status: 'inactive' });

    const reactivated = {
      ...inactive,
      ...getSubscriptionActionUpdates(inactive, 'activate', 'admin-1', startDate, 30),
    };
    expect(reactivated).toMatchObject({
      status: 'Active',
      subscription_status: 'active',
      subscription_start: '2026-12-02',
      subscription_end: '2027-01-16',
    });
    expect(
      getSubscriptionActionUpdates(reactivated, 'reactivate', 'admin-1', startDate, 30)
    ).toEqual({});
  });

  it('sets remaining duration from today across active or pending states and supports increases and reductions', () => {
    const active = school({
      status: 'Active',
      subscription_status: 'active',
      payment_status: 'Paid',
      subscription_start: '2026-11-02',
      subscription_end: '2027-01-01',
    });
    const reduced = {
      ...active,
      ...getSubscriptionActionUpdates(
        active,
        'set_duration',
        'admin-1',
        startDate,
        15
      ),
    };
    expect(reduced).toMatchObject({
      subscription_start: '2026-11-02',
      subscription_end: '2026-12-17',
      subscription_status: 'active',
    });
    expect(
      getSubscriptionActionUpdates(reduced, 'set_duration', 'admin-1', startDate, 15)
    ).toEqual({});

    const increased = getSubscriptionActionUpdates(
      reduced,
      'set_duration',
      'admin-1',
      startDate,
      60
    );
    expect(increased).toMatchObject({ subscription_end: '2027-01-31' });

    const pendingUpdated = getSubscriptionActionUpdates(
      school(),
      'set_duration',
      'admin-1',
      startDate,
      90
    );
    expect(pendingUpdated).toMatchObject({ subscription_end: '2027-03-02' });
  });

  it('toggles payment status cleanly and restores school status when deactivating a suspended school', () => {
    const pending = school();
    const markedPaid = getSubscriptionActionUpdates(pending, 'toggle_payment', 'admin-1', startDate);
    expect(markedPaid).toMatchObject({ payment_status: 'Paid' });

    const markedUnpaid = getSubscriptionActionUpdates(
      school({ payment_status: 'Paid' }),
      'toggle_payment',
      'admin-1',
      startDate,
      undefined,
      false
    );
    expect(markedUnpaid).toMatchObject({ payment_status: 'Pending', payment_verified_at: null });

    expect(
      getSubscriptionActionUpdates(
        school({
          status: 'Suspended',
          subscription_status: 'suspended',
          payment_status: 'Paid',
        }),
        'deactivate',
        'admin-1',
        startDate
      )
    ).toMatchObject({ status: 'Active', subscription_status: 'inactive' });
  });

  it('reactivates a suspended school and supports direct activation without blocking on approval', () => {
    const suspended = school({
      status: 'Suspended',
      subscription_status: 'suspended',
      payment_status: 'Paid',
      subscription_start: '2026-11-02',
      subscription_end: '2027-01-01',
    });
    const laterDate = new Date('2026-12-15T10:00:00.000Z');
    const reactivated = {
      ...suspended,
      ...getSubscriptionActionUpdates(suspended, 'reactivate', 'admin-1', laterDate),
    };
    expect(reactivated).toMatchObject({
      status: 'Active',
      subscription_status: 'active',
      subscription_start: '2026-11-02',
      subscription_end: '2027-01-01',
    });
    expect(
      getSubscriptionActionUpdates(reactivated, 'reactivate', 'admin-1', laterDate)
    ).toEqual({});

    // Can activate directly even if payment toggle is kept pending
    const activatedUnpaid = getSubscriptionActionUpdates(
      school(),
      'activate',
      'admin-1',
      startDate,
      20,
      false
    );
    expect(activatedUnpaid).toMatchObject({
      status: 'Active',
      subscription_status: 'active',
      subscription_start: '2026-12-02',
      subscription_end: '2026-12-22',
    });
    expect(activatedUnpaid.payment_status).toBeUndefined();
  });

  it('activates an inactive school without resetting its existing valid subscription period', () => {
    const inactive = school({
      status: 'Active',
      subscription_status: 'inactive',
      payment_status: 'Paid',
      subscription_start: '2026-11-02',
      subscription_end: '2027-01-01',
    });

    expect(
      getSubscriptionActionUpdates(
        inactive,
        'activate',
        'admin-1',
        new Date('2026-12-15T10:00:00.000Z'),
        60
      )
    ).toEqual({
      subscription_status: 'active',
      status: 'Active',
      approved_at: '2026-12-15T10:00:00.000Z',
      approved_by: 'admin-1',
    });
  });

  it('allows reactivating an expired suspended subscription with fresh duration days', () => {
    const expiredSuspension = school({
      status: 'Suspended',
      subscription_status: 'suspended',
      payment_status: 'Paid',
      subscription_start: '2026-09-01',
      subscription_end: '2026-12-01',
    });

    const reactivated = getSubscriptionActionUpdates(
      expiredSuspension,
      'reactivate',
      'admin-1',
      startDate,
      30
    );
    expect(reactivated).toMatchObject({
      status: 'Active',
      subscription_status: 'active',
      subscription_start: '2026-12-02',
      subscription_end: '2027-01-01',
    });
  });

  it('reactivates an expired subscription from today instead of extending its old expiry', () => {
    const expired = school({
      status: 'Active',
      subscription_status: 'active',
      payment_status: 'Paid',
      subscription_start: '2026-09-01',
      subscription_end: '2026-12-01',
    });
    expect(
      getSubscriptionActionUpdates(expired, 'activate', 'admin-1', startDate, 30)
    ).toMatchObject({
      subscription_start: '2026-12-02',
      subscription_end: '2027-01-01',
      subscription_status: 'active',
    });
  });

  it('clamps calendar renewals to the last valid day of the target month', () => {
    expect(addUtcMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addUtcMonths('2028-01-31', 1)).toBe('2028-02-29');
  });
});
