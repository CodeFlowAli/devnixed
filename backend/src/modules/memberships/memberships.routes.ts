import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  authenticate,
  isAllowedSuperAdminEmail,
  mapMembershipRow,
  requireActiveWriteSubscription,
  requirePermission,
  requirePrimaryOwnerOrSuperAdmin,
  requireTenantContext,
} from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { recordAuditLog } from '../../services/audit.service.ts';
import { emailService } from '../../services/email.service.ts';
import {
  findOrCreatePortalUser,
  upsertSchoolMembershipSafe,
} from '../../services/membership-helper.ts';
import {
  assertAdditionalOwnerQuota,
  OWNER_PARTNER_ROLES,
} from '../../services/subscription.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { generateSecureToken, signAccessToken } from '../../utils/crypto.ts';
import { AppError, sanitizePostgrestError, sendSuccess } from '../../utils/errors.ts';

const FORBIDDEN_HTTP_ROLES = new Set(['Super Admin', 'Platform Admin']);
const DEDICATED_MODULE_ROLES = new Set(['Teacher', 'Student', 'Parent']);
const ALLOWED_OWNER_PARTNER_ROLES = new Set([
  'School Owner',
  'School Partner',
  'School Admin',
  'Principal',
  'Vice Principal',
  'Accountant',
  'Receptionist',
  'Staff',
]);

const DEFAULT_OWNER_PERMISSIONS = [
  'dashboard',
  'students',
  'teachers',
  'academics',
  'attendance',
  'exams',
  'timetable',
  'fees',
  'finance',
  'announcements',
  'documents',
  'reports',
  'settings',
  'staff-access',
];

const switchSchoolSchema = z.object({
  schoolId: z.string().uuid().nullable(),
});

const createMembershipSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().max(40).optional().default(''),
  password: z.string().min(8).max(128).optional().or(z.literal('')),
  roleName: z.string().trim().min(2).max(60).default('School Partner'),
  designation: z.string().trim().max(120).optional().default(''),
  ownerAccessLevel: z
    .enum(['Co-Owner', 'Partner', 'Operations Admin', 'Finance Admin'])
    .optional()
    .default('Partner'),
  permissions: z.array(z.string()).optional(),
  assignedClasses: z.array(z.string()).optional().default([]),
  linkedStudentIds: z.array(z.string().uuid()).optional().default([]),
  sendCredentialsEmail: z.boolean().optional().default(true),
});

const updateMembershipSchema = z.object({
  roleName: z.string().trim().min(2).max(60).optional(),
  designation: z.string().trim().max(120).optional(),
  ownerAccessLevel: z
    .enum(['Primary Owner', 'Co-Owner', 'Partner', 'Operations Admin', 'Finance Admin'])
    .optional(),
  permissions: z.array(z.string()).optional(),
  assignedClasses: z.array(z.string()).optional(),
  linkedStudentIds: z.array(z.string().uuid()).optional(),
  status: z.enum(['Active', 'Suspended', 'Invited']).optional(),
  password: z.string().min(8).max(128).optional().or(z.literal('')),
  sendCredentialsEmail: z.boolean().optional(),
});

async function computeSeatSummary(schoolId: string) {
  const supabase = getSupabaseClient();
  const [{ data: schoolRow }, { data: memberships }] = await Promise.all([
    supabase
      .from('schools')
      .select('id, owner_name, owner_email, max_additional_owners')
      .eq('id', schoolId)
      .maybeSingle(),
    supabase
      .from('school_memberships')
      .select(
        'id, user_id, role_name, designation, status, is_primary_owner, owner_access_level, users:user_id (id, full_name, email, phone)'
      )
      .eq('school_id', schoolId),
  ]);

  const maxAdditionalOwners = Number(schoolRow?.max_additional_owners ?? 5);
  const rows = (memberships || []) as Array<Record<string, unknown>>;

  let primaryOwner: Record<string, unknown> | null = null;
  let usedAdditionalOwners = 0;

  for (const row of rows) {
    const roleName = String(row.role_name || '');
    const status = String(row.status || 'Active');
    const userObj = Array.isArray(row.users) ? row.users[0] : row.users;
    const email = String((userObj as Record<string, unknown> | null)?.email || '').toLowerCase();
    const isPrimary =
      row.is_primary_owner === true ||
      (Boolean(schoolRow?.owner_email) &&
        email === String(schoolRow?.owner_email).trim().toLowerCase());

    if (isPrimary) {
      primaryOwner = {
        membershipId: row.id,
        userId: row.user_id,
        fullName: (userObj as Record<string, unknown> | null)?.full_name || schoolRow?.owner_name,
        email,
        roleName,
      };
      continue;
    }

    if (status !== 'Suspended' && OWNER_PARTNER_ROLES.has(roleName)) {
      usedAdditionalOwners += 1;
    }
  }

  return {
    usedAdditionalOwners,
    maxAdditionalOwners,
    remainingAdditionalOwners: Math.max(0, maxAdditionalOwners - usedAdditionalOwners),
    primaryOwner,
  };
}

