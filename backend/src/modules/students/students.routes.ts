import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  assertTeacherClassScope,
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

const createStudentSchema = z.object({
  admissionNo: z.string().min(1).max(60),
  registrationNo: z.string().max(60).optional(),
  name: z.string().min(2).max(140),
  gender: z.enum(['Male', 'Female']).optional(),
  dob: z.string().optional(),
  className: z.string().min(1).max(60),
  section: z.string().min(1).max(20).default('A'),
  academicSession: z.string().max(40).default('2026–2027'),
  guardianName: z.string().min(2).max(140),
  guardianRelation: z.string().max(40).optional(),
  guardianEmail: z.string().email().optional().or(z.literal('')),
  phone: z.string().min(4).max(40),
  emergencyPhone: z.string().max(40).optional(),
  address: z.string().max(300).optional(),
  photoPath: z.string().optional(),
  photoUrl: z.string().optional(),
  previousSchool: z.string().max(160).optional(),
  feeStatus: z.enum(['Paid', 'Pending', 'Partial', 'Free']).default('Pending'),
  attendanceRate: z.number().min(0).max(100).default(100),
  admissionDate: z.string().optional(),
  status: z
    .enum(['Active', 'Pending Approval', 'Withdrawn', 'Inactive', 'Transferred', 'Graduated'])
    .default('Active'),
  feeAmountPKR: z.number().int().min(0).optional(),
  feeDiscountPKR: z.number().int().min(0).default(0),
  feeMonth: z.string().max(40).optional(),
  paymentMethod: z.enum(['Cash', 'Bank Transfer', 'Online']).default('Cash'),
  portalPassword: z.string().min(8).max(128).optional(),
  sendCredentialsEmail: z.boolean().optional().default(true),
});

const updateStudentSchema = createStudentSchema.partial();

const promoteSchema = z.object({
  fromClass: z.string().min(1),
  toClass: z.string().min(1),
  newSession: z.string().min(1),
});

const bulkImportSchema = z.object({
  students: z.array(createStudentSchema).min(1).max(500),
});

function toDbStudent(schoolId: string, b: z.infer<typeof createStudentSchema>) {
  return {
    school_id: schoolId,
    admission_no: b.admissionNo,
    registration_no: b.registrationNo || null,
    name: b.name,
    gender: b.gender || null,
    dob: b.dob || null,
    class_name: b.className,
    section: b.section,
    academic_session: b.academicSession,
    guardian_name: b.guardianName,
    guardian_relation: b.guardianRelation || 'Father',
    guardian_email: b.guardianEmail ? b.guardianEmail.trim().toLowerCase() : null,
    phone: b.phone,
    emergency_phone: b.emergencyPhone || null,
    address: b.address || '',
    photo_path: b.photoPath || null,
    photo_url: b.photoUrl || null,
    previous_school: b.previousSchool || null,
    fee_status: b.feeStatus,
    attendance_rate: b.attendanceRate,
    admission_date: b.admissionDate || new Date().toISOString().slice(0, 10),
    status: b.status,
  };
}

