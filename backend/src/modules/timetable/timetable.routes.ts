import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import { authenticate, requirePermission, requireTenantContext } from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { AuthRequest } from '../../types/express.ts';
import { AppError, sanitizePostgrestError, sendSuccess } from '../../utils/errors.ts';

const createSlotSchema = z.object({
  className: z.string().min(1).max(60),
  section: z.string().min(1).max(20).default('A'),
  day: z.enum(['Daily', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']).default('Daily'),
  period: z.number().int().min(1).max(20),
  slotType: z.enum(['Period', 'Break']).default('Period'),
  timeRange: z.string().min(3).max(60),
  subject: z.string().min(1).max(80),
  teacherName: z.string().max(120).default(''),
  room: z.string().max(40).default(''),
});

const updateSlotSchema = createSlotSchema.partial();

export const timetableRouter = Router();
timetableRouter.use(authenticate, requireTenantContext);

timetableRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('timetable_slots')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .order('period', { ascending: true });

    if (typeof req.query.className === 'string' && req.query.className.trim()) {
      query = query.eq('class_name', req.query.className.trim());
    }

    const { data, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

timetableRouter.post(
  '/',
  requirePermission('timetable'),
  validateBody(createSlotSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const supabase = getSupabaseClient();
      const baseInsert = {
        school_id: req.activeSchoolId!,
        class_name: b.className,
        section: b.section,
        day: b.day || 'Daily',
        period: b.period,
        slot_type: b.slotType || 'Period',
        time_range: b.timeRange,
        subject: b.subject,
        teacher_name: b.teacherName || (b.slotType === 'Break' ? 'Campus Break' : ''),
        room: b.room || '',
      };

      let { data, error } = await supabase
        .from('timetable_slots')
        .insert(baseInsert)
        .select('*')
        .single();

      // Defensive fallback if migration 007 hasn't expanded day='Daily' or added slot_type yet
      if (error && (error.code === '23514' || error.code === '42703' || error.code === 'PGRST204')) {
        const legacyInsert: Record<string, unknown> = {
          school_id: req.activeSchoolId!,
          class_name: b.className,
          section: b.section,
          day: b.day === 'Daily' ? 'Mon' : b.day,
          period: Math.min(12, Math.max(1, Number(b.period || 1))),
          time_range: b.timeRange,
          subject: b.slotType === 'Break' ? `BREAK: ${b.subject}` : b.subject,
          teacher_name: b.teacherName || (b.slotType === 'Break' ? 'Break' : ''),
          room: b.room || '',
        };
        const retry = await supabase.from('timetable_slots').insert(legacyInsert).select('*').single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) throw sanitizePostgrestError(error);
      sendSuccess(res, data, 'Timetable slot added.', 201);
    } catch (err) {
      next(err);
    }
  }
);

timetableRouter.patch(
  '/:id',
  requirePermission('timetable'),
  validateBody(updateSlotSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const updates: Record<string, unknown> = {};
      if (b.className !== undefined) updates.class_name = b.className;
      if (b.section !== undefined) updates.section = b.section;
      if (b.day !== undefined) updates.day = b.day;
      if (b.period !== undefined) updates.period = b.period;
      if (b.slotType !== undefined) updates.slot_type = b.slotType;
      if (b.timeRange !== undefined) updates.time_range = b.timeRange;
      if (b.subject !== undefined) updates.subject = b.subject;
      if (b.teacherName !== undefined) updates.teacher_name = b.teacherName;
      if (b.room !== undefined) updates.room = b.room;

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('timetable_slots')
        .update(updates)
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .select('*')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) throw new AppError(404, 'SLOT_NOT_FOUND', 'Timetable slot not found.');
      sendSuccess(res, data, 'Timetable slot updated.');
    } catch (err) {
      next(err);
    }
  }
);

timetableRouter.delete(
  '/:id',
  requirePermission('timetable'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('timetable_slots')
        .delete()
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!);
      if (error) throw sanitizePostgrestError(error);
      sendSuccess(res, { deleted: true }, 'Timetable slot removed.');
    } catch (err) {
      next(err);
    }
  }
);
