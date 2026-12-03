import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import { authenticate, requirePermission, requireTenantContext } from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { AuthRequest } from '../../types/express.ts';
import {
  AppError,
  parsePagination,
  sanitizePostgrestError,
  sendPaginated,
  sendSuccess,
} from '../../utils/errors.ts';

const createStaffSchema = z.object({
  employeeId: z.string().min(1).max(60),
  name: z.string().min(2).max(140),
  department: z.enum([
    'Administration',
    'Accounts',
    'Reception',
    'Library',
    'Lab Support',
    'Transport',
    'Security',
  ]),
  designation: z.string().min(2).max(120),
  phone: z.string().min(4).max(40),
  email: z.string().email().max(180),
  address: z.string().max(300).optional().default(''),
  photoPath: z.string().optional(),
  photoUrl: z.string().optional(),
  joiningDate: z.string().optional(),
  salaryPKR: z.number().int().min(0).default(0),
  status: z.enum(['Active', 'On Leave']).default('Active'),
});

const createParentSchema = z.object({
  fullName: z.string().min(2).max(140),
  email: z.string().email().max(180),
  phone: z.string().max(40).default(''),
  relation: z.string().max(40).default('Father'),
  address: z.string().max(300).default(''),
  linkedStudentIds: z.array(z.string().uuid()).default([]),
});

export const staffRouter = Router();
staffRouter.use(authenticate, requireTenantContext);

staffRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const pg = parsePagination(req, ['created_at', 'name', 'department']);
    const supabase = getSupabaseClient();
    let query = supabase
      .from('staff_members')
      .select('*', { count: 'exact' })
      .eq('school_id', req.activeSchoolId!)
      .order(pg.sortBy, { ascending: pg.sortOrder === 'asc' })
      .range(pg.offset, pg.offset + pg.limit - 1);

    if (pg.search) {
      query = query.or(`name.ilike.%${pg.search}%,designation.ilike.%${pg.search}%`);
    }

    const { data, count, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendPaginated(res, data || [], count || 0, pg);
  } catch (err) {
    next(err);
  }
});

staffRouter.post(
  '/',
  requirePermission('teachers', 'staff-access'),
  validateBody(createStaffSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('staff_members')
        .insert({
          school_id: req.activeSchoolId!,
          employee_id: b.employeeId,
          name: b.name,
          department: b.department,
          designation: b.designation,
          phone: b.phone,
          email: b.email.toLowerCase(),
          address: b.address,
          photo_path: b.photoPath || null,
          photo_url: b.photoUrl || null,
          joining_date: b.joiningDate || new Date().toISOString().slice(0, 10),
          salary_pkr: b.salaryPKR,
          status: b.status,
        })
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);
      sendSuccess(res, data, 'Staff member created.', 201);
    } catch (err) {
      next(err);
    }
  }
);

staffRouter.delete(
  '/:id',
  requirePermission('teachers', 'staff-access'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('staff_members')
        .delete()
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .select('id')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) throw new AppError(404, 'STAFF_NOT_FOUND', 'Staff member not found.');
      sendSuccess(res, { deleted: true, id: data.id }, 'Staff member deleted.');
    } catch (err) {
      next(err);
    }
  }
);

export const parentsRouter = Router();
parentsRouter.use(authenticate, requireTenantContext);

parentsRouter.get('/', requirePermission('students'), async (req: AuthRequest, res, next) => {
  try {
    const pg = parsePagination(req, ['created_at', 'full_name']);
    const supabase = getSupabaseClient();
    const { data, count, error } = await supabase
      .from('parents')
      .select('*', { count: 'exact' })
      .eq('school_id', req.activeSchoolId!)
      .order(pg.sortBy, { ascending: pg.sortOrder === 'asc' })
      .range(pg.offset, pg.offset + pg.limit - 1);

    if (error) throw sanitizePostgrestError(error);
    sendPaginated(res, data || [], count || 0, pg);
  } catch (err) {
    next(err);
  }
});

parentsRouter.post(
  '/',
  requirePermission('students'),
  validateBody(createParentSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('parents')
        .insert({
          school_id: req.activeSchoolId!,
          full_name: b.fullName,
          email: b.email.toLowerCase(),
          phone: b.phone,
          relation: b.relation,
          address: b.address,
          linked_student_ids: b.linkedStudentIds,
        })
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);
      sendSuccess(res, data, 'Parent record created.', 201);
    } catch (err) {
      next(err);
    }
  }
);
