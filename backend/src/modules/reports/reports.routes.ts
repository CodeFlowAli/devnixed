import { Router } from 'express';
import { getSupabaseClient } from '../../config/supabase.ts';
import {
  authenticate,
  requirePlatformAdmin,
  requireTenantContext,
} from '../../middleware/auth.ts';
import {
  getSchoolQuotaUsage,
  OWNER_PARTNER_ROLES,
} from '../../services/subscription.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { sanitizePostgrestError, sendSuccess } from '../../utils/errors.ts';
import { authService } from '../auth/auth.service.ts';

export const reportsRouter = Router();
reportsRouter.use(authenticate);

function computeRemainingDays(subscriptionEnd: unknown): number {
  if (!subscriptionEnd) return 0;
  const todayUtc = Date.UTC(
    new Date().getUTCFullYear(),
    new Date().getUTCMonth(),
    new Date().getUTCDate()
  );
  const endStr = String(subscriptionEnd).slice(0, 10);
  const parts = endStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return 0;
  const endUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.max(0, Math.round((endUtc - todayUtc) / 86400000));
}

async function getAllPlatformSchools() {
  const supabase = getSupabaseClient();
  const pageSize = 1000;
  const schools: Record<string, unknown>[] = [];

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from('schools')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) throw sanitizePostgrestError(error);
    const page = (data || []) as Record<string, unknown>[];
    schools.push(...page);
    if (page.length < pageSize) return schools;
  }
}

// Platform-wide dashboard metrics (Super Admin only)
reportsRouter.get('/platform-summary', requirePlatformAdmin, async (_req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const monthStartIso = new Date(
      Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1, 0, 0, 0)
    ).toISOString();

    const [
      schools,
      brandings,
      students,
      teachers,
      monthlyStudentsRes,
      teacherSchoolRowsRes,
      invoices,
      enquiries,
      auditLogs,
      memberships,
      backups,
      plansRes,
    ] = await Promise.all([
      getAllPlatformSchools(),
      supabase.from('school_brandings').select('*'),
      supabase.from('students').select('id', { count: 'exact', head: true }),
      supabase.from('teachers').select('id', { count: 'exact', head: true }),
      supabase.from('students').select('school_id').gte('created_at', monthStartIso),
      supabase.from('teachers').select('school_id'),
      supabase
        .from('subscription_invoices')
        .select('*')
        .order('billing_date', { ascending: false })
        .limit(100),
      supabase
        .from('demo_enquiries')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(150),
      supabase
        .from('school_memberships')
        .select(
          '*, users:user_id (id, full_name, email, phone, status, is_email_verified, last_login_at)'
        )
        .order('created_at', { ascending: false })
        .limit(500),
      supabase
        .from('backup_snapshots')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase.from('subscription_plans').select('*').order('monthly_fee_pkr', { ascending: true }),
    ]);

    const monthlyStudentsBySchool = new Map<string, number>();
    for (const row of monthlyStudentsRes.data || []) {
      const sid = String(row.school_id || '');
      if (sid) monthlyStudentsBySchool.set(sid, (monthlyStudentsBySchool.get(sid) || 0) + 1);
    }

    const teachersBySchool = new Map<string, number>();
    for (const row of teacherSchoolRowsRes.data || []) {
      const sid = String(row.school_id || '');
      if (sid) teachersBySchool.set(sid, (teachersBySchool.get(sid) || 0) + 1);
    }

    // Group ALL authorized Owner / Partner users per school
    const ownersBySchool = new Map<string, Array<Record<string, unknown>>>();
    for (const m of (memberships.data || []) as Array<Record<string, unknown>>) {
      const sid = m.school_id ? String(m.school_id) : '';
      const roleName = String(m.role_name || '');
      if (!sid || !OWNER_PARTNER_ROLES.has(roleName)) continue;
      const u = (Array.isArray(m.users) ? m.users[0] : m.users) as Record<string, unknown> | null;
      const list = ownersBySchool.get(sid) || [];
      list.push({
        membershipId: m.id,
        userId: m.user_id,
        fullName: u?.full_name || 'School Owner',
        email: u?.email || '',
        phone: u?.phone || '',
        roleName,
        isPrimaryOwner: Boolean(m.is_primary_owner),
        ownerAccessLevel: m.owner_access_level || (m.is_primary_owner ? 'Primary Owner' : 'Partner'),
        status: m.status || 'Active',
      });
      ownersBySchool.set(sid, list);
    }

    const enrichedSchools = schools.map((school) => {
      const sid = String(school.id);
      const rawOwners = ownersBySchool.get(sid) || [];
      // Ensure primary owner email from schools table is always visible even before migration 008
      const hasPrimary = rawOwners.some(
        (o) =>
          o.isPrimaryOwner ||
          (school.owner_email &&
            String(o.email || '').toLowerCase() === String(school.owner_email).toLowerCase())
      );
      const owners = hasPrimary
        ? rawOwners.sort((a, b) => (b.isPrimaryOwner ? 1 : 0) - (a.isPrimaryOwner ? 1 : 0))
        : [
            {
              membershipId: null,
              userId: null,
              fullName: String(school.admin_name || 'Primary Owner'),
              email: String(school.owner_email || ''),
              phone: String(school.owner_phone || ''),
              roleName: 'School Admin',
              isPrimaryOwner: true,
              ownerAccessLevel: 'Primary Owner',
              status: 'Active',
            },
            ...rawOwners,
          ];

      const defaultMonthlyLimit =
        school.plan === 'Premium'
          ? 400
          : school.plan === 'Standard'
          ? 200
          : school.plan === 'Custom'
          ? 300
          : 100;

      return {
        ...school,
        owners,
        remaining_days: computeRemainingDays(school.subscription_end),
        monthly_students_added: monthlyStudentsBySchool.get(sid) || 0,
        monthly_student_limit: Number(school.monthly_student_limit ?? defaultMonthlyLimit),
        teachers_count: teachersBySchool.get(sid) ?? Number(school.teacher_count || 0),
        max_additional_owners: Number(school.max_additional_owners ?? 5),
      };
    });

    const today = new Date().toISOString().slice(0, 10);
    const activeSchools = enrichedSchools.filter(
      (school) =>
        school.subscription_status === 'active' &&
        school.status === 'Active' &&
        String(school.subscription_end) >= today
    );
    const totalMrr = activeSchools.reduce(
      (sum, school) => sum + Number(school.monthly_fee_pkr || 0),
      0
    );

    sendSuccess(res, {
      stats: {
        totalSchools: enrichedSchools.length,
        activeSchools: activeSchools.length,
        pendingApprovalSchools: enrichedSchools.filter(
          (s) => s.subscription_status === 'pending_approval' || s.subscription_status === 'approved'
        ).length,
        expiredSchools: enrichedSchools.filter(
          (s) =>
            s.subscription_status === 'expired' ||
            (s.subscription_status === 'active' && String(s.subscription_end) < today)
        ).length,
        totalStudents: students.count || 0,
        totalTeachers: teachers.count || 0,
        monthlyRecurringRevenuePKR: totalMrr,
      },
      schools: enrichedSchools,
      plans: plansRes.error ? [] : plansRes.data || [],
      brandings: brandings.data || [],
      invoices: invoices.data || [],
      demoEnquiries: enquiries.data || [],
      auditLogs: auditLogs.data || [],
      memberships: memberships.data || [],
      backups: backups.data || [],
    });
  } catch (err) {
    next(err);
  }
});

