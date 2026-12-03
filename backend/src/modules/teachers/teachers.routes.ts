import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  authenticate,
  isAllowedSuperAdminEmail,
  requireActiveWriteSubscription,
  requirePermission,
  requireTenantContext,
} from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { recordAuditLog } from '../../services/audit.service.ts';
import { emailService } from '../../services/email.service.ts';
import {
  findOrCreatePortalUser,
  upsertSchoolMembershipSafe,
} from '../../services/membership-helper.ts';
import { assertTeacherQuota } from '../../services/subscription.service.ts';
import { AuthRequest } from '../../types/express.ts';
import {
  AppError,
  parsePagination,
  sanitizePostgrestError,
  sendPaginated,
  sendSuccess,
} from '../../utils/errors.ts';

const createTeacherSchema = z.object({
  employeeId: z.string().trim().min(1).max(60),
  name: z.string().trim().min(2).max(140),
  cnic: z.string().trim().max(40).optional(),
  gender: z.enum(['Male', 'Female']).optional(),
  subject: z.string().trim().min(2).max(100),
  assignedClasses: z.string().trim().default(''),
  qualification: z.string().trim().max(160).default(''),
  joiningDate: z.string().optional(),
  phone: z.string().trim().min(4).max(40),
  email: z.string().trim().email().max(180),
  address: z.string().trim().max(300).optional(),
  photoPath: z.string().optional(),
  photoUrl: z.string().optional(),
  salaryPKR: z.number().int().min(0).default(0),
  status: z.enum(['Active', 'On Leave']).default('Active'),
  createLoginAccount: z.boolean().optional().default(false),
  portalPassword: z.string().min(8).max(128).optional().or(z.literal('')),
});

const updateTeacherSchema = createTeacherSchema.partial();

export const teachersRouter = Router();
teachersRouter.use(authenticate, requireTenantContext);

teachersRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const pg = parsePagination(req, ['created_at', 'name', 'employee_id', 'subject']);
    const supabase = getSupabaseClient();
    let query = supabase
      .from('teachers')
      .select('*', { count: 'exact' })
      .eq('school_id', req.activeSchoolId!)
      .order(pg.sortBy, { ascending: pg.sortOrder === 'asc' })
      .range(pg.offset, pg.offset + pg.limit - 1);

    if (pg.search) {
      query = query.or(
        `name.ilike.%${pg.search}%,subject.ilike.%${pg.search}%,employee_id.ilike.%${pg.search}%`
      );
    }

    const { data, count, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendPaginated(res, data || [], count || 0, pg);
  } catch (err) {
    next(err);
  }
});

