import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import { authenticate, requirePermission, requireTenantContext } from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { recordAuditLog } from '../../services/audit.service.ts';
import { AuthRequest } from '../../types/express.ts';
import {
  AppError,
  parsePagination,
  sanitizePostgrestError,
  sendPaginated,
  sendSuccess,
} from '../../utils/errors.ts';

const createFeeStructureSchema = z.object({
  className: z.string().min(1).max(60),
  feeType: z.enum([
    'Monthly Tuition',
    'Admission Fee',
    'Annual Charges',
    'Examination Fee',
    'Computer Lab',
    'Transport Fee',
    'Library Fee',
  ]),
  frequency: z.enum(['Monthly', 'Annual', 'One-Time']),
  amountPKR: z.number().int().min(0),
});

const createFeeRecordSchema = z.object({
  receiptNo: z.string().min(1).max(60),
  studentId: z.string().uuid(),
  studentName: z.string().min(1).max(140),
  className: z.string().min(1).max(60),
  month: z.string().min(1).max(40),
  totalFee: z.number().int().min(0),
  discountPKR: z.number().int().min(0).default(0),
  lateFinePKR: z.number().int().min(0).default(0),
  paidAmount: z.number().int().min(0).default(0),
  paymentMethod: z.enum(['Cash', 'Bank Transfer', 'Online']).default('Cash'),
  paymentDate: z.string().optional(),
  status: z.enum(['Paid', 'Partial', 'Pending', 'Free']).optional(),
});

const createIncomeSchema = z.object({
  receiptNo: z.string().min(1).max(60),
  title: z.string().min(2).max(160),
  category: z.enum(['Fee Income', 'Admission Income', 'Books & Uniform', 'Other Income']),
  amountPKR: z.number().int().min(0),
  date: z.string().optional(),
  receivedFrom: z.string().min(2).max(140),
  paymentMethod: z.enum(['Cash', 'Bank Transfer', 'Online']).default('Cash'),
});

const createExpenseSchema = z.object({
  voucherNo: z.string().min(1).max(60),
  title: z.string().min(2).max(160),
  category: z.enum([
    'Staff Salaries',
    'Teacher Salaries',
    'Utilities',
    'Maintenance',
    'Lab & Supplies',
    'Stationery',
    'Transport & Events',
    'Other',
  ]),
  amountPKR: z.number().int().min(0),
  date: z.string().optional(),
  paidTo: z.string().min(2).max(140),
  status: z.enum(['Paid', 'Pending']).default('Paid'),
  notes: z.string().max(400).optional().default(''),
});

async function syncFeePaymentToIncome(params: {
  schoolId: string;
  receiptNo: string;
  studentName: string;
  className: string;
  month: string;
  amountPKR: number;
  date: string;
  paymentMethod: string;
}) {
  if (params.amountPKR <= 0) return null;
  const supabase = getSupabaseClient();
  const { data: existing } = await supabase
    .from('incomes')
    .select('id')
    .eq('school_id', params.schoolId)
    .eq('receipt_no', params.receiptNo)
    .maybeSingle();

  if (existing) {
    const { data } = await supabase
      .from('incomes')
      .update({
        amount_pkr: params.amountPKR,
        date: params.date,
        payment_method: params.paymentMethod || 'Cash',
      })
      .eq('id', existing.id)
      .select('*')
      .maybeSingle();
    return data || null;
  }

  const { data } = await supabase
    .from('incomes')
    .insert({
      school_id: params.schoolId,
      receipt_no: params.receiptNo,
      title: `${params.className} Fee — ${params.studentName} (${params.month})`,
      category: 'Fee Income',
      amount_pkr: params.amountPKR,
      date: params.date,
      received_from: params.studentName,
      payment_method: params.paymentMethod || 'Cash',
    })
    .select('*')
    .maybeSingle();

  return data || null;
}

export const feesRouter = Router();
feesRouter.use(authenticate, requireTenantContext);

// Fee Records
feesRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const pg = parsePagination(req, ['created_at', 'payment_date', 'status']);
    const supabase = getSupabaseClient();
    const role = req.activeMembership?.roleName;

    let query = supabase
      .from('fee_records')
      .select('*', { count: 'exact' })
      .eq('school_id', req.activeSchoolId!)
      .order(pg.sortBy, { ascending: pg.sortOrder === 'asc' })
      .range(pg.offset, pg.offset + pg.limit - 1);

    if (!req.isSuperAdmin && (role === 'Parent' || role === 'Student')) {
      const linked = req.activeMembership?.linkedStudentIds || [];
      if (linked.length === 0) return sendPaginated(res, [], 0, pg);
      query = query.in('student_id', linked);
    }

    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      query = query.eq('status', req.query.status.trim());
    }
    if (pg.search) {
      query = query.or(
        `student_name.ilike.%${pg.search}%,receipt_no.ilike.%${pg.search}%`
      );
    }

    const { data, count, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendPaginated(res, data || [], count || 0, pg);
  } catch (err) {
    next(err);
  }
});

