import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  authenticate,
  isAllowedSuperAdminEmail,
  requirePlatformAdmin,
} from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { recordAuditLog } from '../../services/audit.service.ts';
import { emailService } from '../../services/email.service.ts';
import { logger } from '../../utils/logger.ts';
import {
  addUtcMonths,
  getSubscriptionActionUpdates,
  SubscriptionAction,
} from '../../services/subscription-lifecycle.ts';
import { SUBSCRIPTION_PLANS, SubscriptionPlan } from '../../services/subscription.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { generateSecureToken, hashPassword } from '../../utils/crypto.ts';
import {
  AppError,
  parsePagination,
  sanitizePostgrestError,
  sendPaginated,
  sendSuccess,
} from '../../utils/errors.ts';

const createSchoolSchema = z.object({
  name: z.string().min(2).max(160),
  city: z.string().min(2).max(80).default('Lahore'),
  address: z.string().max(260).optional().default(''),
  logoUrl: z.string().optional(),
  plan: z.enum(['Basic', 'Standard', 'Premium', 'Custom']).default('Basic'),
  billingCycle: z.enum(['Monthly', 'Yearly']).default('Monthly'),
  maxStudents: z.number().int().min(10).max(100000).optional(),
  maxTeachers: z.number().int().min(1).max(10000).optional(),
  maxStaff: z.number().int().min(1).max(10000).optional(),
  maxUsers: z.number().int().min(1).max(10000).optional(),
  monthlyFeePKR: z.number().int().min(0).optional(),
  status: z.enum(['Active', 'Trial', 'Suspended', 'Onboarding']).default('Active'),
  adminName: z.string().min(2).max(120),
  ownerEmail: z.string().email().max(180),
  ownerPhone: z.string().max(40).default(''),
  ownerPassword: z.string().min(8).max(128).optional(),
  subscriptionStart: z.string().optional(),
  subscriptionEnd: z.string().optional(),
});

const updateSchoolSchema = createSchoolSchema.partial();

const renewSchema = z.object({
  monthsToAdd: z.number().int().min(1).max(36),
  billingCycle: z.enum(['Monthly', 'Yearly']).optional(),
});

const changePlanSchema = z.object({
  plan: z.enum(['Basic', 'Standard', 'Premium', 'Custom']),
  billingCycle: z.enum(['Monthly', 'Yearly']),
  maxStudents: z.number().int().min(10).max(100000).optional(),
  maxTeachers: z.number().int().min(1).max(10000).optional(),
  maxStaff: z.number().int().min(1).max(10000).optional(),
  maxUsers: z.number().int().min(1).max(10000).optional(),
  monthlyFeePKR: z.number().int().min(0).optional(),
});

const subscriptionActionSchema = z.object({
  action: z.enum([
    'approve',
    'verify_payment',
    'toggle_payment',
    'activate',
    'reactivate',
    'deactivate',
    'suspend',
    'set_duration',
  ]),
  durationDays: z.number().int().min(1).max(3650).optional(),
  markPaid: z.boolean().optional(),
});

type PlanLimits = {
  maxStudents: number;
  maxTeachers: number;
  maxStaff: number;
  maxUsers: number;
  monthlyFeePKR: number;
};

function getPlanLimits(
  plan: SubscriptionPlan,
  overrides?: Partial<PlanLimits>
): PlanLimits {
  const defaults = SUBSCRIPTION_PLANS[plan];
  return {
    maxStudents: overrides?.maxStudents ?? defaults.maxStudents,
    maxTeachers: overrides?.maxTeachers ?? defaults.maxTeachers,
    maxStaff: overrides?.maxStaff ?? defaults.maxStaff,
    maxUsers: overrides?.maxUsers ?? defaults.maxUsers,
    monthlyFeePKR: overrides?.monthlyFeePKR ?? defaults.monthlyFeePKR,
  };
}