async function syncGuardianAndFamilyPortal(params: {
  schoolId: string;
  studentId: string;
  guardianName: string;
  guardianEmail?: string | null;
  guardianRelation?: string;
  phone?: string;
  address?: string;
  portalPassword?: string;
  sendCredentialsEmail?: boolean;
  invitedByName: string;
  req: AuthRequest;
}): Promise<{
  linkedStudentIds: string[];
  portalAccountProvisioned: boolean;
  emailDelivered: boolean;
}> {
  const emailNormalized = (params.guardianEmail || '').trim().toLowerCase();
  if (!emailNormalized || isAllowedSuperAdminEmail(emailNormalized)) {
    return { linkedStudentIds: [params.studentId], portalAccountProvisioned: false, emailDelivered: false };
  }

  const supabase = getSupabaseClient();
  const { data: siblingRows } = await supabase
    .from('students')
    .select('id')
    .eq('school_id', params.schoolId)
    .ilike('guardian_email', emailNormalized);

  const mergedIds = Array.from(
    new Set([params.studentId, ...((siblingRows || []).map((r) => String(r.id)))])
  );

  // Upsert parent record
  const { data: existingParent } = await supabase
    .from('parents')
    .select('id, user_id, linked_student_ids')
    .eq('school_id', params.schoolId)
    .ilike('email', emailNormalized)
    .maybeSingle();

  const fullMergedIds = Array.from(
    new Set([...(existingParent?.linked_student_ids || []).map(String), ...mergedIds])
  );

  let linkedUserId: string | null = existingParent?.user_id ? String(existingParent.user_id) : null;
  let portalAccountProvisioned = false;
  let emailDelivered = false;

  const { data: existingUser } = await supabase
    .from('users')
    .select('id, email, full_name')
    .ilike('email', emailNormalized)
    .maybeSingle();

  if (existingUser) {
    linkedUserId = String(existingUser.id);
    if (params.portalPassword && params.portalPassword.length >= 8) {
      const passwordHash = await hashPassword(params.portalPassword);
      await supabase
        .from('users')
        .update({
          full_name: params.guardianName.trim(),
          phone: params.phone || '',
          password_hash: passwordHash,
          is_email_verified: true,
          is_active: true,
          status: 'Active',
          failed_login_attempts: 0,
          locked_until: null,
        })
        .eq('id', linkedUserId);
    }
  } else if (params.portalPassword && params.portalPassword.length >= 8) {
    const passwordHash = await hashPassword(params.portalPassword);
    const { data: createdUser, error: uErr } = await supabase
      .from('users')
      .insert({
        full_name: params.guardianName.trim(),
        email: emailNormalized,
        password_hash: passwordHash,
        phone: params.phone || '',
        designation: 'Parent / Family Portal',
        is_email_verified: true,
        is_active: true,
        status: 'Active',
      })
      .select('id')
      .single();
    if (!uErr && createdUser) {
      linkedUserId = String(createdUser.id);
    }
  }

  if (linkedUserId) {
    const { data: existingMem } = await supabase
      .from('school_memberships')
      .select('id, role_name, linked_student_ids')
      .eq('user_id', linkedUserId)
      .eq('school_id', params.schoolId)
      .maybeSingle();

    const combinedStudentIds = Array.from(
      new Set([...(existingMem?.linked_student_ids || []).map(String), ...fullMergedIds])
    );

    if (existingMem) {
      await supabase
        .from('school_memberships')
        .update({ linked_student_ids: combinedStudentIds, status: 'Active' })
        .eq('id', existingMem.id);
      portalAccountProvisioned = Boolean(params.portalPassword);
    } else if (params.portalPassword && params.portalPassword.length >= 8) {
      const { data: parentRole } = await supabase
        .from('roles')
        .select('id')
        .ilike('name', 'Parent')
        .maybeSingle();

      await supabase.from('school_memberships').upsert(
        {
          user_id: linkedUserId,
          school_id: params.schoolId,
          role_id: parentRole?.id ?? null,
          role_name: 'Parent',
          designation: 'Parent / Guardian',
          permissions: ['students', 'attendance', 'exams', 'timetable', 'fees', 'announcements', 'documents', 'reports'],
          assigned_classes: [],
          linked_student_ids: combinedStudentIds,
          status: 'Active',
        },
        { onConflict: 'user_id,school_id' }
      );
      portalAccountProvisioned = true;
    }

    if (params.portalPassword && params.sendCredentialsEmail !== false) {
      const { data: schoolRow } = await supabase
        .from('schools')
        .select('name')
        .eq('id', params.schoolId)
        .maybeSingle();

      const mailRes = await emailService.sendRoleInvitationEmail({
        to: emailNormalized,
        fullName: params.guardianName.trim(),
        roleName: 'Parent',
        schoolName: schoolRow?.name || 'DevNixEdu School',
        invitedBy: params.invitedByName,
        temporaryPassword: params.portalPassword,
        req: params.req,
      });
      emailDelivered = Boolean(mailRes.delivered);
    }
  }

  await supabase.from('parents').upsert(
    {
      school_id: params.schoolId,
      user_id: linkedUserId,
      full_name: params.guardianName.trim(),
      email: emailNormalized,
      phone: params.phone || '',
      relation: params.guardianRelation || 'Father',
      address: params.address || '',
      linked_student_ids: fullMergedIds,
    },
    { onConflict: 'school_id,email' }
  );

  return { linkedStudentIds: fullMergedIds, portalAccountProvisioned, emailDelivered };
}

export const studentsRouter = Router();
studentsRouter.use(authenticate, requireTenantContext);

studentsRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const pg = parsePagination(req, ['created_at', 'name', 'admission_no', 'class_name']);
    const supabase = getSupabaseClient();
    const schoolId = req.activeSchoolId!;
    const role = req.activeMembership?.roleName;

    let query = supabase
      .from('students')
      .select('*', { count: 'exact' })
      .eq('school_id', schoolId)
      .order(pg.sortBy, { ascending: pg.sortOrder === 'asc' })
      .range(pg.offset, pg.offset + pg.limit - 1);

    // Enforce teacher class-level scoping
    if (!req.isSuperAdmin && role === 'Teacher') {
      const assigned = req.activeMembership?.assignedClasses || [];
      if (assigned.length === 0) return sendPaginated(res, [], 0, pg);
      query = query.in('class_name', assigned);
    }

    // Enforce parent/student personal scoping
    if (!req.isSuperAdmin && (role === 'Parent' || role === 'Student')) {
      const linked = req.activeMembership?.linkedStudentIds || [];
      if (linked.length === 0) return sendPaginated(res, [], 0, pg);
      query = query.in('id', linked);
    }

    if (typeof req.query.className === 'string' && req.query.className.trim()) {
      query = query.eq('class_name', req.query.className.trim());
    }
    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      query = query.eq('status', req.query.status.trim());
    }
    if (pg.search) {
      query = query.or(
        `name.ilike.%${pg.search}%,admission_no.ilike.%${pg.search}%,guardian_name.ilike.%${pg.search}%`
      );
    }

    const { data, count, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendPaginated(res, data || [], count || 0, pg);
  } catch (err) {
    next(err);
  }
});

studentsRouter.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.activeSchoolId!)
      .maybeSingle();

    if (error) throw sanitizePostgrestError(error);
    if (!data) throw new AppError(404, 'STUDENT_NOT_FOUND', 'Student record not found in your school.');

    assertTeacherClassScope(req, data.class_name);
    if (
      !req.isSuperAdmin &&
      (req.activeMembership?.roleName === 'Parent' || req.activeMembership?.roleName === 'Student')
    ) {
      if (!(req.activeMembership?.linkedStudentIds || []).includes(data.id)) {
        throw new AppError(403, 'FORBIDDEN', 'You can only view your linked student profile.');
      }
    }

    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
});

