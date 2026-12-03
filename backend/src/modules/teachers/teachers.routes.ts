import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  authenticate,
  isAllowedSuperAdminEmail,
  requirePermission,
  requireTenantContext,
} from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { recordAuditLog } from '../../services/audit.service.ts';
import { emailService } from '../../services/email.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { hashPassword } from '../../utils/crypto.ts';
import {
  AppError,
  parsePagination,
  sanitizePostgrestError,
  sendPaginated,
  sendSuccess,
} from '../../utils/errors.ts';

const createTeacherSchema = z.object({
  employeeId: z.string().min(1).max(60),
  name: z.string().min(2).max(140),
  cnic: z.string().max(40).optional(),
  gender: z.enum(['Male', 'Female']).optional(),
  subject: z.string().min(2).max(100),
  assignedClasses: z.string().default(''),
  qualification: z.string().max(160).default(''),
  joiningDate: z.string().optional(),
  phone: z.string().min(4).max(40),
  email: z.string().email().max(180),
  address: z.string().max(300).optional(),
  photoPath: z.string().optional(),
  photoUrl: z.string().optional(),
  salaryPKR: z.number().int().min(0).default(0),
  status: z.enum(['Active', 'On Leave']).default('Active'),
  createLoginAccount: z.boolean().optional().default(false),
  portalPassword: z.string().min(8).max(128).optional(),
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
  requirePermission('teachers'),
  validateBody(createTeacherSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const supabase = getSupabaseClient();
      const emailNormalized = b.email.trim().toLowerCase();

      let linkedUserId: string | null = null;
      let portalAccountProvisioned = false;

      if (b.createLoginAccount) {
        if (!b.portalPassword || b.portalPassword.length < 8) {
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

        const passwordHash = await hashPassword(b.portalPassword);
        const { data: existingUser } = await supabase
          .from('users')
          .select('id, email, full_name')
          .ilike('email', emailNormalized)
          .maybeSingle();

        if (existingUser) {
          await supabase
            .from('users')
            .update({
              full_name: b.name.trim(),
              phone: b.phone.trim(),
              password_hash: passwordHash,
              is_email_verified: true,
              is_active: true,
              status: 'Active',
              failed_login_attempts: 0,
              locked_until: null,
            })
            .eq('id', existingUser.id);
          linkedUserId = String(existingUser.id);
        } else {
          const { data: createdUser, error: uErr } = await supabase
            .from('users')
            .insert({
              full_name: b.name.trim(),
              email: emailNormalized,
              password_hash: passwordHash,
              phone: b.phone.trim(),
              designation: `${b.subject} Teacher`,
              is_email_verified: true,
              is_active: true,
              status: 'Active',
            })
            .select('id')
            .single();
          if (uErr || !createdUser) throw sanitizePostgrestError(uErr);
          linkedUserId = String(createdUser.id);
        }

        const assignedClassList = String(b.assignedClasses || '')
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean);

        const { data: teacherRole } = await supabase
          .from('roles')
          .select('id')
          .ilike('name', 'Teacher')
          .maybeSingle();

        const { error: memErr } = await supabase.from('school_memberships').upsert(
          {
            user_id: linkedUserId,
            school_id: req.activeSchoolId!,
            role_id: teacherRole?.id ?? null,
            role_name: 'Teacher',
            designation: `${b.subject} Teacher`,
            permissions: ['students', 'attendance', 'exams', 'timetable', 'announcements', 'reports'],
            assigned_classes: assignedClassList,
            linked_student_ids: [],
            status: 'Active',
          },
          { onConflict: 'user_id,school_id' }
        );
        if (memErr) throw sanitizePostgrestError(memErr);
        portalAccountProvisioned = true;
      }

      const { data, error } = await supabase
        .from('teachers')
        .insert({
          school_id: req.activeSchoolId!,
          user_id: linkedUserId,
          employee_id: b.employeeId,
          name: b.name,
          cnic: b.cnic || null,
          gender: b.gender || null,
          subject: b.subject,
          assigned_classes: b.assignedClasses,
          qualification: b.qualification,
          joining_date: b.joiningDate || new Date().toISOString().slice(0, 10),
          phone: b.phone,
          email: emailNormalized,
          address: b.address || '',
          photo_path: b.photoPath || null,
          photo_url: b.photoUrl || null,
          salary_pkr: b.salaryPKR,
          status: b.status,
        })
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);

      let emailDelivered = false;
      if (portalAccountProvisioned) {
        const { data: schoolRow } = await supabase
          .from('schools')
          .select('name')
          .eq('id', req.activeSchoolId!)
          .maybeSingle();

        const mailResult = await emailService.sendRoleInvitationEmail({
          to: emailNormalized,
          fullName: b.name.trim(),
          roleName: 'Teacher',
          schoolName: schoolRow?.name || 'DevNixEdu School',
          invitedBy: req.user!.fullName,
          temporaryPassword: b.portalPassword,
          req,
        });
        emailDelivered = Boolean(mailResult.delivered);
      }

      await recordAuditLog({
        schoolId: req.activeSchoolId!,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Teachers',
        action: portalAccountProvisioned
          ? `Added teacher ${data.name} (${data.subject}) with direct portal login (${emailNormalized})`
          : `Added teacher ${data.name} (${data.subject})`,
        targetEntity: 'teacher',
        targetId: data.id,
        req,
      });

      sendSuccess(
        res,
        { ...data, portalAccountProvisioned, emailDelivered },
        portalAccountProvisioned
          ? emailDelivered
            ? 'Teacher added, portal login created, and credentials emailed via Gmail.'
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
  requirePermission('teachers'),
  validateBody(updateTeacherSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const updates: Record<string, unknown> = {};
      if (b.name !== undefined) updates.name = b.name;
      if (b.cnic !== undefined) updates.cnic = b.cnic;
      if (b.gender !== undefined) updates.gender = b.gender;
      if (b.subject !== undefined) updates.subject = b.subject;
      if (b.assignedClasses !== undefined) updates.assigned_classes = b.assignedClasses;
      if (b.qualification !== undefined) updates.qualification = b.qualification;
      if (b.phone !== undefined) updates.phone = b.phone;
      if (b.email !== undefined) updates.email = b.email.toLowerCase();
      if (b.address !== undefined) updates.address = b.address;
      if (b.photoPath !== undefined) updates.photo_path = b.photoPath;
      if (b.photoUrl !== undefined) updates.photo_url = b.photoUrl;
      if (b.salaryPKR !== undefined) updates.salary_pkr = b.salaryPKR;
      if (b.status !== undefined) updates.status = b.status;

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('teachers')
        .update(updates)
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .select('*')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) throw new AppError(404, 'TEACHER_NOT_FOUND', 'Teacher not found in your school.');

      // Keep linked teacher membership assigned_classes & portal credentials synced
      const teacherEmail = String(data.email || '').trim().toLowerCase();
      const assignedClassList = String(data.assigned_classes || '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);

      let targetUserId: string | null = data.user_id ? String(data.user_id) : null;
      if (!targetUserId && teacherEmail) {
        const { data: userByEmail } = await supabase
          .from('users')
          .select('id')
          .ilike('email', teacherEmail)
          .maybeSingle();
        if (userByEmail) targetUserId = String(userByEmail.id);
      }

      if (targetUserId && !isAllowedSuperAdminEmail(teacherEmail)) {
        if (b.portalPassword && b.portalPassword.length >= 8) {
          const passwordHash = await hashPassword(b.portalPassword);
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
            .eq('id', targetUserId);
        }

        const { data: existingMem } = await supabase
          .from('school_memberships')
          .select('id')
          .eq('user_id', targetUserId)
          .eq('school_id', req.activeSchoolId!)
          .maybeSingle();

        if (existingMem) {
          await supabase
            .from('school_memberships')
            .update({
              assigned_classes: assignedClassList,
              designation: `${data.subject} Teacher`,
              status: data.status === 'Active' ? 'Active' : 'Active',
            })
            .eq('id', existingMem.id);
        } else if (b.createLoginAccount && b.portalPassword && b.portalPassword.length >= 8) {
          const { data: teacherRole } = await supabase
            .from('roles')
            .select('id')
            .ilike('name', 'Teacher')
            .maybeSingle();

          await supabase.from('school_memberships').upsert(
            {
              user_id: targetUserId,
              school_id: req.activeSchoolId!,
              role_id: teacherRole?.id ?? null,
              role_name: 'Teacher',
              designation: `${data.subject} Teacher`,
              permissions: ['students', 'attendance', 'exams', 'timetable', 'announcements', 'reports'],
              assigned_classes: assignedClassList,
              linked_student_ids: [],
              status: 'Active',
            },
            { onConflict: 'user_id,school_id' }
          );
        }

        if (b.portalPassword && teacherEmail) {
          const { data: schoolRow } = await supabase
            .from('schools')
            .select('name')
            .eq('id', req.activeSchoolId!)
            .maybeSingle();
          await emailService.sendRoleInvitationEmail({
            to: teacherEmail,
            fullName: String(data.name),
            roleName: 'Teacher',
            schoolName: schoolRow?.name || 'DevNixEdu School',
            invitedBy: req.user!.fullName,
            temporaryPassword: b.portalPassword,
            req,
          });
        }
      }

      await recordAuditLog({
        schoolId: req.activeSchoolId!,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Teachers',
        action: `Updated teacher ${data.name}`,
        targetEntity: 'teacher',
        targetId: data.id,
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
  requirePermission('teachers'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('teachers')
        .delete()
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .select('id, name')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) throw new AppError(404, 'TEACHER_NOT_FOUND', 'Teacher not found in your school.');

      sendSuccess(res, { deleted: true, id: data.id }, 'Teacher deleted.');
    } catch (err) {
      next(err);
    }
  }
);
