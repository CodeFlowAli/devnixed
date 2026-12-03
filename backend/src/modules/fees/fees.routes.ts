import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  authenticate,
  requireActiveWriteSubscription,
  requirePermission,
  requireTenantContext,
} from '../../middleware/auth.ts';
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
  className: z.string().trim().min(1).max(60),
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
  receiptNo: z.string().trim().min(1).max(60),
  studentId: z.string().uuid(),
  studentName: z.string().trim().min(1).max(140),
  className: z.string().trim().min(1).max(60),
  month: z.string().trim().min(1).max(40),
  totalFee: z.number().int().min(0),
  discountPKR: z.number().int().min(0).default(0),
  lateFinePKR: z.number().int().min(0).default(0),
  paidAmount: z.number().int().min(0).default(0),
  paymentMethod: z.enum(['Cash', 'Bank Transfer', 'Online']).default('Cash'),
  paymentDate: z.string().optional(),
  status: z.enum(['Paid', 'Partial', 'Pending', 'Free']).optional(),
  idempotencyKey: z.string().max(120).optional(),
});

const updateFeeRecordSchema = z.object({
  month: z.string().trim().min(1).max(40).optional(),
  totalFee: z.number().int().min(0).optional(),
  discountPKR: z.number().int().min(0).optional(),
  lateFinePKR: z.number().int().min(0).optional(),
  paymentMethod: z.enum(['Cash', 'Bank Transfer', 'Online']).optional(),
  status: z.enum(['Paid', 'Partial', 'Pending', 'Free']).optional(),
});

const recordPartialPaymentSchema = z.object({
  amountPKR: z.number().int().min(1, 'Payment amount must be greater than 0.'),
  paymentMethod: z.enum(['Cash', 'Bank Transfer', 'Online']).default('Cash'),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  referenceNo: z.string().max(80).optional().default(''),
  notes: z.string().max(300).optional().default(''),
  idempotencyKey: z.string().max(120).optional(),
});

const createIncomeSchema = z.object({
  receiptNo: z.string().trim().min(1).max(60),
  title: z.string().trim().min(2).max(160),
  category: z.enum(['Fee Income', 'Admission Income', 'Books & Uniform', 'Other Income']),
  amountPKR: z.number().int().min(0),
  date: z.string().optional(),
  receivedFrom: z.string().trim().min(2).max(140),
  paymentMethod: z.enum(['Cash', 'Bank Transfer', 'Online']).default('Cash'),
});

const createExpenseSchema = z.object({
  voucherNo: z.string().trim().min(1).max(60),
  title: z.string().trim().min(2).max(160),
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
  paidTo: z.string().trim().min(2).max(140),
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

async function insertFeePaymentLedgerRow(params: {
  schoolId: string;
  feeRecordId: string;
  studentId: string;
  amountPKR: number;
  paymentMethod: string;
  paymentDate: string;
  referenceNo?: string;
  notes?: string;
  idempotencyKey?: string;
  recordedBy: string;
}): Promise<Record<string, unknown> | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('fee_payments')
    .insert({
      school_id: params.schoolId,
      fee_record_id: params.feeRecordId,
      student_id: params.studentId,
      amount_pkr: params.amountPKR,
      payment_method: params.paymentMethod,
      payment_date: params.paymentDate,
      reference_no: params.referenceNo || null,
      notes: params.notes || '',
      idempotency_key: params.idempotencyKey || null,
      recorded_by: params.recordedBy,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') {
      // Migration 008 not applied yet — degrade gracefully without failing payment collection
      return null;
    }
    throw sanitizePostgrestError(error);
  }
  return data as Record<string, unknown>;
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
  requireActiveWriteSubscription,
  requirePermission('fees'),
  validateBody(createFeeRecordSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body as z.infer<typeof createFeeRecordSchema>;
      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;

      // Verify student belongs strictly to this school
      const { data: student } = await supabase
        .from('students')
        .select('id')
        .eq('id', b.studentId)
        .eq('school_id', schoolId)
        .maybeSingle();

      if (!student) {
        throw new AppError(
          403,
          'CROSS_TENANT_ACCESS_DENIED',
          'Student does not belong to your authorized school.'
        );
      }

      // Check duplicate receipt_no for idempotency / replay safety
      const { data: existingReceipt } = await supabase
        .from('fee_records')
        .select('*')
        .eq('school_id', schoolId)
        .eq('receipt_no', b.receiptNo)
        .maybeSingle();

      if (existingReceipt) {
        throw new AppError(
          409,
          'DUPLICATE_RECEIPT_NO',
          `Fee voucher "${b.receiptNo}" already exists for this school.`
        );
      }

      const isFree = b.status === 'Free';
      const discount = isFree ? b.totalFee : Math.min(b.totalFee, b.discountPKR);
      const netTotal = Math.max(0, b.totalFee - discount + b.lateFinePKR);
      const paidAmount = isFree ? 0 : b.paidAmount;

      if (!isFree && paidAmount > netTotal) {
        throw new AppError(
          400,
          'OVERPAYMENT_NOT_ALLOWED',
          `Initial paid amount (PKR ${paidAmount}) cannot exceed net invoice total (PKR ${netTotal}).`
        );
      }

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
          school_id: schoolId,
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
            school_id: schoolId,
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

      if (paidAmount > 0) {
        await insertFeePaymentLedgerRow({
          schoolId,
          feeRecordId: data.id,
          studentId: b.studentId,
          amountPKR: paidAmount,
          paymentMethod: b.paymentMethod,
          paymentDate,
          referenceNo: b.receiptNo,
          notes: 'Initial payment recorded on invoice creation',
          idempotencyKey: b.idempotencyKey,
          recordedBy: req.user!.id,
        });
      }

      const { error: stFeeErr } = await supabase
        .from('students')
        .update({ fee_status: status })
        .eq('id', b.studentId)
        .eq('school_id', schoolId);
      if (stFeeErr?.code === '23514' && status === 'Free') {
        await supabase
          .from('students')
          .update({ fee_status: 'Paid' })
          .eq('id', b.studentId)
          .eq('school_id', schoolId);
      }

      const syncedIncome = await syncFeePaymentToIncome({
        schoolId,
        receiptNo: data.receipt_no,
        studentName: data.student_name,
        className: data.class_name,
        month: data.month,
        amountPKR: Number(data.paid_amount || 0),
        date: paymentDate,
        paymentMethod: data.payment_method || 'Cash',
      });

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Accountant',
        module: 'Fees',
        action: `Created fee receipt ${data.receipt_no} for ${data.student_name} (${status})`,
        targetEntity: 'fee_record',
        targetId: data.id,
        newValue: {
          receiptNo: data.receipt_no,
          totalFee: data.total_fee,
          paidAmount: data.paid_amount,
          dueAmount: data.due_amount,
          status: data.status,
        },
        req,
      });

      sendSuccess(res, { ...data, syncedIncome }, 'Fee voucher recorded.', 201);
    } catch (err) {
      next(err);
    }
  }
);

