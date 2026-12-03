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
import {
  findOrCreatePortalUser,
  upsertSchoolMembershipSafe,
} from '../../services/membership-helper.ts';
import { notifySchoolAdmins } from '../../services/notification.service.ts';
import {
  getRemainingSubscriptionDays,
  planSubscriptionRenewal,
  planSubscriptionTransition,
  SubscriptionAdminAction,
} from '../../services/subscription-lifecycle.ts';
import { clearStaleExpiryRemindersOnRenewal } from '../../services/subscription-reminder.service.ts';
import {
  OWNER_PARTNER_ROLES,
  SUBSCRIPTION_PLANS,
  SubscriptionPlan,
} from '../../services/subscription.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { generateSecureToken } from '../../utils/crypto.ts';
import {
  AppError,
  parsePagination,
  sanitizePostgrestError,
  sendPaginated,
  sendSuccess,
} from '../../utils/errors.ts';
import { logger } from '../../utils/logger.ts';

const createSchoolSchema = z.object({
  name: z.string().trim().min(2).max(160),
  city: z.string().trim().min(2).max(80).default('Lahore'),
  address: z.string().max(260).optional().default(''),
  logoUrl: z.string().optional(),
  plan: z.enum(['Basic', 'Standard', 'Premium', 'Custom']).default('Basic'),
  billingCycle: z.enum(['Monthly', 'Yearly']).default('Monthly'),
  maxStudents: z.number().int().min(10).max(100000).optional(),
  monthlyStudentLimit: z.number().int().min(1).max(100000).optional(),
  maxTeachers: z.number().int().min(1).max(10000).optional(),
  maxStaff: z.number().int().min(1).max(10000).optional(),
  maxUsers: z.number().int().min(1).max(10000).optional(),
  maxAdditionalOwners: z.number().int().min(0).max(100).optional(),
  monthlyFeePKR: z.number().int().min(0).optional(),
  enabledFeatures: z.array(z.string()).optional(),
  disabledFeatures: z.array(z.string()).optional(),
  timezone: z.string().max(80).optional(),
  status: z.enum(['Active', 'Trial', 'Suspended', 'Onboarding']).default('Active'),
  adminName: z.string().trim().min(2).max(120),
  ownerEmail: z.string().trim().email().max(180),
  ownerPhone: z.string().max(40).default(''),
  ownerPassword: z.string().min(8).max(128).optional(),
  subscriptionStart: z.string().optional(),
  subscriptionEnd: z.string().optional(),
});

const updateSchoolSchema = createSchoolSchema.partial();

const renewSchema = z.object({
  monthsToAdd: z.number().int().min(1).max(60),
  billingCycle: z.enum(['Monthly', 'Yearly']).optional(),
});

const changePlanSchema = z.object({
  plan: z.enum(['Basic', 'Standard', 'Premium', 'Custom']),
  billingCycle: z.enum(['Monthly', 'Yearly']),
  maxStudents: z.number().int().min(10).max(100000).optional(),
  monthlyStudentLimit: z.number().int().min(1).max(100000).optional(),
  maxTeachers: z.number().int().min(1).max(10000).optional(),
  maxStaff: z.number().int().min(1).max(10000).optional(),
  maxUsers: z.number().int().min(1).max(10000).optional(),
  maxAdditionalOwners: z.number().int().min(0).max(100).optional(),
  monthlyFeePKR: z.number().int().min(0).optional(),
  enabledFeatures: z.array(z.string()).optional(),
  disabledFeatures: z.array(z.string()).optional(),
});

const subscriptionActionSchema = z.object({
  action: z.enum([
    'approve',
    'reject',
    'verify_payment',
    'toggle_payment',
    'activate',
    'reactivate',
    'deactivate',
    'suspend',
    'set_duration',
    'increase_days',
    'decrease_days',
    'set_expiry_date',
  ]),
  // 0 days is explicitly allowed to immediately expire a school into read-only mode
  durationDays: z.number().int().min(0).max(3650).optional(),
  deltaDays: z.number().int().min(1).max(3650).optional(),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  markPaid: z.boolean().optional(),
  reason: z.string().max(400).optional(),
});

const createPlanSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9_-]+$/i, 'Plan code may only contain letters, numbers, hyphens, and underscores.'),
  name: z.string().trim().min(2).max(80),
  description: z.string().max(300).optional().default(''),
  monthlyFeePKR: z.number().int().min(0),
  yearlyFeePKR: z.number().int().min(0).optional(),
  defaultDurationDays: z.number().int().min(1).max(3650).default(30),
  maxStudents: z.number().int().min(1).max(100000),
  monthlyStudentLimit: z.number().int().min(1).max(100000),
  maxTeachers: z.number().int().min(1).max(10000),
  maxStaff: z.number().int().min(1).max(10000).default(20),
  maxUsers: z.number().int().min(1).max(1000).default(5),
  maxAdditionalOwners: z.number().int().min(0).max(100).default(5),
  enabledFeatures: z.array(z.string()).default([]),
  disabledFeatures: z.array(z.string()).default([]),
  isActive: z.boolean().default(true),
});

const updatePlanSchema = createPlanSchema.partial();

type PlanLimits = {
  maxStudents: number;
  monthlyStudentLimit: number;
  maxTeachers: number;
  maxStaff: number;
  maxUsers: number;
  maxAdditionalOwners: number;
  monthlyFeePKR: number;
};

function getDefaultMonthlyStudentLimit(plan: SubscriptionPlan): number {
  if (plan === 'Premium') return 400;
  if (plan === 'Standard') return 200;
  if (plan === 'Custom') return 300;
  return 100;
}

