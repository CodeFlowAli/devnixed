import { env } from '../config/env.ts';
import { getSupabaseClient } from '../config/supabase.ts';
import { buildSubscriptionExpiryReminderEmail } from '../emails/templates.ts';
import { sendEmail } from './email.service.ts';
import { getSchoolAdminRecipients, insertNotifications } from './notification.service.ts';
import { getRemainingSubscriptionDays, resolveEffectiveSubscriptionStatus } from './subscription-lifecycle.ts';
import { logger } from '../utils/logger.ts';

export const EXPIRY_REMINDER_THRESHOLDS = [5, 3, 1] as const;

export interface ReminderRunSummary {
  checkedSchools: number;
  remindersSent: number;
  emailsSent: number;
  skippedDuplicates: number;
}

/**
 * Evaluates active/approved schools and sends 5-day, 3-day, and 1-day expiry reminders
 * ONLY to each school's authorized School Admin / Owner / Partner users.
 * Strictly deduplicated via dedupe_key = `sub_expiry:{schoolId}:{subscriptionEnd}:{days}d:{userId}`.
 */
export async function processSubscriptionExpiryReminders(
  now: Date = new Date()
): Promise<ReminderRunSummary> {
  const summary: ReminderRunSummary = {
    checkedSchools: 0,
    remindersSent: 0,
    emailsSent: 0,
    skippedDuplicates: 0,
  };

  try {
    const supabase = getSupabaseClient();
    const { data: schools, error } = await supabase
      .from('schools')
      .select('id, name, plan, subscription_status, status, subscription_end')
      .eq('subscription_status', 'active');

    if (error || !schools) {
      return summary;
    }

    for (const school of schools) {
      summary.checkedSchools += 1;
      const effective = resolveEffectiveSubscriptionStatus(school, now);
      if (effective !== 'active' || !school.subscription_end) continue;

      const remainingDays = getRemainingSubscriptionDays(school.subscription_end, now);
      if (!EXPIRY_REMINDER_THRESHOLDS.includes(remainingDays as 5 | 3 | 1)) {
        continue;
      }

      const recipients = await getSchoolAdminRecipients(school.id);
      if (recipients.length === 0) continue;

      const expiryIso = String(school.subscription_end).slice(0, 10);
      const dayLabel = remainingDays === 1 ? '1 day' : `${remainingDays} days`;
      const title = `Subscription Expiring in ${dayLabel}`;
      const message = `Your ${school.plan} plan for ${school.name} expires on ${expiryIso} (${dayLabel} remaining). Renew now to avoid read-only mode.`;

      for (const recipient of recipients) {
        const dedupeKey = `sub_expiry:${school.id}:${expiryIso}:${remainingDays}d:${recipient.userId}`;
        const inserted = await insertNotifications([
          {
            schoolId: school.id,
            recipientUserId: recipient.userId,
            recipientRole: recipient.roleName,
            audience: 'school_admins',
            category: 'subscription_expiry_reminder',
            title,
            message,
            dedupeKey,
            metadata: {
              schoolId: school.id,
              schoolName: school.name,
              plan: school.plan,
              subscriptionEnd: expiryIso,
              daysRemaining: remainingDays,
            },
          },
        ]);

        if (inserted === 0) {
          summary.skippedDuplicates += 1;
          continue;
        }

        summary.remindersSent += 1;

        if (recipient.email) {
          const emailPayload = buildSubscriptionExpiryReminderEmail({
            recipientName: recipient.fullName,
            schoolName: school.name,
            planName: school.plan,
            daysRemaining: remainingDays,
            subscriptionEnd: expiryIso,
            loginUrl: `${env.FRONTEND_URL}/login`,
          });
          const mailResult = await sendEmail({
            to: recipient.email,
            ...emailPayload,
          });
          if (mailResult.delivered) {
            summary.emailsSent += 1;
          }
        }
      }
    }
  } catch (err) {
    logger.warn('Subscription expiry reminder cycle encountered an error', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
  }

  return summary;
}

/**
 * Marks any unread expiry reminder notifications for a school as read when its subscription is renewed/extended.
 */
export async function clearStaleExpiryRemindersOnRenewal(schoolId: string): Promise<void> {
  try {
    const supabase = getSupabaseClient();
    await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('school_id', schoolId)
      .eq('category', 'subscription_expiry_reminder')
      .eq('is_read', false);
  } catch {
    // Non-fatal if notifications table not yet provisioned
  }
}

let schedulerTimer: NodeJS.Timeout | null = null;

export function startSubscriptionReminderScheduler(): void {
  if (env.NODE_ENV === 'test' || schedulerTimer) return;
  const intervalMs = Math.max(5, env.SUBSCRIPTION_REMINDER_INTERVAL_MINUTES) * 60 * 1000;

  // Run once shortly after startup, then on configured interval
  const initialTimer = setTimeout(() => {
    void processSubscriptionExpiryReminders();
  }, 15_000);
  initialTimer.unref?.();

  schedulerTimer = setInterval(() => {
    void processSubscriptionExpiryReminders();
  }, intervalMs);
  schedulerTimer.unref?.();
}

export function stopSubscriptionReminderScheduler(): void {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}
