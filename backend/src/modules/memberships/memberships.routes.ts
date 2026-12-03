import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  authenticate,
  isAllowedSuperAdminEmail,
  mapMembershipRow,
  requirePermission,
  requireTenantContext,
} from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { recordAuditLog } from '../../services/audit.service.ts';
import { emailService } from '../../services/email.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { generateSecureToken, hashPassword, signAccessToken } from '../../utils/crypto.ts';
import { AppError, sanitizePostgrestError, sendSuccess } from '../../utils/errors.ts';

const FORBIDDEN_HTTP_ROLES = new Set(['Super Admin', 'Platform Admin']);
const FAMILY_ROLES = new Set(['Parent', 'Student']);
const MAX_STAFF_SEATS = 5;

const switchSchoolSchema = z.object({
  schoolId: z.string().uuid().nullable(),
});

const createMembershipSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email().max(180),
  phone: z.string().max(40).optional().default(''),
  password: z.string().min(8).max(128).optional(),
  roleName: z.string().min(2).max(60),
  designation: z.string().max(120).optional().default(''),
  permissions: z.array(z.string()).optional().default([]),
  assignedClasses: z.array(z.string()).optional().default([]),
  linkedStudentIds: z.array(z.string().uuid()).optional().default([]),
});

const updateMembershipSchema = z.object({
  roleName: z.string().min(2).max(60).optional(),
  designation: z.string().max(120).optional(),
  permissions: z.array(z.string()).optional(),
  assignedClasses: z.array(z.string()).optional(),
  linkedStudentIds: z.array(z.string().uuid()).optional(),
  status: z.enum(['Active', 'Suspended', 'Invited']).optional(),
  password: z.string().min(8).max(128).optional(),
  sendCredentialsEmail: z.boolean().optional(),
});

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
          throw new AppError(403, 'FORBIDDEN', 'Only Super Admin can switch to platform root scope.');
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

// List members inside active school
membershipsRouter.get(
  '/',
  requireTenantContext,
  requirePermission('staff-access'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('school_memberships')
        .select('*, users:user_id (id, full_name, email, phone, status, is_email_verified, last_login_at)')
        .eq('school_id', req.activeSchoolId!)
        .order('created_at', { ascending: false });

      if (error) throw sanitizePostgrestError(error);
      sendSuccess(res, data || []);
    } catch (err) {
      next(err);
    }
  }
);