function getPlanLimits(plan: SubscriptionPlan, overrides?: Partial<PlanLimits>): PlanLimits {
  const defaults = SUBSCRIPTION_PLANS[plan] || SUBSCRIPTION_PLANS.Basic;
  return {
    maxStudents: overrides?.maxStudents ?? defaults.maxStudents,
    monthlyStudentLimit:
      overrides?.monthlyStudentLimit ?? getDefaultMonthlyStudentLimit(plan),
    maxTeachers: overrides?.maxTeachers ?? defaults.maxTeachers,
    maxStaff: overrides?.maxStaff ?? defaults.maxStaff,
    maxUsers: overrides?.maxUsers ?? defaults.maxUsers,
    maxAdditionalOwners: overrides?.maxAdditionalOwners ?? 5,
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
    { data: memberships, error: memErr },
  ] = await Promise.all([
    supabase
      .from('students')
      .select('id', { count: 'exact', head: true })
      .eq('school_id', schoolId),
    supabase
      .from('teachers')
      .select('id', { count: 'exact', head: true })
      .eq('school_id', schoolId),
    supabase
      .from('staff_members')
      .select('id', { count: 'exact', head: true })
      .eq('school_id', schoolId),
    supabase
      .from('school_memberships')
      .select('id, role_name, status, is_primary_owner')
      .eq('school_id', schoolId)
      .neq('status', 'Suspended'),
  ]);

  if (studentsErr) throw sanitizePostgrestError(studentsErr);
  if (teachersErr) throw sanitizePostgrestError(teachersErr);
  if (staffErr) throw sanitizePostgrestError(staffErr);
  if (memErr) throw sanitizePostgrestError(memErr);

  // Only additional School Owner/Partner seats count toward owner/user seats (NEVER students/teachers/parents)
  const additionalOwners = (memberships || []).filter(
    (m) => OWNER_PARTNER_ROLES.has(String(m.role_name || '')) && m.is_primary_owner !== true
  ).length;

  const usage = {
    students: students || 0,
    teachers: teachers || 0,
    staff: staff || 0,
    additionalOwners,
  };
  const exceeded = [
    usage.students > limits.maxStudents && `students (${usage.students}/${limits.maxStudents})`,
    usage.teachers > limits.maxTeachers && `teachers (${usage.teachers}/${limits.maxTeachers})`,
    usage.staff > limits.maxStaff && `staff (${usage.staff}/${limits.maxStaff})`,
    usage.additionalOwners > limits.maxAdditionalOwners &&
      `additional owners (${usage.additionalOwners}/${limits.maxAdditionalOwners})`,
  ].filter(Boolean);

  if (exceeded.length > 0) {
    throw new AppError(
      409,
      'PLAN_LIMIT_BELOW_CURRENT_USAGE',
      `The selected limits are below current usage: ${exceeded.join(', ')}.`
    );
  }
}

async function recordSubscriptionHistory(params: {
  schoolId: string;
  actorUserId: string;
  action: string;
  previousStatus?: string | null;
  newStatus?: string | null;
  previousEndDate?: string | null;
  newEndDate?: string | null;
  previousPlan?: string | null;
  newPlan?: string | null;
  daysDelta?: number | null;
  notes?: string | null;
  metadata?: Record<string, unknown>;
}) {
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from('subscription_history').insert({
      school_id: params.schoolId,
      actor_user_id: params.actorUserId,
      action: params.action,
      previous_status: params.previousStatus ?? null,
      new_status: params.newStatus ?? null,
      previous_end_date: params.previousEndDate ?? null,
      new_end_date: params.newEndDate ?? null,
      previous_plan: params.previousPlan ?? null,
      new_plan: params.newPlan ?? null,
      days_delta: params.daysDelta ?? null,
      notes: params.notes ?? null,
      metadata: params.metadata ?? {},
    });
    if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
      logger.warn('Failed to write subscription_history row', {
        schoolId: params.schoolId,
        code: error.code,
        message: error.message,
      });
    }
  } catch (err) {
    logger.warn('subscription_history insert skipped', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
  }
}

async function notifySchoolOfSuperAdminAction(params: {
  schoolId: string;
  schoolName: string;
  actionTitle: string;
  actionSummary: string;
  metadata?: Record<string, unknown>;
  req?: AuthRequest;
}) {
  const { recipients } = await notifySchoolAdmins({
    schoolId: params.schoolId,
    category: 'super_admin_action',
    title: params.actionTitle,
    message: params.actionSummary,
    metadata: params.metadata,
  });

  if (recipients.length > 0) {
    void Promise.allSettled(
      recipients.map((r) =>
        emailService.sendSuperAdminActionNotice({
          to: r.email,
          fullName: r.fullName,
          schoolName: params.schoolName,
          actionTitle: params.actionTitle,
          actionDetails: params.actionSummary,
          req: params.req,
        })
      )
    );
  }
}

export const schoolsRouter = Router();
schoolsRouter.use(authenticate);

// =============================================================================
// SUBSCRIPTION PLANS CATALOG (Super Admin Configurable)
// =============================================================================