feesRouter.post(
  '/',
  requirePermission('fees'),
  validateBody(createFeeRecordSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const supabase = getSupabaseClient();

      // Verify student belongs strictly to this school
      const { data: student } = await supabase
        .from('students')
        .select('id')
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

      const isFree = b.status === 'Free';
      const discount = isFree ? b.totalFee : b.discountPKR;
      const netTotal = Math.max(0, b.totalFee - discount + b.lateFinePKR);
      const paidAmount = isFree ? 0 : b.paidAmount;
      const dueAmount = isFree ? 0 : Math.max(0, netTotal - paidAmount);
      const status = isFree
        ? 'Free'
        : dueAmount === 0
        ? 'Paid'
        : paidAmount > 0
        ? 'Partial'
        : 'Pending';
      const paymentDate = b.paymentDate || new Date().toISOString().slice(0, 10);

      let { data, error } = await supabase
        .from('fee_records')
        .insert({
          school_id: req.activeSchoolId!,
          receipt_no: b.receiptNo,
          student_id: b.studentId,
          student_name: b.studentName,
          class_name: b.className,
          month: b.month,
          total_fee: b.totalFee,
          discount_pkr: discount,
          late_fine_pkr: b.lateFinePKR,
          paid_amount: paidAmount,
          due_amount: dueAmount,
          payment_method: b.paymentMethod,
          status,
          payment_date: paymentDate,
        })
        .select('*')
        .single();

      if (error?.code === '23514' && status === 'Free') {
        const retry = await supabase
          .from('fee_records')
          .insert({
            school_id: req.activeSchoolId!,
            receipt_no: b.receiptNo,
            student_id: b.studentId,
            student_name: b.studentName,
            class_name: b.className,
            month: b.month,
            total_fee: b.totalFee,
            discount_pkr: discount,
            late_fine_pkr: b.lateFinePKR,
            paid_amount: 0,
            due_amount: 0,
            payment_method: b.paymentMethod,
            status: 'Paid',
            payment_date: paymentDate,
          })
          .select('*')
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error || !data) throw sanitizePostgrestError(error);

      const { error: stFeeErr } = await supabase
        .from('students')
        .update({ fee_status: status })
        .eq('id', b.studentId)
        .eq('school_id', req.activeSchoolId!);
      if (stFeeErr?.code === '23514' && status === 'Free') {
        await supabase
          .from('students')
          .update({ fee_status: 'Paid' })
          .eq('id', b.studentId)
          .eq('school_id', req.activeSchoolId!);
      }

      const syncedIncome = await syncFeePaymentToIncome({
        schoolId: req.activeSchoolId!,
        receiptNo: data.receipt_no,
        studentName: data.student_name,
        className: data.class_name,
        month: data.month,
        amountPKR: Number(data.paid_amount || 0),
        date: paymentDate,
        paymentMethod: data.payment_method || 'Cash',
      });

      await recordAuditLog({
        schoolId: req.activeSchoolId!,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Accountant',
        module: 'Fees',
        action: `Created fee receipt ${data.receipt_no} for ${data.student_name} (${status})`,
        targetEntity: 'fee_record',
        targetId: data.id,
        req,
      });

      sendSuccess(res, { ...data, syncedIncome }, 'Fee voucher recorded.', 201);
    } catch (err) {
      next(err);
    }
  }
);

feesRouter.post(
  '/:id/mark-paid',
  requirePermission('fees'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data: existing, error: findErr } = await supabase
        .from('fee_records')
        .select('*')
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .maybeSingle();

      if (findErr) throw sanitizePostgrestError(findErr);
      if (!existing) throw new AppError(404, 'FEE_NOT_FOUND', 'Fee record not found.');

      const netTotal = Math.max(
        0,
        existing.total_fee - (existing.discount_pkr || 0) + (existing.late_fine_pkr || 0)
      );
      const today = new Date().toISOString().slice(0, 10);

      const { data, error } = await supabase
        .from('fee_records')
        .update({
          paid_amount: netTotal,
          due_amount: 0,
          status: 'Paid',
          payment_date: today,
        })
        .eq('id', existing.id)
        .eq('school_id', req.activeSchoolId!)
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);

      await supabase
        .from('students')
        .update({ fee_status: 'Paid' })
        .eq('id', existing.student_id)
        .eq('school_id', req.activeSchoolId!);

      const syncedIncome = await syncFeePaymentToIncome({
        schoolId: req.activeSchoolId!,
        receiptNo: existing.receipt_no,
        studentName: existing.student_name,
        className: existing.class_name,
        month: existing.month,
        amountPKR: netTotal,
        date: today,
        paymentMethod: existing.payment_method || 'Cash',
      });

      await recordAuditLog({
        schoolId: req.activeSchoolId!,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Accountant',
        module: 'Fees',
        action: `Marked fee receipt ${existing.receipt_no} as Paid`,
        targetEntity: 'fee_record',
        targetId: existing.id,
        req,
      });

      sendSuccess(res, { ...data, syncedIncome }, 'Fee marked as paid.');
    } catch (err) {
      next(err);
    }
  }
);