teachersRouter.post(
  '/',
  requireActiveWriteSubscription,
  requirePermission('teachers'),
  validateBody(createTeacherSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body as z.infer<typeof createTeacherSchema>;
      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;
      const emailNormalized = b.email.trim().toLowerCase();
      const cleanPassword = (b.portalPassword || '').trim();

      // Check duplicate employee_id upfront
      const { data: existingEmp } = await supabase
        .from('teachers')
        .select('id')
        .eq('school_id', schoolId)
        .eq('employee_id', b.employeeId.trim())
        .maybeSingle();

      if (existingEmp) {
        throw new AppError(
          409,
          'DUPLICATE_EMPLOYEE_ID',
          `A teacher with Employee ID "${b.employeeId.trim()}" already exists in this school.`
        );
      }

      // Enforce school teacher quota based on subscription plan
      await assertTeacherQuota(schoolId, 1);

      let linkedUserId: string | null = null;
      let createdMembershipId: string | null = null;
      let portalAccountProvisioned = false;

      if (b.createLoginAccount) {
        if (cleanPassword.length < 8) {
          throw new AppError(
            400,
            'PASSWORD_REQUIRED',
            'Please set a portal password (at least 8 characters) to enable direct Teacher login.'
          );
        }
        if (isAllowedSuperAdminEmail(emailNormalized)) {
          throw new AppError(
            403,
            'FORBIDDEN_EMAIL',
            'This email address is reserved and cannot be provisioned as a teacher account.'
          );
        }

        const portalUser = await findOrCreatePortalUser(supabase, {
          email: emailNormalized,
          fullName: b.name.trim(),
          phone: b.phone.trim(),
          designation: `${b.subject} Teacher`,
          password: cleanPassword,
        });
        linkedUserId = portalUser.userId;

        const assignedClassList = String(b.assignedClasses || '')
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean);

        const { data: teacherRole } = await supabase
          .from('roles')
          .select('id')
          .ilike('name', 'Teacher')
          .maybeSingle();

        // Check if membership already existed so we know whether to compensate on insert failure
        const { data: preExistingMem } = await supabase
          .from('school_memberships')
          .select('id')
          .eq('user_id', linkedUserId)
          .eq('school_id', schoolId)
          .maybeSingle();

        const memRow = await upsertSchoolMembershipSafe(supabase, {
          user_id: linkedUserId,
          school_id: schoolId,
          role_id: teacherRole?.id ?? null,
          role_name: 'Teacher',
          designation: `${b.subject} Teacher`,
          permissions: ['students', 'attendance', 'exams', 'timetable', 'announcements', 'reports'],
          assigned_classes: assignedClassList,
          linked_student_ids: [],
          status: 'Active',
        });

        if (!preExistingMem && memRow?.id) {
          createdMembershipId = String(memRow.id);
        }
        portalAccountProvisioned = true;
      }

      const teacherInsertPayload: Record<string, unknown> = {
        school_id: schoolId,
        user_id: linkedUserId,
        employee_id: b.employeeId.trim(),
        name: b.name.trim(),
        cnic: b.cnic ? b.cnic.trim() : null,
        gender: b.gender || null,
        subject: b.subject.trim(),
        assigned_classes: b.assignedClasses,
        qualification: b.qualification,
        joining_date: b.joiningDate || new Date().toISOString().slice(0, 10),
        phone: b.phone.trim(),
        email: emailNormalized,
        address: b.address ? b.address.trim() : '',
        photo_path: b.photoPath || null,
        photo_url: b.photoUrl || null,
        salary_pkr: b.salaryPKR,
        status: b.status,
      };

      let { data, error } = await supabase
        .from('teachers')
        .insert(teacherInsertPayload)
        .select('*')
        .single();

      // Graceful fallback if migration 008 (teachers.user_id) has not yet been applied
      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        delete teacherInsertPayload.user_id;
        const retry = await supabase
          .from('teachers')
          .insert(teacherInsertPayload)
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) {
        // Compensating cleanup if membership was newly created in this request
        if (createdMembershipId) {
          await supabase.from('school_memberships').delete().eq('id', createdMembershipId);
        }
        throw sanitizePostgrestError(error);
      }

      let emailDelivered = false;
      if (portalAccountProvisioned) {
        const { data: schoolRow } = await supabase
          .from('schools')
          .select('name')
          .eq('id', schoolId)
          .maybeSingle();

        const mailResult = await emailService.sendRoleInvitationEmail({
          to: emailNormalized,
          fullName: b.name.trim(),
          roleName: 'Teacher',
          schoolName: schoolRow?.name || 'DevNixEdu School',
          invitedBy: req.user!.fullName,
          temporaryPassword: cleanPassword,
          req,
        });
        emailDelivered = Boolean(mailResult.delivered);
      }

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Teachers',
        action: portalAccountProvisioned
          ? `Added teacher ${data.name} (${data.subject}) with direct portal login (${emailNormalized})`
          : `Added teacher ${data.name} (${data.subject})`,
        targetEntity: 'teacher',
        targetId: data.id,
        newValue: {
          employeeId: data.employee_id,
          name: data.name,
          subject: data.subject,
          email: data.email,
          assignedClasses: data.assigned_classes,
          portalAccountProvisioned,
        },
        req,
      });

      sendSuccess(
        res,
        { ...data, portalAccountProvisioned, emailDelivered },
        portalAccountProvisioned
          ? emailDelivered
            ? 'Teacher added, portal login created, and credentials emailed.'
            : 'Teacher added and direct login account created.'
          : 'Teacher created successfully.',
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

teachersRouter.patch(
  '/:id',
  requireActiveWriteSubscription,
  requirePermission('teachers'),
  validateBody(updateTeacherSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;

      const { data: existing, error: findErr } = await supabase
        .from('teachers')
        .select('*')
        .eq('id', req.params.id)
        .eq('school_id', schoolId)
        .maybeSingle();

      if (findErr) throw sanitizePostgrestError(findErr);
      if (!existing) throw new AppError(404, 'TEACHER_NOT_FOUND', 'Teacher not found in your school.');

      const b = req.body as z.infer<typeof updateTeacherSchema>;
      const updates: Record<string, unknown> = {};
      if (b.employeeId !== undefined && b.employeeId.trim() !== '') {
        updates.employee_id = b.employeeId.trim();
      }
      if (b.name !== undefined) updates.name = b.name.trim();
      if (b.cnic !== undefined) updates.cnic = b.cnic ? b.cnic.trim() : null;
      if (b.gender !== undefined) updates.gender = b.gender;
      if (b.subject !== undefined) updates.subject = b.subject.trim();
      if (b.assignedClasses !== undefined) updates.assigned_classes = b.assignedClasses;
      if (b.qualification !== undefined) updates.qualification = b.qualification;
      if (b.joiningDate !== undefined && b.joiningDate.trim() !== '') {
        updates.joining_date = b.joiningDate.trim();
      }
      if (b.phone !== undefined) updates.phone = b.phone.trim();
      if (b.email !== undefined) updates.email = b.email.trim().toLowerCase();
      if (b.address !== undefined) updates.address = b.address.trim();
      if (b.photoPath !== undefined) updates.photo_path = b.photoPath || null;
      if (b.photoUrl !== undefined) updates.photo_url = b.photoUrl || null;
      if (b.salaryPKR !== undefined) updates.salary_pkr = b.salaryPKR;
      if (b.status !== undefined) updates.status = b.status;

      let data = existing;
      if (Object.keys(updates).length > 0) {
        const updRes = await supabase
          .from('teachers')
          .update(updates)
          .eq('id', req.params.id)
          .eq('school_id', schoolId)
          .select('*')
          .maybeSingle();

        if (updRes.error) throw sanitizePostgrestError(updRes.error);
        if (!updRes.data) {
          throw new AppError(404, 'TEACHER_NOT_FOUND', 'Teacher not found in your school.');
        }
        data = updRes.data;
      }

      // Keep linked teacher membership assigned_classes & portal credentials synced
      const teacherEmail = String(data.email || '').trim().toLowerCase();
      const cleanPassword = (b.portalPassword || '').trim();
      const assignedClassList = String(data.assigned_classes || '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);

      if (teacherEmail && !isAllowedSuperAdminEmail(teacherEmail)) {
        let targetUserId: string | null = data.user_id ? String(data.user_id) : null;
        if (!targetUserId) {
          const { data: userByEmail } = await supabase
            .from('users')
            .select('id')
            .ilike('email', teacherEmail)
            .maybeSingle();
          if (userByEmail) targetUserId = String(userByEmail.id);
        }

        if (!targetUserId && b.createLoginAccount && cleanPassword.length >= 8) {
          const portalUser = await findOrCreatePortalUser(supabase, {
            email: teacherEmail,
            fullName: String(data.name),
            phone: String(data.phone || ''),
            designation: `${data.subject} Teacher`,
            password: cleanPassword,
          });
          targetUserId = portalUser.userId;

          const linkRes = await supabase
            .from('teachers')
            .update({ user_id: targetUserId })
            .eq('id', data.id)
            .eq('school_id', schoolId);
          if (linkRes.error && linkRes.error.code !== '42703' && linkRes.error.code !== 'PGRST204') {
            throw sanitizePostgrestError(linkRes.error);
          }
        } else if (targetUserId && cleanPassword.length >= 8) {
          await findOrCreatePortalUser(supabase, {
            email: teacherEmail,
            fullName: String(data.name),
            phone: String(data.phone || ''),
            designation: `${data.subject} Teacher`,
            password: cleanPassword,
          });
        }

        if (targetUserId) {
          const { data: existingMem } = await supabase
            .from('school_memberships')
            .select('id, role_name')
            .eq('user_id', targetUserId)
            .eq('school_id', schoolId)
            .maybeSingle();

          if (existingMem) {
            await upsertSchoolMembershipSafe(supabase, {
              user_id: targetUserId,
              school_id: schoolId,
              role_name: String(existingMem.role_name || 'Teacher'),
              designation: `${data.subject} Teacher`,
              assigned_classes: assignedClassList,
              status: 'Active',
            });
          } else if (b.createLoginAccount && cleanPassword.length >= 8) {
            const { data: teacherRole } = await supabase
              .from('roles')
              .select('id')
              .ilike('name', 'Teacher')
              .maybeSingle();

            await upsertSchoolMembershipSafe(supabase, {
              user_id: targetUserId,
              school_id: schoolId,
              role_id: teacherRole?.id ?? null,
              role_name: 'Teacher',
              designation: `${data.subject} Teacher`,
              permissions: [
                'students',
                'attendance',
                'exams',
                'timetable',
                'announcements',
                'reports',
              ],
              assigned_classes: assignedClassList,
              linked_student_ids: [],
              status: 'Active',
            });
          }

          if (cleanPassword.length >= 8) {
            const { data: schoolRow } = await supabase
              .from('schools')
              .select('name')
              .eq('id', schoolId)
              .maybeSingle();
            await emailService.sendRoleInvitationEmail({
              to: teacherEmail,
              fullName: String(data.name),
              roleName: 'Teacher',
              schoolName: schoolRow?.name || 'DevNixEdu School',
              invitedBy: req.user!.fullName,
              temporaryPassword: cleanPassword,
              req,
            });
          }
        }
      }

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Teachers',
        action: `Updated teacher ${data.name}`,
        targetEntity: 'teacher',
        targetId: data.id,
        oldValue: {
          name: existing.name,
          subject: existing.subject,
          assignedClasses: existing.assigned_classes,
          email: existing.email,
          status: existing.status,
        },
        newValue: {
          name: data.name,
          subject: data.subject,
          assignedClasses: data.assigned_classes,
          email: data.email,
          status: data.status,
        },
        req,
      });

      sendSuccess(res, data, 'Teacher updated.');
    } catch (err) {
      next(err);
    }
  }
);

