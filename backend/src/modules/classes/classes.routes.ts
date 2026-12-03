import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import { authenticate, requirePermission, requireTenantContext } from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { AuthRequest } from '../../types/express.ts';
import { AppError, sanitizePostgrestError, sendSuccess } from '../../utils/errors.ts';

const createClassSchema = z.object({
  className: z.string().min(1).max(60),
  section: z.string().min(1).max(20).default('A'),
  description: z.string().max(240).optional().default(''),
  classTeacher: z.string().max(120).optional().default(''),
  subjects: z.array(z.string()).default([]),
  studentCount: z.number().int().min(0).default(0),
  room: z.string().max(60).optional().default(''),
});

const createSubjectSchema = z.object({
  code: z.string().min(1).max(30),
  name: z.string().min(2).max(120),
  type: z.enum(['Core', 'Elective', 'Lab']).default('Core'),
  className: z.string().min(1).max(60),
  teacherName: z.string().max(120).optional().default(''),
});

const createSessionSchema = z.object({
  name: z.string().min(4).max(40),
  startDate: z.string().min(8),
  endDate: z.string().min(8),
  status: z.enum(['Active', 'Archived', 'Upcoming']).default('Upcoming'),
});

export const classesRouter = Router();
classesRouter.use(authenticate, requireTenantContext);

// Classes & Sections
classesRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('classes')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .order('class_name', { ascending: true });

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

classesRouter.post(
  '/',
  requirePermission('academics'),
  validateBody(createClassSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('classes')
        .insert({
          school_id: req.activeSchoolId!,
          class_name: b.className,
          section: b.section,
          description: b.description,
          class_teacher: b.classTeacher,
          subjects: b.subjects,
          student_count: b.studentCount,
          room: b.room,
        })
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);
      sendSuccess(res, data, 'Class section created.', 201);
    } catch (err) {
      next(err);
    }
  }
);

classesRouter.patch(
  '/:id',
  requirePermission('academics'),
  validateBody(createClassSchema.partial()),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const updates: Record<string, unknown> = {};
      if (b.className !== undefined) updates.class_name = b.className;
      if (b.section !== undefined) updates.section = b.section;
      if (b.description !== undefined) updates.description = b.description;
      if (b.classTeacher !== undefined) updates.class_teacher = b.classTeacher;
      if (b.subjects !== undefined) updates.subjects = b.subjects;
      if (b.studentCount !== undefined) updates.student_count = b.studentCount;
      if (b.room !== undefined) updates.room = b.room;

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('classes')
        .update(updates)
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .select('*')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) throw new AppError(404, 'CLASS_NOT_FOUND', 'Class section not found.');
      sendSuccess(res, data, 'Class updated.');
    } catch (err) {
      next(err);
    }
  }
);

classesRouter.delete(
  '/:id',
  requirePermission('academics'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('classes')
        .delete()
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .select('id')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) throw new AppError(404, 'CLASS_NOT_FOUND', 'Class section not found.');
      sendSuccess(res, { deleted: true, id: data.id }, 'Class deleted.');
    } catch (err) {
      next(err);
    }
  }
);

// Subjects
classesRouter.get('/subjects', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('subjects')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .order('class_name', { ascending: true });
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

classesRouter.post(
  '/subjects',
  requirePermission('academics'),
  validateBody(createSubjectSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('subjects')
        .insert({
          school_id: req.activeSchoolId!,
          code: b.code,
          name: b.name,
          type: b.type,
          class_name: b.className,
          teacher_name: b.teacherName,
        })
        .select('*')
        .single();
      if (error || !data) throw sanitizePostgrestError(error);
      sendSuccess(res, data, 'Subject added.', 201);
    } catch (err) {
      next(err);
    }
  }
);

classesRouter.delete(
  '/subjects/:id',
  requirePermission('academics'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('subjects')
        .delete()
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!);
      if (error) throw sanitizePostgrestError(error);
      sendSuccess(res, { deleted: true }, 'Subject deleted.');
    } catch (err) {
      next(err);
    }
  }
);

// Academic Sessions
classesRouter.get('/sessions', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('academic_sessions')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .order('start_date', { ascending: false });
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

classesRouter.post(
  '/sessions',
  requirePermission('academics'),
  validateBody(createSessionSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('academic_sessions')
        .insert({
          school_id: req.activeSchoolId!,
          name: b.name,
          start_date: b.startDate,
          end_date: b.endDate,
          status: b.status,
        })
        .select('*')
        .single();
      if (error || !data) throw sanitizePostgrestError(error);
      sendSuccess(res, data, 'Academic session created.', 201);
    } catch (err) {
      next(err);
    }
  }
);

classesRouter.post(
  '/sessions/:id/activate',
  requirePermission('academics'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      await supabase
        .from('academic_sessions')
        .update({ status: 'Archived' })
        .eq('school_id', req.activeSchoolId!)
        .eq('status', 'Active');

      const { data, error } = await supabase
        .from('academic_sessions')
        .update({ status: 'Active' })
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .select('*')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) throw new AppError(404, 'SESSION_NOT_FOUND', 'Academic session not found.');
      sendSuccess(res, data, 'Academic session activated.');
    } catch (err) {
      next(err);
    }
  }
);