// Edit Invoice (recalculates netTotal, dueAmount & status cleanly without corrupting paidAmount)
feesRouter.patch(
  '/:id',
  requireActiveWriteSubscription,
  requirePermission('fees'),
  validateBody(updateFeeRecordSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;
      const b = req.body as z.infer<typeof updateFeeRecordSchema>;

      const { data: existing, error: findErr } = await supabase
        .from('fee_records')
        .select('*')
        .eq('id', req.params.id)
        .eq('school_id', schoolId)
        .maybeSingle();

      if (findErr) throw sanitizePostgrestError(findErr);
      if (!existing) throw new AppError(404, 'FEE_NOT_FOUND', 'Fee record not found.');

      const nextTotal = b.totalFee !== undefined ? b.totalFee : Number(existing.total_fee || 0);
      const nextDiscount =
        b.discountPKR !== undefined ? b.discountPKR : Number(existing.discount_pkr || 0);
      const nextFine =
        b.lateFinePKR !== undefined ? b.lateFinePKR : Number(existing.late_fine_pkr || 0);
      const currentPaid = Number(existing.paid_amount || 0);
      const isFree = b.status === 'Free';
      const effectiveDiscount = isFree ? nextTotal : Math.min(nextTotal, nextDiscount);
      const netTotal = Math.max(0, nextTotal - effectiveDiscount + nextFine);

      if (!isFree && currentPaid > netTotal) {
        throw new AppError(
          400,
          'INVALID_INVOICE_ADJUSTMENT',
          `Adjusted net total (PKR ${netTotal}) cannot be lower than the amount already paid (PKR ${currentPaid}).`
        );
      }

      const nextDue = isFree ? 0 : Math.max(0, netTotal - currentPaid);
      const nextStatus = isFree
        ? 'Free'
        : nextDue === 0
        ? 'Paid'
        : currentPaid > 0
        ? 'Partial'
        : 'Pending';

      const { data, error } = await supabase
        .from('fee_records')
        .update({
          month: b.month ?? existing.month,
          total_fee: nextTotal,
          discount_pkr: effectiveDiscount,
          late_fine_pkr: nextFine,
          due_amount: nextDue,
          payment_method: b.paymentMethod ?? existing.payment_method,
          status: nextStatus,
        })
        .eq('id', existing.id)
        .eq('school_id', schoolId)
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);

      await supabase
        .from('students')
        .update({ fee_status: nextStatus === 'Free' ? 'Paid' : nextStatus })
        .eq('id', existing.student_id)
        .eq('school_id', schoolId);

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Accountant',
        module: 'Fees',
        action: `Updated fee invoice ${existing.receipt_no} (${nextStatus})`,
        targetEntity: 'fee_record',
        targetId: existing.id,
        oldValue: {
          totalFee: existing.total_fee,
          discountPKR: existing.discount_pkr,
          lateFinePKR: existing.late_fine_pkr,
          dueAmount: existing.due_amount,
          status: existing.status,
        },
        newValue: {
          totalFee: data.total_fee,
          discountPKR: data.discount_pkr,
          lateFinePKR: data.late_fine_pkr,
          dueAmount: data.due_amount,
          status: data.status,
        },
        req,
      });

      sendSuccess(res, data, 'Fee invoice updated.');
    } catch (err) {
      next(err);
    }
  }
);

