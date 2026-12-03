import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  assertTeacherClassScope,
  authenticate,
  requirePermission,
  requireTenantContext,
} from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { recordAuditLog } from '../../services/audit.service.ts';
import { emailService } from '../../services/email.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { AppError, sanitizePostgrestError, sendSuccess } from '../../utils/errors.ts';

const createExamScheduleSchema = z.object({
  title: z.string().min(2).max(160),
  examType: z.enum(['Monthly Test', 'Mid-Term', 'Final Term']),
  academicSession: z.string().default('2026–2027'),
  className: z.string().min(1).max(60),
  startDate: z.string().min(8),
  endDate: z.string().min(8),
  totalMarksPerSubject: z.number().int().min(10).max(500).default(100),
  passingMarksPerSubject: z.number().int().min(0).max(500).default(40),
  status: z.enum(['Upcoming', 'Ongoing', 'Completed']).default('Upcoming'),
});

const createHomeworkSchema = z.object({
  title: z.string().min(2).max(160),
  subject: z.string().min(1).max(80),
  className: z.string().min(1).max(60),
  section: z.string().min(1).max(20).default('A'),
  description: z.string().max(1000).default(''),
  dueDate: z.string().min(8),
});

const upsertResultSchema = z.object({
  examTitle: z.string().min(2).max(160),
  academicSession: z.string().optional().default('2026–2027'),
  studentId: z.string().uuid(),
  studentName: z.string().min(1).max(140),
  className: z.string().min(1).max(60),
  section: z.string().default('A'),
  absent: z.boolean().default(false),
  marks: z.object({
    Mathematics: z.number().min(0).max(500),
    English: z.number().min(0).max(500),
    Science: z.number().min(0).max(500),
    Computer: z.number().min(0).max(500),
    Urdu: z.number().min(0).max(500),
  }),
});

export const examinationsRouter = Router();
examinationsRouter.use(authenticate, requireTenantContext);

// Exam Schedules
examinationsRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('exam_schedules')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .order('start_date', { ascending: false });

    if (!req.isSuperAdmin && req.activeMembership?.roleName === 'Teacher') {
      const assigned = req.activeMembership.assignedClasses || [];
      if (assigned.length === 0) return sendSuccess(res, []);
      query = query.in('class_name', assigned);
    }

    const { data, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

examinationsRouter.post(
  '/',
  requirePermission('exams'),
  validateBody(createExamScheduleSchema),
  async (req: AuthRequest, res, next) => {
    try {
      assertTeacherClassScope(req, req.body.className);
      const b = req.body;
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('exam_schedules')
        .insert({
          school_id: req.activeSchoolId!,
          title: b.title,
          exam_type: b.examType,
          academic_session: b.academicSession,
          class_name: b.className,
          start_date: b.startDate,
          end_date: b.endDate,
          total_marks_per_subject: b.totalMarksPerSubject,
          passing_marks_per_subject: b.passingMarksPerSubject,
          status: b.status,
        })
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);

      // Dispatch Gmail alerts to matching teachers, parents, and students
      const [{ data: schoolRow }, { data: teacherRows }, { data: studentRows }] = await Promise.all([
        supabase.from('schools').select('name').eq('id', req.activeSchoolId!).maybeSingle(),
        supabase.from('teachers').select('name, email, assigned_classes').eq('school_id', req.activeSchoolId!),
        supabase
          .from('students')
          .select('name, guardian_name, guardian_email, class_name')
          .eq('school_id', req.activeSchoolId!),
      ]);

      const isAllGrades = b.className === 'All Grades' || b.className === 'All';
      const recipients = new Map<string, string>();

      for (const t of teacherRows || []) {
        const email = String(t.email || '').trim().toLowerCase();
        if (!email) continue;
        const classes = String(t.assigned_classes || '')
          .split(',')
          .map((c) => c.trim());
        if (isAllGrades || classes.includes(b.className) || classes.length === 0) {
          recipients.set(email, String(t.name || 'Teacher'));
        }
      }

      for (const s of studentRows || []) {
        const email = String(s.guardian_email || '').trim().toLowerCase();
        if (!email) continue;
        if (isAllGrades || s.class_name === b.className) {
          recipients.set(email, String(s.guardian_name || s.name || 'Parent / Student'));
        }
      }

      if (recipients.size > 0) {
        void Promise.allSettled(
          Array.from(recipients.entries()).map(([to, recipientName]) =>
            emailService.sendExamScheduleAlert({
              to,
              recipientName,
              schoolName: schoolRow?.name || 'DevNixEdu School',
              examTitle: b.title,
              examType: b.examType,
              className: b.className,
              startDate: b.startDate,
              endDate: b.endDate,
              totalMarks: b.totalMarksPerSubject,
              passingMarks: b.passingMarksPerSubject,
              req,
            })
          )
        );
      }

      sendSuccess(
        res,
        { ...data, notifiedRecipientCount: recipients.size },
        recipients.size > 0
          ? `Exam schedule created and ${recipients.size} Gmail notification(s) dispatched.`
          : 'Exam schedule created.',
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

examinationsRouter.delete(
  '/:id',
  requirePermission('exams'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data: existing } = await supabase
        .from('exam_schedules')
        .select('id, class_name')
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .maybeSingle();

      if (!existing) throw new AppError(404, 'EXAM_NOT_FOUND', 'Exam schedule not found.');
      assertTeacherClassScope(req, existing.class_name);

      await supabase
        .from('exam_schedules')
        .delete()
        .eq('id', existing.id)
        .eq('school_id', req.activeSchoolId!);

      sendSuccess(res, { deleted: true }, 'Exam schedule deleted.');
    } catch (err) {
      next(err);
    }
  }
);

// Homework & Assignments
examinationsRouter.get('/homework', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('homework_assignments')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .order('due_date', { ascending: false });

    if (!req.isSuperAdmin && req.activeMembership?.roleName === 'Teacher') {
      const assigned = req.activeMembership.assignedClasses || [];
      if (assigned.length === 0) return sendSuccess(res, []);
      query = query.in('class_name', assigned);
    }

    const { data, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

examinationsRouter.post(
  '/homework',
  requirePermission('exams'),
  validateBody(createHomeworkSchema),
  async (req: AuthRequest, res, next) => {
    try {
      assertTeacherClassScope(req, req.body.className);
      const b = req.body;
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('homework_assignments')
        .insert({
          school_id: req.activeSchoolId!,
          title: b.title,
          subject: b.subject,
          class_name: b.className,
          section: b.section,
          description: b.description,
          due_date: b.dueDate,
          assigned_by: req.user!.fullName,
          assigned_by_email: req.user!.email,
          status: 'Active',
        })
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);
      sendSuccess(res, data, 'Homework assigned.', 201);
    } catch (err) {
      next(err);
    }
  }
);

examinationsRouter.delete(
  '/homework/:id',
  requirePermission('exams'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data: existing } = await supabase
        .from('homework_assignments')
        .select('id, class_name')
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .maybeSingle();

      if (!existing) throw new AppError(404, 'HOMEWORK_NOT_FOUND', 'Homework not found.');
      assertTeacherClassScope(req, existing.class_name);

      await supabase
        .from('homework_assignments')
        .delete()
        .eq('id', existing.id)
        .eq('school_id', req.activeSchoolId!);
      sendSuccess(res, { deleted: true }, 'Homework deleted.');
    } catch (err) {
      next(err);
    }
  }
);

examinationsRouter.patch(
  '/homework/:id/toggle',
  requirePermission('exams'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data: existing } = await supabase
        .from('homework_assignments')
        .select('id, class_name, status')
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .maybeSingle();

      if (!existing) throw new AppError(404, 'HOMEWORK_NOT_FOUND', 'Homework not found.');
      assertTeacherClassScope(req, existing.class_name);

      const nextStatus = existing.status === 'Active' ? 'Completed' : 'Active';
      const { data, error } = await supabase
        .from('homework_assignments')
        .update({ status: nextStatus })
        .eq('id', existing.id)
        .eq('school_id', req.activeSchoolId!)
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);
      sendSuccess(res, data, 'Homework status updated.');
    } catch (err) {
      next(err);
    }
  }
);