async function assertPlanLimitsCoverCurrentUsage(
  schoolId: string,
  limits: PlanLimits
): Promise<void> {
  const supabase = getSupabaseClient();
  const [
    { count: students, error: studentsErr },
    { count: teachers, error: teachersErr },
    { count: staff, error: staffErr },
    { count: users, error: usersErr },
  ] = await Promise.all([
    supabase.from('students').select('id', { count: 'exact', head: true }).eq('school_id', schoolId),
    supabase.from('teachers').select('id', { count: 'exact', head: true }).eq('school_id', schoolId),
    supabase.from('staff_members').select('id', { count: 'exact', head: true }).eq('school_id', schoolId),
    supabase
      .from('school_memberships')
      .select('id', { count: 'exact', head: true })
      .eq('school_id', schoolId)
      .neq('role_name', 'School Admin'),
  ]);

  if (studentsErr) throw sanitizePostgrestError(studentsErr);
  if (teachersErr) throw sanitizePostgrestError(teachersErr);
  if (staffErr) throw sanitizePostgrestError(staffErr);
  if (usersErr) throw sanitizePostgrestError(usersErr);

  const usage = {
    students: students || 0,
    teachers: teachers || 0,
    staff: staff || 0,
    users: users || 0,
  };
  const exceeded = [
    usage.students > limits.maxStudents && `students (${usage.students}/${limits.maxStudents})`,
    usage.teachers > limits.maxTeachers && `teachers (${usage.teachers}/${limits.maxTeachers})`,
    usage.staff > limits.maxStaff && `staff (${usage.staff}/${limits.maxStaff})`,
    usage.users > limits.maxUsers && `additional users (${usage.users}/${limits.maxUsers})`,
  ].filter(Boolean);

  if (exceeded.length > 0) {
    throw new AppError(
      409,
      'PLAN_LIMIT_BELOW_CURRENT_USAGE',
      `The selected limits are below current usage: ${exceeded.join(', ')}.`
    );
  }
}

export const schoolsRouter = Router();
schoolsRouter.use(authenticate);

// List authorized schools (Super Admin sees all; school users see only their own schools)
schoolsRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const pg = parsePagination(req, ['created_at', 'name', 'city', 'status']);
    const supabase = getSupabaseClient();

    let query = supabase
      .from('schools')
      .select('*', { count: 'exact' })
      .order(pg.sortBy, { ascending: pg.sortOrder === 'asc' })
      .range(pg.offset, pg.offset + pg.limit - 1);

    if (!req.isSuperAdmin) {
      const allowedIds = (req.memberships || [])
        .map((m) => m.schoolId)
        .filter((id): id is string => Boolean(id));
      if (allowedIds.length === 0) {
        return sendPaginated(res, [], 0, pg);
      }
      query = query.in('id', allowedIds);
    }

    if (pg.search) {
      query = query.or(`name.ilike.%${pg.search}%,city.ilike.%${pg.search}%`);
    }

    const { data, count, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendPaginated(res, data || [], count || 0, pg);
  } catch (err) {
    next(err);
  }
});