export const membershipsRouter = Router();
membershipsRouter.use(authenticate);

// List authenticated user's own school memberships
membershipsRouter.get('/mine', async (req: AuthRequest, res) => {
  sendSuccess(res, {
    memberships: req.memberships || [],
    activeSchoolId: req.activeSchoolId || null,
    isSuperAdmin: Boolean(req.isSuperAdmin),
  });
});

// Switch active school context (verifies membership server-side and returns fresh JWT)
membershipsRouter.post(
  '/switch',
  validateBody(switchSchoolSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const targetSchoolId: string | null = req.body.schoolId;

      if (targetSchoolId === null) {
        if (!req.isSuperAdmin) {
          throw new AppError(
            403,
            'FORBIDDEN',
            'Only Super Admin can switch to platform root scope.'
          );
        }
      } else if (!req.isSuperAdmin) {
        const hasMembership = (req.memberships || []).some(
          (m) => m.schoolId === targetSchoolId && m.status === 'Active'
        );
        if (!hasMembership) {
          throw new AppError(
            403,
            'CROSS_TENANT_ACCESS_DENIED',
            'You are not an active member of the requested school.'
          );
        }
      }

      const supabase = getSupabaseClient();
      await supabase
        .from('user_sessions')
        .update({ active_school_id: targetSchoolId })
        .eq('id', req.user!.sessionId);

      const accessToken = signAccessToken({
        sub: req.user!.id,
        email: req.user!.email,
        sid: req.user!.sessionId,
        schoolId: targetSchoolId,
      });

      sendSuccess(
        res,
        { activeSchoolId: targetSchoolId, accessToken },
        'Switched active school context.'
      );
    } catch (err) {
      next(err);
    }
  }
);