schoolsRouter.get('/plans', async (_req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('subscription_plans')
      .select('*')
      .order('monthly_fee_pkr', { ascending: true });

    if (error && (error.code === '42P01' || error.code === 'PGRST205')) {
      // Graceful fallback if migration 008 hasn't been executed yet
      const fallback = (['Basic', 'Standard', 'Premium', 'Custom'] as SubscriptionPlan[]).map(
        (plan) => {
          const p = SUBSCRIPTION_PLANS[plan];
          return {
            id: plan.toLowerCase(),
            code: plan.toLowerCase(),
            name: plan,
            description: `${plan} School Plan`,
            monthly_fee_pkr: p.monthlyFeePKR,
            yearly_fee_pkr: Math.round(p.monthlyFeePKR * 10),
            default_duration_days: 30,
            max_students: p.maxStudents,
            monthly_student_limit: getDefaultMonthlyStudentLimit(plan),
            max_teachers: p.maxTeachers,
            max_staff: p.maxStaff,
            max_users: p.maxUsers,
            max_additional_owners: 5,
            enabled_features: [],
            disabled_features: [],
            is_active: true,
          };
        }
      );
      return sendSuccess(res, fallback);
    }

    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

schoolsRouter.post(
  '/plans',
  requirePlatformAdmin,
  validateBody(createPlanSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body as z.infer<typeof createPlanSchema>;
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('subscription_plans')
        .insert({
          code: b.code.toLowerCase(),
          name: b.name,
          description: b.description,
          monthly_fee_pkr: b.monthlyFeePKR,
          yearly_fee_pkr: b.yearlyFeePKR ?? Math.round(b.monthlyFeePKR * 10),
          default_duration_days: b.defaultDurationDays,
          max_students: b.maxStudents,
          monthly_student_limit: b.monthlyStudentLimit,
          max_teachers: b.maxTeachers,
          max_staff: b.maxStaff,
          max_users: b.maxUsers,
          max_additional_owners: b.maxAdditionalOwners,
          enabled_features: b.enabledFeatures,
          disabled_features: b.disabledFeatures,
          is_active: b.isActive,
        })
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);

      await recordAuditLog({
        schoolId: null,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'Super Admin',
        module: 'Subscriptions',
        action: `Created subscription plan ${data.name} (${data.code})`,
        targetEntity: 'subscription_plan',
        targetId: data.id,
        newValue: data as Record<string, unknown>,
        req,
      });

      sendSuccess(res, data, 'Subscription plan created.', 201);
    } catch (err) {
      next(err);
    }
  }
);

schoolsRouter.patch(
  '/plans/:planId',
  requirePlatformAdmin,
  validateBody(updatePlanSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body as z.infer<typeof updatePlanSchema>;
      const supabase = getSupabaseClient();

      const { data: existing, error: findErr } = await supabase
        .from('subscription_plans')
        .select('*')
        .eq('id', req.params.planId)
        .maybeSingle();

      if (findErr) throw sanitizePostgrestError(findErr);
      if (!existing) throw new AppError(404, 'PLAN_NOT_FOUND', 'Subscription plan not found.');

      const updates: Record<string, unknown> = {};
      if (b.name !== undefined) updates.name = b.name;
      if (b.description !== undefined) updates.description = b.description;
      if (b.monthlyFeePKR !== undefined) updates.monthly_fee_pkr = b.monthlyFeePKR;
      if (b.yearlyFeePKR !== undefined) updates.yearly_fee_pkr = b.yearlyFeePKR;
      if (b.defaultDurationDays !== undefined) updates.default_duration_days = b.defaultDurationDays;
      if (b.maxStudents !== undefined) updates.max_students = b.maxStudents;
      if (b.monthlyStudentLimit !== undefined) updates.monthly_student_limit = b.monthlyStudentLimit;
      if (b.maxTeachers !== undefined) updates.max_teachers = b.maxTeachers;
      if (b.maxStaff !== undefined) updates.max_staff = b.maxStaff;
      if (b.maxUsers !== undefined) updates.max_users = b.maxUsers;
      if (b.maxAdditionalOwners !== undefined) updates.max_additional_owners = b.maxAdditionalOwners;
      if (b.enabledFeatures !== undefined) updates.enabled_features = b.enabledFeatures;
      if (b.disabledFeatures !== undefined) updates.disabled_features = b.disabledFeatures;
      if (b.isActive !== undefined) updates.is_active = b.isActive;

      const { data, error } = await supabase
        .from('subscription_plans')
        .update(updates)
        .eq('id', req.params.planId)
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);

      await recordAuditLog({
        schoolId: null,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'Super Admin',
        module: 'Subscriptions',
        action: `Updated subscription plan ${data.name}`,
        targetEntity: 'subscription_plan',
        targetId: data.id,
        oldValue: existing as Record<string, unknown>,
        newValue: data as Record<string, unknown>,
        req,
      });

      sendSuccess(res, data, 'Subscription plan updated.');
    } catch (err) {
      next(err);
    }
  }
);

schoolsRouter.delete(
  '/plans/:planId',
  requirePlatformAdmin,
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data: existing } = await supabase
        .from('subscription_plans')
        .select('id, code, name')
        .eq('id', req.params.planId)
        .maybeSingle();

      if (!existing) throw new AppError(404, 'PLAN_NOT_FOUND', 'Subscription plan not found.');
      if (['basic', 'standard', 'premium', 'custom'].includes(String(existing.code).toLowerCase())) {
        // Deactivate built-in plans instead of hard deleting
        const { data } = await supabase
          .from('subscription_plans')
          .update({ is_active: false })
          .eq('id', existing.id)
          .select('*')
          .single();
        return sendSuccess(res, data, 'Built-in plan deactivated.');
      }

      const { error } = await supabase.from('subscription_plans').delete().eq('id', existing.id);
      if (error) throw sanitizePostgrestError(error);
      sendSuccess(res, { deleted: true, id: existing.id }, 'Subscription plan deleted.');
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// SCHOOLS LIST (Enriched with All Authorized Owners, Remaining Days & Quotas)
// =============================================================================

schoolsRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const pg = parsePagination(req, ['created_at', 'name', 'city', 'status', 'subscription_end']);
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

    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      query = query.eq('status', req.query.status.trim());
    }
    if (typeof req.query.subscriptionStatus === 'string' && req.query.subscriptionStatus.trim()) {
      query = query.eq('subscription_status', req.query.subscriptionStatus.trim());
    }
    if (typeof req.query.plan === 'string' && req.query.plan.trim()) {
      query = query.eq('plan', req.query.plan.trim());
    }
    if (pg.search) {
      query = query.or(
        `name.ilike.%${pg.search}%,city.ilike.%${pg.search}%,owner_email.ilike.%${pg.search}%,admin_name.ilike.%${pg.search}%`
      );
    }

    const { data, count, error } = await query;
    if (error) throw sanitizePostgrestError(error);

    const schoolRows = (data || []) as Array<Record<string, unknown>>;
    const schoolIds = schoolRows.map((s) => String(s.id));

    let enriched = schoolRows;
    if (schoolIds.length > 0) {
      const monthStartIso = new Date(
        Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1, 0, 0, 0)
      ).toISOString();

      const [{ data: memRows }, { data: monthStudents }, { data: teacherRows }] = await Promise.all([
        supabase
          .from('school_memberships')
          .select(
            'id, school_id, user_id, role_name, status, is_primary_owner, owner_access_level, users:user_id (id, full_name, email, phone)'
          )
          .in('school_id', schoolIds),
        supabase
          .from('students')
          .select('school_id')
          .in('school_id', schoolIds)
          .gte('created_at', monthStartIso),
        supabase.from('teachers').select('school_id').in('school_id', schoolIds),
      ]);

      const ownersBySchool = new Map<string, Array<Record<string, unknown>>>();
      for (const m of (memRows || []) as Array<Record<string, unknown>>) {
        const sid = String(m.school_id || '');
        const roleName = String(m.role_name || '');
        if (!sid || !OWNER_PARTNER_ROLES.has(roleName)) continue;
        const u = (Array.isArray(m.users) ? m.users[0] : m.users) as Record<string, unknown> | null;
        const list = ownersBySchool.get(sid) || [];
        list.push({
          membershipId: m.id,
          userId: m.user_id,
          fullName: u?.full_name || 'School Owner',
          email: u?.email || '',
          phone: u?.phone || '',
          roleName,
          isPrimaryOwner: Boolean(m.is_primary_owner),
          ownerAccessLevel:
            m.owner_access_level || (m.is_primary_owner ? 'Primary Owner' : 'Partner'),
          status: m.status || 'Active',
        });
        ownersBySchool.set(sid, list);
      }

      const monthlyMap = new Map<string, number>();
      for (const s of monthStudents || []) {
        const sid = String(s.school_id || '');
        monthlyMap.set(sid, (monthlyMap.get(sid) || 0) + 1);
      }

      const teacherMap = new Map<string, number>();
      for (const t of teacherRows || []) {
        const sid = String(t.school_id || '');
        teacherMap.set(sid, (teacherMap.get(sid) || 0) + 1);
      }

      enriched = schoolRows.map((s) => {
        const sid = String(s.id);
        const owners = (ownersBySchool.get(sid) || []).sort(
          (a, b) => (b.isPrimaryOwner ? 1 : 0) - (a.isPrimaryOwner ? 1 : 0)
        );
        return {
          ...s,
          owners,
          remaining_days: getRemainingSubscriptionDays(
            s.subscription_end ? String(s.subscription_end) : null
          ),
          monthly_students_added: monthlyMap.get(sid) || 0,
          monthly_student_limit: Number(
            s.monthly_student_limit ??
              getDefaultMonthlyStudentLimit((s.plan as SubscriptionPlan) || 'Basic')
          ),
          teachers_count: teacherMap.get(sid) ?? Number(s.teacher_count || 0),
          max_additional_owners: Number(s.max_additional_owners ?? 5),
        };
      });
    }

    sendPaginated(res, enriched, count || 0, pg);
  } catch (err) {
    next(err);
  }
});

