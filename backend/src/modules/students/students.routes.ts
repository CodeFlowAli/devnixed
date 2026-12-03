import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  assertTeacherClassScope,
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
import { assertMonthlyStudentQuota } from '../../services/subscription.service.ts';
import { AuthRequest } from '../../types/express.ts';
import {
  AppError,
  parsePagination,
  sanitizePostgrestError,
  sendPaginated,
  sendSuccess,
} from '../../utils/errors.ts';

const createStudentSchema = z.object({
  admissionNo: z.string().trim().min(1).max(60),
  registrationNo: z.string().trim().max(60).optional(),
  name: z.string().trim().min(2).max(140),
  gender: z.enum(['Male', 'Female']).optional(),
  dob: z.string().trim().optional(),
  className: z.string().trim().min(1).max(60),
  section: z.string().trim().min(1).max(20).default('A'),
  academicSession: z.string().trim().max(40).default('2026–2027'),
  guardianName: z.string().trim().min(2).max(140),
  guardianRelation: z.string().trim().max(40).optional(),
  guardianEmail: z.string().trim().email().optional().or(z.literal('')),
  studentEmail: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().min(4).max(40),
  emergencyPhone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(300).optional(),
  photoPath: z.string().optional(),
  photoUrl: z.string().optional(),
  previousSchool: z.string().trim().max(160).optional(),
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
  // Guardian/Parent portal login credentials
  portalPassword: z.string().min(8).max(128).optional().or(z.literal('')),
  parentPortalPassword: z.string().min(8).max(128).optional().or(z.literal('')),
  // Dedicated Student portal login credentials
  createStudentLogin: z.boolean().optional().default(false),
  studentPortalPassword: z.string().min(8).max(128).optional().or(z.literal('')),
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
    admission_no: b.admissionNo.trim(),
    registration_no: b.registrationNo ? b.registrationNo.trim() : null,
    name: b.name.trim(),
    gender: b.gender || null,
    dob: b.dob ? b.dob.trim() : null,
    class_name: b.className.trim(),
    section: b.section.trim(),
    academic_session: b.academicSession.trim(),
    guardian_name: b.guardianName.trim(),
    guardian_relation: b.guardianRelation ? b.guardianRelation.trim() : 'Father',
    guardian_email: b.guardianEmail ? b.guardianEmail.trim().toLowerCase() : null,
    student_email: b.studentEmail ? b.studentEmail.trim().toLowerCase() : null,
    phone: b.phone.trim(),
    emergency_phone: b.emergencyPhone ? b.emergencyPhone.trim() : null,
    address: b.address ? b.address.trim() : '',
    photo_path: b.photoPath || null,
    photo_url: b.photoUrl || null,
    previous_school: b.previousSchool ? b.previousSchool.trim() : null,
    fee_status: b.feeStatus,
    attendance_rate: b.attendanceRate,
    admission_date: b.admissionDate || new Date().toISOString().slice(0, 10),
    status: b.status,
  };
}