studentsRouter.post(
  '/',
  requirePermission('students'),
  validateBody(createStudentSchema),
  async (req: AuthRequest, res, next) => {
    try {
      assertTeacherClassScope(req, req.body.className);
      const b = req.body;
      const supabase = getSupabaseClient();
      const dbStudent = toDbStudent(req.activeSchoolId!, b);

      let { data, error } = await supabase
        .from('students')
        .insert(dbStudent)
        .select('*')
        .single();

      // Defensive fallback if DB migration 007 CHECK constraints haven't been executed yet
      if (error?.code === '23514' && (dbStudent.fee_status === 'Free' || dbStudent.status === 'Transferred' || dbStudent.status === 'Graduated')) {
        const safePayload = {
          ...dbStudent,
          fee_status: dbStudent.fee_status === 'Free' ? 'Paid' : dbStudent.fee_status,
          status: ['Transferred', 'Graduated'].includes(dbStudent.status) ? 'Withdrawn' : dbStudent.status,
        };
        const retry = await supabase.from('students').insert(safePayload).select('*').single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) throw sanitizePostgrestError(error);

      // Resolve class fee structure automatically & create initial fee record
      let resolvedTotalFee = typeof b.feeAmountPKR === 'number' ? b.feeAmountPKR : 0;
      if (typeof b.feeAmountPKR !== 'number') {
        const { data: fsRows } = await supabase
          .from('fee_structures')
          .select('fee_type, amount_pkr')
          .eq('school_id', req.activeSchoolId!)
          .eq('class_name', b.className);
        if (fsRows && fsRows.length > 0) {
          const tuition = fsRows.find((r) => r.fee_type === 'Monthly Tuition');
          resolvedTotalFee = tuition ? Number(tuition.amount_pkr || 0) : Number(fsRows[0].amount_pkr || 0);
        }
      }

      const today = new Date().toISOString().slice(0, 10);
      const monthLabel =
        b.feeMonth ||
        new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const receiptNo = `RCP-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
      const isFree = b.feeStatus === 'Free';
      const discount = isFree ? resolvedTotalFee : Math.min(resolvedTotalFee, b.feeDiscountPKR || 0);
      const netFee = Math.max(0, resolvedTotalFee - discount);
      const paidAmount = isFree ? 0 : b.feeStatus === 'Paid' ? netFee : 0;
      const dueAmount = isFree ? 0 : b.feeStatus === 'Paid' ? 0 : netFee;
      const feeRecordStatus = isFree ? 'Free' : b.feeStatus;

      let { data: createdFee, error: feeErr } = await supabase
        .from('fee_records')
        .insert({
          school_id: req.activeSchoolId!,
          receipt_no: receiptNo,
          student_id: data.id,
          student_name: data.name,
          class_name: data.class_name,
          month: monthLabel,
          total_fee: resolvedTotalFee,
          discount_pkr: discount,
          late_fine_pkr: 0,
          paid_amount: paidAmount,
          due_amount: dueAmount,
          payment_method: b.paymentMethod || 'Cash',
          status: feeRecordStatus,
          payment_date: today,
        })
        .select('*')
        .maybeSingle();

      if (feeErr?.code === '23514' && feeRecordStatus === 'Free') {
        const retryFee = await supabase
          .from('fee_records')
          .insert({
            school_id: req.activeSchoolId!,
            receipt_no: receiptNo,
            student_id: data.id,
            student_name: data.name,
            class_name: data.class_name,
            month: monthLabel,
            total_fee: resolvedTotalFee,
            discount_pkr: discount,
            late_fine_pkr: 0,
            paid_amount: 0,
            due_amount: 0,
            payment_method: b.paymentMethod || 'Cash',
            status: 'Paid',
            payment_date: today,
          })
          .select('*')
          .maybeSingle();
        createdFee = retryFee.data;
      }

      // Sync Paid tuition immediately into Fee Income ledger
      let createdIncome: Record<string, unknown> | null = null;
      if (paidAmount > 0) {
        const { data: incRow } = await supabase
          .from('incomes')
          .insert({
            school_id: req.activeSchoolId!,
            receipt_no: receiptNo,
            title: `${b.className} Tuition Fee — ${data.name} (${monthLabel})`,
            category: 'Fee Income',
            amount_pkr: paidAmount,
            date: today,
            received_from: `${data.name} (${b.guardianName})`,
            payment_method: b.paymentMethod || 'Cash',
          })
          .select('*')
          .maybeSingle();
        createdIncome = incRow || null;
      }

      // Sync sibling family linking & shared Parent/Student login credentials
      const familySync = await syncGuardianAndFamilyPortal({
        schoolId: req.activeSchoolId!,
        studentId: data.id,
        guardianName: b.guardianName,
        guardianEmail: b.guardianEmail,
        guardianRelation: b.guardianRelation,
        phone: b.phone,
        address: b.address,
        portalPassword: b.portalPassword,
        sendCredentialsEmail: b.sendCredentialsEmail,
        invitedByName: req.user!.fullName,
        req,
      });

      await recordAuditLog({
        schoolId: req.activeSchoolId!,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Students',
        action: `Enrolled student ${data.name} (${data.admission_no}) · Fee: ${feeRecordStatus}`,
        targetEntity: 'student',
        targetId: data.id,
        req,
      });

      sendSuccess(
        res,
        {
          ...data,
          createdFee,
          createdIncome,
          portalAccountProvisioned: familySync.portalAccountProvisioned,
          emailDelivered: familySync.emailDelivered,
        },
        familySync.emailDelivered
          ? 'Student enrolled, class fee synced, and family login credentials sent via Gmail.'
          : 'Student enrolled and class fee record synced successfully.',
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

studentsRouter.post(
  '/bulk-import',
  requirePermission('students'),
  validateBody(bulkImportSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const rows = req.body.students.map((s: z.infer<typeof createStudentSchema>) =>
        toDbStudent(req.activeSchoolId!, s)
      );
      const { data, error } = await supabase.from('students').insert(rows).select('*');
      if (error) throw sanitizePostgrestError(error);

      await recordAuditLog({
        schoolId: req.activeSchoolId!,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Students',
        action: `Bulk imported ${(data || []).length} students`,
        targetEntity: 'student',
        req,
      });

      sendSuccess(res, { importedCount: (data || []).length, students: data || [] }, 'Students imported.', 201);
    } catch (err) {
      next(err);
    }
  }
);

studentsRouter.post(
  '/promote',
  requirePermission('academics', 'students'),
  validateBody(promoteSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('students')
        .update({
          class_name: req.body.toClass,
          academic_session: req.body.newSession,
        })
        .eq('school_id', req.activeSchoolId!)
        .eq('class_name', req.body.fromClass)
        .eq('status', 'Active')
        .select('id');

      if (error) throw sanitizePostgrestError(error);

      await recordAuditLog({
        schoolId: req.activeSchoolId!,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Academics',
        action: `Promoted ${(data || []).length} students from ${req.body.fromClass} to ${req.body.toClass}`,
        req,
      });

      sendSuccess(res, { promotedCount: (data || []).length }, 'Students promoted successfully.');
    } catch (err) {
      next(err);
    }
  }
);

studentsRouter.patch(
  '/:id',
  requirePermission('students'),
  validateBody(updateStudentSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data: existing, error: findErr } = await supabase
        .from('students')
        .select('id, class_name, guardian_name, guardian_email, guardian_relation, phone, address')
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .maybeSingle();

      if (findErr) throw sanitizePostgrestError(findErr);
      if (!existing) throw new AppError(404, 'STUDENT_NOT_FOUND', 'Student not found in your school.');
      assertTeacherClassScope(req, existing.class_name);

      const b = req.body;
      const updates: Record<string, unknown> = {};
      if (b.name !== undefined) updates.name = b.name;
      if (b.gender !== undefined) updates.gender = b.gender;
      if (b.dob !== undefined) updates.dob = b.dob;
      if (b.className !== undefined) updates.class_name = b.className;
      if (b.section !== undefined) updates.section = b.section;
      if (b.academicSession !== undefined) updates.academic_session = b.academicSession;
      if (b.guardianName !== undefined) updates.guardian_name = b.guardianName;
      if (b.guardianRelation !== undefined) updates.guardian_relation = b.guardianRelation;
      if (b.guardianEmail !== undefined) {
        updates.guardian_email = b.guardianEmail ? b.guardianEmail.trim().toLowerCase() : null;
      }
      if (b.phone !== undefined) updates.phone = b.phone;
      if (b.emergencyPhone !== undefined) updates.emergency_phone = b.emergencyPhone;
      if (b.address !== undefined) updates.address = b.address;
      if (b.photoPath !== undefined) updates.photo_path = b.photoPath;
      if (b.photoUrl !== undefined) updates.photo_url = b.photoUrl;
      if (b.feeStatus !== undefined) updates.fee_status = b.feeStatus;
      if (b.attendanceRate !== undefined) updates.attendance_rate = b.attendanceRate;
      if (b.status !== undefined) updates.status = b.status;

      let { data, error } = await supabase
        .from('students')
        .update(updates)
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .select('*')
        .single();

      if (error?.code === '23514' && (updates.fee_status === 'Free' || updates.status === 'Transferred' || updates.status === 'Graduated')) {
        const safeUpdates = { ...updates };
        if (safeUpdates.fee_status === 'Free') safeUpdates.fee_status = 'Paid';
        if (['Transferred', 'Graduated'].includes(String(safeUpdates.status))) safeUpdates.status = 'Withdrawn';
        const retry = await supabase
          .from('students')
          .update(safeUpdates)
          .eq('id', req.params.id)
          .eq('school_id', req.activeSchoolId!)
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) throw sanitizePostgrestError(error);

      if (b.guardianEmail || b.portalPassword) {
        await syncGuardianAndFamilyPortal({
          schoolId: req.activeSchoolId!,
          studentId: data.id,
          guardianName: String(b.guardianName || existing.guardian_name || 'Guardian'),
          guardianEmail: String(b.guardianEmail || existing.guardian_email || ''),
          guardianRelation: String(b.guardianRelation || existing.guardian_relation || 'Father'),
          phone: String(b.phone || existing.phone || ''),
          address: String(b.address || existing.address || ''),
          portalPassword: b.portalPassword,
          sendCredentialsEmail: b.sendCredentialsEmail,
          invitedByName: req.user!.fullName,
          req,
        });
      }

      await recordAuditLog({
        schoolId: req.activeSchoolId!,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Students',
        action: `Updated student ${data.name}`,
        targetEntity: 'student',
        targetId: data.id,
        req,
      });

      sendSuccess(res, data, 'Student updated successfully.');
    } catch (err) {
      next(err);
    }
  }
);

studentsRouter.post(
  '/:id/approve',
  requirePermission('students'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('students')
        .update({ status: 'Active' })
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .select('*')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) throw new AppError(404, 'STUDENT_NOT_FOUND', 'Student not found.');
      sendSuccess(res, data, 'Student admission approved.');
    } catch (err) {
      next(err);
    }
  }
);

studentsRouter.delete(
  '/:id',
  requirePermission('students'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('students')
        .delete()
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .select('id, name')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) throw new AppError(404, 'STUDENT_NOT_FOUND', 'Student not found in your school.');

      await recordAuditLog({
        schoolId: req.activeSchoolId!,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Students',
        action: `Removed student ${data.name}`,
        targetEntity: 'student',
        targetId: data.id,
        req,
      });

      sendSuccess(res, { deleted: true, id: data.id }, 'Student deleted.');
    } catch (err) {
      next(err);
    }
  }
);