// Results Router (/api/v1/results)
export const resultsRouter = Router();
resultsRouter.use(authenticate, requireTenantContext);

resultsRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const role = req.activeMembership?.roleName;
    let query = supabase
      .from('exam_results')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .order('updated_at', { ascending: false });

    if (!req.isSuperAdmin && role === 'Teacher') {
      const assigned = req.activeMembership?.assignedClasses || [];
      if (assigned.length === 0) return sendSuccess(res, []);
      query = query.in('class_name', assigned);
    }

    if (!req.isSuperAdmin && (role === 'Parent' || role === 'Student')) {
      const linked = req.activeMembership?.linkedStudentIds || [];
      if (linked.length === 0) return sendSuccess(res, []);
      query = query.in('student_id', linked);
    }

    const { data, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

resultsRouter.post(
  '/',
  requirePermission('exams'),
  validateBody(upsertResultSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const supabase = getSupabaseClient();

      // Verify student belongs strictly to this school & teacher's class scope
      const { data: student } = await supabase
        .from('students')
        .select('id, class_name')
        .eq('id', b.studentId)
        .eq('school_id', req.activeSchoolId!)
        .maybeSingle();

      if (!student) {
        throw new AppError(
          403,
          'CROSS_TENANT_ACCESS_DENIED',
          'Student does not belong to your authorized school.'
        );
      }

      assertTeacherClassScope(req, student.class_name);

      const { data, error } = await supabase
        .from('exam_results')
        .upsert(
          {
            school_id: req.activeSchoolId!,
            exam_title: b.examTitle,
            academic_session: b.academicSession,
            student_id: b.studentId,
            student_name: b.studentName,
            class_name: student.class_name,
            section: b.section,
            absent: b.absent,
            marks: b.marks,
          },
          { onConflict: 'school_id,exam_title,student_id' }
        )
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);

      await recordAuditLog({
        schoolId: req.activeSchoolId!,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Teacher',
        module: 'Exams',
        action: `Saved exam marks for ${data.student_name} (${data.exam_title})`,
        targetEntity: 'exam_result',
        targetId: data.id,
        req,
      });

      sendSuccess(res, data, 'Exam result saved.', 201);
    } catch (err) {
      next(err);
    }
  }
);
