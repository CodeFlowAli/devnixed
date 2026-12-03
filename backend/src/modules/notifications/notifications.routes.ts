import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  authenticate,
  requireActiveWriteSubscription,
  requirePermission,
  requirePlatformAdmin,
  requireTenantContext,
} from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { emailService } from '../../services/email.service.ts';
import { notifySchoolAudience } from '../../services/notification.service.ts';
import { processSubscriptionExpiryReminders } from '../../services/subscription-reminder.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { AppError, sanitizePostgrestError, sendSuccess } from '../../utils/errors.ts';

const createAnnouncementSchema = z.object({
  title: z.string().trim().min(2).max(180),
  message: z.string().trim().min(2).max(2000),
  audience: z
    .enum(['Everyone', 'Teachers Only', 'Administration', 'Parents & Students'])
    .default('Everyone'),
  priority: z.enum(['Normal', 'Important', 'Urgent']).default('Normal'),
  channel: z
    .enum(['Notice Board', 'Notice + Email', 'Notice + SMS / WhatsApp'])
    .default('Notice Board'),
  expiryDate: z.string().optional(),
  pinned: z.boolean().default(false),
});

const updateEnquiryStatusSchema = z.object({
  status: z.enum(['New', 'Demo Scheduled', 'Converted', 'Closed']),
});

export const notificationsRouter = Router();
notificationsRouter.use(authenticate);

/**
 * STRICT TENANT-SCOPED IN-APP NOTIFICATION INBOX
 * - Super Admin receives ONLY platform/system notifications (school_id IS NULL).
 *   School announcements, exams, or invoices NEVER leak to Super Admin.
 * - School users receive ONLY notifications scoped to their active school_id and recipient_user_id.
 */
notificationsRouter.get('/inbox', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 40)));

    if (req.isSuperAdmin && !req.activeSchoolId) {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .is('school_id', null)
        .eq('recipient_user_id', req.user!.id)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error && (error.code === '42P01' || error.code === 'PGRST205')) {
        return sendSuccess(res, { notifications: [], unreadCount: 0 });
      }
      if (error) throw sanitizePostgrestError(error);

      const items = data || [];
      const unreadCount = items.filter((n) => !n.is_read).length;
      return sendSuccess(res, { notifications: items, unreadCount });
    }

    // Even if Super Admin switches context, inbox stays strictly scoped to the requested tenant OR platform
    const schoolId = req.activeSchoolId;
    if (!schoolId) {
      return sendSuccess(res, { notifications: [], unreadCount: 0 });
    }

    // Verify membership for non-super-admins
    if (!req.isSuperAdmin) {
      const hasMem = (req.memberships || []).some(
        (m) => m.schoolId === schoolId && m.status === 'Active'
      );
      if (!hasMem) {
        throw new AppError(
          403,
          'CROSS_TENANT_ACCESS_DENIED',
          'You cannot read notifications for another school.'
        );
      }
    }

    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('school_id', schoolId)
      .eq('recipient_user_id', req.user!.id)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error && (error.code === '42P01' || error.code === 'PGRST205')) {
      return sendSuccess(res, { notifications: [], unreadCount: 0 });
    }
    if (error) throw sanitizePostgrestError(error);

    const items = data || [];
    const unreadCount = items.filter((n) => !n.is_read).length;
    sendSuccess(res, { notifications: items, unreadCount });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/inbox/:id/read', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('recipient_user_id', req.user!.id);

    if (req.isSuperAdmin && !req.activeSchoolId) {
      query = query.is('school_id', null);
    } else if (req.activeSchoolId) {
      query = query.eq('school_id', req.activeSchoolId);
    }

    const { data, error } = await query.select('*').maybeSingle();
    if (error && (error.code === '42P01' || error.code === 'PGRST205')) {
      return sendSuccess(res, { updated: false });
    }
    if (error) throw sanitizePostgrestError(error);
    if (!data) throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.');
    sendSuccess(res, data, 'Notification marked as read.');
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/inbox/read-all', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('recipient_user_id', req.user!.id)
      .eq('is_read', false);

    if (req.isSuperAdmin && !req.activeSchoolId) {
      query = query.is('school_id', null);
    } else if (req.activeSchoolId) {
      query = query.eq('school_id', req.activeSchoolId);
    }

    const { error } = await query;
    if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
      throw sanitizePostgrestError(error);
    }
    sendSuccess(res, { readAll: true }, 'All notifications marked as read.');
  } catch (err) {
    next(err);
  }
});