// Invite or provision a school member (School Admin, Teacher, Accountant, Receptionist, Staff, Parent, Student)
membershipsRouter.post(
  '/',
  requireTenantContext,
  requirePermission('staff-access'),
  validateBody(createMembershipSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      if (FORBIDDEN_HTTP_ROLES.has(b.roleName)) {
        throw new AppError(
          403,
          'FORBIDDEN_ROLE_ESCALATION',
          'Platform Super Admin accounts cannot be created via HTTP endpoints.'
        );
      }

      const supabase = getSupabaseClient();
      const emailNormalized = b.email.trim().toLowerCase();

      if (isAllowedSuperAdminEmail(emailNormalized)) {
        throw new AppError(
          403,
          'FORBIDDEN_EMAIL',
          'This email address is reserved and cannot be modified through school member provisioning.'
        );
      }

      let tempPassword: string | undefined;
      let { data: userRow } = await supabase
        .from('users')
        .select('*')
        .ilike('email', emailNormalized)
        .maybeSingle();

      // Enforce 5-seat limit per school on co-admin/staff dashboard seats (excludes Parent & Student family accounts)
      if (!FAMILY_ROLES.has(b.roleName)) {
        const { data: schoolMembers } = await supabase
          .from('school_memberships')
          .select('id, user_id, role_name, status')
          .eq('school_id', req.activeSchoolId!)
          .neq('status', 'Suspended');

        const activeStaffSeats = (schoolMembers || []).filter(
          (m) => !FAMILY_ROLES.has(String(m.role_name || ''))
        );
        const alreadySeated = userRow
          ? activeStaffSeats.some((m) => String(m.user_id) === String(userRow!.id))
          : false;

        if (!alreadySeated && activeStaffSeats.length >= MAX_STAFF_SEATS) {
          throw new AppError(
            400,
            'SEAT_LIMIT_REACHED',
            `Your school has reached the maximum of ${MAX_STAFF_SEATS} admin and staff login seats. Suspend or update an existing staff seat before adding a new one.`
          );
        }
      }

      if (!userRow) {
        const initialPassword = b.password || `DNX-${generateSecureToken(4).toUpperCase()}`;
        tempPassword = initialPassword;
        const passwordHash = await hashPassword(initialPassword);
        const { data: created, error: uErr } = await supabase
          .from('users')
          .insert({
            full_name: b.fullName.trim(),
            email: emailNormalized,
            password_hash: passwordHash,
            phone: b.phone || '',
            designation: b.designation || b.roleName,
            is_email_verified: true,
            is_active: true,
            status: 'Active',
          })
          .select('*')
          .single();
        if (uErr || !created) throw sanitizePostgrestError(uErr);
        userRow = created;
      } else if (b.password) {
        tempPassword = b.password;
        const passwordHash = await hashPassword(b.password);
        const { data: updated, error: uUpdErr } = await supabase
          .from('users')
          .update({
            full_name: b.fullName.trim(),
            phone: b.phone || userRow.phone || '',
            password_hash: passwordHash,
            is_email_verified: true,
            is_active: true,
            status: 'Active',
          })
          .eq('id', userRow.id)
          .select('*')
          .single();
        if (uUpdErr || !updated) throw sanitizePostgrestError(uUpdErr);
        userRow = updated;
      }

      const { data: roleRow } = await supabase
        .from('roles')
        .select('id')
        .ilike('name', b.roleName)
        .maybeSingle();

      const { data: membership, error: mErr } = await supabase
        .from('school_memberships')
        .upsert(
          {
            user_id: userRow.id,
            school_id: req.activeSchoolId!,
            role_id: roleRow?.id ?? null,
            role_name: b.roleName,
            designation: b.designation || b.roleName,
            permissions: b.permissions,
            assigned_classes: b.assignedClasses,
            linked_student_ids: b.linkedStudentIds,
            status: 'Active',
          },
          { onConflict: 'user_id,school_id' }
        )
        .select('*')
        .single();

      if (mErr || !membership) throw sanitizePostgrestError(mErr);

      const { data: schoolRow } = await supabase
        .from('schools')
        .select('name')
        .eq('id', req.activeSchoolId!)
        .maybeSingle();

      const mailResult = await emailService.sendRoleInvitationEmail({
        to: emailNormalized,
        fullName: userRow.full_name,
        roleName: b.roleName,
        schoolName: schoolRow?.name || 'DevNixEdu School',
        invitedBy: req.user!.fullName,
        temporaryPassword: tempPassword,
        req,
      });

      await recordAuditLog({
        schoolId: req.activeSchoolId!,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Memberships',
        action: `Provisioned ${b.roleName} membership for ${emailNormalized}`,
        targetEntity: 'school_membership',
        targetId: membership.id,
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
        },
        mailResult.delivered
          ? 'School member provisioned and login credentials emailed via Gmail.'
          : 'School member provisioned.',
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
  requirePermission('staff-access'),
  validateBody(updateMembershipSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const b = req.body;
      if (b.roleName && FORBIDDEN_HTTP_ROLES.has(b.roleName)) {
        throw new AppError(
          403,
          'FORBIDDEN_ROLE_ESCALATION',
          'Platform Super Admin roles cannot be assigned via HTTP endpoints.'
        );
      }

      const updates: Record<string, unknown> = {};
      if (b.roleName !== undefined) updates.role_name = b.roleName;
      if (b.designation !== undefined) updates.designation = b.designation;
      if (b.permissions !== undefined) updates.permissions = b.permissions;
      if (b.assignedClasses !== undefined) updates.assigned_classes = b.assignedClasses;
      if (b.linkedStudentIds !== undefined) updates.linked_student_ids = b.linkedStudentIds;
      if (b.status !== undefined) updates.status = b.status;

      const { data, error } = await supabase
        .from('school_memberships')
        .update(updates)
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .select('*')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) throw new AppError(404, 'MEMBERSHIP_NOT_FOUND', 'Membership not found in this school.');

      let emailDelivered = false;
      let emailSkipped = false;
      let emailError: string | undefined;

      if (data.user_id && (b.password || b.sendCredentialsEmail)) {
        const { data: targetUser } = await supabase
          .from('users')
          .select('id, email, full_name')
          .eq('id', data.user_id)
          .maybeSingle();

        if (targetUser && !isAllowedSuperAdminEmail(String(targetUser.email))) {
          if (b.password) {
            const passwordHash = await hashPassword(b.password);
            await supabase
              .from('users')
              .update({
                password_hash: passwordHash,
                is_email_verified: true,
                is_active: true,
                status: 'Active',
                failed_login_attempts: 0,
                locked_until: null,
              })
              .eq('id', targetUser.id);
          }

          if (b.sendCredentialsEmail !== false) {
            const { data: schoolRow } = await supabase
              .from('schools')
              .select('name')
              .eq('id', req.activeSchoolId!)
              .maybeSingle();

            const mailResult = await emailService.sendRoleInvitationEmail({
              to: String(targetUser.email),
              fullName: String(targetUser.full_name || 'Member'),
              roleName: String(data.role_name || 'Member'),
              schoolName: schoolRow?.name || 'DevNixEdu School',
              invitedBy: req.user!.fullName,
              temporaryPassword: b.password,
              req,
            });
            emailDelivered = Boolean(mailResult.delivered);
            emailSkipped = Boolean(mailResult.skipped);
            emailError = mailResult.error;
          }
        }
      }

      await recordAuditLog({
        schoolId: req.activeSchoolId!,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Memberships',
        action: `Updated membership ${data.id}`,
        targetEntity: 'school_membership',
        targetId: data.id,
        req,
      });

      sendSuccess(
        res,
        {
          ...mapMembershipRow(data),
          emailDelivered,
          emailSkipped,
          emailError,
          temporaryPassword: b.password,
        },
        emailDelivered
          ? 'Membership updated and credentials emailed via Gmail.'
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
  requirePermission('staff-access'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('school_memberships')
        .delete()
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .select('id')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) throw new AppError(404, 'MEMBERSHIP_NOT_FOUND', 'Membership not found in this school.');

      sendSuccess(res, { deleted: true, id: data.id }, 'Membership removed.');
    } catch (err) {
      next(err);
    }
  }
);