// Payment History for a specific Fee Record (strictly tenant-scoped + parent/student scoped)
feesRouter.get('/:id/payments', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const schoolId = req.activeSchoolId!;
    const { data: feeRow, error: feeErr } = await supabase
      .from('fee_records')
      .select('id, student_id')
      .eq('id', req.params.id)
      .eq('school_id', schoolId)
      .maybeSingle();

    if (feeErr) throw sanitizePostgrestError(feeErr);
    if (!feeRow) throw new AppError(404, 'FEE_NOT_FOUND', 'Fee record not found.');

    const role = req.activeMembership?.roleName;
    if (!req.isSuperAdmin && (role === 'Parent' || role === 'Student')) {
      if (!(req.activeMembership?.linkedStudentIds || []).includes(String(feeRow.student_id))) {
        throw new AppError(403, 'FORBIDDEN', 'You can only view payment history for your linked student.');
      }
    }

    const { data, error } = await supabase
      .from('fee_payments')
      .select('*')
      .eq('school_id', schoolId)
      .eq('fee_record_id', feeRow.id)
      .order('payment_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error && (error.code === '42P01' || error.code === 'PGRST205')) {
      return sendSuccess(res, []);
    }
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

// Record Partial or Full Payment against an Invoice (with Overpayment & Idempotency Protection)
feesRouter.post(
  '/:id/payments',
  requireActiveWriteSubscription,
  requirePermission('fees'),
  validateBody(recordPartialPaymentSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;
      const b = req.body as z.infer<typeof recordPartialPaymentSchema>;

      const { data: existing, error: findErr } = await supabase
        .from('fee_records')
        .select('*')
        .eq('id', req.params.id)
        .eq('school_id', schoolId)
        .maybeSingle();

      if (findErr) throw sanitizePostgrestError(findErr);
      if (!existing) throw new AppError(404, 'FEE_NOT_FOUND', 'Fee record not found.');

      // Idempotency check if client supplied an idempotencyKey
      if (b.idempotencyKey) {
        const { data: dupPayment, error: dupErr } = await supabase
          .from('fee_payments')
          .select('*')
          .eq('school_id', schoolId)
          .eq('idempotency_key', b.idempotencyKey)
          .maybeSingle();

        if (!dupErr && dupPayment) {
          return sendSuccess(
            res,
            { ...existing, payment: dupPayment, deduplicated: true },
            'Payment already recorded for this idempotency key.'
          );
        }
      }

      const netTotal = Math.max(
        0,
        Number(existing.total_fee || 0) -
          Number(existing.discount_pkr || 0) +
          Number(existing.late_fine_pkr || 0)
      );
      const currentPaid = Number(existing.paid_amount || 0);
      const currentDue = Math.max(0, netTotal - currentPaid);

      if (currentDue <= 0 || existing.status === 'Paid' || existing.status === 'Free') {
        throw new AppError(
          409,
          'INVOICE_ALREADY_PAID',
          'This fee invoice has no remaining balance due.'
        );
      }

      if (b.amountPKR > currentDue) {
        throw new AppError(
          400,
          'OVERPAYMENT_NOT_ALLOWED',
          `Payment of PKR ${b.amountPKR} exceeds remaining balance due (PKR ${currentDue}).`
        );
      }

      const paymentDate = b.paymentDate || new Date().toISOString().slice(0, 10);
      const newPaid = currentPaid + b.amountPKR;
      const newDue = Math.max(0, netTotal - newPaid);
      const nextStatus = newDue === 0 ? 'Paid' : 'Partial';

      const paymentRow = await insertFeePaymentLedgerRow({
        schoolId,
        feeRecordId: existing.id,
        studentId: existing.student_id,
        amountPKR: b.amountPKR,
        paymentMethod: b.paymentMethod,
        paymentDate,
        referenceNo: b.referenceNo || existing.receipt_no,
        notes: b.notes,
        idempotencyKey: b.idempotencyKey,
        recordedBy: req.user!.id,
      });

      const { data: updatedFee, error: updErr } = await supabase
        .from('fee_records')
        .update({
          paid_amount: newPaid,
          due_amount: newDue,
          status: nextStatus,
          payment_method: b.paymentMethod,
          payment_date: paymentDate,
        })
        .eq('id', existing.id)
        .eq('school_id', schoolId)
        .select('*')
        .single();

      if (updErr || !updatedFee) throw sanitizePostgrestError(updErr);

      await supabase
        .from('students')
        .update({ fee_status: nextStatus })
        .eq('id', existing.student_id)
        .eq('school_id', schoolId);

      const syncedIncome = await syncFeePaymentToIncome({
        schoolId,
        receiptNo: existing.receipt_no,
        studentName: existing.student_name,
        className: existing.class_name,
        month: existing.month,
        amountPKR: newPaid,
        date: paymentDate,
        paymentMethod: b.paymentMethod,
      });

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Accountant',
        module: 'Fees',
        action: `Recorded PKR ${b.amountPKR} payment for ${existing.receipt_no} (${nextStatus}, remaining PKR ${newDue})`,
        targetEntity: 'fee_record',
        targetId: existing.id,
        oldValue: { paidAmount: currentPaid, dueAmount: currentDue, status: existing.status },
        newValue: { paidAmount: newPaid, dueAmount: newDue, status: nextStatus, installment: b.amountPKR },
        req,
      });

      sendSuccess(
        res,
        { ...updatedFee, payment: paymentRow, syncedIncome },
        nextStatus === 'Paid'
          ? 'Final payment recorded. Invoice is now fully paid.'
          : `Partial payment of PKR ${b.amountPKR.toLocaleString()} recorded. Remaining balance: PKR ${newDue.toLocaleString()}.`,
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

feesRouter.post(
  '/:id/mark-paid',
  requireActiveWriteSubscription,
  requirePermission('fees'),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const schoolId = req.activeSchoolId!;
      const { data: existing, error: findErr } = await supabase
        .from('fee_records')
        .select('*')
        .eq('id', req.params.id)
        .eq('school_id', schoolId)
        .maybeSingle();

      if (findErr) throw sanitizePostgrestError(findErr);
      if (!existing) throw new AppError(404, 'FEE_NOT_FOUND', 'Fee record not found.');

      const netTotal = Math.max(
        0,
        Number(existing.total_fee || 0) -
          Number(existing.discount_pkr || 0) +
          Number(existing.late_fine_pkr || 0)
      );
      const currentPaid = Number(existing.paid_amount || 0);
      const remainingToCollect = Math.max(0, netTotal - currentPaid);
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
        .eq('school_id', schoolId)
        .select('*')
        .single();

      if (error || !data) throw sanitizePostgrestError(error);

      if (remainingToCollect > 0) {
        await insertFeePaymentLedgerRow({
          schoolId,
          feeRecordId: existing.id,
          studentId: existing.student_id,
          amountPKR: remainingToCollect,
          paymentMethod: existing.payment_method || 'Cash',
          paymentDate: today,
          referenceNo: existing.receipt_no,
          notes: 'Settled remaining balance via Mark Paid',
          recordedBy: req.user!.id,
        });
      }

      await supabase
        .from('students')
        .update({ fee_status: 'Paid' })
        .eq('id', existing.student_id)
        .eq('school_id', schoolId);

      const syncedIncome = await syncFeePaymentToIncome({
        schoolId,
        receiptNo: existing.receipt_no,
        studentName: existing.student_name,
        className: existing.class_name,
        month: existing.month,
        amountPKR: netTotal,
        date: today,
        paymentMethod: existing.payment_method || 'Cash',
      });

      await recordAuditLog({
        schoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Accountant',
        module: 'Fees',
        action: `Marked fee receipt ${existing.receipt_no} as Paid`,
        targetEntity: 'fee_record',
        targetId: existing.id,
        oldValue: { paidAmount: currentPaid, dueAmount: existing.due_amount, status: existing.status },
        newValue: { paidAmount: netTotal, dueAmount: 0, status: 'Paid' },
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
  requireActiveWriteSubscription,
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
  requireActiveWriteSubscription,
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
  requireActiveWriteSubscription,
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
feesRouter.get(
  '/incomes',
  requirePermission('fees', 'expenses'),
  async (req: AuthRequest, res, next) => {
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
  }
);

feesRouter.post(
  '/incomes',
  requireActiveWriteSubscription,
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

feesRouter.get(
  '/expenses',
  requirePermission('expenses'),
  async (req: AuthRequest, res, next) => {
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
  }
);

feesRouter.post(
  '/expenses',
  requireActiveWriteSubscription,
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
  requireActiveWriteSubscription,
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
  requireActiveWriteSubscription,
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
  requireActiveWriteSubscription,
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