// Super Admin trigger for 5-day / 3-day / 1-day subscription expiry reminder sweep
notificationsRouter.post(
  '/run-expiry-reminders',
  requirePlatformAdmin,
  async (_req: AuthRequest, res, next) => {
    try {
      const summary = await processSubscriptionExpiryReminders();
      sendSuccess(res, summary, 'Subscription expiry reminder sweep completed.');
    } catch (err) {
      next(err);
    }
  }
);

// School Announcements (strictly tenant-scoped)
notificationsRouter.get('/', requireTenantContext, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('announcements')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .order('pinned', { ascending: false })
      .order('published_date', { ascending: false });

    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post(
  '/',
  requireTenantContext,
  requireActiveWriteSubscription,
  requirePermission('announcements'),
  validateBody(createAnnouncementSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body as z.infer<typeof createAnnouncementSchema>;
      const today = new Date().toISOString().slice(0, 10);
      const defaultExpiry = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;

      const { data, error } = await supabase
        .from('announcements')
        .insert({
          school_id: schoolId,
          title: b.title,
          message: b.message,
          audience: b.audience,
          priority: b.priority,
          channel: b.channel,
          author_name: req.user!.fullName,
          published_date: today,
          expiry_date: b.expiryDate || defaultExpiry,
          pinned: b.pinned,
        })
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);

      // Dispatch strictly tenant-scoped in-app notifications (NEVER sent to other schools or Super Admin)
      const mappedAudience: 'Everyone' | 'Teachers Only' | 'Parents & Students' | 'Staff' =
        b.audience === 'Administration' ? 'Staff' : b.audience;

      await notifySchoolAudience({
        schoolId,
        audience: mappedAudience,
        category: 'announcement',
        title: `Announcement: ${b.title}`,
        message: b.message,
        metadata: {
          announcementId: data.id,
          priority: b.priority,
          audience: b.audience,
          authorName: req.user!.fullName,
        },
      });

      // Dispatch email alerts ONLY to recipients inside this school matching the chosen audience
      const [
        { data: schoolRow },
        { data: teacherRows },
        { data: studentRows },
        { data: membershipRows },
      ] = await Promise.all([
        supabase.from('schools').select('name').eq('id', schoolId).maybeSingle(),
        supabase.from('teachers').select('name, email').eq('school_id', schoolId),
        supabase
          .from('students')
          .select('name, guardian_name, guardian_email, student_email')
          .eq('school_id', schoolId),
        supabase
          .from('school_memberships')
          .select('role_name, users:user_id (full_name, email)')
          .eq('school_id', schoolId)
          .eq('status', 'Active'),
      ]);

      const recipients = new Map<string, string>();
      const includeTeachers = b.audience === 'Everyone' || b.audience === 'Teachers Only';
      const includeFamilies = b.audience === 'Everyone' || b.audience === 'Parents & Students';
      const includeAdmins = b.audience === 'Everyone' || b.audience === 'Administration';

      if (includeTeachers) {
        for (const t of teacherRows || []) {
          const email = String(t.email || '').trim().toLowerCase();
          if (email) recipients.set(email, String(t.name || 'Teacher'));
        }
      }

      if (includeFamilies) {
        for (const s of studentRows || []) {
          const guardianEmail = String(s.guardian_email || '').trim().toLowerCase();
          if (guardianEmail) {
            recipients.set(guardianEmail, String(s.guardian_name || s.name || 'Parent / Guardian'));
          }
          const studentEmail = String((s as Record<string, unknown>).student_email || '')
            .trim()
            .toLowerCase();
          if (studentEmail) {
            recipients.set(studentEmail, String(s.name || 'Student'));
          }
        }
      }

      for (const m of membershipRows || []) {
        const u = (Array.isArray(m.users) ? m.users[0] : m.users) as
          | { full_name?: string; email?: string }
          | null;
        const email = String(u?.email || '').trim().toLowerCase();
        const role = String(m.role_name || '');
        if (!email) continue;
        if (
          (role === 'Teacher' && includeTeachers) ||
          ((role === 'Parent' || role === 'Student') && includeFamilies) ||
          ([
            'School Admin',
            'School Owner',
            'School Partner',
            'Principal',
            'Vice Principal',
            'Accountant',
            'Receptionist',
            'Staff',
          ].includes(role) &&
            includeAdmins)
        ) {
          recipients.set(email, String(u?.full_name || role));
        }
      }

      if (recipients.size > 0) {
        void Promise.allSettled(
          Array.from(recipients.entries()).map(([to, recipientName]) =>
            emailService.sendAnnouncementNotification({
              to,
              recipientName,
              schoolName: schoolRow?.name || 'DevNixEdu School',
              title: b.title,
              message: b.message,
              priority: b.priority,
              audience: b.audience,
              authorName: req.user!.fullName,
              req,
            })
          )
        );
      }

      sendSuccess(
        res,
        { ...data, notifiedRecipientCount: recipients.size },
        recipients.size > 0
          ? `Announcement published and delivered to ${recipients.size} recipient(s) in your school.`
          : 'Announcement published.',
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

async function handleTogglePin(
  req: AuthRequest,
  res: import('express').Response,
  next: import('express').NextFunction
) {
  try {
    const supabase = getSupabaseClient();
    const { data: existing } = await supabase
      .from('announcements')
      .select('id, pinned')
      .eq('id', req.params.id)
      .eq('school_id', req.activeSchoolId!)
      .maybeSingle();

    if (!existing) throw new AppError(404, 'ANNOUNCEMENT_NOT_FOUND', 'Announcement not found.');
    const { data, error } = await supabase
      .from('announcements')
      .update({ pinned: !existing.pinned })
      .eq('id', existing.id)
      .eq('school_id', req.activeSchoolId!)
      .select('*')
      .single();

    if (error || !data) throw sanitizePostgrestError(error);
    sendSuccess(res, data, 'Announcement pin toggled.');
  } catch (err) {
    next(err);
  }
}

notificationsRouter.patch(
  '/:id/pin',
  requireTenantContext,
  requireActiveWriteSubscription,
  requirePermission('announcements'),
  handleTogglePin
);

notificationsRouter.patch(
  '/:id/toggle-pin',
  requireTenantContext,
  requireActiveWriteSubscription,
  requirePermission('announcements'),
  handleTogglePin
);

notificationsRouter.delete(
  '/:id',
  requireTenantContext,
  requireActiveWriteSubscription,
  requirePermission('announcements'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('announcements')
        .delete()
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!);
      if (error) throw sanitizePostgrestError(error);
      sendSuccess(res, { deleted: true }, 'Announcement deleted.');
    } catch (err) {
      next(err);
    }
  }
);

// Super Admin Demo Enquiries Inbox
notificationsRouter.get('/enquiries', requirePlatformAdmin, async (_req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('demo_enquiries')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch(
  '/enquiries/:id',
  requirePlatformAdmin,
  validateBody(updateEnquiryStatusSchema),
  async (req, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('demo_enquiries')
        .update({ status: req.body.status })
        .eq('id', req.params.id)
        .select('*')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) throw new AppError(404, 'ENQUIRY_NOT_FOUND', 'Demo enquiry not found.');
      sendSuccess(res, data, 'Enquiry status updated.');
    } catch (err) {
      next(err);
    }
  }
);