// Fee Structures
feesRouter.get('/structures', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('fee_structures')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .order('class_name', { ascending: true });
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

feesRouter.post(
  '/structures',
  requirePermission('fees'),
  validateBody(createFeeStructureSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('fee_structures')
        .insert({
          school_id: req.activeSchoolId!,
          class_name: b.className,
          fee_type: b.feeType,
          frequency: b.frequency,
          amount_pkr: b.amountPKR,
        })
        .select('*')
        .single();
      if (error || !data) throw sanitizePostgrestError(error);
      sendSuccess(res, data, 'Fee structure added.', 201);
    } catch (err) {
      next(err);
    }
  }
);

feesRouter.patch(
  '/structures/:id',
  requirePermission('fees'),
  validateBody(createFeeStructureSchema.partial()),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const updates: Record<string, unknown> = {};
      if (b.className !== undefined) updates.class_name = b.className;
      if (b.feeType !== undefined) updates.fee_type = b.feeType;
      if (b.frequency !== undefined) updates.frequency = b.frequency;
      if (b.amountPKR !== undefined) updates.amount_pkr = b.amountPKR;

      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('fee_structures')
        .update(updates)
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .select('*')
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (!data) throw new AppError(404, 'FEE_STRUCTURE_NOT_FOUND', 'Fee structure not found.');
      sendSuccess(res, data, 'Class fee structure updated.');
    } catch (err) {
      next(err);
    }
  }
);

feesRouter.delete(
  '/structures/:id',
  requirePermission('fees'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('fee_structures')
        .delete()
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!);
      if (error) throw sanitizePostgrestError(error);
      sendSuccess(res, { deleted: true }, 'Fee structure deleted.');
    } catch (err) {
      next(err);
    }
  }
);

// Incomes & Expenses
feesRouter.get('/incomes', requirePermission('fees', 'expenses'), async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('incomes')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .order('date', { ascending: false });
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

feesRouter.post(
  '/incomes',
  requirePermission('fees', 'expenses'),
  validateBody(createIncomeSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('incomes')
        .insert({
          school_id: req.activeSchoolId!,
          receipt_no: b.receiptNo,
          title: b.title,
          category: b.category,
          amount_pkr: b.amountPKR,
          date: b.date || new Date().toISOString().slice(0, 10),
          received_from: b.receivedFrom,
          payment_method: b.paymentMethod,
        })
        .select('*')
        .single();
      if (error || !data) throw sanitizePostgrestError(error);
      sendSuccess(res, data, 'Income recorded.', 201);
    } catch (err) {
      next(err);
    }
  }
);

feesRouter.get('/expenses', requirePermission('expenses'), async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('expenses')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .order('date', { ascending: false });
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

feesRouter.post(
  '/expenses',
  requirePermission('expenses'),
  validateBody(createExpenseSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('expenses')
        .insert({
          school_id: req.activeSchoolId!,
          voucher_no: b.voucherNo,
          title: b.title,
          category: b.category,
          amount_pkr: b.amountPKR,
          date: b.date || new Date().toISOString().slice(0, 10),
          paid_to: b.paidTo,
          status: b.status,
          notes: b.notes,
        })
        .select('*')
        .single();
      if (error || !data) throw sanitizePostgrestError(error);
      sendSuccess(res, data, 'Expense recorded.', 201);
    } catch (err) {
      next(err);
    }
  }
);

feesRouter.patch(
  '/expenses/:id/toggle-status',
  requirePermission('expenses'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { data: existing } = await supabase
        .from('expenses')
        .select('id, status')
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!)
        .maybeSingle();

      if (!existing) throw new AppError(404, 'EXPENSE_NOT_FOUND', 'Expense record not found.');
      const nextStatus = existing.status === 'Paid' ? 'Pending' : 'Paid';
      const { data, error } = await supabase
        .from('expenses')
        .update({ status: nextStatus })
        .eq('id', existing.id)
        .eq('school_id', req.activeSchoolId!)
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);
      sendSuccess(res, data, 'Expense status toggled.');
    } catch (err) {
      next(err);
    }
  }
);

feesRouter.delete(
  '/incomes/:id',
  requirePermission('fees', 'expenses'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('incomes')
        .delete()
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!);
      if (error) throw sanitizePostgrestError(error);
      sendSuccess(res, { deleted: true, id: req.params.id }, 'Income entry deleted.');
    } catch (err) {
      next(err);
    }
  }
);

feesRouter.delete(
  '/expenses/:id',
  requirePermission('expenses'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', req.params.id)
        .eq('school_id', req.activeSchoolId!);
      if (error) throw sanitizePostgrestError(error);
      sendSuccess(res, { deleted: true, id: req.params.id }, 'Expense entry deleted.');
    } catch (err) {
      next(err);
    }
  }
);