schoolsRouter.post(
  '/',
  requirePlatformAdmin,
  validateBody(createSchoolSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const b = req.body;
      const planLimits = getPlanLimits(b.plan as SubscriptionPlan, b);
      const startIso = b.subscriptionStart || new Date().toISOString().slice(0, 10);
      const endIso =
        b.subscriptionEnd ||
        new Date(Date.now() + (b.billingCycle === 'Yearly' ? 365 : 30) * 86400000)
          .toISOString()
          .slice(0, 10);

      const { data: school, error: schErr } = await supabase
        .from('schools')
        .insert({
          name: b.name,
          city: b.city,
          address: b.address || '',
          logo_url: b.logoUrl || null,
          plan: b.plan,
          billing_cycle: b.billingCycle,
          max_students: planLimits.maxStudents,
          max_teachers: planLimits.maxTeachers,
          max_staff: planLimits.maxStaff,
          max_users: planLimits.maxUsers,
          monthly_fee_pkr: planLimits.monthlyFeePKR,
          status: b.status,
          subscription_status: 'active',
          admin_name: b.adminName,
          owner_email: b.ownerEmail.toLowerCase(),
          owner_phone: b.ownerPhone || '',
          subscription_start: startIso,
          subscription_end: endIso,
          payment_status: 'Paid',
        })
        .select('*')
        .single();

      if (schErr || !school) throw sanitizePostgrestError(schErr);

      // Default School Branding
      await supabase.from('school_brandings').insert({
        school_id: school.id,
        school_name: school.name,
        logo_text: school.name
          .split(/\s+/)
          .slice(0, 3)
          .map((w: string) => w[0] || '')
          .join('')
          .toUpperCase(),
        logo_url: b.logoUrl || null,
        address: b.address || `${b.city}, Pakistan`,
        phone: b.ownerPhone || '',
        email: b.ownerEmail.toLowerCase(),
        principal_name: b.adminName,
        principal_signature: b.adminName,
        stamp_label: `${school.name.toUpperCase()} OFFICIAL STAMP`,
      });

      // Provision or link School Admin user
      const ownerEmail = b.ownerEmail.toLowerCase();
      let tempPassword: string | undefined;
      let { data: ownerUser } = await supabase
        .from('users')
        .select('*')
        .ilike('email', ownerEmail)
        .maybeSingle();

      if (!ownerUser) {
        const initialPassword = b.ownerPassword || `DNX-${generateSecureToken(4).toUpperCase()}`;
        tempPassword = initialPassword;
        const passwordHash = await hashPassword(initialPassword);
        const { data: createdUser, error: uErr } = await supabase
          .from('users')
          .insert({
            full_name: b.adminName,
            email: ownerEmail,
            password_hash: passwordHash,
            phone: b.ownerPhone || '',
            designation: 'School Administrator',
            is_email_verified: true,
            is_active: true,
            status: 'Active',
          })
          .select('*')
          .single();
        if (uErr || !createdUser) throw sanitizePostgrestError(uErr);
        ownerUser = createdUser;
      }

      const { data: roleRow } = await supabase
        .from('roles')
        .select('id')
        .eq('slug', 'school-admin')
        .is('school_id', null)
        .maybeSingle();

      await supabase.from('school_memberships').upsert(
        {
          user_id: ownerUser.id,
          school_id: school.id,
          role_id: roleRow?.id ?? null,
          role_name: 'School Admin',
          designation: 'School Administrator',
          permissions: [
            'branding',
            'academics',
            'students',
            'teachers',
            'attendance',
            'exams',
            'timetable',
            'fees',
            'expenses',
            'documents',
            'announcements',
            'reports',
            'staff-access',
            'security',
          ],
          status: 'Active',
          is_default: true,
        },
        { onConflict: 'user_id,school_id' }
      );

      // Subscription invoice
      const invNo = `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
      await supabase.from('subscription_invoices').insert({
        school_id: school.id,
        school_name: school.name,
        invoice_no: invNo,
        plan: school.plan,
        billing_cycle: school.billing_cycle,
        amount_pkr:
          school.billing_cycle === 'Yearly'
            ? Math.round(school.monthly_fee_pkr * 10)
            : school.monthly_fee_pkr,
        billing_date: startIso,
        period_end: endIso,
        status: 'Paid',
      });

      await emailService.sendRoleInvitationEmail({
        to: ownerEmail,
        fullName: b.adminName,
        roleName: 'School Admin',
        schoolName: school.name,
        invitedBy: req.user!.fullName,
        temporaryPassword: tempPassword,
      });

      await recordAuditLog({
        schoolId: school.id,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'Super Admin',
        module: 'Schools',
        action: `Registered new school tenant: ${school.name}`,
        targetEntity: 'school',
        targetId: school.id,
        req,
      });

      sendSuccess(res, { school, ownerEmail }, 'School tenant registered successfully.', 201);
    } catch (err) {
      next(err);
    }
  }
);

schoolsRouter.patch(
  '/:id',
  requirePlatformAdmin,
  validateBody(updateSchoolSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const b = req.body;
      const { data: existing, error: existingErr } = await supabase
        .from('schools')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();

      if (existingErr) throw sanitizePostgrestError(existingErr);
      if (!existing) throw new AppError(404, 'SCHOOL_NOT_FOUND', 'School not found.');
      if (b.status !== undefined && b.status !== existing.status) {
        throw new AppError(
          409,
          'USE_SUBSCRIPTION_ACTION',
          'Change school access status through the subscription controls.'
        );
      }
      if (
        (b.subscriptionStart !== undefined &&
          b.subscriptionStart !== existing.subscription_start) ||
        (b.subscriptionEnd !== undefined && b.subscriptionEnd !== existing.subscription_end)
      ) {
        throw new AppError(
          409,
          'USE_SUBSCRIPTION_DURATION_ACTION',
          'Change subscription dates through the subscription duration controls.'
        );
      }

      const updates: Record<string, unknown> = {};
      if (b.name !== undefined) updates.name = b.name;
      if (b.city !== undefined) updates.city = b.city;
      if (b.address !== undefined) updates.address = b.address;
      if (b.logoUrl !== undefined) updates.logo_url = b.logoUrl;
      if (b.adminName !== undefined) updates.admin_name = b.adminName;
      if (b.ownerPhone !== undefined) updates.owner_phone = b.ownerPhone;

      const planFields = [
        'plan',
        'billingCycle',
        'maxStudents',
        'maxTeachers',
        'maxStaff',
        'maxUsers',
        'monthlyFeePKR',
      ];
      if (planFields.some((field) => b[field] !== undefined)) {
        const plan = (b.plan ?? existing.plan) as SubscriptionPlan;
        const planChanged = b.plan !== undefined && b.plan !== existing.plan;
        const customOverrides = {
          maxStudents:
            b.maxStudents ?? (!planChanged ? existing.max_students : undefined),
          maxTeachers:
            b.maxTeachers ?? (!planChanged ? existing.max_teachers : undefined),
          maxStaff:
            b.maxStaff ?? (!planChanged ? existing.max_staff : undefined),
          maxUsers:
            b.maxUsers ?? (!planChanged ? existing.max_users : undefined),
          monthlyFeePKR:
            b.monthlyFeePKR ?? (!planChanged ? existing.monthly_fee_pkr : undefined),
        };
        const limits = getPlanLimits(plan, customOverrides);
        await assertPlanLimitsCoverCurrentUsage(req.params.id, limits);

        updates.plan = plan;
        updates.billing_cycle = b.billingCycle ?? existing.billing_cycle;
        updates.max_students = limits.maxStudents;
        updates.max_teachers = limits.maxTeachers;
        updates.max_staff = limits.maxStaff;
        updates.max_users = limits.maxUsers;
        updates.monthly_fee_pkr = limits.monthlyFeePKR;
      }

      if (Object.keys(updates).length === 0) {
        sendSuccess(res, existing, 'School details are unchanged.');
        return;
      }

      const { data, error } = await supabase
        .from('schools')
        .update(updates)
        .eq('id', req.params.id)
        .eq('updated_at', existing.updated_at)
        .select('*')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) {
        throw new AppError(
          409,
          'SCHOOL_UPDATED_CONCURRENTLY',
          'This school changed while you were editing it. Refresh and try again.'
        );
      }

      await recordAuditLog({
        schoolId: data.id,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'Super Admin',
        module: 'Schools',
        action: `Updated school tenant ${data.name}`,
        targetEntity: 'school',
        targetId: data.id,
        req,
      });

      sendSuccess(res, data, 'School updated successfully.');
    } catch (err) {
      next(err);
    }
  }
);

schoolsRouter.post(
  '/:id/renew',
  requirePlatformAdmin,
  validateBody(renewSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data: school, error: findErr } = await supabase
        .from('schools')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();

      if (findErr) throw sanitizePostgrestError(findErr);
      if (!school) throw new AppError(404, 'SCHOOL_NOT_FOUND', 'School not found.');
      if (['pending_approval', 'approved'].includes(school.subscription_status)) {
        throw new AppError(
          409,
          'SUBSCRIPTION_APPROVAL_REQUIRED',
          'Approve and activate this subscription request before using renewal.'
        );
      }

      const now = new Date();
      const nowIso = now.toISOString();
      const today = nowIso.slice(0, 10);
      const periodIsCurrent = school.subscription_end >= today;
      const nextStart = periodIsCurrent ? school.subscription_start : today;
      const nextEnd = addUtcMonths(
        periodIsCurrent ? school.subscription_end : today,
        req.body.monthsToAdd
      );
      const nextCycle = req.body.billingCycle || school.billing_cycle;

      const { data: renewalRows, error: renewalErr } = await supabase.rpc(
        'complete_school_subscription_renewal',
        {
          p_school_id: school.id,
          p_expected_updated_at: school.updated_at,
          p_subscription_start: nextStart,
          p_subscription_end: nextEnd,
          p_billing_cycle: nextCycle,
          p_payment_verified_at: nowIso,
          p_payment_verified_by: req.user!.id,
          p_approved_at: nowIso,
          p_approved_by: req.user!.id,
          p_invoice_no: `INV-${now.getUTCFullYear()}-${generateSecureToken(8).toUpperCase()}`,
          p_billing_date: today,
          p_amount_pkr: Math.round(
            school.monthly_fee_pkr *
              req.body.monthsToAdd *
              (nextCycle === 'Yearly' ? 0.9 : 1)
          ),
        }
      );

      if (renewalErr) throw sanitizePostgrestError(renewalErr);
      const updated = Array.isArray(renewalRows) ? renewalRows[0] : renewalRows;
      if (!updated) {
        throw new AppError(
          409,
          'SUBSCRIPTION_UPDATED_CONCURRENTLY',
          'This subscription changed during renewal. Refresh the school record and try again.'
        );
      }

      sendSuccess(res, updated, 'Subscription renewed successfully.');
    } catch (err) {
      next(err);
    }
  }
);

schoolsRouter.post(
  '/:id/plan',
  requirePlatformAdmin,
  validateBody(changePlanSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data: school, error: schoolErr } = await supabase
        .from('schools')
        .select('id, updated_at')
        .eq('id', req.params.id)
        .maybeSingle();

      if (schoolErr) throw sanitizePostgrestError(schoolErr);
      if (!school) throw new AppError(404, 'SCHOOL_NOT_FOUND', 'School not found.');

      const planLimits = getPlanLimits(req.body.plan as SubscriptionPlan, req.body);
      await assertPlanLimitsCoverCurrentUsage(req.params.id, planLimits);
      const { data, error } = await supabase
        .from('schools')
        .update({
          plan: req.body.plan,
          billing_cycle: req.body.billingCycle,
          max_students: planLimits.maxStudents,
          max_teachers: planLimits.maxTeachers,
          max_staff: planLimits.maxStaff,
          max_users: planLimits.maxUsers,
          monthly_fee_pkr: planLimits.monthlyFeePKR,
        })
        .eq('id', req.params.id)
        .eq('updated_at', school.updated_at)
        .select('*')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) {
        throw new AppError(
          409,
          'SCHOOL_UPDATED_CONCURRENTLY',
          'This school changed while its plan was being updated. Refresh and try again.'
        );
      }

      sendSuccess(res, data, 'School subscription plan updated.');
    } catch (err) {
      next(err);
    }
  }
);

schoolsRouter.post(
  '/:id/subscription',
  requirePlatformAdmin,
  validateBody(subscriptionActionSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data: school, error: findErr } = await supabase
        .from('schools')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();

      if (findErr) throw sanitizePostgrestError(findErr);
      if (!school) throw new AppError(404, 'SCHOOL_NOT_FOUND', 'School not found.');

      const action = req.body.action as SubscriptionAction;
      const now = new Date();
      const nowIso = now.toISOString();
      const updates = getSubscriptionActionUpdates(
        school,
        action,
        req.user!.id,
        now,
        req.body.durationDays,
        req.body.markPaid
      );

      if (Object.keys(updates).length === 0) {
        sendSuccess(res, school, 'Subscription is already in the requested state.');
        return;
      }

      let updated: Record<string, unknown> | null;
      if (action === 'verify_payment') {
        const { data: verifiedRows, error: verifyErr } = await supabase.rpc(
          'verify_school_subscription_payment',
          {
            p_school_id: school.id,
            p_expected_updated_at: school.updated_at,
            p_payment_verified_at: nowIso,
            p_payment_verified_by: req.user!.id,
          }
        );
        if (verifyErr) throw sanitizePostgrestError(verifyErr);
        updated = (Array.isArray(verifiedRows) ? verifiedRows[0] : verifiedRows) as
          | Record<string, unknown>
          | null;
      } else {
        const { data, error: updateErr } = await supabase
          .from('schools')
          .update(updates)
          .eq('id', school.id)
          .eq('subscription_status', school.subscription_status)
          .eq('subscription_end', school.subscription_end)
          .eq('payment_status', school.payment_status)
          .eq('status', school.status)
          .eq('updated_at', school.updated_at)
          .select('*')
          .maybeSingle();

        if (updateErr) throw sanitizePostgrestError(updateErr);
        updated = data;
      }

      if (!updated) {
        throw new AppError(
          409,
          'SUBSCRIPTION_UPDATED_CONCURRENTLY',
          'This subscription changed during the update. Refresh the school record and try again.'
        );
      }

      // Sync Pending invoice records when subscription is paid
      if (updated.payment_status === 'Paid') {
        await supabase
          .from('subscription_invoices')
          .update({
            status: 'Paid',
            period_end: String(updated.subscription_end || school.subscription_end),
          })
          .eq('school_id', school.id)
          .eq('status', 'Pending');
      }

      // Immediately revoke active sessions if school is suspended or deactivated
      if (action === 'suspend' || action === 'deactivate') {
        await supabase
          .from('user_sessions')
          .update({ is_revoked: true })
          .eq('active_school_id', school.id)
          .eq('is_revoked', false);
      }

      // Notify school owner via Gmail SMTP when activated / reactivated
      if (
        (action === 'activate' || action === 'reactivate') &&
        updated.subscription_status === 'active' &&
        school.owner_email
      ) {
        const startMs = new Date(`${String(updated.subscription_start)}T00:00:00.000Z`).getTime();
        const endMs = new Date(`${String(updated.subscription_end)}T00:00:00.000Z`).getTime();
        const days = Math.max(1, Math.round((endMs - startMs) / 86400000));
        await emailService.sendSubscriptionActivatedEmail({
          to: String(school.owner_email),
          fullName: String(school.admin_name || 'School Admin'),
          schoolName: String(school.name),
          planName: String(updated.plan || school.plan),
          durationDays: days,
          subscriptionEnd: String(updated.subscription_end),
          req,
        });
      }

      await recordAuditLog({
        schoolId: school.id,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'Super Admin',
        module: 'Subscriptions',
        action: `${action.replace('_', ' ')} for ${school.name}`,
        targetEntity: 'school_subscription',
        targetId: school.id,
        req,
      });

      sendSuccess(res, updated, `Subscription ${action.replace('_', ' ')} completed.`);
    } catch (err) {
      next(err);
    }
  }
);

schoolsRouter.delete('/:id', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const schoolId = req.params.id;

    const { data: schoolRow, error: findErr } = await supabase
      .from('schools')
      .select('id, name')
      .eq('id', schoolId)
      .maybeSingle();

    if (findErr) throw sanitizePostgrestError(findErr);
    if (!schoolRow) throw new AppError(404, 'SCHOOL_NOT_FOUND', 'School not found.');

    // 1. Collect all member user IDs before cascade deletes memberships
    const { data: memberRows } = await supabase
      .from('school_memberships')
      .select('user_id')
      .eq('school_id', schoolId);

    const affectedUserIds = Array.from(
      new Set((memberRows || []).map((r) => String(r.user_id)).filter(Boolean))
    );

    // 2. Delete uploaded files from Supabase Storage buckets
    const { data: fileRows } = await supabase
      .from('stored_files')
      .select('bucket_name, storage_path')
      .eq('school_id', schoolId);

    if (fileRows && fileRows.length > 0) {
      const byBucket = new Map<string, string[]>();
      for (const f of fileRows) {
        if (!f.bucket_name || !f.storage_path) continue;
        const list = byBucket.get(String(f.bucket_name)) || [];
        list.push(String(f.storage_path));
        byBucket.set(String(f.bucket_name), list);
      }
      for (const [bucket, paths] of byBucket.entries()) {
        if (paths.length === 0) continue;
        const { error: storageErr } = await supabase.storage.from(bucket).remove(paths);
        if (storageErr) {
          logger.warn('Failed to remove some Supabase Storage objects during school deletion', {
            schoolId,
            bucket,
            reason: storageErr.message,
          });
        }
      }
    }

    // 3. Revoke & remove active sessions and refresh tokens bound to this school
    const { data: schoolSessions } = await supabase
      .from('user_sessions')
      .select('id')
      .eq('active_school_id', schoolId);

    const schoolSessionIds = (schoolSessions || []).map((s) => String(s.id));
    if (schoolSessionIds.length > 0) {
      await supabase.from('refresh_tokens').delete().in('session_id', schoolSessionIds);
      await supabase.from('user_sessions').delete().in('id', schoolSessionIds);
    }

    // 4. Delete school row (cascades students, teachers, staff, fees, exams, attendance, memberships, etc.)
    const { data: deletedSchool, error: deleteErr } = await supabase
      .from('schools')
      .delete()
      .eq('id', schoolId)
      .select('id, name')
      .maybeSingle();

    if (deleteErr) throw sanitizePostgrestError(deleteErr);
    if (!deletedSchool) throw new AppError(404, 'SCHOOL_NOT_FOUND', 'School not found.');

    // 5. Delete exclusive user accounts (0 remaining school memberships & not Super Admin)
    let removedUsersCount = 0;
    for (const userId of affectedUserIds) {
      const { data: uRow } = await supabase
        .from('users')
        .select('id, email')
        .eq('id', userId)
        .maybeSingle();

      if (!uRow || isAllowedSuperAdminEmail(String(uRow.email))) continue;

      const { count: remainingCount } = await supabase
        .from('school_memberships')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId);

      if ((remainingCount ?? 0) === 0) {
        await supabase.from('refresh_tokens').delete().eq('user_id', userId);
        await supabase.from('user_sessions').delete().eq('user_id', userId);
        const { error: userDelErr } = await supabase.from('users').delete().eq('id', userId);
        if (!userDelErr) {
          removedUsersCount += 1;
        }
      }
    }

    await recordAuditLog({
      actorUserId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'Super Admin',
      module: 'Schools',
      action: `Permanently deleted school tenant ${deletedSchool.name} and ${removedUsersCount} exclusive user account(s)`,
      targetEntity: 'school',
      targetId: deletedSchool.id,
      req,
    });

    sendSuccess(
      res,
      { deleted: true, id: deletedSchool.id, removedUsersCount },
      'School, tenant records, storage files, and exclusive user accounts deleted.'
    );
  } catch (err) {
    next(err);
  }
});