// School-scoped ERP dashboard summary & workspace hydration payload
reportsRouter.get('/school-workspace', requireTenantContext, async (req: AuthRequest, res, next) => {
  try {
    const sid = req.activeSchoolId!;
    const supabase = getSupabaseClient();
    const role = req.activeMembership?.roleName;
    const assignedClasses = req.activeMembership?.assignedClasses || [];
    const linkedStudentIds = req.activeMembership?.linkedStudentIds || [];
    const today = new Date().toISOString().slice(0, 10);

    let studentsQuery = supabase.from('students').select('*').eq('school_id', sid);
    let examsQuery = supabase.from('exam_results').select('*').eq('school_id', sid);
    let schedulesQuery = supabase.from('exam_schedules').select('*').eq('school_id', sid);
    let homeworkQuery = supabase.from('homework_assignments').select('*').eq('school_id', sid);
    let feesQuery = supabase.from('fee_records').select('*').eq('school_id', sid);

    let attendanceHistoryQuery = supabase
      .from('student_attendance')
      .select('*, students!inner(id, name, class_name, section)')
      .eq('school_id', sid)
      .order('attendance_date', { ascending: false })
      .limit(1000);

    if (!req.isSuperAdmin && role === 'Teacher') {
      if (assignedClasses.length > 0) {
        studentsQuery = studentsQuery.in('class_name', assignedClasses);
        examsQuery = examsQuery.in('class_name', assignedClasses);
        schedulesQuery = schedulesQuery.in('class_name', [...assignedClasses, 'All Grades', 'All']);
        homeworkQuery = homeworkQuery.in('class_name', assignedClasses);
      } else {
        studentsQuery = studentsQuery.eq('id', '00000000-0000-0000-0000-000000000000');
      }
    } else if (!req.isSuperAdmin && (role === 'Parent' || role === 'Student')) {
      let effectiveStudentIds = [...linkedStudentIds];
      if (effectiveStudentIds.length === 0 && role === 'Student') {
        const { data: ownSt } = await supabase
          .from('students')
          .select('id')
          .eq('school_id', sid)
          .eq('user_id', req.user!.id);
        effectiveStudentIds = (ownSt || []).map((s) => String(s.id));
      }

      if (effectiveStudentIds.length > 0) {
        studentsQuery = studentsQuery.in('id', effectiveStudentIds);
        examsQuery = examsQuery.in('student_id', effectiveStudentIds);
        feesQuery = feesQuery.in('student_id', effectiveStudentIds);
        attendanceHistoryQuery = attendanceHistoryQuery.in('student_id', effectiveStudentIds);
      } else {
        studentsQuery = studentsQuery.eq('id', '00000000-0000-0000-0000-000000000000');
        examsQuery = examsQuery.eq('id', '00000000-0000-0000-0000-000000000000');
        feesQuery = feesQuery.eq('id', '00000000-0000-0000-0000-000000000000');
        attendanceHistoryQuery = attendanceHistoryQuery.eq(
          'id',
          '00000000-0000-0000-0000-000000000000'
        );
      }
    }

    const canManageStaffAccess =
      req.isSuperAdmin ||
      OWNER_PARTNER_ROLES.has(role || '') ||
      ['Principal', 'Vice Principal'].includes(role || '') ||
      (req.activeMembership?.permissions || []).includes('staff-access');

    const [
      schoolRes,
      brandingRes,
      sessionsRes,
      classesRes,
      subjectsRes,
      studentsRes,
      teachersRes,
      staffRes,
      attendanceRes,
      attendanceHistoryRes,
      staffAttendanceRes,
      feeStructuresRes,
      feesRes,
      incomesRes,
      expensesRes,
      schedulesRes,
      examsRes,
      homeworkRes,
      timetableRes,
      announcementsRes,
      membershipsRes,
      auditLogsRes,
      backupsRes,
      dismissedNotifications,
      quotaUsage,
    ] = await Promise.all([
      supabase.from('schools').select('*').eq('id', sid).maybeSingle(),
      supabase.from('school_brandings').select('*').eq('school_id', sid).maybeSingle(),
      supabase.from('academic_sessions').select('*').eq('school_id', sid),
      supabase.from('classes').select('*').eq('school_id', sid),
      supabase.from('subjects').select('*').eq('school_id', sid),
      studentsQuery,
      supabase.from('teachers').select('*').eq('school_id', sid),
      supabase.from('staff_members').select('*').eq('school_id', sid),
      supabase
        .from('student_attendance')
        .select('*')
        .eq('school_id', sid)
        .eq('attendance_date', today),
      attendanceHistoryQuery,
      supabase
        .from('staff_attendance')
        .select('*')
        .eq('school_id', sid)
        .eq('attendance_date', today),
      supabase.from('fee_structures').select('*').eq('school_id', sid),
      feesQuery,
      supabase.from('incomes').select('*').eq('school_id', sid),
      supabase.from('expenses').select('*').eq('school_id', sid),
      schedulesQuery,
      examsQuery,
      homeworkQuery,
      supabase.from('timetable_slots').select('*').eq('school_id', sid),
      supabase.from('announcements').select('*').eq('school_id', sid),
      canManageStaffAccess
        ? supabase
            .from('school_memberships')
            .select(
              '*, users:user_id (id, full_name, email, phone, status, is_email_verified, last_login_at)'
            )
            .eq('school_id', sid)
            .order('created_at', { ascending: false })
        : Promise.resolve({ data: [] }),
      req.isSuperAdmin
        ? supabase
            .from('audit_logs')
            .select('*')
            .eq('school_id', sid)
            .order('created_at', { ascending: false })
            .limit(100)
        : Promise.resolve({ data: [] }),
      req.isSuperAdmin
        ? supabase
            .from('backup_snapshots')
            .select('*')
            .eq('school_id', sid)
            .order('created_at', { ascending: false })
            .limit(20)
        : Promise.resolve({ data: [] }),
      authService.getDismissedNotifications(req.user!.id),
      getSchoolQuotaUsage(sid).catch(() => null),
    ]);

    let scopedAttendanceHistory = attendanceHistoryRes.data || [];
    if (!req.isSuperAdmin && role === 'Teacher') {
      const allowedClasses = new Set(assignedClasses);
      scopedAttendanceHistory = scopedAttendanceHistory.filter((r: Record<string, unknown>) => {
        const st = r.students as { class_name?: string } | undefined;
        return st?.class_name ? allowedClasses.has(st.class_name) : false;
      });
    }

    const feeList = feesRes.data || [];
    const totalCollectedPKR = feeList.reduce((s, f) => s + Number(f.paid_amount || 0), 0);
    const totalPendingPKR = feeList.reduce((s, f) => s + Number(f.due_amount || 0), 0);
    const totalExpensesPKR = (expensesRes.data || []).reduce(
      (s, e) => s + Number(e.amount_pkr || 0),
      0
    );

    sendSuccess(res, {
      stats: {
        totalStudents: (studentsRes.data || []).length,
        totalTeachers: (teachersRes.data || []).length,
        totalStaff: (staffRes.data || []).length,
        totalClasses: (classesRes.data || []).length,
        totalCollectedPKR,
        totalPendingPKR,
        totalExpensesPKR,
      },
      subscriptionAccessMode: req.subscriptionAccessMode || 'active',
      quotaUsage,
      school: schoolRes.data,
      branding: brandingRes.data,
      sessions: sessionsRes.data || [],
      classes: classesRes.data || [],
      subjects: subjectsRes.data || [],
      students: studentsRes.data || [],
      teachers: teachersRes.data || [],
      staffMembers: staffRes.data || [],
      attendance: attendanceRes.data || [],
      attendanceHistory: scopedAttendanceHistory,
      staffAttendance: staffAttendanceRes.data || [],
      feeStructures: feeStructuresRes.data || [],
      fees: feeList,
      incomes: incomesRes.data || [],
      expenses: expensesRes.data || [],
      examSchedules: schedulesRes.data || [],
      exams: examsRes.data || [],
      homework: homeworkRes.data || [],
      timetable: timetableRes.data || [],
      announcements: announcementsRes.data || [],
      memberships: membershipsRes.data || [],
      auditLogs: auditLogsRes.data || [],
      backups: backupsRes.data || [],
      dismissedNotifications,
    });
  } catch (err) {
    next(err);
  }
});