schoolsRouter.get('/:id/subscription-history', async (req: AuthRequest, res, next) => {
  try {
    const schoolId = req.params.id;
    if (!req.isSuperAdmin && req.activeSchoolId !== schoolId) {
      throw new AppError(403, 'CROSS_TENANT_ACCESS_DENIED', 'Access denied.');
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('subscription_history')
      .select('*')
      .eq('school_id', schoolId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error && (error.code === '42P01' || error.code === 'PGRST205')) {
      const { data: logs } = await supabase
        .from('audit_logs')
        .select('*')
        .eq('school_id', schoolId)
        .eq('module', 'Subscriptions')
        .order('created_at', { ascending: false })
        .limit(100);
      return sendSuccess(res, logs || []);
    }

    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

// =============================================================================
// CREATE SCHOOL TENANT (Super Admin Provisioned)
// =============================================================================

schoolsRouter.post(
  '/',
  requirePlatformAdmin,
  validateBody(createSchoolSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const b = req.body as z.infer<typeof createSchoolSchema>;
      const planLimits = getPlanLimits(b.plan as SubscriptionPlan, b);
      const nowIso = new Date().toISOString();
      const startIso = b.subscriptionStart || nowIso.slice(0, 10);
      const endIso =
        b.subscriptionEnd ||
        new Date(Date.now() + (b.billingCycle === 'Yearly' ? 365 : 30) * 86400000)
          .toISOString()
          .slice(0, 10);

      const insertPayload: Record<string, unknown> = {
        name: b.name,
        city: b.city,
        address: b.address || '',
        logo_url: b.logoUrl || null,
        plan: b.plan,
        billing_cycle: b.billingCycle,
        max_students: planLimits.maxStudents,
        monthly_student_limit: planLimits.monthlyStudentLimit,
        max_teachers: planLimits.maxTeachers,
        max_staff: planLimits.maxStaff,
        max_users: planLimits.maxUsers,
        max_additional_owners: planLimits.maxAdditionalOwners,
        monthly_fee_pkr: planLimits.monthlyFeePKR,
        enabled_features: b.enabledFeatures || [],
        disabled_features: b.disabledFeatures || [],
        timezone: b.timezone || 'Asia/Karachi',
        status: b.status,
        subscription_status: 'active',
        approved_at: nowIso,
        approved_by: req.user!.id,
        activated_at: nowIso,
        activated_by: req.user!.id,
        admin_name: b.adminName,
        owner_email: b.ownerEmail.toLowerCase(),
        owner_phone: b.ownerPhone || '',
        subscription_start: startIso,
        subscription_end: endIso,
        payment_status: 'Paid',
      };

      let { data: school, error: schErr } = await supabase
        .from('schools')
        .insert(insertPayload)
        .select('*')
        .single();

      if (schErr && (schErr.code === '42703' || schErr.code === 'PGRST204')) {
        delete insertPayload.monthly_student_limit;
        delete insertPayload.max_additional_owners;
        delete insertPayload.enabled_features;
        delete insertPayload.disabled_features;
        delete insertPayload.timezone;
        const retry = await supabase.from('schools').insert(insertPayload).select('*').single();
        school = retry.data;
        schErr = retry.error;
      }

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

      // Provision or link Primary School Owner user safely
      const ownerEmail = b.ownerEmail.toLowerCase();
      const tempPassword = b.ownerPassword || `DNX-${generateSecureToken(4).toUpperCase()}`;
      const ownerUser = await findOrCreatePortalUser(supabase, {
        email: ownerEmail,
        fullName: b.adminName,
        phone: b.ownerPhone || '',
        designation: 'School Administrator',
        password: tempPassword,
      });

      const { data: roleRow } = await supabase
        .from('roles')
        .select('id')
        .eq('slug', 'school-admin')
        .is('school_id', null)
        .maybeSingle();

      await upsertSchoolMembershipSafe(supabase, {
        user_id: ownerUser.userId,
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
        is_primary_owner: true,
        owner_access_level: 'Primary Owner',
      });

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
        temporaryPassword: ownerUser.isNewUser ? tempPassword : b.ownerPassword,
      });

      await recordSubscriptionHistory({
        schoolId: school.id,
        actorUserId: req.user!.id,
        action: 'created_active',
        newStatus: 'active',
        newEndDate: endIso,
        newPlan: school.plan,
        notes: 'School tenant provisioned directly by Super Admin',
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
        newValue: { name: school.name, plan: school.plan, ownerEmail },
        req,
      });

      sendSuccess(res, { school, ownerEmail }, 'School tenant registered successfully.', 201);
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// UPDATE SCHOOL PROFILE / LIMITS (Super Admin)
// =============================================================================

schoolsRouter.patch(
  '/:id',
  requirePlatformAdmin,
  validateBody(updateSchoolSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const b = req.body as z.infer<typeof updateSchoolSchema>;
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
      if (b.enabledFeatures !== undefined) updates.enabled_features = b.enabledFeatures;
      if (b.disabledFeatures !== undefined) updates.disabled_features = b.disabledFeatures;
      if (b.timezone !== undefined) updates.timezone = b.timezone;

      const planFields = [
        'plan',
        'billingCycle',
        'maxStudents',
        'monthlyStudentLimit',
        'maxTeachers',
        'maxStaff',
        'maxUsers',
        'maxAdditionalOwners',
        'monthlyFeePKR',
      ] as const;

      if (planFields.some((field) => b[field] !== undefined)) {
        const plan = (b.plan ?? existing.plan) as SubscriptionPlan;
        const planChanged = b.plan !== undefined && b.plan !== existing.plan;
        const customOverrides: Partial<PlanLimits> = {
          maxStudents:
            b.maxStudents ?? (!planChanged ? existing.max_students : undefined),
          monthlyStudentLimit:
            b.monthlyStudentLimit ??
            (!planChanged && existing.monthly_student_limit != null
              ? Number(existing.monthly_student_limit)
              : undefined),
          maxTeachers:
            b.maxTeachers ?? (!planChanged ? existing.max_teachers : undefined),
          maxStaff:
            b.maxStaff ?? (!planChanged ? existing.max_staff : undefined),
          maxUsers:
            b.maxUsers ?? (!planChanged ? existing.max_users : undefined),
          maxAdditionalOwners:
            b.maxAdditionalOwners ??
            (!planChanged && existing.max_additional_owners != null
              ? Number(existing.max_additional_owners)
              : undefined),
          monthlyFeePKR:
            b.monthlyFeePKR ?? (!planChanged ? existing.monthly_fee_pkr : undefined),
        };
        const limits = getPlanLimits(plan, customOverrides);
        await assertPlanLimitsCoverCurrentUsage(req.params.id, limits);

        updates.plan = plan;
        updates.billing_cycle = b.billingCycle ?? existing.billing_cycle;
        updates.max_students = limits.maxStudents;
        updates.monthly_student_limit = limits.monthlyStudentLimit;
        updates.max_teachers = limits.maxTeachers;
        updates.max_staff = limits.maxStaff;
        updates.max_users = limits.maxUsers;
        updates.max_additional_owners = limits.maxAdditionalOwners;
        updates.monthly_fee_pkr = limits.monthlyFeePKR;
      }

      if (Object.keys(updates).length === 0) {
        sendSuccess(res, existing, 'School details are unchanged.');
        return;
      }

      let { data, error } = await supabase
        .from('schools')
        .update(updates)
        .eq('id', req.params.id)
        .eq('updated_at', existing.updated_at)
        .select('*')
        .maybeSingle();

      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        delete updates.monthly_student_limit;
        delete updates.max_additional_owners;
        delete updates.enabled_features;
        delete updates.disabled_features;
        delete updates.timezone;
        const retry = await supabase
          .from('schools')
          .update(updates)
          .eq('id', req.params.id)
          .eq('updated_at', existing.updated_at)
          .select('*')
          .maybeSingle();
        data = retry.data;
        error = retry.error;
      }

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
        oldValue: {
          name: existing.name,
          plan: existing.plan,
          maxStudents: existing.max_students,
          monthlyStudentLimit: existing.monthly_student_limit,
          maxTeachers: existing.max_teachers,
        },
        newValue: {
          name: data.name,
          plan: data.plan,
          maxStudents: data.max_students,
          monthlyStudentLimit: data.monthly_student_limit,
          maxTeachers: data.max_teachers,
        },
        req,
      });

      await notifySchoolOfSuperAdminAction({
        schoolId: data.id,
        schoolName: String(data.name),
        actionTitle: 'School Plan & Configuration Updated',
        actionSummary: `Super Admin updated your school configuration (${data.plan} plan · Monthly student limit: ${data.monthly_student_limit ?? 'Standard'} · Max teachers: ${data.max_teachers}).`,
        metadata: { action: 'update_school', plan: data.plan },
        req,
      });

      sendSuccess(res, data, 'School updated successfully.');
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// RENEW SUBSCRIPTION (Super Admin)
// =============================================================================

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

      const now = new Date();
      const nowIso = now.toISOString();
      const today = nowIso.slice(0, 10);

      const renewalPlan = planSubscriptionRenewal({
        school,
        monthsToAdd: req.body.monthsToAdd,
        billingCycle: req.body.billingCycle,
        actorUserId: req.user!.id,
        now,
      });

      const nextStart = renewalPlan.nextSubscriptionStart || today;
      const nextEnd = renewalPlan.nextSubscriptionEnd!;
      const nextCycle = req.body.billingCycle || school.billing_cycle;
      const amountPkr = Math.round(
        Number(school.monthly_fee_pkr || 0) *
          req.body.monthsToAdd *
          (nextCycle === 'Yearly' ? 0.9 : 1)
      );

      let updated: Record<string, unknown> | null = null;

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
          p_amount_pkr: amountPkr,
        }
      );

      if (renewalErr && (renewalErr.code === '42883' || renewalErr.code === 'PGRST202')) {
        // Fallback if atomic RPC isn't present in test/legacy DB
        const { data: fallbackRow, error: fbErr } = await supabase
          .from('schools')
          .update(renewalPlan.patch)
          .eq('id', school.id)
          .select('*')
          .single();
        if (fbErr) throw sanitizePostgrestError(fbErr);
        updated = fallbackRow;
      } else if (renewalErr) {
        throw sanitizePostgrestError(renewalErr);
      } else {
        updated = (Array.isArray(renewalRows) ? renewalRows[0] : renewalRows) as
          | Record<string, unknown>
          | null;
      }

      if (!updated) {
        throw new AppError(
          409,
          'SUBSCRIPTION_UPDATED_CONCURRENTLY',
          'This subscription changed during renewal. Refresh the school record and try again.'
        );
      }

      await clearStaleExpiryRemindersOnRenewal(school.id);

      await recordSubscriptionHistory({
        schoolId: school.id,
        actorUserId: req.user!.id,
        action: 'renew',
        previousStatus: school.subscription_status,
        newStatus: 'active',
        previousEndDate: school.subscription_end,
        newEndDate: nextEnd,
        previousPlan: school.plan,
        newPlan: school.plan,
        notes: `Renewed for ${req.body.monthsToAdd} month(s) (${nextCycle})`,
      });

      await recordAuditLog({
        schoolId: school.id,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'Super Admin',
        module: 'Subscriptions',
        action: `Renewed ${school.name} by ${req.body.monthsToAdd} month(s) until ${nextEnd}`,
        targetEntity: 'school_subscription',
        targetId: school.id,
        oldValue: {
          subscriptionStatus: school.subscription_status,
          subscriptionEnd: school.subscription_end,
        },
        newValue: {
          subscriptionStatus: 'active',
          subscriptionEnd: nextEnd,
          monthsToAdd: req.body.monthsToAdd,
        },
        req,
      });

      await notifySchoolOfSuperAdminAction({
        schoolId: school.id,
        schoolName: String(school.name),
        actionTitle: 'Subscription Renewed',
        actionSummary: `Your ${school.plan} subscription has been renewed for ${req.body.monthsToAdd} month(s). New expiry date: ${nextEnd}. Full access is active.`,
        metadata: { action: 'renew', subscriptionEnd: nextEnd, monthsToAdd: req.body.monthsToAdd },
        req,
      });

      sendSuccess(res, updated, 'Subscription renewed successfully.');
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// CHANGE PLAN (Super Admin)
// =============================================================================

schoolsRouter.post(
  '/:id/plan',
  requirePlatformAdmin,
  validateBody(changePlanSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const b = req.body as z.infer<typeof changePlanSchema>;
      const { data: school, error: schoolErr } = await supabase
        .from('schools')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();

      if (schoolErr) throw sanitizePostgrestError(schoolErr);
      if (!school) throw new AppError(404, 'SCHOOL_NOT_FOUND', 'School not found.');

      const planLimits = getPlanLimits(b.plan as SubscriptionPlan, b);
      await assertPlanLimitsCoverCurrentUsage(req.params.id, planLimits);

      const updatePayload: Record<string, unknown> = {
        plan: b.plan,
        billing_cycle: b.billingCycle,
        max_students: planLimits.maxStudents,
        monthly_student_limit: planLimits.monthlyStudentLimit,
        max_teachers: planLimits.maxTeachers,
        max_staff: planLimits.maxStaff,
        max_users: planLimits.maxUsers,
        max_additional_owners: planLimits.maxAdditionalOwners,
        monthly_fee_pkr: planLimits.monthlyFeePKR,
        ...(b.enabledFeatures !== undefined ? { enabled_features: b.enabledFeatures } : {}),
        ...(b.disabledFeatures !== undefined ? { disabled_features: b.disabledFeatures } : {}),
      };

      let { data, error } = await supabase
        .from('schools')
        .update(updatePayload)
        .eq('id', req.params.id)
        .eq('updated_at', school.updated_at)
        .select('*')
        .maybeSingle();

      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        delete updatePayload.monthly_student_limit;
        delete updatePayload.max_additional_owners;
        delete updatePayload.enabled_features;
        delete updatePayload.disabled_features;
        const retry = await supabase
          .from('schools')
          .update(updatePayload)
          .eq('id', req.params.id)
          .eq('updated_at', school.updated_at)
          .select('*')
          .maybeSingle();
        data = retry.data;
        error = retry.error;
      }

      if (error) throw sanitizePostgrestError(error);
      if (!data) {
        throw new AppError(
          409,
          'SCHOOL_UPDATED_CONCURRENTLY',
          'This school changed while its plan was being updated. Refresh and try again.'
        );
      }

      await recordSubscriptionHistory({
        schoolId: school.id,
        actorUserId: req.user!.id,
        action: 'change_plan',
        previousStatus: school.subscription_status,
        newStatus: data.subscription_status,
        previousPlan: school.plan,
        newPlan: b.plan,
        notes: `Changed plan from ${school.plan} to ${b.plan} (${b.billingCycle})`,
      });

      await recordAuditLog({
        schoolId: school.id,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'Super Admin',
        module: 'Subscriptions',
        action: `Changed plan for ${school.name} from ${school.plan} to ${b.plan}`,
        targetEntity: 'school_subscription',
        targetId: school.id,
        oldValue: {
          plan: school.plan,
          monthlyStudentLimit: school.monthly_student_limit,
          maxTeachers: school.max_teachers,
        },
        newValue: {
          plan: b.plan,
          monthlyStudentLimit: planLimits.monthlyStudentLimit,
          maxTeachers: planLimits.maxTeachers,
        },
        req,
      });

      await notifySchoolOfSuperAdminAction({
        schoolId: school.id,
        schoolName: String(school.name),
        actionTitle: `Subscription Plan Changed to ${b.plan}`,
        actionSummary: `Your subscription plan was updated to ${b.plan} (${b.billingCycle}). Monthly student additions limit: ${planLimits.monthlyStudentLimit}, Teacher limit: ${planLimits.maxTeachers}.`,
        metadata: { action: 'change_plan', plan: b.plan, billingCycle: b.billingCycle },
        req,
      });

      sendSuccess(res, data, 'School subscription plan updated.');
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// SUBSCRIPTION LIFECYCLE ACTIONS (Approve, Reject, Activate, 0 Days, +/- Days, Expiry Date, Suspend, Deactivate)
// =============================================================================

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

      const rawAction = req.body.action as string;
      const mappedAction: SubscriptionAdminAction =
        rawAction === 'verify_payment' ? 'toggle_payment' : (rawAction as SubscriptionAdminAction);
      const markPaid =
        rawAction === 'verify_payment' ? true : (req.body.markPaid as boolean | undefined);

      const now = new Date();
      const nowIso = now.toISOString();
      const transition = planSubscriptionTransition({
        school,
        action: mappedAction,
        durationDays: req.body.durationDays,
        deltaDays: req.body.deltaDays,
        expiryDate: req.body.expiryDate,
        markPaid,
        reason: req.body.reason,
        actorUserId: req.user!.id,
        now,
      });

      const updates = { ...transition.patch };
      if (rawAction === 'verify_payment') {
        updates.payment_verified_at = nowIso;
        updates.payment_verified_by = req.user!.id;
      }

      let updated: Record<string, unknown> | null = null;
      let updateErr: { code?: string; message?: string; details?: string; hint?: string } | null =
        null;

      {
        const resUpd = await supabase
          .from('schools')
          .update(updates)
          .eq('id', school.id)
          .select('*')
          .maybeSingle();
        updated = resUpd.data as Record<string, unknown> | null;
        updateErr = resUpd.error;
      }

      // Defensive fallback if migration 008 columns (rejection_reason) aren't in DB yet
      if (updateErr && (updateErr.code === '42703' || updateErr.code === 'PGRST204')) {
        delete updates.rejection_reason;
        const retry = await supabase
          .from('schools')
          .update(updates)
          .eq('id', school.id)
          .select('*')
          .maybeSingle();
        updated = retry.data as Record<string, unknown> | null;
        updateErr = retry.error;
      }

      // Fallback if DB CHECK constraint does not yet contain 'rejected' (pre-008)
      if (updateErr?.code === '23514' && updates.subscription_status === 'rejected') {
        updates.subscription_status = 'suspended';
        delete updates.rejection_reason;
        const retry = await supabase
          .from('schools')
          .update(updates)
          .eq('id', school.id)
          .select('*')
          .maybeSingle();
        updated = retry.data as Record<string, unknown> | null;
        updateErr = retry.error;
      }

      if (updateErr) throw sanitizePostgrestError(updateErr);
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

      // Immediately revoke active sessions if school is suspended, deactivated, or rejected
      if (['suspend', 'deactivate', 'reject'].includes(mappedAction)) {
        await supabase
          .from('user_sessions')
          .update({ is_revoked: true })
          .eq('active_school_id', school.id)
          .eq('is_revoked', false);
      }

      // Clear stale expiry reminders if school was activated/reactivated/extended into active state
      if (
        updated.subscription_status === 'active' &&
        ['activate', 'reactivate', 'set_duration', 'increase_days', 'set_expiry_date'].includes(
          mappedAction
        )
      ) {
        await clearStaleExpiryRemindersOnRenewal(school.id);
      }

      const remainingAfter = getRemainingSubscriptionDays(
        updated.subscription_end ? String(updated.subscription_end) : null,
        now
      );

      // Notify school owner via email on activation/reactivation
      if (
        (mappedAction === 'activate' || mappedAction === 'reactivate') &&
        updated.subscription_status === 'active' &&
        school.owner_email
      ) {
        await emailService.sendSubscriptionActivatedEmail({
          to: String(school.owner_email),
          fullName: String(school.admin_name || 'School Admin'),
          schoolName: String(school.name),
          planName: String(updated.plan || school.plan),
          durationDays: Math.max(0, remainingAfter),
          subscriptionEnd: String(updated.subscription_end),
          req,
        });
      }

      // Build clear human-readable notice and dispatch ONLY to this school's authorized admins
      const actionLabels: Record<string, string> = {
        approve: 'School Registration Approved',
        reject: 'School Registration Rejected',
        activate: 'School Subscription Activated',
        reactivate: 'School Subscription Reactivated',
        deactivate: 'School Subscription Deactivated',
        suspend: 'School Access Suspended',
        set_duration: `Subscription Duration Updated (${remainingAfter} day(s) remaining)`,
        increase_days: `Subscription Extended (${remainingAfter} day(s) remaining)`,
        decrease_days: `Subscription Days Adjusted (${remainingAfter} day(s) remaining)`,
        set_expiry_date: `Subscription Expiry Updated (${String(updated.subscription_end)})`,
        toggle_payment: `Payment Status Updated (${String(updated.payment_status)})`,
      };

      const actionTitle = actionLabels[mappedAction] || `Subscription Updated (${mappedAction})`;
      const actionSummary =
        mappedAction === 'reject'
          ? `Your school registration was rejected by Super Admin.${req.body.reason ? ` Reason: ${req.body.reason}` : ''}`
          : updated.subscription_status === 'expired'
          ? `Your subscription for ${school.name} now has 0 days remaining and is in Expired Read-Only Mode. Please contact DevNixEdu to renew.`
          : `Super Admin performed "${mappedAction.replace(/_/g, ' ')}" on ${school.name}. Status: ${String(updated.subscription_status)}, Expiry: ${String(updated.subscription_end || 'N/A')} (${remainingAfter} day(s) remaining).`;

      await notifySchoolOfSuperAdminAction({
        schoolId: school.id,
        schoolName: String(school.name),
        actionTitle,
        actionSummary,
        metadata: {
          action: mappedAction,
          previousStatus: school.subscription_status,
          newStatus: updated.subscription_status,
          subscriptionEnd: updated.subscription_end,
          remainingDays: remainingAfter,
        },
        req,
      });

      await recordSubscriptionHistory({
        schoolId: school.id,
        actorUserId: req.user!.id,
        action: mappedAction,
        previousStatus: school.subscription_status,
        newStatus: String(updated.subscription_status),
        previousEndDate: school.subscription_end,
        newEndDate: updated.subscription_end ? String(updated.subscription_end) : null,
        previousPlan: school.plan,
        newPlan: String(updated.plan || school.plan),
        daysDelta: req.body.deltaDays ?? req.body.durationDays ?? null,
        notes: req.body.reason || actionSummary,
      });

      await recordAuditLog({
        schoolId: school.id,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'Super Admin',
        module: 'Subscriptions',
        action: `${mappedAction.replace(/_/g, ' ')} for ${school.name} (${remainingAfter} days remaining)`,
        targetEntity: 'school_subscription',
        targetId: school.id,
        oldValue: {
          subscriptionStatus: school.subscription_status,
          status: school.status,
          subscriptionEnd: school.subscription_end,
          paymentStatus: school.payment_status,
        },
        newValue: {
          subscriptionStatus: updated.subscription_status,
          status: updated.status,
          subscriptionEnd: updated.subscription_end,
          paymentStatus: updated.payment_status,
          remainingDays: remainingAfter,
        },
        req,
      });

      sendSuccess(
        res,
        { ...updated, remaining_days: remainingAfter },
        `Subscription ${mappedAction.replace(/_/g, ' ')} completed.`
      );
    } catch (err) {
      next(err);
    }
  }
);

// =============================================================================
// PERMANENT DELETE SCHOOL TENANT (Super Admin)
// =============================================================================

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
      oldValue: { id: deletedSchool.id, name: deletedSchool.name },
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