async function syncStudentPortalAccount(params: {
  schoolId: string;
  studentId: string;
  studentName: string;
  studentEmail?: string | null;
  phone?: string;
  studentPortalPassword?: string;
  createStudentLogin?: boolean;
  sendCredentialsEmail?: boolean;
  invitedByName: string;
  req: AuthRequest;
}): Promise<{
  studentUserId: string | null;
  studentPortalProvisioned: boolean;
  studentEmailDelivered: boolean;
}> {
  const emailNormalized = (params.studentEmail || '').trim().toLowerCase();
  const cleanPassword = (params.studentPortalPassword || '').trim();

  if (!emailNormalized || (!cleanPassword && !params.createStudentLogin)) {
    return {
      studentUserId: null,
      studentPortalProvisioned: false,
      studentEmailDelivered: false,
    };
  }

  if (isAllowedSuperAdminEmail(emailNormalized)) {
    throw new AppError(
      403,
      'FORBIDDEN_EMAIL',
      'This email address is reserved and cannot be used for a student login.'
    );
  }

  const supabase = getSupabaseClient();
  const { data: existingUser } = await supabase
    .from('users')
    .select('id')
    .ilike('email', emailNormalized)
    .maybeSingle();

  if (!existingUser && cleanPassword.length < 8) {
    throw new AppError(
      400,
      'PASSWORD_REQUIRED',
      'Please provide a student portal password (at least 8 characters) to create a Student login.'
    );
  }

  const { userId } = await findOrCreatePortalUser(supabase, {
    email: emailNormalized,
    fullName: params.studentName.trim(),
    phone: params.phone || '',
    designation: 'Student',
    password: cleanPassword.length >= 8 ? cleanPassword : undefined,
  });

  const { data: studentRole } = await supabase
    .from('roles')
    .select('id')
    .ilike('name', 'Student')
    .maybeSingle();

  await upsertSchoolMembershipSafe(supabase, {
    user_id: userId,
    school_id: params.schoolId,
    role_id: studentRole?.id ?? null,
    role_name: 'Student',
    designation: 'Student',
    permissions: [
      'students',
      'attendance',
      'exams',
      'timetable',
      'fees',
      'announcements',
      'documents',
      'reports',
    ],
    assigned_classes: [],
    linked_student_ids: [params.studentId],
    status: 'Active',
  });

  // Link user_id & student_email back onto students record (gracefully skip if migration 008 pending)
  const linkUpd = await supabase
    .from('students')
    .update({ user_id: userId, student_email: emailNormalized })
    .eq('id', params.studentId)
    .eq('school_id', params.schoolId);
  if (linkUpd.error && linkUpd.error.code !== '42703' && linkUpd.error.code !== 'PGRST204') {
    throw sanitizePostgrestError(linkUpd.error);
  }

  let studentEmailDelivered = false;
  if (cleanPassword.length >= 8 && params.sendCredentialsEmail !== false) {
    const { data: schoolRow } = await supabase
      .from('schools')
      .select('name')
      .eq('id', params.schoolId)
      .maybeSingle();

    const mailRes = await emailService.sendRoleInvitationEmail({
      to: emailNormalized,
      fullName: params.studentName.trim(),
      roleName: 'Student',
      schoolName: schoolRow?.name || 'DevNixEdu School',
      invitedBy: params.invitedByName,
      temporaryPassword: cleanPassword,
      req: params.req,
    });
    studentEmailDelivered = Boolean(mailRes.delivered);
  }

  return {
    studentUserId: userId,
    studentPortalProvisioned: true,
    studentEmailDelivered,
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
  const cleanPassword = (params.portalPassword || '').trim();
  if (!emailNormalized || isAllowedSuperAdminEmail(emailNormalized)) {
    return {
      linkedStudentIds: [params.studentId],
      portalAccountProvisioned: false,
      emailDelivered: false,
    };
  }

  const supabase = getSupabaseClient();
  const { data: siblingRows } = await supabase
    .from('students')
    .select('id')
    .eq('school_id', params.schoolId)
    .ilike('guardian_email', emailNormalized);

  const mergedIds = Array.from(
    new Set([params.studentId, ...(siblingRows || []).map((r) => String(r.id))])
  );

  // Check existing parent record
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

  if (existingUser || cleanPassword.length >= 8) {
    const portalUser = await findOrCreatePortalUser(supabase, {
      email: emailNormalized,
      fullName: params.guardianName.trim(),
      phone: params.phone || '',
      designation: 'Parent / Family Portal',
      password: cleanPassword.length >= 8 ? cleanPassword : undefined,
    });
    linkedUserId = portalUser.userId;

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
      // Preserve existing role if this guardian is also a School Admin / Teacher, while linking their children
      await upsertSchoolMembershipSafe(supabase, {
        user_id: linkedUserId,
        school_id: params.schoolId,
        role_name: String(existingMem.role_name || 'Parent'),
        linked_student_ids: combinedStudentIds,
        status: 'Active',
      });
      portalAccountProvisioned = cleanPassword.length >= 8;
    } else if (cleanPassword.length >= 8) {
      const { data: parentRole } = await supabase
        .from('roles')
        .select('id')
        .ilike('name', 'Parent')
        .maybeSingle();

      await upsertSchoolMembershipSafe(supabase, {
        user_id: linkedUserId,
        school_id: params.schoolId,
        role_id: parentRole?.id ?? null,
        role_name: 'Parent',
        designation: 'Parent / Guardian',
        permissions: [
          'students',
          'attendance',
          'exams',
          'timetable',
          'fees',
          'announcements',
          'documents',
          'reports',
        ],
        assigned_classes: [],
        linked_student_ids: combinedStudentIds,
        status: 'Active',
      });
      portalAccountProvisioned = true;
    }

    if (cleanPassword.length >= 8 && params.sendCredentialsEmail !== false) {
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
        temporaryPassword: cleanPassword,
        req: params.req,
      });
      emailDelivered = Boolean(mailRes.delivered);
    }
  }

  let parentId: string | null = existingParent?.id ? String(existingParent.id) : null;
  if (existingParent) {
    const { data: updatedParent, error: pUpdErr } = await supabase
      .from('parents')
      .update({
        user_id: linkedUserId,
        full_name: params.guardianName.trim(),
        phone: params.phone || '',
        relation: params.guardianRelation || 'Father',
        address: params.address || '',
        linked_student_ids: fullMergedIds,
      })
      .eq('id', existingParent.id)
      .select('id')
      .single();
    if (pUpdErr) throw sanitizePostgrestError(pUpdErr);
    parentId = updatedParent?.id ? String(updatedParent.id) : parentId;
  } else {
    const { data: insertedParent, error: pInsErr } = await supabase
      .from('parents')
      .insert({
        school_id: params.schoolId,
        user_id: linkedUserId,
        full_name: params.guardianName.trim(),
        email: emailNormalized,
        phone: params.phone || '',
        relation: params.guardianRelation || 'Father',
        address: params.address || '',
        linked_student_ids: fullMergedIds,
      })
      .select('id')
      .single();
    if (pInsErr) throw sanitizePostgrestError(pInsErr);
    parentId = insertedParent?.id ? String(insertedParent.id) : null;
  }

  // Sync normalized student_parents junction table (gracefully ignore if migration 008 not applied yet)
  if (parentId) {
    const { error: spErr } = await supabase.from('student_parents').upsert(
      {
        school_id: params.schoolId,
        student_id: params.studentId,
        parent_id: parentId,
        parent_user_id: linkedUserId,
        relation: params.guardianRelation || 'Father',
        is_primary: true,
      },
      { onConflict: 'school_id,student_id,parent_id' }
    );
    if (
      spErr &&
      spErr.code !== '42P01' &&
      spErr.code !== 'PGRST205' &&
      spErr.code !== '42P10'
    ) {
      // Fall back to check-then-insert if upsert fails
      const { data: spExists } = await supabase
        .from('student_parents')
        .select('id')
        .eq('school_id', params.schoolId)
        .eq('student_id', params.studentId)
        .eq('parent_id', parentId)
        .maybeSingle();
      if (!spExists) {
        await supabase.from('student_parents').insert({
          school_id: params.schoolId,
          student_id: params.studentId,
          parent_id: parentId,
          parent_user_id: linkedUserId,
          relation: params.guardianRelation || 'Father',
          is_primary: true,
        });
      }
    }
  }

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
    if (!req.isSuperAdmin && role === 'Parent') {
      const linked = req.activeMembership?.linkedStudentIds || [];
      if (linked.length === 0) return sendPaginated(res, [], 0, pg);
      query = query.in('id', linked);
    }

    if (!req.isSuperAdmin && role === 'Student') {
      const linked = req.activeMembership?.linkedStudentIds || [];
      if (linked.length > 0) {
        query = query.in('id', linked);
      } else {
        query = query.eq('user_id', req.user!.id);
      }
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
    const role = req.activeMembership?.roleName;
    if (!req.isSuperAdmin && role === 'Parent') {
      if (!(req.activeMembership?.linkedStudentIds || []).includes(data.id)) {
        throw new AppError(403, 'FORBIDDEN', 'You can only view your linked child profile.');
      }
    }
    if (!req.isSuperAdmin && role === 'Student') {
      const linked = req.activeMembership?.linkedStudentIds || [];
      const matchesUser = data.user_id && String(data.user_id) === req.user!.id;
      const matchesLinked = linked.includes(data.id);
      if (!matchesUser && !matchesLinked) {
        throw new AppError(403, 'FORBIDDEN', 'You can only view your own student profile.');
      }
    }

    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
});