// Audit Logs (Super Admin only)
reportsRouter.get('/audit-logs', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150);

    if (typeof req.query.schoolId === 'string' && req.query.schoolId.trim()) {
      query = query.eq('school_id', req.query.schoolId.trim());
    }

    const { data, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

// Backups list & snapshot creation (Super Admin only)
reportsRouter.get('/backups', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('backup_snapshots')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30);

    if (typeof req.query.schoolId === 'string' && req.query.schoolId.trim()) {
      query = query.eq('school_id', req.query.schoolId.trim());
    } else if (req.activeSchoolId) {
      query = query.eq('school_id', req.activeSchoolId);
    }

    const { data, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

reportsRouter.post('/backups', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const sid =
      (typeof req.body?.schoolId === 'string' && req.body.schoolId.trim()) ||
      req.activeSchoolId ||
      null;
    if (!sid) {
      return sendSuccess(res, null, 'Select a school first to create a snapshot.', 400);
    }

    const [stCount, tcCount, feeCount] = await Promise.all([
      supabase.from('students').select('id', { count: 'exact', head: true }).eq('school_id', sid),
      supabase.from('teachers').select('id', { count: 'exact', head: true }).eq('school_id', sid),
      supabase.from('fee_records').select('id', { count: 'exact', head: true }).eq('school_id', sid),
    ]);

    const recordsCount = (stCount.count || 0) + (tcCount.count || 0) + (feeCount.count || 0);
    const label =
      typeof req.body?.label === 'string' && req.body.label.trim()
        ? req.body.label.trim()
        : `Snapshot ${new Date().toISOString().slice(0, 16)}`;

    const { data, error } = await supabase
      .from('backup_snapshots')
      .insert({
        school_id: sid,
        label,
        created_by: req.user!.id,
        records_count: recordsCount,
        size_kb: Math.max(8, Math.round(recordsCount * 1.6)),
      })
      .select('*')
      .single();

    if (error || !data) throw sanitizePostgrestError(error);
    sendSuccess(res, data, 'Backup snapshot created.', 201);
  } catch (err) {
    next(err);
  }
});