teachersRouter.delete(
  '/:id',
  requireActiveWriteSubscription,
  requirePermission('teachers'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;

      const { data: existing } = await supabase
        .from('teachers')
        .select('id, name, email, user_id')
        .eq('id', req.params.id)
        .eq('school_id', schoolId)
        .maybeSingle();

      if (!existing) throw new AppError(404, 'TEACHER_NOT_FOUND', 'Teacher not found in your school.');

      const { error } = await supabase
        .from('teachers')
        .delete()
        .eq('id', existing.id)
        .eq('school_id', schoolId);

      if (error) throw sanitizePostgrestError(error);

      // Immediately remove linked Teacher-only membership in this school so deleted teacher loses portal access
      let teacherUserId: string | null = existing.user_id ? String(existing.user_id) : null;
      if (!teacherUserId && existing.email) {
        const { data: uRow } = await supabase
          .from('users')
          .select('id')
          .ilike('email', String(existing.email).trim().toLowerCase())
          .maybeSingle();
        if (uRow) teacherUserId = String(uRow.id);
      }

      if (teacherUserId) {
        await supabase
          .from('school_memberships')
          .delete()
          .eq('school_id', schoolId)
          .eq('user_id', teacherUserId)
          .eq('role_name', 'Teacher');
      }

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Teachers',
        action: `Removed teacher ${existing.name}`,
        targetEntity: 'teacher',
        targetId: existing.id,
        oldValue: { id: existing.id, name: existing.name, email: existing.email },
        req,
      });

      sendSuccess(res, { deleted: true, id: existing.id }, 'Teacher deleted.');
    } catch (err) {
      next(err);
    }
  }
);
