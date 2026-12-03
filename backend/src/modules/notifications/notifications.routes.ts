import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  authenticate,
  requirePermission,
  requirePlatformAdmin,
  requireTenantContext,
} from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { emailService } from '../../services/email.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { AppError, sanitizePostgrestError, sendSuccess } from '../../utils/errors.ts';

const createAnnouncementSchema = z.object({
  title: z.string().min(2).max(180),
  message: z.string().min(2).max(2000),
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

// School Announcements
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
  requirePermission('announcements'),
  validateBody(createAnnouncementSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const today = new Date().toISOString().slice(0, 10);
      const defaultExpiry = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      const supabase = getSupabaseClient();

      const { data, error } = await supabase
        .from('announcements')
        .insert({
          school_id: req.activeSchoolId!,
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

      // Dispatch Gmail alerts to recipients matching audience
      const [{ data: schoolRow }, { data: teacherRows }, { data: studentRows }, { data: membershipRows }] =
        await Promise.all([
          supabase.from('schools').select('name').eq('id', req.activeSchoolId!).maybeSingle(),
          supabase.from('teachers').select('name, email').eq('school_id', req.activeSchoolId!),
          supabase
            .from('students')
            .select('name, guardian_name, guardian_email')
            .eq('school_id', req.activeSchoolId!),
          supabase
            .from('school_memberships')
            .select('role_name, users:user_id (full_name, email)')
            .eq('school_id', req.activeSchoolId!)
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
          const email = String(s.guardian_email || '').trim().toLowerCase();
          if (email) recipients.set(email, String(s.guardian_name || s.name || 'Parent / Student'));
        }
      }

      for (const m of membershipRows || []) {
        const u = m.users as { full_name?: string; email?: string } | null;
        const email = String(u?.email || '').trim().toLowerCase();
        const role = String(m.role_name || '');
        if (!email) continue;
        if (
          (role === 'Teacher' && includeTeachers) ||
          ((role === 'Parent' || role === 'Student') && includeFamilies) ||
          (['School Admin', 'Principal', 'Vice Principal', 'Accountant', 'Receptionist', 'Staff'].includes(role) &&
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
          ? `Announcement published and emailed to ${recipients.size} recipient(s).`
          : 'Announcement published.',
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

async function handleTogglePin(req: AuthRequest, res: import('express').Response, next: import('express').NextFunction) {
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
  requirePermission('announcements'),
  handleTogglePin
);

notificationsRouter.patch(
  '/:id/toggle-pin',
  requireTenantContext,
  requirePermission('announcements'),
  handleTogglePin
);

notificationsRouter.delete(
  '/:id',
  requireTenantContext,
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