studentsRouter.post(
  '/',
  requireActiveWriteSubscription,
  requirePermission('students'),
  validateBody(createStudentSchema),
  async (req: AuthRequest, res, next) => {
    try {
      assertTeacherClassScope(req, req.body.className);
      const b = req.body as z.infer<typeof createStudentSchema>;
      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;

      const studentEmailNorm = (b.studentEmail || '').trim().toLowerCase();
      const guardianEmailNorm = (b.guardianEmail || '').trim().toLowerCase();
      const parentPassword = (b.parentPortalPassword || b.portalPassword || '').trim();
      const studentPassword = (b.studentPortalPassword || '').trim();

      if (
        studentEmailNorm &&
        guardianEmailNorm &&
        studentEmailNorm === guardianEmailNorm &&
        (studentPassword.length > 0 || b.createStudentLogin)
      ) {
        throw new AppError(
          400,
          'DUPLICATE_PORTAL_EMAIL',
          'Student email and Guardian/Parent email must be different when creating separate Student and Parent logins.'
        );
      }

      // Check duplicate admission_no upfront before quota check
      const { data: existingAdm } = await supabase
        .from('students')
        .select('id')
        .eq('school_id', schoolId)
        .eq('admission_no', b.admissionNo.trim())
        .maybeSingle();

      if (existingAdm) {
        throw new AppError(
          409,
          'DUPLICATE_ADMISSION_NO',
          `A student with Admission No "${b.admissionNo.trim()}" already exists in this school.`
        );
      }

      // Enforce monthly student addition quota based on school's subscription plan
      await assertMonthlyStudentQuota(schoolId, 1);

      const dbStudent = toDbStudent(schoolId, b);

      let { data, error } = await supabase
        .from('students')
        .insert(dbStudent)
        .select('*')
        .single();

      // Defensive fallback if migration 008 student_email column hasn't been executed yet
      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        const withoutNewCols = { ...dbStudent } as Record<string, unknown>;
        delete withoutNewCols.student_email;
        const retryCols = await supabase.from('students').insert(withoutNewCols).select('*').single();
        data = retryCols.data;
        error = retryCols.error;
      }

      // Defensive fallback if DB migration 007 CHECK constraints haven't been executed yet
      if (
        error?.code === '23514' &&
        (dbStudent.fee_status === 'Free' ||
          dbStudent.status === 'Transferred' ||
          dbStudent.status === 'Graduated')
      ) {
        const safePayload: Record<string, unknown> = {
          ...dbStudent,
          fee_status: dbStudent.fee_status === 'Free' ? 'Paid' : dbStudent.fee_status,
          status: ['Transferred', 'Graduated'].includes(dbStudent.status)
            ? 'Withdrawn'
            : dbStudent.status,
        };
        delete safePayload.student_email;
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
          .eq('school_id', schoolId)
          .eq('class_name', b.className);
        if (fsRows && fsRows.length > 0) {
          const tuition = fsRows.find((r) => r.fee_type === 'Monthly Tuition');
          resolvedTotalFee = tuition
            ? Number(tuition.amount_pkr || 0)
            : Number(fsRows[0].amount_pkr || 0);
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
          school_id: schoolId,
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
            school_id: schoolId,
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
            school_id: schoolId,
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

      // Sync sibling family linking & Guardian/Parent portal login credentials
      const familySync = await syncGuardianAndFamilyPortal({
        schoolId,
        studentId: data.id,
        guardianName: b.guardianName,
        guardianEmail: b.guardianEmail,
        guardianRelation: b.guardianRelation,
        phone: b.phone,
        address: b.address,
        portalPassword: parentPassword || undefined,
        sendCredentialsEmail: b.sendCredentialsEmail,
        invitedByName: req.user!.fullName,
        req,
      });

      // Sync dedicated Student portal login if student email/password provided
      const studentPortalSync = await syncStudentPortalAccount({
        schoolId,
        studentId: data.id,
        studentName: b.name,
        studentEmail: studentEmailNorm || null,
        phone: b.phone,
        studentPortalPassword: studentPassword || undefined,
        createStudentLogin: b.createStudentLogin,
        sendCredentialsEmail: b.sendCredentialsEmail,
        invitedByName: req.user!.fullName,
        req,
      });

      if (studentPortalSync.studentUserId) {
        data.user_id = studentPortalSync.studentUserId;
        data.student_email = studentEmailNorm;
      }

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Students',
        action: `Enrolled student ${data.name} (${data.admission_no}) · Fee: ${feeRecordStatus}`,
        targetEntity: 'student',
        targetId: data.id,
        newValue: {
          admissionNo: data.admission_no,
          name: data.name,
          className: data.class_name,
          section: data.section,
          guardianEmail: data.guardian_email,
          studentEmail: studentEmailNorm || null,
        },
        req,
      });

      sendSuccess(
        res,
        {
          ...data,
          createdFee,
          createdIncome,
          portalAccountProvisioned:
            familySync.portalAccountProvisioned || studentPortalSync.studentPortalProvisioned,
          parentPortalProvisioned: familySync.portalAccountProvisioned,
          studentPortalProvisioned: studentPortalSync.studentPortalProvisioned,
          emailDelivered: familySync.emailDelivered || studentPortalSync.studentEmailDelivered,
        },
        familySync.emailDelivered || studentPortalSync.studentEmailDelivered
          ? 'Student enrolled, class fee synced, and portal login credentials sent via email.'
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
  requireActiveWriteSubscription,
  requirePermission('students'),
  validateBody(bulkImportSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const schoolId = req.activeSchoolId!;
      const supabase = getSupabaseClient();
      const incoming = req.body.students as z.infer<typeof createStudentSchema>[];

      // Enforce monthly student addition quota for the entire batch
      await assertMonthlyStudentQuota(schoolId, incoming.length);

      const rows = incoming.map((s) => toDbStudent(schoolId, s));
      let { data, error } = await supabase.from('students').insert(rows).select('*');
      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        const cleanRows = rows.map(({ student_email: _se, ...rest }) => rest);
        const retry = await supabase.from('students').insert(cleanRows).select('*');
        data = retry.data;
        error = retry.error;
      }
      if (error) throw sanitizePostgrestError(error);

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Students',
        action: `Bulk imported ${(data || []).length} students`,
        targetEntity: 'student',
        req,
      });

      sendSuccess(
        res,
        { importedCount: (data || []).length, students: data || [] },
        'Students imported.',
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

studentsRouter.post(
  '/promote',
  requireActiveWriteSubscription,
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
  requireActiveWriteSubscription,
  requirePermission('students'),
  validateBody(updateStudentSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;

      const { data: existing, error: findErr } = await supabase
        .from('students')
        .select('*')
        .eq('id', req.params.id)
        .eq('school_id', schoolId)
        .maybeSingle();

      if (findErr) throw sanitizePostgrestError(findErr);
      if (!existing) throw new AppError(404, 'STUDENT_NOT_FOUND', 'Student not found in your school.');
      assertTeacherClassScope(req, existing.class_name);

      const b = req.body as z.infer<typeof updateStudentSchema>;
      const updates: Record<string, unknown> = {};

      // Only update fields explicitly present in request body — NEVER overwrite untouched fields
      if (b.admissionNo !== undefined && b.admissionNo.trim() !== '') {
        updates.admission_no = b.admissionNo.trim();
      }
      if (b.registrationNo !== undefined) {
        updates.registration_no = b.registrationNo ? b.registrationNo.trim() : null;
      }
      if (b.name !== undefined) updates.name = b.name.trim();
      if (b.gender !== undefined) updates.gender = b.gender;
      if (b.dob !== undefined && b.dob.trim() !== '') updates.dob = b.dob.trim();
      if (b.className !== undefined) updates.class_name = b.className.trim();
      if (b.section !== undefined) updates.section = b.section.trim();
      if (b.academicSession !== undefined) updates.academic_session = b.academicSession.trim();
      if (b.guardianName !== undefined) updates.guardian_name = b.guardianName.trim();
      if (b.guardianRelation !== undefined) updates.guardian_relation = b.guardianRelation.trim();
      if (b.guardianEmail !== undefined) {
        updates.guardian_email = b.guardianEmail ? b.guardianEmail.trim().toLowerCase() : null;
      }
      if (b.studentEmail !== undefined) {
        updates.student_email = b.studentEmail ? b.studentEmail.trim().toLowerCase() : null;
      }
      if (b.phone !== undefined) updates.phone = b.phone.trim();
      if (b.emergencyPhone !== undefined) {
        updates.emergency_phone = b.emergencyPhone ? b.emergencyPhone.trim() : null;
      }
      if (b.address !== undefined) updates.address = b.address.trim();
      if (b.previousSchool !== undefined) {
        updates.previous_school = b.previousSchool ? b.previousSchool.trim() : null;
      }
      if (b.photoPath !== undefined) updates.photo_path = b.photoPath || null;
      if (b.photoUrl !== undefined) updates.photo_url = b.photoUrl || null;
      if (b.feeStatus !== undefined) updates.fee_status = b.feeStatus;
      if (b.attendanceRate !== undefined) updates.attendance_rate = b.attendanceRate;
      if (b.status !== undefined) updates.status = b.status;

      let data = existing;
      if (Object.keys(updates).length > 0) {
        let updRes = await supabase
          .from('students')
          .update(updates)
          .eq('id', req.params.id)
          .eq('school_id', schoolId)
          .select('*')
          .single();

        if (updRes.error && (updRes.error.code === '42703' || updRes.error.code === 'PGRST204')) {
          const safeUpdates = { ...updates };
          delete safeUpdates.student_email;
          if (Object.keys(safeUpdates).length > 0) {
            updRes = await supabase
              .from('students')
              .update(safeUpdates)
              .eq('id', req.params.id)
              .eq('school_id', schoolId)
              .select('*')
              .single();
          } else {
            updRes = { data: existing, error: null } as typeof updRes;
          }
        }

        if (
          updRes.error?.code === '23514' &&
          (updates.fee_status === 'Free' ||
            updates.status === 'Transferred' ||
            updates.status === 'Graduated')
        ) {
          const safeUpdates = { ...updates };
          if (safeUpdates.fee_status === 'Free') safeUpdates.fee_status = 'Paid';
          if (['Transferred', 'Graduated'].includes(String(safeUpdates.status))) {
            safeUpdates.status = 'Withdrawn';
          }
          delete safeUpdates.student_email;
          updRes = await supabase
            .from('students')
            .update(safeUpdates)
            .eq('id', req.params.id)
            .eq('school_id', schoolId)
            .select('*')
            .single();
        }

        if (updRes.error || !updRes.data) throw sanitizePostgrestError(updRes.error);
        data = updRes.data;
      }

      const parentPassword = (b.parentPortalPassword || b.portalPassword || '').trim();
      const studentPassword = (b.studentPortalPassword || '').trim();
      const effectiveGuardianEmail =
        b.guardianEmail !== undefined
          ? b.guardianEmail.trim().toLowerCase()
          : String(existing.guardian_email || '').trim().toLowerCase();
      const effectiveStudentEmail =
        b.studentEmail !== undefined
          ? b.studentEmail.trim().toLowerCase()
          : String(existing.student_email || '').trim().toLowerCase();

      if (
        effectiveStudentEmail &&
        effectiveGuardianEmail &&
        effectiveStudentEmail === effectiveGuardianEmail &&
        (studentPassword.length > 0 || b.createStudentLogin)
      ) {
        throw new AppError(
          400,
          'DUPLICATE_PORTAL_EMAIL',
          'Student email and Guardian/Parent email must be different when provisioning separate logins.'
        );
      }

      if (b.guardianEmail || parentPassword) {
        await syncGuardianAndFamilyPortal({
          schoolId,
          studentId: data.id,
          guardianName: String(data.guardian_name || existing.guardian_name || 'Guardian'),
          guardianEmail: effectiveGuardianEmail,
          guardianRelation: String(data.guardian_relation || existing.guardian_relation || 'Father'),
          phone: String(data.phone || existing.phone || ''),
          address: String(data.address || existing.address || ''),
          portalPassword: parentPassword || undefined,
          sendCredentialsEmail: b.sendCredentialsEmail,
          invitedByName: req.user!.fullName,
          req,
        });
      }

      if (effectiveStudentEmail && (studentPassword || b.createStudentLogin)) {
        const spSync = await syncStudentPortalAccount({
          schoolId,
          studentId: data.id,
          studentName: String(data.name),
          studentEmail: effectiveStudentEmail,
          phone: String(data.phone || ''),
          studentPortalPassword: studentPassword || undefined,
          createStudentLogin: b.createStudentLogin,
          sendCredentialsEmail: b.sendCredentialsEmail,
          invitedByName: req.user!.fullName,
          req,
        });
        if (spSync.studentUserId) {
          data.user_id = spSync.studentUserId;
        }
      }

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Students',
        action: `Updated student ${data.name}`,
        targetEntity: 'student',
        targetId: data.id,
        oldValue: {
          name: existing.name,
          className: existing.class_name,
          section: existing.section,
          guardianName: existing.guardian_name,
          guardianEmail: existing.guardian_email,
          studentEmail: existing.student_email ?? null,
          phone: existing.phone,
          status: existing.status,
        },
        newValue: {
          name: data.name,
          className: data.class_name,
          section: data.section,
          guardianName: data.guardian_name,
          guardianEmail: data.guardian_email,
          studentEmail: data.student_email ?? null,
          phone: data.phone,
          status: data.status,
        },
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
  requireActiveWriteSubscription,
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
  requireActiveWriteSubscription,
  requirePermission('students'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;

      const { data: existing } = await supabase
        .from('students')
        .select('id, name, user_id')
        .eq('id', req.params.id)
        .eq('school_id', schoolId)
        .maybeSingle();

      if (!existing) throw new AppError(404, 'STUDENT_NOT_FOUND', 'Student not found in your school.');

      const { error } = await supabase
        .from('students')
        .delete()
        .eq('id', existing.id)
        .eq('school_id', schoolId);

      if (error) throw sanitizePostgrestError(error);

      // Revoke linked student-only membership so deleted student cannot keep accessing the portal
      if (existing.user_id) {
        await supabase
          .from('school_memberships')
          .delete()
          .eq('school_id', schoolId)
          .eq('user_id', existing.user_id)
          .eq('role_name', 'Student');
      }

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'Students',
        action: `Removed student ${existing.name}`,
        targetEntity: 'student',
        targetId: existing.id,
        oldValue: { id: existing.id, name: existing.name },
        req,
      });

      sendSuccess(res, { deleted: true, id: existing.id }, 'Student deleted.');
    } catch (err) {
      next(err);
    }
  }
);