// List members inside active school (with owner/partner seat summary)
membershipsRouter.get(
  '/',
  requireTenantContext,
  requirePermission('staff-access'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('school_memberships')
        .select(
          '*, users:user_id (id, full_name, email, phone, status, is_email_verified, last_login_at)'
        )
        .eq('school_id', req.activeSchoolId!)
        .order('created_at', { ascending: false });

      if (error) throw sanitizePostgrestError(error);

      const seatSummary = await computeSeatSummary(req.activeSchoolId!);
      res.status(200).json({
        success: true,
        data: data || [],
        seatSummary,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Provision an additional School Owner / Partner / Admin access seat (max 5 additional seats by default)
// BLOCKS creating Student / Teacher / Parent accounts here (those belong in Students & Teachers modules)
membershipsRouter.post(
  '/',
  requireTenantContext,
  requireActiveWriteSubscription,
  requirePrimaryOwnerOrSuperAdmin,
  requirePermission('staff-access'),
  validateBody(createMembershipSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body as z.infer<typeof createMembershipSchema>;
      if (FORBIDDEN_HTTP_ROLES.has(b.roleName)) {
        throw new AppError(
          403,
          'FORBIDDEN_ROLE_ESCALATION',
          'Platform Super Admin accounts cannot be created via HTTP endpoints.'
        );
      }

      if (DEDICATED_MODULE_ROLES.has(b.roleName)) {
        throw new AppError(
          400,
          'ROLE_MANAGED_IN_DEDICATED_MODULE',
          b.roleName === 'Teacher'
            ? 'Teacher accounts must be created inside the Teachers Management module, not in User & Role Access.'
            : 'Student and Parent accounts must be created inside the Students Management module, not in User & Role Access.'
        );
      }

      if (!ALLOWED_OWNER_PARTNER_ROLES.has(b.roleName)) {
        throw new AppError(
          400,
          'INVALID_OWNER_ROLE',
          'User & Role Access is reserved for School Owner, School Partner, and School Admin access seats.'
        );
      }

      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;
      const emailNormalized = b.email.trim().toLowerCase();

      if (isAllowedSuperAdminEmail(emailNormalized)) {
        throw new AppError(
          403,
          'FORBIDDEN_EMAIL',
          'This email address is reserved and cannot be modified through school member provisioning.'
        );
      }

      const { data: existingUser } = await supabase
        .from('users')
        .select('id, email, full_name, phone')
        .ilike('email', emailNormalized)
        .maybeSingle();

      // Enforce configurable additional School Owner / Partner seat limit (default 5 beyond Primary Owner)
      if (OWNER_PARTNER_ROLES.has(b.roleName)) {
        await assertAdditionalOwnerQuota(schoolId, existingUser?.id ? String(existingUser.id) : undefined);
      }

      const cleanPassword = (b.password || '').trim();
      const tempPassword =
        cleanPassword.length >= 8
          ? cleanPassword
          : !existingUser
          ? `DNX-${generateSecureToken(4).toUpperCase()}`
          : undefined;

      const portalUser = await findOrCreatePortalUser(supabase, {
        email: emailNormalized,
        fullName: b.fullName.trim(),
        phone: b.phone || existingUser?.phone || '',
        designation: b.designation || b.roleName,
        password: tempPassword,
      });

      const { data: roleRow } = await supabase
        .from('roles')
        .select('id')
        .ilike('name', b.roleName)
        .maybeSingle();

      const effectivePermissions =
        b.permissions && b.permissions.length > 0
          ? b.permissions
          : OWNER_PARTNER_ROLES.has(b.roleName)
          ? DEFAULT_OWNER_PERMISSIONS
          : ['dashboard', 'students', 'attendance', 'fees', 'announcements'];

      const membership = await upsertSchoolMembershipSafe(supabase, {
        user_id: portalUser.userId,
        school_id: schoolId,
        role_id: roleRow?.id ?? null,
        role_name: b.roleName,
        designation: b.designation || b.roleName,
        permissions: effectivePermissions,
        assigned_classes: b.assignedClasses || [],
        linked_student_ids: [],
        status: 'Active',
        is_primary_owner: false,
        owner_access_level: b.ownerAccessLevel || 'Partner',
      });

      const { data: schoolRow } = await supabase
        .from('schools')
        .select('name')
        .eq('id', schoolId)
        .maybeSingle();

      let mailResult: { delivered?: boolean; skipped?: boolean; error?: string } = {};
      if (b.sendCredentialsEmail !== false) {
        mailResult = await emailService.sendRoleInvitationEmail({
          to: emailNormalized,
          fullName: b.fullName.trim(),
          roleName: b.roleName,
          schoolName: schoolRow?.name || 'DevNixEdu School',
          invitedBy: req.user!.fullName,
          temporaryPassword: tempPassword,
          req,
        });
      }

      const seatSummary = await computeSeatSummary(schoolId);

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'School Owner',
        module: 'Memberships',
        action: `Authorized ${b.roleName} (${b.ownerAccessLevel}) access for ${emailNormalized}`,
        targetEntity: 'school_membership',
        targetId: String(membership.id),
        newValue: {
          email: emailNormalized,
          roleName: b.roleName,
          ownerAccessLevel: b.ownerAccessLevel,
          permissions: effectivePermissions,
        },
        req,
      });

      sendSuccess(
        res,
        {
          ...mapMembershipRow(membership),
          emailDelivered: Boolean(mailResult.delivered),
          emailSkipped: Boolean(mailResult.skipped),
          emailError: mailResult.error,
          temporaryPassword: tempPassword,
          seatSummary,
        },
        mailResult.delivered
          ? 'School owner/partner seat authorized and login credentials emailed.'
          : 'School owner/partner seat authorized.',
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

membershipsRouter.patch(
  '/:id',
  requireTenantContext,
  requireActiveWriteSubscription,
  requirePrimaryOwnerOrSuperAdmin,
  requirePermission('staff-access'),
  validateBody(updateMembershipSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;
      const b = req.body as z.infer<typeof updateMembershipSchema>;

      if (b.roleName && FORBIDDEN_HTTP_ROLES.has(b.roleName)) {
        throw new AppError(
          403,
          'FORBIDDEN_ROLE_ESCALATION',
          'Platform Super Admin roles cannot be assigned via HTTP endpoints.'
        );
      }

      if (b.roleName && DEDICATED_MODULE_ROLES.has(b.roleName)) {
        throw new AppError(
          400,
          'ROLE_MANAGED_IN_DEDICATED_MODULE',
          'Teacher, Student, and Parent roles must be managed in their dedicated modules.'
        );
      }

      const { data: existing, error: findErr } = await supabase
        .from('school_memberships')
        .select('*, users:user_id (id, email, full_name)')
        .eq('id', req.params.id)
        .eq('school_id', schoolId)
        .maybeSingle();

      if (findErr) throw sanitizePostgrestError(findErr);
      if (!existing) {
        throw new AppError(404, 'MEMBERSHIP_NOT_FOUND', 'Membership not found in this school.');
      }

      const { data: schoolRow } = await supabase
        .from('schools')
        .select('name, owner_email')
        .eq('id', schoolId)
        .maybeSingle();

      const targetUser = Array.isArray(existing.users) ? existing.users[0] : existing.users;
      const isPrimaryOwner =
        existing.is_primary_owner === true ||
        (Boolean(schoolRow?.owner_email) &&
          String((targetUser as Record<string, unknown> | null)?.email || '').toLowerCase() ===
            String(schoolRow?.owner_email).trim().toLowerCase());

      if (isPrimaryOwner && !req.isSuperAdmin) {
        if (b.status === 'Suspended') {
          throw new AppError(
            403,
            'PRIMARY_OWNER_PROTECTED',
            'The Primary School Owner account cannot be suspended or locked out.'
          );
        }
        if (b.roleName && !OWNER_PARTNER_ROLES.has(b.roleName)) {
          throw new AppError(
            403,
            'PRIMARY_OWNER_PROTECTED',
            'The Primary School Owner cannot be demoted.'
          );
        }
      }

      const updates: Record<string, unknown> = {};
      if (b.roleName !== undefined) updates.role_name = b.roleName;
      if (b.designation !== undefined) updates.designation = b.designation;
      if (b.ownerAccessLevel !== undefined) updates.owner_access_level = b.ownerAccessLevel;
      if (b.permissions !== undefined) updates.permissions = b.permissions;
      if (b.assignedClasses !== undefined) updates.assigned_classes = b.assignedClasses;
      if (b.linkedStudentIds !== undefined) updates.linked_student_ids = b.linkedStudentIds;
      if (b.status !== undefined) updates.status = b.status;

      // Re-check additional owner quota if re-activating a suspended owner/partner seat
      if (
        b.status === 'Active' &&
        existing.status === 'Suspended' &&
        !isPrimaryOwner &&
        OWNER_PARTNER_ROLES.has(String(b.roleName || existing.role_name || ''))
      ) {
        await assertAdditionalOwnerQuota(schoolId);
      }

      let data = existing;
      if (Object.keys(updates).length > 0) {
        let updRes = await supabase
          .from('school_memberships')
          .update(updates)
          .eq('id', req.params.id)
          .eq('school_id', schoolId)
          .select('*')
          .maybeSingle();

        if (updRes.error && (updRes.error.code === '42703' || updRes.error.code === 'PGRST204')) {
          delete updates.owner_access_level;
          updRes = await supabase
            .from('school_memberships')
            .update(updates)
            .eq('id', req.params.id)
            .eq('school_id', schoolId)
            .select('*')
            .maybeSingle();
        }

        if (updRes.error) throw sanitizePostgrestError(updRes.error);
        if (!updRes.data) {
          throw new AppError(404, 'MEMBERSHIP_NOT_FOUND', 'Membership not found in this school.');
        }
        data = updRes.data;
      }

      let emailDelivered = false;
      let emailSkipped = false;
      let emailError: string | undefined;
      const cleanPassword = (b.password || '').trim();

      if (data.user_id && (cleanPassword.length >= 8 || b.sendCredentialsEmail)) {
        const email = String((targetUser as Record<string, unknown> | null)?.email || '').trim().toLowerCase();
        const fullName = String((targetUser as Record<string, unknown> | null)?.full_name || 'Member');
        if (email && !isAllowedSuperAdminEmail(email)) {
          if (cleanPassword.length >= 8) {
            await findOrCreatePortalUser(supabase, {
              email,
              fullName,
              designation: String(data.designation || data.role_name || 'School Partner'),
              password: cleanPassword,
            });
          }

          if (b.sendCredentialsEmail !== false) {
            const mailResult = await emailService.sendRoleInvitationEmail({
              to: email,
              fullName,
              roleName: String(data.role_name || 'School Partner'),
              schoolName: schoolRow?.name || 'DevNixEdu School',
              invitedBy: req.user!.fullName,
              temporaryPassword: cleanPassword || undefined,
              req,
            });
            emailDelivered = Boolean(mailResult.delivered);
            emailSkipped = Boolean(mailResult.skipped);
            emailError = mailResult.error;
          }
        }
      }

      const seatSummary = await computeSeatSummary(schoolId);

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'School Owner',
        module: 'Memberships',
        action: `Updated membership ${data.id}`,
        targetEntity: 'school_membership',
        targetId: data.id,
        oldValue: {
          roleName: existing.role_name,
          status: existing.status,
          permissions: existing.permissions,
        },
        newValue: {
          roleName: data.role_name,
          status: data.status,
          permissions: data.permissions,
        },
        req,
      });

      sendSuccess(
        res,
        {
          ...mapMembershipRow(data),
          emailDelivered,
          emailSkipped,
          emailError,
          temporaryPassword: cleanPassword || undefined,
          seatSummary,
        },
        emailDelivered
          ? 'Membership updated and credentials emailed.'
          : 'Membership updated.'
      );
    } catch (err) {
      next(err);
    }
  }
);

membershipsRouter.delete(
  '/:id',
  requireTenantContext,
  requireActiveWriteSubscription,
  requirePrimaryOwnerOrSuperAdmin,
  requirePermission('staff-access'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;

      const { data: existing } = await supabase
        .from('school_memberships')
        .select('id, user_id, role_name, is_primary_owner, users:user_id (email)')
        .eq('id', req.params.id)
        .eq('school_id', schoolId)
        .maybeSingle();

      if (!existing) {
        throw new AppError(404, 'MEMBERSHIP_NOT_FOUND', 'Membership not found in this school.');
      }

      const { data: schoolRow } = await supabase
        .from('schools')
        .select('owner_email')
        .eq('id', schoolId)
        .maybeSingle();

      const targetUser = Array.isArray(existing.users) ? existing.users[0] : existing.users;
      const targetEmail = String((targetUser as Record<string, unknown> | null)?.email || '').toLowerCase();
      const isPrimaryOwner =
        existing.is_primary_owner === true ||
        (Boolean(schoolRow?.owner_email) &&
          targetEmail === String(schoolRow?.owner_email).trim().toLowerCase());

      if (isPrimaryOwner && !req.isSuperAdmin) {
        throw new AppError(
          403,
          'PRIMARY_OWNER_PROTECTED',
          'The Primary School Owner cannot be removed. Only Super Admin can transfer ownership.'
        );
      }

      if (existing.user_id === req.user!.id && !req.isSuperAdmin) {
        throw new AppError(
          400,
          'SELF_REMOVAL_BLOCKED',
          'You cannot remove your own active access seat.'
        );
      }

      const { error } = await supabase
        .from('school_memberships')
        .delete()
        .eq('id', existing.id)
        .eq('school_id', schoolId);

      if (error) throw sanitizePostgrestError(error);

      const seatSummary = await computeSeatSummary(schoolId);

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'School Owner',
        module: 'Memberships',
        action: `Revoked ${existing.role_name} membership for ${targetEmail || existing.user_id}`,
        targetEntity: 'school_membership',
        targetId: existing.id,
        oldValue: { roleName: existing.role_name, email: targetEmail },
        req,
      });

      sendSuccess(res, { deleted: true, id: existing.id, seatSummary }, 'Membership removed.');
    } catch (err) {
      next(err);
    }
  }
);
