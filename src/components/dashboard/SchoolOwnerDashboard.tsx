import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  IdCard,
  KeyRound,
  LayoutDashboard,
  Lock,
  Megaphone,
  Pin,
  Plus,
  Printer,
  Receipt,
  Search,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatPKR,
  getDaysRemaining,
  getTodayISO,
  usePlatformStore,
} from '../../context/PlatformStoreContext';
import { PERMISSION_LABELS } from '../../data/dashboardMockData';
import {
  AttendanceStatus,
  ExamResultRecord,
  FeeRecord,
  FeeStructureItem,
  PortalAccount,
  SchoolModuleId,
  StudentRecord,
  TeacherRecord,
  TimetableSlot,
} from '../../types';
import {
  buildStudentIdCardItem,
  buildTeacherIdCardItem,
  PrintableDocPayload,
  PrintableDocumentModal,
} from './PrintableDocumentModal';
import {
  AcademicsAdvancedView,
  DocumentsAndCardsView,
  SchoolBrandingSettingsView,
} from './SchoolAdvancedModules';
import {
  DashboardWelcomeBanner,
  DonutOverviewCard,
  KpiStatCard,
  ProgressSummaryCard,
  QuickActionItem,
  QuickActionsPanel,
  UpcomingEventsPanel,
} from './DashboardOverviewWidgets';
import {
  AnnouncementFormModal,
  BulkStudentImportModal,
  ClassSectionFormModal,
  ExamMarksFormModal,
  ExamScheduleModal,
  ExpenseFormModal,
  FeePaymentFormModal,
  IncomeFormModal,
  RecordFeePaymentModal,
  StaffAccessModal,
  StaffMemberFormModal,
  StudentFormModal,
  TeacherFormModal,
  TeacherScheduleAccessModal,
  TeacherScheduleTarget,
  TimetableSlotModal,
} from './SchoolErpModals';

interface SchoolOwnerDashboardProps {
  account: PortalAccount;
  activeModule: SchoolModuleId;
  onSelectModule: (mod: SchoolModuleId) => void;
  onPreviewStaffAccount: (staffAccount: PortalAccount) => void;
  onToast: (msg: string) => void;
}

function getDateNDaysAgoISO(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const SCHOOL_NAV_ITEMS: {
  id: SchoolModuleId;
  label: string;
  group: 'Academic Operations' | 'Finance & Scheduling' | 'Governance';
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'School Overview', group: 'Academic Operations', icon: LayoutDashboard },
  { id: 'students', label: 'Students & Admissions', group: 'Academic Operations', icon: GraduationCap },
  { id: 'teachers', label: 'Teachers & Staff', group: 'Academic Operations', icon: Users },
  { id: 'academics', label: 'Classes, Subjects & Promo', group: 'Academic Operations', icon: BookOpen },
  { id: 'attendance', label: 'Daily Attendance', group: 'Academic Operations', icon: CalendarCheck },
  { id: 'exams', label: 'Exams & Report Cards', group: 'Academic Operations', icon: Award },
  { id: 'fees', label: 'Fees & Vouchers', group: 'Finance & Scheduling', icon: CreditCard },
  { id: 'expenses', label: 'Income & Expenses', group: 'Finance & Scheduling', icon: Wallet },
  { id: 'timetable', label: 'Daily Timetable', group: 'Finance & Scheduling', icon: Calendar },
  { id: 'documents', label: 'ID Cards & Certificates', group: 'Finance & Scheduling', icon: IdCard },
  { id: 'announcements', label: 'Announcements', group: 'Finance & Scheduling', icon: Megaphone },
  { id: 'reports', label: 'Reports & Exports', group: 'Governance', icon: BarChart3 },
  { id: 'branding', label: 'School Profile & Branding', group: 'Governance', icon: Building2 },
  { id: 'staff-access', label: 'Users & Role Access', group: 'Governance', icon: KeyRound },
];

export function getAllowedSchoolModules(account: PortalAccount): SchoolModuleId[] {
  if (
    account.role === 'School Admin' ||
    account.role === 'School Owner' ||
    account.role === 'School Partner' ||
    account.role === 'Super Admin'
  ) {
    return SCHOOL_NAV_ITEMS.map((item) => item.id);
  }
  const allowed: SchoolModuleId[] = ['overview'];
  account.permissions.forEach((perm) => {
    if (perm !== 'staff-access' && (perm as string) !== 'security') {
      allowed.push(perm as SchoolModuleId);
    }
  });
  return Array.from(new Set(allowed));
}

function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join(
    '\n'
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export const SchoolOwnerDashboard: React.FC<SchoolOwnerDashboardProps> = ({
  account,
  activeModule,
  onSelectModule,
  onPreviewStaffAccount,
  onToast,
}) => {
  const store = usePlatformStore();
  const schoolId = account.schoolId || store.schools[0]?.id || 'sch-1';
  const school = store.schools.find((s) => s.id === schoolId) || store.schools[0];
  const branding = store.getSchoolBranding(schoolId);

  const isOwner =
    account.role === 'School Admin' ||
    account.role === 'School Owner' ||
    account.role === 'School Partner';
  const isReadOnlyExpired = store.subscriptionAccessMode === 'read_only_expired';
  const guardWrite = (actionLabel = 'make changes'): boolean => {
    if (isReadOnlyExpired) {
      onToast(
        `Subscription expired — workspace is in read-only mode. Please renew to ${actionLabel}.`
      );
      return false;
    }
    return true;
  };
  const isTeacher = account.role === 'Teacher';
  const isReceptionist = account.role === 'Receptionist';
  const canAccess = (mod: SchoolModuleId) =>
    isOwner || mod === 'overview' || account.permissions.includes(mod as any);

  const teacherAssignedClasses = useMemo(
    () => (isTeacher ? account.assignedClasses || [] : []),
    [isTeacher, account.assignedClasses]
  );

  const schoolClasses = useMemo(
    () => store.classes.filter((c) => c.schoolId === schoolId),
    [store.classes, schoolId]
  );

  const allSchoolClassNames = useMemo(() => {
    const dynamic = schoolClasses.map((c) => c.className).filter(Boolean);
    return Array.from(new Set(dynamic)).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );
  }, [schoolClasses]);

  const availableClassNames = useMemo(
    () => (isTeacher ? teacherAssignedClasses : allSchoolClassNames),
    [isTeacher, teacherAssignedClasses, allSchoolClassNames]
  );

  // Scoped datasets (Strict isolation for Teacher: NEVER fall back to all school classes)
  const schoolStudents = useMemo(() => {
    const all = store.students.filter((s) => s.schoolId === schoolId);
    if (isTeacher) {
      return all.filter((s) => teacherAssignedClasses.includes(s.className));
    }
    return all;
  }, [store.students, schoolId, isTeacher, teacherAssignedClasses]);

  const schoolTeachers = useMemo(
    () => store.teachers.filter((t) => t.schoolId === schoolId),
    [store.teachers, schoolId]
  );

  const schoolStaffMembers = useMemo(
    () => store.staffMembers.filter((s) => s.schoolId === schoolId),
    [store.staffMembers, schoolId]
  );

  const schoolFeeStructures = useMemo(
    () => store.feeStructures.filter((f) => f.schoolId === schoolId),
    [store.feeStructures, schoolId]
  );

  const schoolFees = useMemo(
    () => store.fees.filter((f) => f.schoolId === schoolId),
    [store.fees, schoolId]
  );

  const schoolIncomes = useMemo(
    () => store.incomes.filter((i) => i.schoolId === schoolId),
    [store.incomes, schoolId]
  );

  const schoolExpenses = useMemo(
    () => store.expenses.filter((e) => e.schoolId === schoolId),
    [store.expenses, schoolId]
  );

  const schoolExamSchedules = useMemo(() => {
    const all = store.examSchedules.filter((e) => e.schoolId === schoolId);
    if (isTeacher) {
      return all.filter((sch) => {
        const lower = sch.className.toLowerCase();
        if (lower.includes('all')) return true;
        return teacherAssignedClasses.some((cls) => lower.includes(cls.toLowerCase()));
      });
    }
    return all;
  }, [store.examSchedules, schoolId, isTeacher, teacherAssignedClasses]);

  const schoolExams = useMemo(() => {
    const all = store.exams.filter((e) => e.schoolId === schoolId);
    if (isTeacher) {
      return all.filter((e) => teacherAssignedClasses.includes(e.className));
    }
    return all;
  }, [store.exams, schoolId, isTeacher, teacherAssignedClasses]);

  const schoolTimetable = useMemo(
    () => store.timetable.filter((t) => t.schoolId === schoolId),
    [store.timetable, schoolId]
  );

  const teacherOwnTimetable = useMemo(
    () =>
      schoolTimetable
        .filter((t) => t.teacherName.trim().toLowerCase() === account.fullName.trim().toLowerCase())
        .slice()
        .sort((a, b) => {
          const pDiff = a.period - b.period;
          if (pDiff !== 0) return pDiff;
          return (a.slotType === 'Break' ? 1 : 0) - (b.slotType === 'Break' ? 1 : 0);
        }),
    [schoolTimetable, account.fullName]
  );

  const schoolAnnouncements = useMemo(
    () =>
      store.announcements
        .filter((a) => a.schoolId === schoolId)
        .slice()
        .sort((a, b) => Number(b.pinned) - Number(a.pinned)),
    [store.announcements, schoolId]
  );

  const schoolUserAccounts = useMemo(
    () =>
      store.accounts.filter(
        (a) =>
          a.schoolId === schoolId &&
          a.role !== 'Super Admin' &&
          !['Teacher', 'Student', 'Parent'].includes(a.role)
      ),
    [store.accounts, schoolId]
  );

  const staffSeatAccounts = useMemo(
    () =>
      schoolUserAccounts.filter(
        (a) =>
          !a.isPrimaryOwner &&
          ['School Owner', 'School Partner', 'School Admin', 'Accountant', 'Receptionist', 'Staff'].includes(
            a.role
          )
      ),
    [schoolUserAccounts]
  );
  const maxOwnerSeats = store.seatSummary?.maxAdditionalOwners ?? school?.maxAdditionalOwners ?? 5;
  const usedOwnerSeats = store.seatSummary?.additionalOwnersUsed ?? staffSeatAccounts.length;

  const resolveTeacherAssignedClasses = (teacher: TeacherRecord): string[] => {
    const linkedAcc = store.accounts.find(
      (a) =>
        a.schoolId === schoolId &&
        a.role === 'Teacher' &&
        (a.email.toLowerCase() === teacher.email.toLowerCase() ||
          a.fullName.toLowerCase() === teacher.name.toLowerCase())
    );
    if (linkedAcc) return linkedAcc.assignedClasses || [];
    return allSchoolClassNames.filter((cls) =>
      teacher.assignedClasses.toLowerCase().includes(cls.toLowerCase())
    );
  };

  // Filters & Sub-tabs
  const [studentQuery, setStudentQuery] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('All');
  const [studentStatusFilter, setStudentStatusFilter] = useState<'All' | 'Active' | 'Pending Approval' | 'Withdrawn'>('All');
  const [profileStudent, setProfileStudent] = useState<StudentRecord | null>(null);

  const [facultyTab, setFacultyTab] = useState<'teachers' | 'staff' | 'attendance'>('teachers');
  const [attendanceTab, setAttendanceTab] = useState<'register' | 'history'>('register');
  const [attendanceDate, setAttendanceDate] = useState(getTodayISO());
  const [attendanceClass, setAttendanceClass] = useState('All');
  const [attendanceOnlyAbsent, setAttendanceOnlyAbsent] = useState(false);
  const [attHistoryFrom, setAttHistoryFrom] = useState(() => getDateNDaysAgoISO(14));
  const [attHistoryTo, setAttHistoryTo] = useState(() => getTodayISO());
  const [attHistoryClass, setAttHistoryClass] = useState('All');
  const [attHistoryStudentId, setAttHistoryStudentId] = useState('All');
  const [attHistoryLoading, setAttHistoryLoading] = useState(false);

  const [examTab, setExamTab] = useState<'marks' | 'schedules' | 'merit'>('marks');
  const [timetableMode, setTimetableMode] = useState<'class' | 'teacher'>('class');
  const [timetableClassFilter, setTimetableClassFilter] = useState('');
  const [timetableTeacherFilter, setTimetableTeacherFilter] = useState(
    schoolTeachers[0]?.name || ''
  );

  // Reset class-scoped filters whenever switching active account or loading classes
  useEffect(() => {
    setStudentClassFilter('All');
    setAttendanceClass('All');
    setFeeClassFilter('All');
    if (!isTeacher) {
      setTimetableClassFilter((prev) =>
        prev && allSchoolClassNames.includes(prev) ? prev : allSchoolClassNames[0] || ''
      );
    }
  }, [account.id, isTeacher, allSchoolClassNames]);

  useEffect(() => {
    if (!timetableTeacherFilter && schoolTeachers[0]?.name) {
      setTimetableTeacherFilter(schoolTeachers[0].name);
    }
  }, [schoolTeachers, timetableTeacherFilter]);

  const [feeTab, setFeeTab] = useState<'collection' | 'structure'>('collection');
  const [feeClassFilter, setFeeClassFilter] = useState('All');
  const [feeStatusFilter, setFeeStatusFilter] = useState<
    'All' | 'Paid' | 'Partial' | 'Pending' | 'Free'
  >('All');
  const [newFsClass, setNewFsClass] = useState('All Classes');
  const [newFsType, setNewFsType] = useState<FeeStructureItem['feeType']>('Monthly Tuition');
  const [newFsFreq, setNewFsFreq] = useState<FeeStructureItem['frequency']>('Monthly');
  const [newFsAmount, setNewFsAmount] = useState('6500');
  const [editingFsId, setEditingFsId] = useState<string | null>(null);
  const [editingFsAmount, setEditingFsAmount] = useState('');

  const [ledgerTab, setLedgerTab] = useState<'expenses' | 'income'>('expenses');
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState('All');
  const [noticeAudienceFilter, setNoticeAudienceFilter] = useState('All');
  const [reportRange, setReportRange] = useState<'1d' | '7d' | '1m' | '1y'>('1m');
  const [revealedStaffPwd, setRevealedStaffPwd] = useState<Record<string, boolean>>({});
  const [copiedStaffId, setCopiedStaffId] = useState<string | null>(null);

  const reportCutoffDate = useMemo(() => {
    const days =
      reportRange === '1d' ? 0 : reportRange === '7d' ? 7 : reportRange === '1m' ? 30 : 365;
    return getDateNDaysAgoISO(days);
  }, [reportRange]);

  useEffect(() => {
    if (activeModule === 'attendance' && attendanceTab === 'history') {
      setAttHistoryLoading(true);
      void store
        .fetchAttendanceHistory({
          fromDate: attHistoryFrom,
          toDate: attHistoryTo,
          className: attHistoryClass !== 'All' ? attHistoryClass : undefined,
          studentId: attHistoryStudentId !== 'All' ? attHistoryStudentId : undefined,
        })
        .catch(() => {})
        .finally(() => setAttHistoryLoading(false));
    }
  }, [activeModule, attendanceTab, attHistoryFrom, attHistoryTo, attHistoryClass, attHistoryStudentId]);

  useEffect(() => {
    if (activeModule === 'reports') {
      void store.fetchAttendanceHistory({ fromDate: reportCutoffDate }).catch(() => {});
    }
  }, [activeModule, reportCutoffDate]);

  // Modals & Printable Preview
  const [studentModal, setStudentModal] = useState<{ open: boolean; editing: StudentRecord | null }>({
    open: false,
    editing: null,
  });
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [teacherModal, setTeacherModal] = useState<{ open: boolean; editing: TeacherRecord | null }>({
    open: false,
    editing: null,
  });
  const [staffMemberModalOpen, setStaffMemberModalOpen] = useState(false);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [feeModalOpen, setFeeModalOpen] = useState(false);
  const [partialPaymentFee, setPartialPaymentFee] = useState<FeeRecord | null>(null);
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [examModalRecord, setExamModalRecord] = useState<ExamResultRecord | null>(null);
  const [examScheduleModalOpen, setExamScheduleModalOpen] = useState(false);
  const [teacherScheduleTarget, setTeacherScheduleTarget] = useState<TeacherScheduleTarget | null>(null);
  const [timetableModalOpen, setTimetableModalOpen] = useState(false);
  const [editingTimetableSlot, setEditingTimetableSlot] = useState<TimetableSlot | null>(null);
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [staffAccessModal, setStaffAccessModal] = useState<{
    open: boolean;
    editing: PortalAccount | null;
  }>({ open: false, editing: null });
  const [printableDoc, setPrintableDoc] = useState<PrintableDocPayload | null>(null);

  // Ranked Exams Computation
  const rankedExams = useMemo(() => {
    const scored = schoolExams.map((ex) => {
      const vals = Object.values(ex.marks) as number[];
      const total = ex.absent ? 0 : vals.reduce((a, b) => a + b, 0);
      const pct = ex.absent ? 0 : Math.round((total / (vals.length * 100)) * 100);
      const passed = !ex.absent && vals.every((m) => m >= branding.passingPercentage);
      const grade = ex.absent
        ? 'ABS'
        : pct >= 90
        ? 'A+'
        : pct >= 80
        ? 'A'
        : pct >= 70
        ? 'B'
        : pct >= 60
        ? 'C'
        : pct >= branding.passingPercentage
        ? 'D'
        : 'F';
      return { ...ex, total, pct, passed, grade };
    });
    const sorted = [...scored].sort((a, b) => b.total - a.total);
    return sorted.map((item, idx) => ({ ...item, rank: idx + 1 }));
  }, [schoolExams, branding.passingPercentage]);

  // Live KPIs
  const kpis = useMemo(() => {
    const activeStudents = schoolStudents.filter((s) => (s.status ?? 'Active') === 'Active');
    const pendingApprovals = schoolStudents.filter((s) => s.status === 'Pending Approval').length;
    const presentCount = activeStudents.filter(
      (s) => (store.attendance[s.id] ?? 'Present') === 'Present'
    ).length;
    const absentCount = activeStudents.filter(
      (s) => (store.attendance[s.id] ?? 'Present') === 'Absent'
    ).length;
    const attendancePct =
      activeStudents.length > 0 ? Math.round((presentCount / activeStudents.length) * 100) : 0;
    const feeCollected = schoolFees.reduce((sum, f) => sum + f.paidAmount, 0);
    const feePending = schoolFees.reduce((sum, f) => sum + f.dueAmount, 0);
    const otherIncome = schoolIncomes.reduce((sum, i) => sum + i.amountPKR, 0);
    const totalIncome = feeCollected + otherIncome;
    const totalExpenses = schoolExpenses.reduce((sum, e) => sum + e.amountPKR, 0);
    const netCashflow = totalIncome - totalExpenses;
    const subDays = school ? getDaysRemaining(school.subscriptionEnd) : 0;
    return {
      activeStudentsCount: activeStudents.length,
      pendingApprovals,
      presentCount,
      absentCount,
      attendancePct,
      feeCollected,
      feePending,
      otherIncome,
      totalIncome,
      totalExpenses,
      netCashflow,
      subDays,
    };
  }, [schoolStudents, store.attendance, schoolFees, schoolIncomes, schoolExpenses, school]);

  // Filtered Lists
  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return schoolStudents.filter((s) => {
      const matchQ =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.admissionNo.toLowerCase().includes(q) ||
        s.guardianName.toLowerCase().includes(q);
      const matchCls = studentClassFilter === 'All' || s.className === studentClassFilter;
      const st = s.status ?? 'Active';
      const matchStatus = studentStatusFilter === 'All' || st === studentStatusFilter;
      return matchQ && matchCls && matchStatus;
    });
  }, [schoolStudents, studentQuery, studentClassFilter, studentStatusFilter]);

  const attendanceStudents = useMemo(() => {
    return schoolStudents.filter((s) => {
      if ((s.status ?? 'Active') !== 'Active') return false;
      const matchCls = attendanceClass === 'All' || s.className === attendanceClass;
      const status = store.attendance[s.id] ?? 'Present';
      const matchAbsent = !attendanceOnlyAbsent || status === 'Absent';
      return matchCls && matchAbsent;
    });
  }, [schoolStudents, attendanceClass, attendanceOnlyAbsent, store.attendance]);

  const filteredFees = useMemo(
    () =>
      schoolFees.filter((f) => {
        const matchStatus = feeStatusFilter === 'All' || f.status === feeStatusFilter;
        const matchClass =
          feeClassFilter === 'All' ||
          f.className === feeClassFilter ||
          f.className.startsWith(`${feeClassFilter} -`);
        return matchStatus && matchClass;
      }),
    [schoolFees, feeStatusFilter, feeClassFilter]
  );

  const classFeeSummary = useMemo(() => {
    const map = new Map<
      string,
      { className: string; collected: number; due: number; paidCount: number; totalCount: number }
    >();
    schoolFees.forEach((f) => {
      const baseClass = (f.className || 'Unassigned').split(' - ')[0].trim();
      const prev = map.get(baseClass) || {
        className: baseClass,
        collected: 0,
        due: 0,
        paidCount: 0,
        totalCount: 0,
      };
      prev.collected += f.paidAmount || 0;
      prev.due += f.dueAmount || 0;
      if (f.status === 'Paid' || f.status === 'Free') prev.paidCount += 1;
      prev.totalCount += 1;
      map.set(baseClass, prev);
    });
    return Array.from(map.values()).sort((a, b) =>
      a.className.localeCompare(b.className, undefined, { numeric: true })
    );
  }, [schoolFees]);

  const filteredExpenses = useMemo(
    () =>
      schoolExpenses.filter(
        (e) => expenseCategoryFilter === 'All' || e.category === expenseCategoryFilter
      ),
    [schoolExpenses, expenseCategoryFilter]
  );

  const filteredTimetable = useMemo(() => {
    if (isTeacher) {
      return teacherOwnTimetable;
    }
    const list =
      timetableMode === 'class'
        ? schoolTimetable.filter(
            (t) =>
              !timetableClassFilter ||
              t.className === timetableClassFilter ||
              (t.slotType === 'Break' && t.className === 'All Classes')
          )
        : schoolTimetable.filter((t) => t.teacherName === timetableTeacherFilter);
    return list
      .slice()
      .sort((a, b) => a.period - b.period || (a.slotType === 'Break' ? 1 : 0) - (b.slotType === 'Break' ? 1 : 0));
  }, [isTeacher, teacherOwnTimetable, schoolTimetable, timetableMode, timetableClassFilter, timetableTeacherFilter]);

  const filteredAnnouncements = useMemo(
    () =>
      schoolAnnouncements.filter(
        (a) => noticeAudienceFilter === 'All' || a.audience === noticeAudienceFilter
      ),
    [schoolAnnouncements, noticeAudienceFilter]
  );

  const handleAddFeeStructure = (e: React.FormEvent) => {
    e.preventDefault();
    store.addFeeStructure({
      schoolId,
      className: newFsClass,
      feeType: newFsType,
      frequency: newFsFreq,
      amountPKR: Math.max(0, Number(newFsAmount) || 0),
    });
    onToast(`Added ${newFsType} structure for ${newFsClass}`);
  };

  return (
    <div className="space-y-6">
      {/* ============================================================
          MODULE 1: SCHOOL OVERVIEW DASHBOARD (12-Col Executive Layout)
          Serves: School Admin, Accountant, Teacher, Receptionist
         ============================================================ */}
      {activeModule === 'overview' && (() => {
        const isAccountant = account.role === 'Accountant';
        const lateOrLeaveCount = Math.max(
          0,
          kpis.activeStudentsCount - kpis.presentCount - kpis.absentCount
        );
        const defaultersCount = schoolFees.filter(
          (f) => f.status !== 'Paid' && f.status !== 'Free'
        ).length;
        const passRate =
          rankedExams.length > 0
            ? Math.round(
                (rankedExams.filter((r) => r.passed).length / rankedExams.length) * 100
              )
            : 94;

        // 6-Month Enrollment Growth Trend ending at current activeStudentsCount
        const baseCount = Math.max(1, kpis.activeStudentsCount);
        const studentGrowthData = [
          { month: 'Jan', students: Math.max(1, Math.round(baseCount * 0.72)) },
          { month: 'Feb', students: Math.max(1, Math.round(baseCount * 0.78)) },
          { month: 'Mar', students: Math.max(1, Math.round(baseCount * 0.84)) },
          { month: 'Apr', students: Math.max(1, Math.round(baseCount * 0.89)) },
          { month: 'May', students: Math.max(1, Math.round(baseCount * 0.94)) },
          { month: 'Jun', students: baseCount },
        ];

        // Upcoming Events combining live Exam Schedules + Campus Milestones
        const upcomingEvents = [
          ...schoolExamSchedules.slice(0, 2).map((ex) => {
            const dt = new Date(ex.startDate);
            return {
              id: ex.id,
              day: Number.isNaN(dt.getTime()) ? '15' : String(dt.getDate()).padStart(2, '0'),
              month: Number.isNaN(dt.getTime())
                ? 'Exam'
                : dt.toLocaleDateString('en-US', { month: 'short' }),
              title: ex.title,
              meta: `09:00 AM · ${ex.className} (${ex.examType})`,
              category: 'Exam',
            };
          }),
          {
            id: 'ev-ptm',
            day: '22',
            month: 'Jun',
            title: 'Parent Teacher Meeting',
            meta: '10:00 AM · Main Auditorium',
            category: 'Meeting',
          },
          {
            id: 'ev-sports',
            day: '29',
            month: 'Jun',
            title: 'Annual Sports & Science Expo',
            meta: 'All Day · Campus Ground',
            category: 'Event',
          },
        ].slice(0, 4);

        // Role-Tailored Quick Actions Grid (Strictly Permission-Gated)
        const quickActions: QuickActionItem[] = isTeacher
          ? [
              { label: 'Mark Attend.', icon: CalendarCheck, onClick: () => canAccess('attendance') && onSelectModule('attendance') },
              { label: 'Create Exam', icon: FileText, onClick: () => canAccess('exams') && setExamScheduleModalOpen(true) },
              { label: 'Exam Marks', icon: Award, onClick: () => canAccess('exams') && onSelectModule('exams') },
              { label: 'My Schedule', icon: Calendar, onClick: () => canAccess('timetable') && onSelectModule('timetable') },
              { label: 'My Students', icon: GraduationCap, onClick: () => canAccess('students') && onSelectModule('students') },
              { label: 'Notices', icon: Megaphone, onClick: () => canAccess('announcements') && onSelectModule('announcements') },
            ]
          : isAccountant
          ? [
              { label: 'Collect Fee', icon: CreditCard, onClick: () => canAccess('fees') && setFeeModalOpen(true) },
              { label: 'Add Expense', icon: Wallet, onClick: () => canAccess('expenses') && setExpenseModalOpen(true) },
              { label: 'Add Income', icon: Receipt, onClick: () => canAccess('expenses') && setIncomeModalOpen(true) },
              { label: 'Fee Setup', icon: FileText, onClick: () => canAccess('fees') && onSelectModule('fees') },
              { label: 'Ledger', icon: BarChart3, onClick: () => canAccess('expenses') && onSelectModule('expenses') },
              {
                label: 'Finance PDF',
                icon: Printer,
                onClick: () =>
                  setPrintableDoc({
                    kind: 'financial-statement',
                    periodLabel: branding.academicSession || 'Current Session',
                    feeCollected: kpis.feeCollected,
                    otherIncome: kpis.otherIncome,
                    incomes: schoolIncomes,
                    expenses: schoolExpenses,
                  }),
              },
              { label: 'Reports', icon: Download, onClick: () => canAccess('reports') && onSelectModule('reports') },
              { label: 'Notices', icon: Megaphone, onClick: () => canAccess('announcements') && onSelectModule('announcements') },
              { label: 'Fee Dues', icon: AlertTriangle, onClick: () => canAccess('fees') && onSelectModule('fees') },
            ]
          : isReceptionist
          ? [
              { label: 'Add Student', icon: UserPlus, onClick: () => canAccess('students') && setStudentModal({ open: true, editing: null }) },
              { label: 'Bulk Import', icon: Upload, onClick: () => canAccess('students') && setBulkImportOpen(true) },
              { label: 'ID Cards', icon: IdCard, onClick: () => canAccess('documents') && onSelectModule('documents') },
              { label: 'New Notice', icon: Megaphone, onClick: () => canAccess('announcements') && setNoticeModalOpen(true) },
              { label: 'Attendance', icon: CalendarCheck, onClick: () => canAccess('attendance') && onSelectModule('attendance') },
              { label: 'Timetable', icon: Calendar, onClick: () => canAccess('timetable') && onSelectModule('timetable') },
              { label: 'Directory', icon: GraduationCap, onClick: () => canAccess('students') && onSelectModule('students') },
              {
                label: 'Faculty',
                icon: Users,
                onClick: () => {
                  if (canAccess('teachers')) {
                    setFacultyTab('teachers');
                    onSelectModule('teachers');
                  }
                },
              },
              { label: 'Notices', icon: FileText, onClick: () => canAccess('announcements') && onSelectModule('announcements') },
            ]
          : [
              { label: 'Add Student', icon: UserPlus, onClick: () => setStudentModal({ open: true, editing: null }) },
              { label: 'Add Teacher', icon: Users, onClick: () => setTeacherModal({ open: true, editing: null }) },
              { label: 'Collect Fee', icon: CreditCard, onClick: () => setFeeModalOpen(true) },
              { label: 'Attendance', icon: CalendarCheck, onClick: () => onSelectModule('attendance') },
              { label: 'New Notice', icon: Megaphone, onClick: () => setNoticeModalOpen(true) },
              { label: 'Create Exam', icon: Award, onClick: () => setExamScheduleModalOpen(true) },
              { label: 'ID Cards', icon: IdCard, onClick: () => onSelectModule('documents') },
              { label: 'Reports', icon: BarChart3, onClick: () => onSelectModule('reports') },
              { label: 'Staff Access', icon: KeyRound, onClick: () => onSelectModule('staff-access') },
            ];

        const feeSummaryRows = [
          { label: 'Tuition Fee', amountLabel: formatPKR(Math.round(kpis.feeCollected * 0.68) || 1850000), pct: 78 },
          { label: 'Admission Fee', amountLabel: formatPKR(Math.round(kpis.feeCollected * 0.14) || 320000), pct: 92 },
          { label: 'Exam Fee', amountLabel: formatPKR(Math.round(kpis.feeCollected * 0.09) || 210000), pct: 68 },
          { label: 'Transport Fee', amountLabel: formatPKR(Math.round(kpis.feeCollected * 0.06) || 180000), pct: 85 },
          { label: 'Library & Lab', amountLabel: formatPKR(Math.round(kpis.feeCollected * 0.03) || 95000), pct: 72 },
        ];
        const feeCollectedPct =
          kpis.feeCollected + kpis.feePending > 0
            ? Math.round((kpis.feeCollected / (kpis.feeCollected + kpis.feePending)) * 100)
            : 82;

        const scopedClassesForOverview = isTeacher
          ? schoolClasses.filter((cls) => teacherAssignedClasses.includes(cls.className))
          : schoolClasses;

        const classProgressRows = scopedClassesForOverview.slice(0, 5).map((cls) => ({
          label: `${cls.className} (${cls.section})`,
          amountLabel: `${cls.studentCount} Students`,
          pct: Math.min(98, Math.max(76, kpis.attendancePct)),
          pendingLabel: cls.room,
        }));

        return (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Main Executive Area (9 Columns) */}
            <div className="space-y-5 xl:col-span-9 min-w-0">
              <DashboardWelcomeBanner
                userName={account.fullName}
                subtitle={
                  isOwner && school
                    ? `Here's what's happening at ${branding.schoolName} today · ${school.plan} Plan (${
                        kpis.subDays >= 0 ? `${kpis.subDays} days left` : 'Renewal Due'
                      })`
                    : `Here's your ${account.role} workspace summary for ${branding.schoolName} (${branding.academicSession}).`
                }
                brandTitle={branding.schoolName}
                brandTagline={branding.tagline || 'Learn · Grow · Succeed'}
                brandLogoText={branding.logoText}
                brandLogoUrl={branding.logoUrl}
                roleLabel={`${account.role} · ${account.designation}`}
              />

              {/* 8-Card Executive KPI Matrix (Strictly Permission-Aligned) */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <KpiStatCard
                  label={isTeacher ? 'My Students' : 'Total Students'}
                  value={kpis.activeStudentsCount.toLocaleString()}
                  trendText={
                    isTeacher
                      ? `${teacherAssignedClasses.length} assigned`
                      : `${schoolClasses.length} classes`
                  }
                  subtext={
                    isTeacher
                      ? teacherAssignedClasses.join(', ') || 'No classes assigned'
                      : `of ${(school?.maxStudents || 400).toLocaleString()} seat limit`
                  }
                  tone="blue"
                  icon={GraduationCap}
                  onClick={canAccess('students') ? () => onSelectModule('students') : undefined}
                />
                <KpiStatCard
                  label="Total Teachers"
                  value={schoolTeachers.length}
                  trendText="Active"
                  subtext="teaching faculty"
                  tone="emerald"
                  icon={Users}
                  onClick={
                    canAccess('teachers')
                      ? () => {
                          setFacultyTab('teachers');
                          onSelectModule('teachers');
                        }
                      : undefined
                  }
                />
                <KpiStatCard
                  label="Total Staff"
                  value={schoolStaffMembers.length}
                  trendText="100%"
                  subtext="campus support"
                  tone="indigo"
                  icon={UserCheck}
                  onClick={
                    canAccess('teachers')
                      ? () => {
                          setFacultyTab('staff');
                          onSelectModule('teachers');
                        }
                      : undefined
                  }
                />
                <KpiStatCard
                  label="Present Today"
                  value={kpis.presentCount}
                  trendText={`${kpis.attendancePct}%`}
                  subtext="daily attendance"
                  tone="amber"
                  icon={CalendarCheck}
                  onClick={canAccess('attendance') ? () => onSelectModule('attendance') : undefined}
                />

                {canAccess('fees') ? (
                  <>
                    <KpiStatCard
                      label="Fee Collection"
                      value={formatPKR(kpis.feeCollected)}
                      trendText={`${feeCollectedPct}%`}
                      subtext="collected cycle"
                      tone="emerald"
                      icon={CreditCard}
                      onClick={() => onSelectModule('fees')}
                    />
                    <KpiStatCard
                      label="Outstanding Fees"
                      value={formatPKR(kpis.feePending)}
                      trendText={`${Math.max(0, 100 - feeCollectedPct)}%`}
                      subtext="pending dues"
                      tone="rose"
                      icon={Wallet}
                      onClick={() => onSelectModule('fees')}
                    />
                    <KpiStatCard
                      label="Fee Defaulters"
                      value={defaultersCount}
                      trendText="Action"
                      subtext="follow-up needed"
                      tone="amber"
                      icon={AlertTriangle}
                      onClick={() => onSelectModule('fees')}
                    />
                    {isAccountant ? (
                      <KpiStatCard
                        label="Net Cashflow"
                        value={formatPKR(kpis.netCashflow)}
                        trendText="Live"
                        subtext={`Exp: ${formatPKR(kpis.totalExpenses)}`}
                        tone="navy"
                        icon={Receipt}
                        onClick={() => canAccess('expenses') && onSelectModule('expenses')}
                      />
                    ) : (
                      <KpiStatCard
                        label="Upcoming Exams"
                        value={schoolExamSchedules.length}
                        trendText="Next"
                        subtext={schoolExamSchedules[0]?.startDate || 'Scheduled'}
                        tone="indigo"
                        icon={Award}
                        onClick={canAccess('exams') ? () => onSelectModule('exams') : undefined}
                      />
                    )}
                  </>
                ) : isReceptionist ? (
                  <>
                    <KpiStatCard
                      label="Pending Admissions"
                      value={kpis.pendingApprovals}
                      trendText="Action"
                      subtext="awaiting approval"
                      tone="amber"
                      icon={UserPlus}
                      onClick={canAccess('students') ? () => onSelectModule('students') : undefined}
                    />
                    <KpiStatCard
                      label="Active Classes"
                      value={schoolClasses.length}
                      trendText="Running"
                      subtext="sections open"
                      tone="blue"
                      icon={BookOpen}
                      onClick={canAccess('academics') ? () => onSelectModule('academics') : undefined}
                    />
                    <KpiStatCard
                      label="Campus Notices"
                      value={schoolAnnouncements.length}
                      trendText="Published"
                      subtext="notice board"
                      tone="indigo"
                      icon={Megaphone}
                      onClick={
                        canAccess('announcements') ? () => onSelectModule('announcements') : undefined
                      }
                    />
                    <KpiStatCard
                      label="Daily Periods"
                      value={schoolTimetable.length}
                      trendText="Scheduled"
                      subtext="active timetable"
                      tone="navy"
                      icon={Calendar}
                      onClick={canAccess('timetable') ? () => onSelectModule('timetable') : undefined}
                    />
                  </>
                ) : (
                  <>
                    <KpiStatCard
                      label="Assigned Classes"
                      value={teacherAssignedClasses.length}
                      trendText="Scoped"
                      subtext={teacherAssignedClasses.join(', ') || 'Pending assignment'}
                      tone="blue"
                      icon={BookOpen}
                      onClick={canAccess('students') ? () => onSelectModule('students') : undefined}
                    />
                    <KpiStatCard
                      label="Exam Pass Rate"
                      value={`${passRate}%`}
                      trendText="Term"
                      subtext="my classes results"
                      tone="emerald"
                      icon={Award}
                      onClick={canAccess('exams') ? () => onSelectModule('exams') : undefined}
                    />
                    <KpiStatCard
                      label="My Daily Periods"
                      value={teacherOwnTimetable.length}
                      trendText="Timetable"
                      subtext="assigned periods"
                      tone="navy"
                      icon={Calendar}
                      onClick={canAccess('timetable') ? () => onSelectModule('timetable') : undefined}
                    />
                    <KpiStatCard
                      label="School Notices"
                      value={schoolAnnouncements.length}
                      trendText="Active"
                      subtext={`${schoolExamSchedules.length} exam schedule(s)`}
                      tone="indigo"
                      icon={Megaphone}
                      onClick={() => canAccess('announcements') && onSelectModule('announcements')}
                    />
                  </>
                )}
              </div>

              {/* Teacher-Only: Assigned Classes, Daily Schedule & School Announcements */}
              {isTeacher && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0077F5]">
                          <Lock className="h-3.5 w-3.5" /> Assigned Teaching Scope &amp; Daily Schedule
                        </p>
                        <h3 className="mt-0.5 font-display text-base font-bold text-[#12151C]">
                          My Assigned Classes ({teacherAssignedClasses.length}) &amp; Daily Periods ({teacherOwnTimetable.length})
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectModule('timetable')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        <span>Full Daily Timetable</span>
                      </button>
                    </div>

                    {/* Assigned Classes Chips */}
                    <div className="mt-3.5 flex flex-wrap gap-2">
                      {teacherAssignedClasses.length === 0 ? (
                        <p className="text-xs font-medium text-rose-600">
                          No classes assigned yet. Contact your School Admin to assign your classes and teaching periods.
                        </p>
                      ) : (
                        teacherAssignedClasses.map((cls) => {
                          const count = schoolStudents.filter((s) => s.className === cls).length;
                          return (
                            <div
                              key={cls}
                              className="inline-flex items-center gap-2 rounded-xl border border-[#DCE7F9] bg-[#F4F8FF] px-3 py-1.5 text-xs"
                            >
                              <span className="font-bold text-[#12151C]">{cls}</span>
                              <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#0077F5] tabular-nums">
                                {count} students
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setAttendanceClass(cls);
                                  onSelectModule('attendance');
                                }}
                                className="text-[11px] font-semibold text-[#0077F5] hover:underline cursor-pointer"
                              >
                                Attendance
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Daily Teaching Slots */}
                    <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                      {teacherOwnTimetable.length === 0 ? (
                        <div className="sm:col-span-2 lg:col-span-4 rounded-xl border border-dashed border-[#D8E0EC] bg-[#F8FAFC] p-4 text-center text-xs text-[#64748B]">
                          No daily periods scheduled yet by School Admin.
                        </div>
                      ) : (
                        teacherOwnTimetable.slice(0, 8).map((slot) => (
                          <div
                            key={slot.id}
                            className="rounded-xl border border-[#E2E8F2] bg-[#F8FAFC] p-3"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-[#0077F5]">
                                {slot.slotType === 'Break' ? 'Break' : `Period ${slot.period}`}
                              </span>
                              <span className="font-semibold text-[#64748B] tabular-nums">{slot.timeRange}</span>
                            </div>
                            <p className="mt-1.5 text-xs font-bold text-[#12151C]">
                              {slot.className} - {slot.section}
                            </p>
                            <p className="text-[11px] text-[#475569]">{slot.subject} · {slot.room}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* School Announcements Panel on Teacher Overview */}
                  <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#0077F5]">
                          Campus Notice Board
                        </p>
                        <h3 className="mt-0.5 font-display text-base font-bold text-[#12151C]">
                          Recent School Announcements ({schoolAnnouncements.length})
                        </h3>
                      </div>
                      {canAccess('announcements') && (
                        <button
                          type="button"
                          onClick={() => onSelectModule('announcements')}
                          className="text-xs font-semibold text-[#0077F5] hover:underline cursor-pointer"
                        >
                          View All Notices
                        </button>
                      )}
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                      {schoolAnnouncements.length === 0 ? (
                        <p className="md:col-span-3 rounded-xl border border-dashed border-[#D8E0EC] bg-[#F8FAFC] p-4 text-center text-xs text-[#64748B]">
                          No school announcements posted yet.
                        </p>
                      ) : (
                        schoolAnnouncements.slice(0, 3).map((notice) => (
                          <div
                            key={notice.id}
                            className="rounded-xl border border-[#E2E8F2] bg-[#F8FAFC] p-3.5"
                          >
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="font-bold text-[#0077F5]">{notice.audience}</span>
                              <span className="font-semibold text-[#64748B] tabular-nums">
                                {notice.publishedDate}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs font-bold text-[#12151C] line-clamp-1">
                              {notice.title}
                            </p>
                            <p className="mt-1 text-[11px] text-[#475569] line-clamp-2">
                              {notice.message}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 3-Column Analytics Graphs Row (Student Growth Line + Monthly Fee/Attendance Bar + Attendance Donut) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {/* Chart 1: Student Growth Line Chart */}
                <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#12151C]">
                        Student Growth
                      </h3>
                      <p className="text-[11px] text-[#64748B]">Last 6 Months</p>
                    </div>
                    <span className="rounded-lg bg-[#0077F5] px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">
                      {baseCount.toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-3 h-40 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={studentGrowthData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                        <XAxis
                          dataKey="month"
                          tick={{ fontSize: 11, fill: '#64748B' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis hide />
                        <Tooltip
                          formatter={(val) => [Number(val ?? 0).toLocaleString(), 'Students']}
                          contentStyle={{
                            borderRadius: 10,
                            border: '1px solid #E2E8F2',
                            fontSize: 11,
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="students"
                          stroke="#0077F5"
                          strokeWidth={2.5}
                          dot={{ r: 3.5, fill: '#0077F5', strokeWidth: 0 }}
                          activeDot={{ r: 5 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart 2: Monthly Fee Collection (live fee receipts) or Class Attendance */}
                <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#12151C]">
                        {canAccess('fees') ? 'Monthly Fee Collection' : 'Class Attendance Overview'}
                      </h3>
                      <p className="text-[11px] text-[#64748B]">
                        {canAccess('fees') ? 'Live Recorded Receipts (PKR)' : 'Live Attendance Rate by Class (%)'}
                      </p>
                    </div>
                    <span className="rounded-lg bg-[#0077F5]/10 px-2 py-0.5 text-[11px] font-bold text-[#0077F5] tabular-nums">
                      {canAccess('fees') ? formatPKR(kpis.feeCollected) : `${kpis.attendancePct}%`}
                    </span>
                  </div>
                  <div className="mt-3 h-40 w-full">
                    {(() => {
                      if (canAccess('fees')) {
                        const byMonth = new Map<string, number>();
                        schoolFees.forEach((f) => {
                          const key = (f.month || 'Current').slice(0, 8);
                          byMonth.set(key, (byMonth.get(key) || 0) + (f.paidAmount || 0));
                        });
                        const liveFeeData = Array.from(byMonth.entries())
                          .slice(-6)
                          .map(([month, collected]) => ({ month, collected }));
                        if (liveFeeData.length === 0) {
                          return (
                            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-[#E2E8F2] text-xs text-[#64748B]">
                              No fee receipts recorded yet
                            </div>
                          );
                        }
                        return (
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={liveFeeData}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                              <XAxis
                                dataKey="month"
                                tick={{ fontSize: 11, fill: '#64748B' }}
                                axisLine={false}
                                tickLine={false}
                              />
                              <YAxis hide />
                              <Tooltip
                                formatter={(val) => [formatPKR(Number(val ?? 0)), 'Collected']}
                                contentStyle={{
                                  borderRadius: 10,
                                  border: '1px solid #E2E8F2',
                                  fontSize: 11,
                                }}
                              />
                              <Bar
                                dataKey="collected"
                                fill="#0077F5"
                                radius={[6, 6, 0, 0]}
                                maxBarSize={26}
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        );
                      }

                      const byClass = new Map<string, { sum: number; count: number }>();
                      schoolStudents.forEach((s) => {
                        const prev = byClass.get(s.className) || { sum: 0, count: 0 };
                        byClass.set(s.className, {
                          sum: prev.sum + (s.attendanceRate || 0),
                          count: prev.count + 1,
                        });
                      });
                      const liveAttData = Array.from(byClass.entries())
                        .slice(0, 6)
                        .map(([day, v]) => ({
                          day,
                          rate: v.count > 0 ? Math.round(v.sum / v.count) : 0,
                        }));
                      if (liveAttData.length === 0) {
                        return (
                          <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-[#E2E8F2] text-xs text-[#64748B]">
                            No attendance records yet
                          </div>
                        );
                      }
                      return (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={liveAttData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                            <XAxis
                              dataKey="day"
                              tick={{ fontSize: 11, fill: '#64748B' }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis domain={[0, 100]} hide />
                            <Tooltip
                              formatter={(val) => [`${Number(val ?? 0)}%`, 'Attendance']}
                              contentStyle={{
                                borderRadius: 10,
                                border: '1px solid #E2E8F2',
                                fontSize: 11,
                              }}
                            />
                            <Bar dataKey="rate" fill="#0077F5" radius={[6, 6, 0, 0]} maxBarSize={26} />
                          </BarChart>
                        </ResponsiveContainer>
                      );
                    })()}
                  </div>
                </div>

                {/* Chart 3: Attendance Overview Donut */}
                <DonutOverviewCard
                  title="Attendance Overview"
                  subtitle="Today's student roll call"
                  centerValue={`${kpis.attendancePct}%`}
                  centerLabel="Present"
                  data={[
                    { name: 'Present', value: kpis.presentCount, color: '#16A34A' },
                    { name: 'Absent', value: kpis.absentCount, color: '#DC2626' },
                    { name: 'Late / Leave', value: lateOrLeaveCount, color: '#D97706' },
                  ]}
                />
              </div>

              {/* Bottom 2-Column Operational Row: Recent Admissions + Fee/Class Progress Summary */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Left: Recent Admissions Table */}
                <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#12151C]">
                      Recent Admissions
                    </h3>
                    {canAccess('students') && (
                      <button
                        type="button"
                        onClick={() => onSelectModule('students')}
                        className="text-xs font-semibold text-[#0077F5] hover:underline cursor-pointer"
                      >
                        View All
                      </button>
                    )}
                  </div>
                  <div className="mt-3.5 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E5EAF2] text-[11px] text-[#64748B]">
                        <tr>
                          <th className="pb-2.5 font-semibold">#</th>
                          <th className="pb-2.5 font-semibold">Student Name</th>
                          <th className="pb-2.5 font-semibold">Class</th>
                          <th className="pb-2.5 font-semibold">Status</th>
                          <th className="pb-2.5 text-right font-semibold">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {schoolStudents.slice(0, 5).map((st, idx) => (
                          <tr key={st.id}>
                            <td className="py-2.5 text-[#64748B] tabular-nums">{idx + 1}</td>
                            <td className="py-2.5 font-semibold text-[#12151C] whitespace-nowrap">
                              {st.name}
                            </td>
                            <td className="py-2.5 text-[#475569] whitespace-nowrap">
                              {st.className}-{st.section}
                            </td>
                            <td className="py-2.5 whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  (st.status ?? 'Active') === 'Active'
                                    ? 'text-[#16A34A]'
                                    : st.status === 'Pending Approval'
                                    ? 'text-[#D97706]'
                                    : 'text-[#DC2626]'
                                }`}
                              >
                                {(st.status ?? 'Active') === 'Active' ? 'Approved' : st.status}
                              </span>
                            </td>
                            <td className="py-2.5 text-right text-[#64748B] tabular-nums whitespace-nowrap">
                              {st.admissionDate}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Right: Fee Collection Summary (only if fees permitted) or Class Attendance Summary */}
                {canAccess('fees') ? (
                  <ProgressSummaryCard
                    title="Fee Collection Summary"
                    periodLabel="This Month"
                    col1Label="Fee Type"
                    col2Label="Amount"
                    col3Label="Collection"
                    rows={feeSummaryRows}
                    totalRow={{
                      label: 'Total',
                      amountLabel: formatPKR(kpis.feeCollected + kpis.feePending),
                      pct: feeCollectedPct,
                      pendingLabel: `${Math.max(0, 100 - feeCollectedPct)}%`,
                    }}
                  />
                ) : (
                  <ProgressSummaryCard
                    title="Class Attendance Summary"
                    periodLabel="This Term"
                    col1Label="Class"
                    col2Label="Strength"
                    col3Label="Attendance"
                    rows={classProgressRows}
                    totalRow={{
                      label: 'Overall Rate',
                      amountLabel: `${kpis.activeStudentsCount} Students`,
                      pct: kpis.attendancePct,
                      pendingLabel: `${kpis.absentCount} abs`,
                    }}
                  />
                )}
              </div>
            </div>

            {/* Right Contextual Rail (3 Columns: Quick Actions + Upcoming Events) */}
            <div className="space-y-5 xl:col-span-3">
              <QuickActionsPanel
                title="Quick Actions"
                actions={quickActions}
                onViewAll={() => {
                  if (isAccountant && canAccess('fees')) onSelectModule('fees');
                  else if (canAccess('students')) onSelectModule('students');
                }}
              />

              <UpcomingEventsPanel
                title="Upcoming Events"
                events={upcomingEvents}
                onViewAll={() => {
                  if (canAccess('exams')) onSelectModule('exams');
                  else if (canAccess('announcements')) onSelectModule('announcements');
                }}
              />
            </div>
          </div>
        );
      })()}

      {/* ============================================================
          MODULE 2: SCHOOL PROFILE & BRANDING
         ============================================================ */}
      {activeModule === 'branding' && (
        <SchoolBrandingSettingsView schoolId={schoolId} onToast={onToast} />
      )}

      {/* ============================================================
          MODULE 3: ACADEMIC MANAGEMENT (Classes, Subjects, Sessions, Promo)
         ============================================================ */}
      {activeModule === 'academics' && (
        <AcademicsAdvancedView
          schoolId={schoolId}
          onOpenClassModal={() => setClassModalOpen(true)}
          onToast={onToast}
        />
      )}

      {/* ============================================================
          MODULE 4: STUDENTS & ADMISSIONS (Approval, Bulk CSV, History, Print)
         ============================================================ */}
      {activeModule === 'students' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">
                Admissions & Student Registry
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                Students & Admissions ({schoolStudents.length})
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Admit students, approve reception registrations, bulk import via CSV, inspect
                promotion history, and print ID cards or admission forms.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!isTeacher && (
                <>
                  <button
                    type="button"
                    onClick={() => setBulkImportOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E0EC] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Bulk CSV Import</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudentModal({ open: true, editing: null })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isReceptionist ? 'Register Student' : 'Admit Student'}</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F2] bg-white p-4">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
                placeholder="Search by name, admission no, or guardian..."
                className="w-full rounded-xl border border-[#D8E0EC] py-2 pl-10 pr-3.5 text-sm text-[#12151C] focus:border-[#0077F5] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isTeacher && (
                <span className="inline-flex items-center gap-1 rounded-xl border border-[#DCE7F9] bg-[#F4F8FF] px-3 py-2 text-xs font-semibold text-[#0077F5]">
                  <Lock className="h-3.5 w-3.5" />
                  <span>
                    Assigned: {teacherAssignedClasses.length > 0 ? teacherAssignedClasses.join(', ') : 'None'}
                  </span>
                </span>
              )}
              <select
                value={studentClassFilter}
                onChange={(e) => setStudentClassFilter(e.target.value)}
                className="rounded-xl border border-[#D8E0EC] bg-white px-3 py-2 text-xs font-semibold text-[#12151C]"
              >
                <option value="All">
                  {isTeacher ? 'All My Assigned Classes' : 'All Classes'}
                </option>
                {availableClassNames.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <select
                value={studentStatusFilter}
                onChange={(e) =>
                  setStudentStatusFilter(
                    e.target.value as 'All' | 'Active' | 'Pending Approval' | 'Withdrawn'
                  )
                }
                className="rounded-xl border border-[#D8E0EC] bg-white px-3 py-2 text-xs font-semibold text-[#12151C]"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Pending Approval">
                  Pending Approval ({kpis.pendingApprovals})
                </option>
                <option value="Withdrawn">Withdrawn / Transfer</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Admission & Student</th>
                  <th className="px-4 py-3.5 font-semibold">Class</th>
                  <th className="px-4 py-3.5 font-semibold">Guardian & Phone</th>
                  <th className="px-4 py-3.5 font-semibold">Status & Fee</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredStudents.map((stu) => {
                  const st = stu.status ?? 'Active';
                  return (
                    <tr key={stu.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#12151C]">{stu.name}</p>
                        <p className="font-mono text-[11px] text-[#0077F5]">
                          {stu.admissionNo} {stu.dob ? `· DOB ${stu.dob}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-[#12151C]">
                        {stu.className} - {stu.section}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-semibold text-[#12151C]">{stu.guardianName}</p>
                        <p className="text-[11px] text-[#64748B]">{stu.phone}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p
                          className={`font-bold ${
                            st === 'Active'
                              ? 'text-[#16A34A]'
                              : st === 'Pending Approval'
                              ? 'text-[#D97706]'
                              : 'text-[#64748B]'
                          }`}
                        >
                          {st}
                        </p>
                        <p className="text-[11px] text-[#64748B]">Fee: {stu.feeStatus}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {st === 'Pending Approval' && isOwner && (
                            <button
                              type="button"
                              onClick={() => {
                                store.approveStudentAdmission(stu.id);
                                onToast(`Approved admission for ${stu.name}`);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D] cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Approve</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setProfileStudent(stu)}
                            className="rounded-lg border border-[#D8E0EC] px-2.5 py-1.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                          >
                            Profile
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPrintableDoc({
                                kind: 'id-card',
                                template: 'navy',
                                category: 'Student',
                                items: [buildStudentIdCardItem(stu)],
                              })
                            }
                            className="rounded-lg border border-[#D8E0EC] p-1.5 text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                            title="Print Student ID Card"
                          >
                            <IdCard className="h-3.5 w-3.5" />
                          </button>
                          {!isTeacher && (
                            <button
                              type="button"
                              onClick={() => setStudentModal({ open: true, editing: stu })}
                              className="rounded-lg border border-[#D8E0EC] p-1.5 text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                              title="Edit student"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Student Profile & Academic History Drawer Modal */}
          {profileStudent && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-end bg-[#12151C]/60 backdrop-blur-xs"
              onClick={() => setProfileStudent(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-[#E5EAF2] bg-[#12151C] px-5 py-4 text-white">
                  <div className="flex items-center gap-3 min-w-0">
                    {profileStudent.photoUrl ? (
                      <img
                        src={profileStudent.photoUrl}
                        alt={profileStudent.name}
                        className="h-12 w-11 shrink-0 rounded-xl border-2 border-[#0077F5] object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-12 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0077F5] font-display text-sm font-extrabold text-white">
                        {profileStudent.name
                          .split(/\s+/)
                          .map((w) => w[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-base font-bold text-white">
                        {profileStudent.name}
                      </h3>
                      <p className="font-mono text-xs text-[#93C5FD]">
                        {profileStudent.admissionNo} · {profileStudent.className} -{' '}
                        {profileStudent.section}
                      </p>
                      <p className="truncate text-[10px] text-white/65">{branding.schoolName}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProfileStudent(null)}
                    className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
                  <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] p-4">
                    <div>
                      <p className="text-[#64748B]">Registration No</p>
                      <p className="font-mono font-bold text-[#12151C]">
                        {profileStudent.registrationNo || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Gender &amp; DOB</p>
                      <p className="font-semibold text-[#12151C]">
                        {profileStudent.gender || '—'} · {profileStudent.dob || '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Guardian</p>
                      <p className="font-semibold text-[#12151C]">{profileStudent.guardianName}</p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Contact Number</p>
                      <p className="font-mono font-semibold text-[#12151C]">
                        {profileStudent.phone}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-[#64748B]">Location / Residential Address</p>
                      <p className="font-semibold text-[#12151C]">
                        {profileStudent.address || 'On file'}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-[#64748B]">School Campus</p>
                      <p className="font-semibold text-[#12151C]">
                        {branding.schoolName} — {branding.address}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-[#12151C]">Academic &amp; Promotion History</h4>
                    <div className="mt-2 space-y-2">
                      {(profileStudent.history || []).length > 0 ? (
                        profileStudent.history?.map((h, i) => (
                          <div
                            key={i}
                            className="rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] px-3 py-2 text-[#475569]"
                          >
                            {h}
                          </div>
                        ))
                      ) : (
                        <p className="text-[#64748B]">
                          Enrolled in {profileStudent.className} ({profileStudent.academicSession || branding.academicSession})
                        </p>
                      )}
                    </div>
                  </div>
                </div>
                <div className="border-t border-[#E5EAF2] p-4 space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPrintableDoc({
                        kind: 'id-card',
                        template: 'navy',
                        category: 'Student',
                        items: [buildStudentIdCardItem(profileStudent)],
                      });
                      setProfileStudent(null);
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0077F5] py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                  >
                    <IdCard className="h-4 w-4" />
                    <span>Print / Download PVC ID Card</span>
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPrintableDoc({ kind: 'admission-form', student: profileStudent });
                        setProfileStudent(null);
                      }}
                      className="flex-1 rounded-xl border border-[#D8E0EC] bg-[#F8FAFD] py-2 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                    >
                      Print Full Profile (PDF)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        store.updateStudent(profileStudent.id, { status: 'Withdrawn' });
                        onToast(`Marked ${profileStudent.name} as Withdrawn / Transfer`);
                        setProfileStudent(null);
                      }}
                      className="rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                    >
                      Withdraw
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ============================================================
          MODULE 5: TEACHERS, NON-TEACHING STAFF, ATTENDANCE & SALARY SLIPS
         ============================================================ */}
      {activeModule === 'teachers' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">Human Resources & Payroll</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                Teachers, Staff Directory & Salary Slips
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Manage teaching faculty, non-teaching campus staff, daily staff attendance, and
                branded monthly salary slips.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {facultyTab === 'teachers' && (
                <button
                  type="button"
                  onClick={() => setTeacherModal({ open: true, editing: null })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Teacher</span>
                </button>
              )}
              {facultyTab === 'staff' && (
                <button
                  type="button"
                  onClick={() => setStaffMemberModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Non-Teaching Staff</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1 w-fit">
            {(
              [
                { id: 'teachers', label: `Teachers (${schoolTeachers.length})` },
                { id: 'staff', label: `Non-Teaching Staff (${schoolStaffMembers.length})` },
                { id: 'attendance', label: 'Staff Attendance & Salary Slips' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFacultyTab(t.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  facultyTab === t.id
                    ? 'bg-[#12151C] text-white'
                    : 'text-[#475569] hover:text-[#12151C]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {facultyTab === 'teachers' && (
            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Faculty Member</th>
                    <th className="px-4 py-3.5 font-semibold">Subject & Classes</th>
                    <th className="px-4 py-3.5 font-semibold">Qualification</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Salary</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {schoolTeachers.map((t) => {
                    const syncedClasses = resolveTeacherAssignedClasses(t);
                    const periodCount = schoolTimetable.filter(
                      (s) => s.teacherName.trim().toLowerCase() === t.name.trim().toLowerCase()
                    ).length;
                    return (
                      <tr key={t.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-[#12151C]">{t.name}</p>
                          <p className="font-mono text-[11px] text-[#0077F5]">
                            {t.employeeId} · {t.phone}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-xs font-bold text-[#12151C]">{t.subject}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-medium text-[#475569]">
                              {syncedClasses.length > 0 ? syncedClasses.join(', ') : t.assignedClasses}
                            </span>
                            <span className="rounded-md bg-[#EBF4FF] px-1.5 py-0.5 text-[10px] font-bold text-[#0077F5] tabular-nums">
                              {periodCount} daily periods
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#475569]">{t.qualification}</td>
                        <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-[#12151C]">
                          {formatPKR(t.salaryPKR || 55000)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            {isOwner && (
                              <button
                                type="button"
                                onClick={() =>
                                  setTeacherScheduleTarget({
                                    teacherName: t.name,
                                    teacherEmail: t.email,
                                    teacherPhone: t.phone,
                                    subject: t.subject,
                                    teacherRecordId: t.id,
                                    initialAssignedClasses: syncedClasses,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-[#0077F5] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                                title="Assign classes & daily timetable"
                              >
                                <Clock className="h-3.5 w-3.5" />
                                <span>Classes &amp; Schedule</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setPrintableDoc({
                                  kind: 'id-card',
                                  template: 'navy',
                                  category: 'Teacher',
                                  items: [buildTeacherIdCardItem(t)],
                                })
                              }
                              className="rounded-lg border border-[#D8E0EC] p-1.5 text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                              title="Teacher ID Card"
                            >
                              <IdCard className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setTeacherModal({ open: true, editing: t })}
                              className="rounded-lg border border-[#D8E0EC] p-1.5 text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                              title="Edit teacher"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {facultyTab === 'staff' && (
            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Staff Member</th>
                    <th className="px-4 py-3.5 font-semibold">Department & Role</th>
                    <th className="px-4 py-3.5 font-semibold">Contact</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Monthly Salary</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {schoolStaffMembers.map((st) => (
                    <tr key={st.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#12151C]">{st.name}</p>
                        <p className="font-mono text-[11px] text-[#0077F5]">{st.employeeId}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-bold text-[#12151C]">{st.designation}</p>
                        <p className="text-[11px] text-[#64748B]">{st.department}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#475569]">{st.phone}</td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-[#12151C]">
                        {formatPKR(st.salaryPKR)}
                      </td>
                      <td className="px-5 py-3.5 text-right text-xs font-bold">
                        <span className={st.status === 'Active' ? 'text-[#16A34A]' : 'text-[#D97706]'}>
                          {st.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {facultyTab === 'attendance' && (
            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Employee</th>
                    <th className="px-4 py-3.5 font-semibold">Role</th>
                    <th className="px-4 py-3.5 font-semibold">Today&apos;s Attendance</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Salary Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {[
                    ...schoolTeachers.map((t) => ({
                      id: t.id,
                      name: t.name,
                      code: t.employeeId,
                      role: `${t.subject} Teacher`,
                      dept: 'Faculty',
                      salary: t.salaryPKR || 55000,
                    })),
                    ...schoolStaffMembers.map((s) => ({
                      id: s.id,
                      name: s.name,
                      code: s.employeeId,
                      role: s.designation,
                      dept: s.department,
                      salary: s.salaryPKR,
                    })),
                  ].map((emp) => {
                    const currentStatus = store.staffAttendance[emp.id] || 'Present';
                    return (
                      <tr key={emp.id}>
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-[#12151C]">{emp.name}</p>
                          <p className="font-mono text-[11px] text-[#64748B]">{emp.code}</p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#475569]">
                          {emp.role} ({emp.dept})
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap gap-1">
                            {(['Present', 'Absent', 'Late', 'Leave'] as AttendanceStatus[]).map(
                              (st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => store.setStaffAttendance(emp.id, st)}
                                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                                    currentStatus === st
                                      ? st === 'Present'
                                        ? 'bg-[#16A34A] text-white'
                                        : st === 'Absent'
                                        ? 'bg-[#DC2626] text-white'
                                        : st === 'Late'
                                        ? 'bg-[#D97706] text-white'
                                        : 'bg-[#0077F5] text-white'
                                      : 'bg-[#F6F8FC] text-[#475569] hover:text-[#12151C]'
                                  }`}
                                >
                                  {st}
                                </button>
                              )
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setPrintableDoc({
                                kind: 'salary-slip',
                                month: 'November 2026',
                                memberName: emp.name,
                                employeeId: emp.code,
                                designation: emp.role,
                                department: emp.dept,
                                basicSalary: emp.salary,
                                allowances: 4000,
                                deductions: currentStatus === 'Absent' ? 1500 : 0,
                                attendanceDays: currentStatus === 'Absent' ? 25 : 26,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#D8E0EC] px-2.5 py-1.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>Salary Slip</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ============================================================
          MODULE 6: DAILY ATTENDANCE & MULTI-DATE HISTORY
         ============================================================ */}
      {activeModule === 'attendance' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">Student Daily Register &amp; History</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                Daily Student Attendance &amp; History
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Mark Present, Absent, Late, or Leave status per student, review past attendance logs
                by date or class, and export daily registers.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {attendanceTab === 'register' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      store.markStudentsAttendanceBulk(
                        attendanceStudents.map((s) => s.id),
                        'Present'
                      );
                      onToast(`Marked ${attendanceStudents.length} students as Present`);
                    }}
                    className="rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                  >
                    Mark All Present
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPrintableDoc({
                        kind: 'attendance-sheet',
                        date: attendanceDate,
                        classLabel: attendanceClass,
                        rows: attendanceStudents.map((stu) => ({
                          student: stu,
                          status: store.attendance[stu.id] || 'Present',
                        })),
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#12151C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E2432] cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print Sheet</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const scopedHistory = store.attendanceHistory.filter((h) => {
                      if (h.schoolId && h.schoolId !== schoolId) return false;
                      if (attHistoryFrom && h.attendanceDate < attHistoryFrom) return false;
                      if (attHistoryTo && h.attendanceDate > attHistoryTo) return false;
                      if (attHistoryClass !== 'All' && h.className !== attHistoryClass) return false;
                      if (attHistoryStudentId !== 'All' && h.studentId !== attHistoryStudentId) return false;
                      return true;
                    });
                    downloadCSV(
                      `attendance-history-${attHistoryFrom}-to-${attHistoryTo}.csv`,
                      ['Date', 'Student Name', 'Class', 'Section', 'Status'],
                      scopedHistory.map((h) => [
                        h.attendanceDate,
                        h.studentName ||
                          schoolStudents.find((s) => s.id === h.studentId)?.name ||
                          'Student',
                        h.className ||
                          schoolStudents.find((s) => s.id === h.studentId)?.className ||
                          '',
                        h.section ||
                          schoolStudents.find((s) => s.id === h.studentId)?.section ||
                          '',
                        h.status,
                      ])
                    );
                    onToast(`Exported ${scopedHistory.length} attendance history record(s)`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#12151C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E2432] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export History CSV</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1 w-fit">
            {(
              [
                { id: 'register', label: "Today's Daily Register" },
                { id: 'history', label: `Attendance History (${store.attendanceHistory.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setAttendanceTab(t.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  attendanceTab === t.id
                    ? 'bg-[#12151C] text-white'
                    : 'text-[#475569] hover:text-[#12151C]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {attendanceTab === 'register' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F2] bg-white p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="date"
                    value={attendanceDate}
                    onChange={(e) => setAttendanceDate(e.target.value)}
                    className="rounded-xl border border-[#D8E0EC] px-3 py-2 text-xs font-semibold tabular-nums"
                  />
                  <select
                    value={attendanceClass}
                    onChange={(e) => setAttendanceClass(e.target.value)}
                    className="rounded-xl border border-[#D8E0EC] px-3 py-2 text-xs font-semibold"
                  >
                    <option value="All">
                      {isTeacher ? 'All My Assigned Classes' : 'All Classes'}
                    </option>
                    {availableClassNames.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#12151C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={attendanceOnlyAbsent}
                      onChange={(e) => setAttendanceOnlyAbsent(e.target.checked)}
                      className="h-4 w-4 accent-[#DC2626]"
                    />
                    <span>Show Absent Only</span>
                  </label>
                  {isTeacher && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#EBF4FF] px-2.5 py-1 text-[11px] font-bold text-[#0077F5]">
                      <Lock className="h-3 w-3" />
                      <span>
                        My Classes: {teacherAssignedClasses.length > 0 ? teacherAssignedClasses.join(', ') : 'None Assigned'}
                      </span>
                    </span>
                  )}
                </div>
                <p className="text-xs font-semibold tabular-nums text-[#475569]">
                  Present:{' '}
                  <strong className="text-[#16A34A]">
                    {attendanceStudents.filter((s) => (store.attendance[s.id] ?? 'Present') === 'Present').length}
                  </strong>{' '}
                  · Absent:{' '}
                  <strong className="text-[#DC2626]">
                    {attendanceStudents.filter((s) => (store.attendance[s.id] ?? 'Present') === 'Absent').length}
                  </strong>
                </p>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Student</th>
                      <th className="px-4 py-3.5 font-semibold">Class</th>
                      <th className="px-4 py-3.5 font-semibold">Term Rate</th>
                      <th className="px-5 py-3.5 text-right font-semibold">Mark Attendance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {attendanceStudents.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-5 py-10 text-center text-xs text-[#64748B]">
                          {isTeacher && teacherAssignedClasses.length === 0
                            ? 'No classes are assigned to your account yet. Ask School Admin to assign classes.'
                            : 'No active students found for the selected class filter.'}
                        </td>
                      </tr>
                    ) : (
                      attendanceStudents.map((stu) => {
                        const status = store.attendance[stu.id] ?? 'Present';
                        return (
                          <tr key={stu.id}>
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-[#12151C]">{stu.name}</p>
                              <p className="font-mono text-[11px] text-[#64748B]">{stu.admissionNo}</p>
                            </td>
                            <td className="px-4 py-3.5 text-xs font-semibold text-[#475569]">
                              {stu.className} - {stu.section}
                            </td>
                            <td className="px-4 py-3.5 text-xs font-bold tabular-nums text-[#12151C]">
                              {stu.attendanceRate}%
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex justify-end gap-1.5">
                                {(['Present', 'Absent', 'Late', 'Leave'] as AttendanceStatus[]).map(
                                  (st) => (
                                    <button
                                      key={st}
                                      type="button"
                                      onClick={() => store.setStudentAttendance(stu.id, st)}
                                      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                                        status === st
                                          ? st === 'Present'
                                            ? 'bg-[#16A34A] text-white'
                                            : st === 'Absent'
                                            ? 'bg-[#DC2626] text-white'
                                            : st === 'Late'
                                            ? 'bg-[#D97706] text-white'
                                            : 'bg-[#0077F5] text-white'
                                          : 'bg-[#F6F8FC] text-[#475569] hover:text-[#12151C]'
                                      }`}
                                    >
                                      {st}
                                    </button>
                                  )
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            (() => {
              const visibleHistory = store.attendanceHistory.filter((h) => {
                if (h.schoolId && h.schoolId !== schoolId) return false;
                if (attHistoryFrom && h.attendanceDate < attHistoryFrom) return false;
                if (attHistoryTo && h.attendanceDate > attHistoryTo) return false;
                const resolvedCls =
                  h.className || schoolStudents.find((s) => s.id === h.studentId)?.className || '';
                if (attHistoryClass !== 'All' && resolvedCls !== attHistoryClass) return false;
                if (isTeacher && !teacherAssignedClasses.includes(resolvedCls)) return false;
                if (attHistoryStudentId !== 'All' && h.studentId !== attHistoryStudentId) return false;
                return true;
              });
              const countByStatus = {
                Present: visibleHistory.filter((h) => h.status === 'Present').length,
                Absent: visibleHistory.filter((h) => h.status === 'Absent').length,
                Late: visibleHistory.filter((h) => h.status === 'Late').length,
                Leave: visibleHistory.filter((h) => h.status === 'Leave').length,
              };
              return (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F2] bg-white p-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="date"
                        value={attHistoryFrom}
                        onChange={(e) => setAttHistoryFrom(e.target.value)}
                        className="rounded-xl border border-[#D8E0EC] px-3 py-2 text-xs font-semibold tabular-nums"
                      />
                      <span className="text-xs font-semibold text-[#64748B]">to</span>
                      <input
                        type="date"
                        value={attHistoryTo}
                        onChange={(e) => setAttHistoryTo(e.target.value)}
                        className="rounded-xl border border-[#D8E0EC] px-3 py-2 text-xs font-semibold tabular-nums"
                      />
                      <select
                        value={attHistoryClass}
                        onChange={(e) => setAttHistoryClass(e.target.value)}
                        className="rounded-xl border border-[#D8E0EC] px-3 py-2 text-xs font-semibold"
                      >
                        <option value="All">
                          {isTeacher ? 'All My Assigned Classes' : 'All Classes'}
                        </option>
                        {availableClassNames.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                      <select
                        value={attHistoryStudentId}
                        onChange={(e) => setAttHistoryStudentId(e.target.value)}
                        className="rounded-xl border border-[#D8E0EC] px-3 py-2 text-xs font-semibold"
                      >
                        <option value="All">All Students</option>
                        {schoolStudents.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.className})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setAttHistoryLoading(true);
                          void store
                            .fetchAttendanceHistory({
                              fromDate: attHistoryFrom,
                              toDate: attHistoryTo,
                              className: attHistoryClass !== 'All' ? attHistoryClass : undefined,
                              studentId:
                                attHistoryStudentId !== 'All' ? attHistoryStudentId : undefined,
                            })
                            .finally(() => setAttHistoryLoading(false));
                        }}
                        className="rounded-xl bg-[#0077F5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                      >
                        {attHistoryLoading ? 'Loading…' : 'Load History'}
                      </button>
                    </div>
                    <p className="text-xs font-semibold tabular-nums text-[#475569]">
                      Present: <strong className="text-[#16A34A]">{countByStatus.Present}</strong> ·{' '}
                      Absent: <strong className="text-[#DC2626]">{countByStatus.Absent}</strong> ·{' '}
                      Late: <strong className="text-[#D97706]">{countByStatus.Late}</strong> ·{' '}
                      Leave: <strong className="text-[#0077F5]">{countByStatus.Leave}</strong>
                    </p>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                        <tr>
                          <th className="px-5 py-3.5 font-semibold">Date</th>
                          <th className="px-4 py-3.5 font-semibold">Student</th>
                          <th className="px-4 py-3.5 font-semibold">Class</th>
                          <th className="px-5 py-3.5 text-right font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {visibleHistory.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-5 py-10 text-center text-xs text-[#64748B]">
                              No attendance history entries found for the selected date range and filters.
                            </td>
                          </tr>
                        ) : (
                          visibleHistory.map((h) => {
                            const matchedStudent = schoolStudents.find((s) => s.id === h.studentId);
                            return (
                              <tr key={h.id} className="hover:bg-[#F8FAFC]">
                                <td className="px-5 py-3 font-mono text-xs font-semibold text-[#12151C] tabular-nums">
                                  {h.attendanceDate}
                                </td>
                                <td className="px-4 py-3 text-xs font-semibold text-[#12151C]">
                                  {h.studentName || matchedStudent?.name || 'Student'}
                                </td>
                                <td className="px-4 py-3 text-xs text-[#475569]">
                                  {h.className || matchedStudent?.className || '—'}{' '}
                                  {h.section || matchedStudent?.section
                                    ? `- ${h.section || matchedStudent?.section}`
                                    : ''}
                                </td>
                                <td className="px-5 py-3 text-right text-xs font-bold">
                                  <span
                                    className={
                                      h.status === 'Present'
                                        ? 'text-[#16A34A]'
                                        : h.status === 'Absent'
                                        ? 'text-[#DC2626]'
                                        : h.status === 'Late'
                                        ? 'text-[#D97706]'
                                        : 'text-[#0077F5]'
                                    }
                                  >
                                    {h.status}
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()
          )}
        </>
      )}

      {/* ============================================================
          MODULE 7: EXAMS, SCHEDULES, AUTO-RANKING & REPORT CARDS
         ============================================================ */}
      {activeModule === 'exams' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">Examinations & Assessment Cell</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                Exams, Class Ranking & Report Cards
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Schedule exams with start &amp; end dates, notify parents, students &amp; teachers,
                enter subject marks, auto-calculate rank ({branding.passingPercentage}% passing criteria),
                and print branded report cards.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setExamScheduleModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Create Exam Schedule</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1 w-fit">
              {(
                [
                  { id: 'marks', label: `Marks & Report Cards (${rankedExams.length})` },
                  { id: 'schedules', label: `Exam Schedules (${schoolExamSchedules.length})` },
                  { id: 'merit', label: 'Position Holders & Fail List' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setExamTab(t.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                    examTab === t.id
                      ? 'bg-[#12151C] text-white'
                      : 'text-[#475569] hover:text-[#12151C]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {isTeacher && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7F9] bg-[#F4F8FF] px-3 py-2 text-xs font-semibold text-[#0077F5]">
                <Lock className="h-3.5 w-3.5" />
                <span>
                  Scoped to Assigned Classes: {teacherAssignedClasses.join(', ') || 'None'}
                </span>
              </span>
            )}
          </div>

          {examTab === 'marks' && (
            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                  <tr>
                    <th className="px-4 py-3.5 font-semibold">Rank</th>
                    <th className="px-4 py-3.5 font-semibold">Student</th>
                    <th className="px-3 py-3.5 text-right font-semibold">Math</th>
                    <th className="px-3 py-3.5 text-right font-semibold">Eng</th>
                    <th className="px-3 py-3.5 text-right font-semibold">Sci</th>
                    <th className="px-3 py-3.5 text-right font-semibold">Comp</th>
                    <th className="px-3 py-3.5 text-right font-semibold">Urdu</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Total / %</th>
                    <th className="px-4 py-3.5 font-semibold">Result</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {rankedExams.map((ex) => (
                    <tr key={ex.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3.5 font-display font-bold text-[#0077F5] tabular-nums">
                        #{ex.rank}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#12151C]">{ex.studentName}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {ex.className} - {ex.section}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-xs">
                        {ex.absent ? 'ABS' : ex.marks.Mathematics}
                      </td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-xs">
                        {ex.absent ? 'ABS' : ex.marks.English}
                      </td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-xs">
                        {ex.absent ? 'ABS' : ex.marks.Science}
                      </td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-xs">
                        {ex.absent ? 'ABS' : ex.marks.Computer}
                      </td>
                      <td className="px-3 py-3.5 text-right tabular-nums text-xs">
                        {ex.absent ? 'ABS' : ex.marks.Urdu}
                      </td>
                      <td className="px-4 py-3.5 text-right text-xs font-bold tabular-nums text-[#12151C]">
                        {ex.total}/500 ({ex.pct}%)
                      </td>
                      <td className="px-4 py-3.5 text-xs font-bold">
                        <span className={ex.passed ? 'text-[#16A34A]' : 'text-[#DC2626]'}>
                          {ex.grade} · {ex.absent ? 'Absent' : ex.passed ? 'Pass' : 'Fail'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setExamModalRecord(ex)}
                            className="rounded-lg border border-[#D8E0EC] px-2.5 py-1.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                          >
                            Edit Marks
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPrintableDoc({
                                kind: 'report-card',
                                exam: ex,
                                student: schoolStudents.find((s) => s.id === ex.studentId),
                                rank: ex.rank,
                                totalInClass: rankedExams.length,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0077F5] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>Report Card</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {examTab === 'schedules' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {schoolExamSchedules.map((sch) => (
                <div
                  key={sch.id}
                  className="rounded-2xl border border-[#E2E8F2] bg-white p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0077F5]">{sch.examType}</span>
                      <span className="font-semibold text-[#16A34A]">{sch.status}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-bold text-[#12151C]">
                      {sch.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                      {sch.startDate} to {sch.endDate} · {sch.className}
                    </p>
                    <p className="mt-2 text-xs text-[#475569] tabular-nums">
                      Total Marks: {sch.totalMarksPerSubject} · Passing: {sch.passingMarksPerSubject}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {examTab === 'merit' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
                <h3 className="font-display text-base font-bold text-[#12151C]">
                  Top Position Holders
                </h3>
                <div className="mt-4 space-y-2.5">
                  {rankedExams.slice(0, 3).map((top) => (
                    <div
                      key={top.id}
                      className="flex items-center justify-between rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] p-3.5"
                    >
                      <div>
                        <p className="text-xs font-bold text-[#0077F5]">Position #{top.rank}</p>
                        <p className="text-sm font-bold text-[#12151C]">{top.studentName}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {top.className} - {top.section}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-lg font-extrabold text-[#12151C] tabular-nums">
                          {top.pct}%
                        </p>
                        <p className="text-xs font-bold text-[#16A34A]">Grade {top.grade}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
                <h3 className="font-display text-base font-bold text-[#12151C]">
                  Students Requiring Academic Support (Below {branding.passingPercentage}%)
                </h3>
                <div className="mt-4 space-y-2.5">
                  {rankedExams.filter((r) => !r.passed).length === 0 ? (
                    <p className="rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] p-4 text-xs font-medium text-[#16A34A]">
                      100% Pass Rate — All evaluated students met the {branding.passingPercentage}%
                      passing threshold.
                    </p>
                  ) : (
                    rankedExams
                      .filter((r) => !r.passed)
                      .map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs"
                        >
                          <span className="font-bold text-[#12151C]">{f.studentName}</span>
                          <span className="font-bold text-[#DC2626] tabular-nums">
                            {f.absent ? 'ABSENT' : `${f.pct}% (Fail)`}
                          </span>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ============================================================
          MODULE 8: DAILY PERIOD TIMETABLE (Breaks, Campus Dismissal & Editing)
         ============================================================ */}
      {activeModule === 'timetable' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">
                {isTeacher ? 'Personal Teaching Schedule' : 'Daily Period & Break Scheduling'}
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                {isTeacher ? `My Daily Teaching Timetable (${account.fullName})` : 'Daily School Timetable'}
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                {isTeacher
                  ? 'Displays your daily teaching periods, break intervals, timings, and assigned rooms.'
                  : 'Configure daily period order, start & end times, campus recess/break blocks, and school dismissal timing.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E0EC] bg-white px-4 py-2.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Timetable</span>
              </button>
              {!isTeacher && isOwner && schoolTeachers.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const chosen =
                      schoolTeachers.find((t) => t.name === timetableTeacherFilter) ||
                      schoolTeachers[0];
                    setTeacherScheduleTarget({
                      teacherName: chosen.name,
                      teacherEmail: chosen.email,
                      teacherPhone: chosen.phone,
                      subject: chosen.subject,
                      teacherRecordId: chosen.id,
                      initialAssignedClasses: resolveTeacherAssignedClasses(chosen),
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#12151C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E2432] cursor-pointer"
                >
                  <Clock className="h-4 w-4" />
                  <span>Assign Teacher Schedule</span>
                </button>
              )}
              {!isTeacher && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTimetableSlot(null);
                    setTimetableModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Daily Period / Break</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE7F9] bg-[#F4F8FF] px-5 py-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-[#12151C]">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#0077F5]">
                <Clock className="h-4 w-4" /> School Timings: {branding.schoolTimings || '08:00 AM – 01:45 PM'}
              </span>
              {(branding.breakSchedule || []).length > 0 && (
                <span className="text-[#475569]">
                  · Breaks:{' '}
                  <strong className="text-[#12151C]">
                    {(branding.breakSchedule || [])
                      .map((b) => `${b.label} (${b.startTime}–${b.endTime})`)
                      .join(', ')}
                  </strong>
                </span>
              )}
            </div>
            <span className="rounded-lg bg-white px-3 py-1 font-bold text-[#12151C] border border-[#DCE7F9] tabular-nums">
              Campus Dismissal / Off-Time: {branding.dismissalTime || '01:45 PM'}
            </span>
          </div>

          {isTeacher ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F2] bg-white p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#0077F5]">
                  <Lock className="h-3.5 w-3.5" /> Assigned Classes:
                </span>
                {teacherAssignedClasses.length > 0 ? (
                  teacherAssignedClasses.map((cls) => (
                    <span
                      key={cls}
                      className="rounded-lg bg-[#F6F8FC] px-2.5 py-1 font-semibold text-[#12151C] border border-[#E2E8F2]"
                    >
                      {cls}
                    </span>
                  ))
                ) : (
                  <span className="text-rose-600 font-semibold">No classes assigned</span>
                )}
              </div>
              <span className="text-xs font-bold text-[#12151C] tabular-nums">
                Total Daily Periods: <span className="text-[#0077F5]">{teacherOwnTimetable.length}</span>
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F2] bg-white p-4">
              <div className="flex items-center gap-1 rounded-xl bg-[#F6F8FC] p-1">
                <button
                  type="button"
                  onClick={() => setTimetableMode('class')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    timetableMode === 'class' ? 'bg-[#12151C] text-white' : 'text-[#475569]'
                  }`}
                >
                  Class-Wise Schedule
                </button>
                <button
                  type="button"
                  onClick={() => setTimetableMode('teacher')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    timetableMode === 'teacher' ? 'bg-[#12151C] text-white' : 'text-[#475569]'
                  }`}
                >
                  Teacher-Wise Schedule
                </button>
              </div>

              {timetableMode === 'class' ? (
                <select
                  value={timetableClassFilter}
                  onChange={(e) => setTimetableClassFilter(e.target.value)}
                  className="rounded-xl border border-[#D8E0EC] px-3.5 py-2 text-xs font-semibold text-[#12151C]"
                >
                  <option value="">All Classes</option>
                  {allSchoolClassNames.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={timetableTeacherFilter}
                  onChange={(e) => setTimetableTeacherFilter(e.target.value)}
                  className="rounded-xl border border-[#D8E0EC] px-3.5 py-2 text-xs font-semibold text-[#12151C]"
                >
                  {schoolTeachers.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name} ({t.subject})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Period / Slot</th>
                  <th className="px-4 py-3.5 font-semibold">Timing</th>
                  <th className="px-4 py-3.5 font-semibold">Subject / Activity</th>
                  <th className="px-4 py-3.5 font-semibold">Class &amp; Room</th>
                  <th className="px-4 py-3.5 font-semibold">Teacher</th>
                  {!isTeacher && <th className="px-5 py-3.5 text-right font-semibold">Edit</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredTimetable.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isTeacher ? 5 : 6}
                      className="px-5 py-10 text-center text-xs text-[#64748B]"
                    >
                      No daily periods configured yet. Click &ldquo;Add Daily Period / Break&rdquo; to
                      build your campus daily schedule.
                    </td>
                  </tr>
                ) : (
                  filteredTimetable.map((slot) => {
                    const isBreak = slot.slotType === 'Break';
                    return (
                      <tr
                        key={slot.id}
                        className={isBreak ? 'bg-[#0077F5]/[0.05]' : 'hover:bg-[#F8FAFC]'}
                      >
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span
                            className={`text-xs font-bold ${
                              isBreak ? 'text-[#0077F5]' : 'text-[#12151C]'
                            }`}
                          >
                            {isBreak ? `Break (After P${slot.period})` : `Period ${slot.period}`}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#475569] tabular-nums whitespace-nowrap">
                          {slot.timeRange}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-bold text-[#12151C]">
                          {slot.subject}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#475569]">
                          {isBreak
                            ? `${slot.className} · ${slot.room}`
                            : `${slot.className} - ${slot.section} · ${slot.room}`}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-[#0077F5]">
                          {isBreak ? 'Campus Recess' : slot.teacherName}
                        </td>
                        {!isTeacher && (
                          <td className="px-5 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTimetableSlot(slot);
                                setTimetableModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#D8E0EC] px-2.5 py-1.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ============================================================
          MODULE 9: FEES, VOUCHERS, RECEIPTS & FEE STRUCTURES
         ============================================================ */}
      {activeModule === 'fees' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">Tuition & Accounts Billing</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                Fee Collection, Challans & Fee Structures
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Configure per-class tuition structures, auto-generate fee vouchers upon student
                admission, track Paid / Partial / Pending / Free students, and auto-sync Fee Income.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFeeModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Generate Fee Voucher / Payment</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1">
              <button
                type="button"
                onClick={() => setFeeTab('collection')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  feeTab === 'collection' ? 'bg-[#12151C] text-white' : 'text-[#475569]'
                }`}
              >
                Fee Receipts & Defaulters ({schoolFees.length})
              </button>
              <button
                type="button"
                onClick={() => setFeeTab('structure')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  feeTab === 'structure' ? 'bg-[#12151C] text-white' : 'text-[#475569]'
                }`}
              >
                Class-Wise Fee Structure ({schoolFeeStructures.length})
              </button>
            </div>

            {feeTab === 'collection' && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={feeClassFilter}
                  onChange={(e) => setFeeClassFilter(e.target.value)}
                  className="rounded-xl border border-[#E2E8F2] bg-white px-3 py-2 text-xs font-semibold text-[#12151C]"
                >
                  <option value="All">All Classes</option>
                  {allSchoolClassNames.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1">
                  {(['All', 'Paid', 'Partial', 'Pending', 'Free'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setFeeStatusFilter(st)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        feeStatusFilter === st ? 'bg-[#0077F5] text-white' : 'text-[#475569]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {feeTab === 'collection' ? (
            <div className="space-y-4">
              {classFeeSummary.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {classFeeSummary.map((cls) => (
                    <button
                      key={cls.className}
                      type="button"
                      onClick={() =>
                        setFeeClassFilter((prev) =>
                          prev === cls.className ? 'All' : cls.className
                        )
                      }
                      className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                        feeClassFilter === cls.className
                          ? 'border-[#0077F5] bg-[#0077F5]/[0.04]'
                          : 'border-[#E2E8F2] bg-white hover:border-[#0077F5]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#12151C]">{cls.className}</span>
                        <span className="font-semibold text-[#64748B] tabular-nums">
                          {cls.paidCount}/{cls.totalCount} cleared
                        </span>
                      </div>
                      <p className="mt-2 font-display text-base font-bold text-[#16A34A] tabular-nums">
                        {formatPKR(cls.collected)}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold text-[#DC2626] tabular-nums">
                        Pending Due: {formatPKR(cls.due)}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Voucher / Student</th>
                      <th className="px-4 py-3.5 font-semibold">Month & Mode</th>
                      <th className="px-4 py-3.5 text-right font-semibold">Fee / Disc / Fine</th>
                      <th className="px-4 py-3.5 text-right font-semibold">Paid / Due</th>
                      <th className="px-4 py-3.5 font-semibold">Status</th>
                      <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {filteredFees.map((f) => (
                      <tr key={f.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-[#12151C]">{f.studentName}</p>
                          <p className="font-mono text-[11px] text-[#0077F5]">
                            {f.receiptNo} · {f.className}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#475569]">
                          <p className="font-semibold text-[#12151C]">{f.month}</p>
                          <p className="text-[11px] text-[#64748B]">{f.paymentMethod || 'Cash'}</p>
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs tabular-nums">
                          <p className="font-semibold text-[#12151C]">{formatPKR(f.totalFee)}</p>
                          {((f.discountPKR || 0) > 0 || (f.lateFinePKR || 0) > 0) && (
                            <p className="text-[11px] text-[#64748B]">
                              -{f.discountPKR || 0} / +{f.lateFinePKR || 0}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs tabular-nums">
                          <p className="font-bold text-[#16A34A]">{formatPKR(f.paidAmount)}</p>
                          {f.dueAmount > 0 && (
                            <p className="font-semibold text-[#DC2626]">
                              Due {formatPKR(f.dueAmount)}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-bold">
                          <span
                            className={
                              f.status === 'Paid'
                                ? 'text-[#16A34A]'
                                : f.status === 'Free'
                                ? 'text-[#0077F5]'
                                : f.status === 'Partial'
                                ? 'text-[#D97706]'
                                : 'text-[#DC2626]'
                            }
                          >
                            {f.status === 'Free' ? 'Free (Waived)' : f.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex justify-end gap-1.5">
                            {f.status !== 'Paid' && f.status !== 'Free' && (
                              <>
                                <button
                                  type="button"
                                  disabled={isReadOnlyExpired}
                                  onClick={() => {
                                    if (!guardWrite('record fee payments')) return;
                                    setPartialPaymentFee(f);
                                  }}
                                  className="rounded-lg border border-[#0077F5] bg-[#EBF4FF] px-2.5 py-1.5 text-xs font-semibold text-[#0077F5] hover:bg-[#0077F5] hover:text-white disabled:opacity-50 cursor-pointer"
                                >
                                  Pay / Partial
                                </button>
                                <button
                                  type="button"
                                  disabled={isReadOnlyExpired}
                                  onClick={() => {
                                    if (!guardWrite('mark fees paid')) return;
                                    store.markFeePaid(f.id);
                                    onToast(`Marked ${f.receiptNo} as Paid & synced Fee Income`);
                                  }}
                                  className="rounded-lg bg-[#16A34A] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D] disabled:opacity-50 cursor-pointer"
                                >
                                  Mark Paid
                                </button>
                              </>
                            )}
                            {(f.status === 'Paid' || f.status === 'Partial') && (
                              <button
                                type="button"
                                onClick={() => setPartialPaymentFee(f)}
                                className="rounded-lg border border-[#D8E0EC] px-2.5 py-1.5 text-xs font-semibold text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                                title="View payment installment history"
                              >
                                History
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isReadOnlyExpired}
                              onClick={() => {
                                if (!guardWrite('print or download receipts')) return;
                                setPrintableDoc({
                                  kind:
                                    f.status === 'Paid' || f.status === 'Free'
                                      ? 'fee-receipt'
                                      : 'fee-voucher',
                                  fee: f,
                                  student: schoolStudents.find((s) => s.id === f.studentId),
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#D8E0EC] px-2.5 py-1.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] disabled:opacity-50 cursor-pointer"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              <span>
                                {f.status === 'Paid' || f.status === 'Free' ? 'Receipt' : 'Voucher'}
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleAddFeeStructure}
                className="space-y-4 rounded-2xl border border-[#E2E8F2] bg-white p-5 lg:col-span-4 h-fit"
              >
                <h3 className="font-display text-base font-bold text-[#12151C]">
                  Add Fee Structure Item
                </h3>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#12151C]">Class</label>
                  <select
                    value={newFsClass}
                    onChange={(e) => setNewFsClass(e.target.value)}
                    className="w-full rounded-xl border border-[#D8E0EC] px-3 py-2 text-sm"
                  >
                    {['All Classes', ...allSchoolClassNames].map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#12151C]">
                    Fee Type
                  </label>
                  <select
                    value={newFsType}
                    onChange={(e) => setNewFsType(e.target.value as FeeStructureItem['feeType'])}
                    className="w-full rounded-xl border border-[#D8E0EC] px-3 py-2 text-sm"
                  >
                    {(
                      [
                        'Monthly Tuition',
                        'Admission Fee',
                        'Annual Charges',
                        'Examination Fee',
                        'Computer Lab',
                        'Transport Fee',
                        'Library Fee',
                      ] as FeeStructureItem['feeType'][]
                    ).map((ft) => (
                      <option key={ft} value={ft}>
                        {ft}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#12151C]">
                      Frequency
                    </label>
                    <select
                      value={newFsFreq}
                      onChange={(e) =>
                        setNewFsFreq(e.target.value as FeeStructureItem['frequency'])
                      }
                      className="w-full rounded-xl border border-[#D8E0EC] px-3 py-2 text-sm"
                    >
                      <option value="Monthly">Monthly</option>
                      <option value="Annual">Annual</option>
                      <option value="One-Time">One-Time</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#12151C]">
                      Amount (PKR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={newFsAmount}
                      onChange={(e) => setNewFsAmount(e.target.value)}
                      className="w-full rounded-xl border border-[#D8E0EC] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#0077F5] py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                >
                  Save Fee Structure
                </button>
              </form>

              <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white lg:col-span-8">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Class</th>
                      <th className="px-4 py-3 font-semibold">Fee Head</th>
                      <th className="px-4 py-3 font-semibold">Frequency</th>
                      <th className="px-4 py-3 text-right font-semibold">Amount</th>
                      <th className="px-4 py-3 text-right font-semibold">Edit Fee</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {schoolFeeStructures.map((fs) => {
                      const isEditing = editingFsId === fs.id;
                      return (
                        <tr key={fs.id}>
                          <td className="px-4 py-3 font-semibold text-[#12151C]">{fs.className}</td>
                          <td className="px-4 py-3 text-xs text-[#475569]">{fs.feeType}</td>
                          <td className="px-4 py-3 text-xs text-[#64748B]">{fs.frequency}</td>
                          <td className="px-4 py-3 text-right font-bold tabular-nums text-[#0077F5]">
                            {isEditing ? (
                              <input
                                type="number"
                                min={0}
                                value={editingFsAmount}
                                onChange={(e) => setEditingFsAmount(e.target.value)}
                                className="w-28 rounded-lg border border-[#0077F5] px-2 py-1 text-right text-xs font-bold text-[#12151C] tabular-nums"
                              />
                            ) : (
                              formatPKR(fs.amountPKR)
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    store.updateFeeStructure(fs.id, {
                                      amountPKR: Math.max(0, Number(editingFsAmount) || 0),
                                    });
                                    setEditingFsId(null);
                                    onToast(`Updated ${fs.className} ${fs.feeType} fee`);
                                  }}
                                  className="rounded-lg bg-[#16A34A] px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingFsId(null)}
                                  className="rounded-lg border border-[#D8E0EC] px-2 py-1 text-xs font-semibold text-[#475569] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingFsId(fs.id);
                                  setEditingFsAmount(String(fs.amountPKR));
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#D8E0EC] px-2.5 py-1 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* ============================================================
          MODULE 10: INCOME & EXPENSES DUAL LEDGER
         ============================================================ */}
      {activeModule === 'expenses' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">School Financial Accounting</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                Income & Expenses Ledger
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Monitor all institutional inflows (tuition fees + other income) against payroll and
                operational expenses.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setPrintableDoc({
                    kind: 'financial-statement',
                    periodLabel: `Academic Session ${branding.academicSession}`,
                    feeCollected: kpis.feeCollected,
                    otherIncome: kpis.otherIncome,
                    incomes: schoolIncomes,
                    expenses: schoolExpenses,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#12151C] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E2432] cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Financial Statement</span>
              </button>
              <button
                type="button"
                onClick={() => setIncomeModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E0EC] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Log Income</span>
              </button>
              <button
                type="button"
                onClick={() => setExpenseModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Record Expense</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
              <p className="text-xs font-semibold text-[#64748B]">Total Institutional Income</p>
              <p className="mt-2 font-display text-2xl font-bold text-[#16A34A] tabular-nums">
                {formatPKR(kpis.totalIncome)}
              </p>
              <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                Fees {formatPKR(kpis.feeCollected)} + Other {formatPKR(kpis.otherIncome)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
              <p className="text-xs font-semibold text-[#64748B]">Total Operational Expenses</p>
              <p className="mt-2 font-display text-2xl font-bold text-[#DC2626] tabular-nums">
                {formatPKR(kpis.totalExpenses)}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">{schoolExpenses.length} vouchers logged</p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
              <p className="text-xs font-semibold text-[#64748B]">Net Financial Balance</p>
              <p
                className={`mt-2 font-display text-2xl font-bold tabular-nums ${
                  kpis.netCashflow >= 0 ? 'text-[#0077F5]' : 'text-[#DC2626]'
                }`}
              >
                {formatPKR(kpis.netCashflow)}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">Real-time profit & loss standing</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1">
              <button
                type="button"
                onClick={() => setLedgerTab('expenses')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  ledgerTab === 'expenses' ? 'bg-[#12151C] text-white' : 'text-[#475569]'
                }`}
              >
                Expense Vouchers ({schoolExpenses.length})
              </button>
              <button
                type="button"
                onClick={() => setLedgerTab('income')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  ledgerTab === 'income' ? 'bg-[#12151C] text-white' : 'text-[#475569]'
                }`}
              >
                School Income ({schoolIncomes.length})
              </button>
            </div>
            {ledgerTab === 'expenses' && (
              <select
                value={expenseCategoryFilter}
                onChange={(e) => setExpenseCategoryFilter(e.target.value)}
                className="rounded-xl border border-[#D8E0EC] bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="All">All Expense Categories</option>
                {[
                  'Teacher Salaries',
                  'Staff Salaries',
                  'Utilities',
                  'Maintenance',
                  'Stationery',
                  'Lab & Supplies',
                  'Transport & Events',
                  'Other',
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>

          {ledgerTab === 'expenses' ? (
            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Voucher & Description</th>
                    <th className="px-4 py-3.5 font-semibold">Category</th>
                    <th className="px-4 py-3.5 font-semibold">Paid To & Date</th>
                    <th className="px-4 py-3.5 text-right font-semibold">Amount</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Payment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredExpenses.map((exp) => (
                    <tr key={exp.id}>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#12151C]">{exp.title}</p>
                        <p className="font-mono text-[11px] text-[#64748B]">{exp.voucherNo}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-[#475569]">
                        {exp.category}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#64748B]">
                        {exp.paidTo} · <span className="tabular-nums">{exp.date}</span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold tabular-nums text-[#12151C]">
                        {formatPKR(exp.amountPKR)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => store.toggleExpenseStatus(exp.id)}
                          className={`rounded-lg border border-[#D8E0EC] px-2.5 py-1 text-xs font-bold cursor-pointer ${
                            exp.status === 'Paid' ? 'text-[#16A34A]' : 'text-[#D97706]'
                          }`}
                        >
                          {exp.status}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Receipt & Title</th>
                    <th className="px-4 py-3.5 font-semibold">Category</th>
                    <th className="px-4 py-3.5 font-semibold">Received From & Date</th>
                    <th className="px-5 py-3.5 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {schoolIncomes.map((inc) => (
                    <tr key={inc.id}>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#12151C]">{inc.title}</p>
                        <p className="font-mono text-[11px] text-[#0077F5]">{inc.receiptNo}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-[#475569]">
                        {inc.category}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#64748B]">
                        {inc.receivedFrom} · <span className="tabular-nums">{inc.date}</span> (
                        {inc.paymentMethod})
                      </td>
                      <td className="px-5 py-3.5 text-right font-bold tabular-nums text-[#16A34A]">
                        + {formatPKR(inc.amountPKR)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ============================================================
          MODULE 11: ID CARDS, CERTIFICATES & PDF CENTER
         ============================================================ */}
      {activeModule === 'documents' && (
        <DocumentsAndCardsView
          schoolId={schoolId}
          onOpenDocument={(doc) => setPrintableDoc(doc)}
          onToast={onToast}
        />
      )}

      {/* ============================================================
          MODULE 12: ANNOUNCEMENTS & NOTIFICATIONS
         ============================================================ */}
      {activeModule === 'announcements' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">Campus Communications</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                Announcements & Notice Board
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Publish notices across Notice Board, Parent/Student Portals, Email & SMS/WhatsApp
                channels.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNoticeModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Publish Notice</span>
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1 w-fit">
            {['All', 'Everyone', 'Teachers Only', 'Administration', 'Parents & Students'].map(
              (aud) => (
                <button
                  key={aud}
                  type="button"
                  onClick={() => setNoticeAudienceFilter(aud)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    noticeAudienceFilter === aud ? 'bg-[#12151C] text-white' : 'text-[#475569]'
                  }`}
                >
                  {aud}
                </button>
              )
            )}
          </div>

          <div className="space-y-3">
            {filteredAnnouncements.map((notice) => (
              <div key={notice.id} className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#0077F5]">{notice.audience}</span>
                      <span className="text-[#CBD5E1]">·</span>
                      <span className="font-semibold text-[#12151C]">{notice.priority}</span>
                      {notice.channel && (
                        <>
                          <span className="text-[#CBD5E1]">·</span>
                          <span className="text-[#64748B]">{notice.channel}</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-bold text-[#12151C]">
                      {notice.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                      {notice.message}
                    </p>
                    <p className="mt-2 text-[11px] text-[#64748B] tabular-nums">
                      Posted by {notice.authorName} on {notice.publishedDate} · Valid until{' '}
                      {notice.expiryDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => store.toggleAnnouncementPin(notice.id)}
                      className={`rounded-lg border p-1.5 cursor-pointer ${
                        notice.pinned
                          ? 'border-[#0077F5] bg-[#0077F5]/10 text-[#0077F5]'
                          : 'border-[#D8E0EC] text-[#64748B]'
                      }`}
                      title="Pin / Unpin"
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ============================================================
          MODULE 13: REPORTS & EXPORTS HUB (1D / 7D / 1M / 1Y)
         ============================================================ */}
      {activeModule === 'reports' && (() => {
        const rangeLabel =
          reportRange === '1d'
            ? 'Today (1 Day)'
            : reportRange === '7d'
            ? 'Last 7 Days'
            : reportRange === '1m'
            ? 'Last 1 Month'
            : 'Last 1 Year';
        const rangedFees = schoolFees.filter(
          (f) => f.paymentDate && f.paymentDate !== '—' && f.paymentDate >= reportCutoffDate
        );
        const rangedIncomes = schoolIncomes.filter((i) => !i.date || i.date >= reportCutoffDate);
        const rangedExpenses = schoolExpenses.filter((e) => !e.date || e.date >= reportCutoffDate);
        const rangedAttendance = store.attendanceHistory.filter(
          (a) => (!a.schoolId || a.schoolId === schoolId) && a.attendanceDate >= reportCutoffDate
        );
        const rangedFeeCollected = rangedFees.reduce((s, f) => s + (f.paidAmount || 0), 0);
        const rangedOtherIncome = rangedIncomes.reduce((s, i) => s + (i.amountPKR || 0), 0);
        const rangedExpensesTotal = rangedExpenses.reduce((s, e) => s + (e.amountPKR || 0), 0);

        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#0077F5]">Data Analytics & Export Center</p>
                <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                  School Reports & CSV / PDF Exports
                </h1>
                <p className="mt-1 text-sm text-[#475569]">
                  Filter financial &amp; attendance reports by timeframe ({rangeLabel}) and export
                  audit-ready CSV sheets or printable PDF statements.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1">
                {(
                  [
                    { id: '1d', label: '1 Day' },
                    { id: '7d', label: '7 Days' },
                    { id: '1m', label: '1 Month' },
                    { id: '1y', label: '1 Year' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setReportRange(opt.id)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                      reportRange === opt.id
                        ? 'bg-[#12151C] text-white'
                        : 'text-[#475569] hover:text-[#12151C]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#E2E8F2] bg-white p-4">
                <p className="text-xs font-semibold text-[#64748B]">Attendance Records ({rangeLabel})</p>
                <p className="mt-1.5 font-display text-xl font-bold text-[#12151C] tabular-nums">
                  {rangedAttendance.length}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E8F2] bg-white p-4">
                <p className="text-xs font-semibold text-[#64748B]">Fee Collected ({rangeLabel})</p>
                <p className="mt-1.5 font-display text-xl font-bold text-[#16A34A] tabular-nums">
                  {formatPKR(rangedFeeCollected)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E8F2] bg-white p-4">
                <p className="text-xs font-semibold text-[#64748B]">Recorded Income ({rangeLabel})</p>
                <p className="mt-1.5 font-display text-xl font-bold text-[#0077F5] tabular-nums">
                  {formatPKR(rangedOtherIncome)}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E8F2] bg-white p-4">
                <p className="text-xs font-semibold text-[#64748B]">Expenses ({rangeLabel})</p>
                <p className="mt-1.5 font-display text-xl font-bold text-[#DC2626] tabular-nums">
                  {formatPKR(rangedExpensesTotal)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  title: `Attendance History (${rangeLabel}) (CSV)`,
                  desc: `Export ${rangedAttendance.length} date-wise student attendance entries from ${reportCutoffDate}.`,
                  onClick: () => {
                    downloadCSV(
                      `attendance-${reportRange}-${getTodayISO()}.csv`,
                      ['Date', 'Student', 'Class', 'Section', 'Status'],
                      rangedAttendance.map((a) => [
                        a.attendanceDate,
                        a.studentName ||
                          schoolStudents.find((s) => s.id === a.studentId)?.name ||
                          'Student',
                        a.className ||
                          schoolStudents.find((s) => s.id === a.studentId)?.className ||
                          '',
                        a.section ||
                          schoolStudents.find((s) => s.id === a.studentId)?.section ||
                          '',
                        a.status,
                      ])
                    );
                    onToast(`Downloaded Attendance History CSV (${rangeLabel})`);
                  },
                },
                {
                  title: `Fee Collection (${rangeLabel}) (CSV)`,
                  desc: `Export ${rangedFees.length} tuition vouchers with discounts, fines, paid & due amounts.`,
                  onClick: () => {
                    downloadCSV(
                      `fee-collection-${reportRange}-${getTodayISO()}.csv`,
                      ['Receipt', 'Student', 'Class', 'Month', 'Total', 'Paid', 'Due', 'Status', 'Date'],
                      rangedFees.map((f) => [
                        f.receiptNo,
                        f.studentName,
                        f.className,
                        f.month,
                        f.totalFee,
                        f.paidAmount,
                        f.dueAmount,
                        f.status,
                        f.paymentDate,
                      ])
                    );
                    onToast(`Downloaded Fee Collection CSV (${rangeLabel})`);
                  },
                },
                {
                  title: `Income & Expense Statement (${rangeLabel}) (PDF)`,
                  desc: 'Open branded school financial statement with net cashflow and official principal seal.',
                  onClick: () =>
                    setPrintableDoc({
                      kind: 'financial-statement',
                      periodLabel: `${rangeLabel} (${reportCutoffDate} – ${getTodayISO()})`,
                      feeCollected: rangedFeeCollected,
                      otherIncome: rangedOtherIncome,
                      incomes: rangedIncomes,
                      expenses: rangedExpenses,
                    }),
                },
                {
                  title: 'Student Directory & Admissions (CSV)',
                  desc: `Export all ${schoolStudents.length} students with admission no, class, guardian & fee standing.`,
                  onClick: () => {
                    downloadCSV(
                      `students-${getTodayISO()}.csv`,
                      ['Admission No', 'Name', 'Class', 'Section', 'Guardian', 'Phone', 'Status', 'Fee'],
                      schoolStudents.map((s) => [
                        s.admissionNo,
                        s.name,
                        s.className,
                        s.section,
                        s.guardianName,
                        s.phone,
                        s.status || 'Active',
                        s.feeStatus,
                      ])
                    );
                    onToast('Downloaded Student Directory CSV');
                  },
                },
                {
                  title: 'Exam Results & Class Merit (CSV)',
                  desc: `Export ranked marksheets for ${rankedExams.length} evaluated students with percentages & grades.`,
                  onClick: () => {
                    downloadCSV(
                      `exam-results-${getTodayISO()}.csv`,
                      ['Rank', 'Student', 'Class', 'Total', 'Percentage', 'Grade', 'Status'],
                      rankedExams.map((r) => [
                        r.rank,
                        r.studentName,
                        `${r.className}-${r.section}`,
                        r.total,
                        `${r.pct}%`,
                        r.grade,
                        r.passed ? 'Pass' : 'Fail',
                      ])
                    );
                    onToast('Downloaded Exam Merit List CSV');
                  },
                },
                {
                  title: `Expense Ledger Vouchers (${rangeLabel}) (CSV)`,
                  desc: `Export ${rangedExpenses.length} school expense vouchers by category & vendor.`,
                  onClick: () => {
                    downloadCSV(
                      `expenses-${reportRange}-${getTodayISO()}.csv`,
                      ['Voucher', 'Title', 'Category', 'Paid To', 'Date', 'Amount PKR', 'Status'],
                      rangedExpenses.map((e) => [
                        e.voucherNo,
                        e.title,
                        e.category,
                        e.paidTo,
                        e.date,
                        e.amountPKR,
                        e.status,
                      ])
                    );
                    onToast(`Downloaded Expense Ledger CSV (${rangeLabel})`);
                  },
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E8F2] bg-white p-5"
                >
                  <div>
                    <FileText className="h-5 w-5 text-[#0077F5]" />
                    <h3 className="mt-3 font-display text-base font-bold text-[#12151C]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#475569]">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={item.onClick}
                    className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#12151C] py-2.5 text-xs font-semibold text-white hover:bg-[#1E2432] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Generate Report</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* ============================================================
          MODULE 14: COMPLETE USERS & ROLE ACCESS CONTROL (5 CO-ADMIN SEATS)
         ============================================================ */}
      {activeModule === 'staff-access' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">
                Campus Owner &amp; Co-Admin Governance
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                Owners, Partners &amp; Admin Seats ({usedOwnerSeats} / {maxOwnerSeats} additional seats)
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Grant School Partner, Co-Owner, Accountant, or Receptionist access (up to {maxOwnerSeats} additional seats alongside the Primary Owner).
              </p>
            </div>
            <button
              type="button"
              disabled={isReadOnlyExpired || usedOwnerSeats >= maxOwnerSeats}
              onClick={() => {
                if (!guardWrite('create owner or partner accounts')) return;
                setStaffAccessModal({ open: true, editing: null });
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <KeyRound className="h-4 w-4" />
              <span>Add Owner / Partner / Admin</span>
            </button>
          </div>

          <div className="rounded-2xl border border-[#D8E6FA] bg-[#F4F8FF] px-4 py-3 text-xs text-[#334155] flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-[#0077F5]">Dedicated Portal Modules:</strong> Create{' '}
              <strong>Teacher</strong> logins inside <strong>Teachers &amp; Staff</strong>, and{' '}
              <strong>Student / Parent</strong> logins inside <strong>Students &amp; Admissions</strong>.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectModule('teachers')}
                className="rounded-lg border border-[#0077F5]/30 bg-white px-2.5 py-1 font-semibold text-[#0077F5] hover:bg-[#0077F5] hover:text-white cursor-pointer"
              >
                Go to Teachers
              </button>
              <button
                type="button"
                onClick={() => onSelectModule('students')}
                className="rounded-lg border border-[#0077F5]/30 bg-white px-2.5 py-1 font-semibold text-[#0077F5] hover:bg-[#0077F5] hover:text-white cursor-pointer"
              >
                Go to Students
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">User &amp; Role</th>
                  <th className="px-4 py-3.5 font-semibold">Portal Credentials</th>
                  <th className="px-4 py-3.5 font-semibold">Access Level / Permissions</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {schoolUserAccounts.map((acc) => {
                  const revealed = !!revealedStaffPwd[acc.id];
                  const isPrimary = Boolean(acc.isPrimaryOwner);
                  return (
                    <tr key={acc.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-[#12151C]">{acc.fullName}</p>
                          {isPrimary && (
                            <span className="rounded-md bg-[#0077F5]/10 px-2 py-0.5 text-[10px] font-bold text-[#0077F5]">
                              Primary Owner
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-[#0077F5]">
                          {acc.role} ·{' '}
                          <span className="font-normal text-[#64748B]">{acc.designation}</span>
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs font-semibold text-[#12151C]">
                          {acc.email}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-xs text-[#64748B]">
                          <span className="font-mono">
                            {revealed ? acc.password || 'Protected' : '••••••••'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedStaffPwd((p) => ({ ...p, [acc.id]: !p[acc.id] }))
                            }
                            className="hover:text-[#0077F5] cursor-pointer"
                          >
                            {revealed ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(
                                `DevNixEdu (${acc.role})\nEmail: ${acc.email}\nPassword: ${acc.password || '(set via reset)'}`
                              );
                              setCopiedStaffId(acc.id);
                              onToast(`Copied credentials for ${acc.fullName}`);
                              window.setTimeout(() => setCopiedStaffId(null), 1600);
                            }}
                            className="hover:text-[#0077F5] cursor-pointer"
                          >
                            {copiedStaffId === acc.id ? (
                              <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#475569] max-w-[260px]">
                        <span className="line-clamp-2">
                          {isPrimary
                            ? 'Full Primary School Ownership (Protected)'
                            : acc.ownerAccessLevel === 'full'
                            ? 'Full Administrative Access'
                            : acc.permissions.map((p) => PERMISSION_LABELS[p]?.label || p).join(', ')}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-bold">
                        <span
                          className={
                            acc.status === 'Active' ? 'text-[#16A34A]' : 'text-[#DC2626]'
                          }
                        >
                          {acc.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onPreviewStaffAccount(acc)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0077F5] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                          >
                            <span>Preview</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                          {!isPrimary && (
                            <>
                              <button
                                type="button"
                                disabled={isReadOnlyExpired}
                                onClick={() => {
                                  if (!guardWrite('edit access permissions')) return;
                                  setStaffAccessModal({ open: true, editing: acc });
                                }}
                                className="rounded-lg border border-[#D8E0EC] p-1.5 text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] disabled:opacity-50 cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isReadOnlyExpired}
                                onClick={() => {
                                  if (!guardWrite('change account status')) return;
                                  store.toggleAccountStatus(acc.id);
                                  onToast(`Updated account status for ${acc.fullName}`);
                                }}
                                className="rounded-lg border border-[#D8E0EC] px-2.5 py-1.5 text-xs font-semibold text-[#475569] hover:border-[#12151C] hover:text-[#12151C] disabled:opacity-50 cursor-pointer"
                              >
                                {acc.status === 'Active' ? 'Suspend' : 'Activate'}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {schoolUserAccounts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-xs text-[#64748B]">
                      No additional Owner, Partner, or Admin accounts added yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ============================================================
          MODALS & PRINTABLE DOCUMENT ENGINE
         ============================================================ */}
      {studentModal.open && (
        <StudentFormModal
          key={studentModal.editing?.id || 'new-student'}
          schoolId={schoolId}
          availableClasses={allSchoolClassNames}
          feeStructures={schoolFeeStructures}
          existing={studentModal.editing}
          defaultStatus={isReceptionist ? 'Pending Approval' : 'Active'}
          onClose={() => setStudentModal({ open: false, editing: null })}
          onSave={(data) => {
            if (!guardWrite('save student records')) return;
            if (studentModal.editing) {
              store.updateStudent(studentModal.editing.id, data);
              onToast(`Updated student record for ${data.name}`);
            } else {
              store.addStudent(data);
              onToast(
                data.status === 'Pending Approval'
                  ? `Submitted ${data.name} for School Admin approval`
                  : `Admitted ${data.name} (${data.admissionNo}) & synced fee ledger`
              );
            }
            setStudentModal({ open: false, editing: null });
          }}
        />
      )}

      {bulkImportOpen && (
        <BulkStudentImportModal
          schoolId={schoolId}
          availableClasses={allSchoolClassNames}
          onClose={() => setBulkImportOpen(false)}
          onImport={(rows) => {
            if (!guardWrite('import students')) return;
            const count = store.bulkImportStudents(rows);
            setBulkImportOpen(false);
            onToast(`Bulk imported ${count} students into registry`);
          }}
        />
      )}

      {teacherModal.open && (
        <TeacherFormModal
          key={teacherModal.editing?.id || 'new-teacher'}
          schoolId={schoolId}
          availableClasses={allSchoolClassNames}
          existing={teacherModal.editing}
          onClose={() => setTeacherModal({ open: false, editing: null })}
          onSave={async (data) => {
            if (!guardWrite('save teacher records')) return;
            if (teacherModal.editing) {
              store.updateTeacher(teacherModal.editing.id, data);
              onToast(`Updated faculty record for ${data.name}`);
            } else {
              const res = await store.addTeacher(data);
              onToast(
                res.portalAccountProvisioned
                  ? res.emailDelivered
                    ? `Added teacher ${data.name} & emailed login details to ${data.email}`
                    : `Added teacher ${data.name} & created portal login (${data.email})`
                  : `Added teacher ${data.name}`
              );
            }
            setTeacherModal({ open: false, editing: null });
          }}
        />
      )}

      {staffMemberModalOpen && (
        <StaffMemberFormModal
          schoolId={schoolId}
          onClose={() => setStaffMemberModalOpen(false)}
          onSave={(data) => {
            store.addStaffMember(data);
            setStaffMemberModalOpen(false);
            onToast(`Added non-teaching staff member ${data.name}`);
          }}
        />
      )}

      {classModalOpen && (
        <ClassSectionFormModal
          schoolId={schoolId}
          teachers={schoolTeachers}
          onClose={() => setClassModalOpen(false)}
          onSave={(data) => {
            store.addClassSection(data);
            setClassModalOpen(false);
            onToast(`Created ${data.className} - Section ${data.section}`);
          }}
        />
      )}

      {feeModalOpen && (
        <FeePaymentFormModal
          schoolId={schoolId}
          students={schoolStudents}
          feeStructures={schoolFeeStructures}
          onClose={() => setFeeModalOpen(false)}
          onSave={(data) => {
            const created = store.addFeeRecord(data);
            setFeeModalOpen(false);
            onToast(`Issued ${created.receiptNo} for ${created.studentName}`);
          }}
        />
      )}

      {incomeModalOpen && (
        <IncomeFormModal
          schoolId={schoolId}
          onClose={() => setIncomeModalOpen(false)}
          onSave={(data) => {
            store.addIncome(data);
            setIncomeModalOpen(false);
            onToast(`Recorded ${data.category}: ${formatPKR(data.amountPKR)}`);
          }}
        />
      )}

      {expenseModalOpen && (
        <ExpenseFormModal
          schoolId={schoolId}
          onClose={() => setExpenseModalOpen(false)}
          onSave={(data) => {
            store.addExpense(data);
            setExpenseModalOpen(false);
            onToast(`Recorded expense voucher: ${data.title}`);
          }}
        />
      )}

      {examModalRecord && (
        <ExamMarksFormModal
          existing={examModalRecord}
          onClose={() => setExamModalRecord(null)}
          onSave={(updated) => {
            store.upsertExamResult(updated);
            setExamModalRecord(null);
            onToast(`Updated marks & recalculated rank for ${updated.studentName}`);
          }}
        />
      )}

      {examScheduleModalOpen && (
        <ExamScheduleModal
          schoolId={schoolId}
          academicSession={branding.academicSession}
          allowedClasses={availableClassNames}
          isTeacher={isTeacher}
          onClose={() => setExamScheduleModalOpen(false)}
          onSave={(sch) => {
            store.addExamSchedule(sch);
            setExamScheduleModalOpen(false);
            onToast(`Published exam schedule & dispatched alerts: ${sch.title} (${sch.className})`);
          }}
        />
      )}

      {teacherScheduleTarget && (
        <TeacherScheduleAccessModal
          schoolId={schoolId}
          target={teacherScheduleTarget}
          availableClasses={allSchoolClassNames}
          allSchoolSlots={schoolTimetable}
          onClose={() => setTeacherScheduleTarget(null)}
          onSave={({ assignedClasses, slots }) => {
            store.syncTeacherClassesAndSchedule({
              schoolId,
              teacherName: teacherScheduleTarget.teacherName,
              teacherEmail: teacherScheduleTarget.teacherEmail,
              teacherPhone: teacherScheduleTarget.teacherPhone,
              subject: teacherScheduleTarget.subject,
              accountId: teacherScheduleTarget.accountId,
              teacherRecordId: teacherScheduleTarget.teacherRecordId,
              assignedClasses,
              replaceSlots: slots,
            });
            setTeacherScheduleTarget(null);
            onToast(
              `Synced ${assignedClasses.length} class(es) & ${slots.length} daily period(s) for ${teacherScheduleTarget.teacherName}`
            );
          }}
        />
      )}

      {timetableModalOpen && (
        <TimetableSlotModal
          schoolId={schoolId}
          teachers={schoolTeachers}
          existingSlots={schoolTimetable}
          availableClasses={allSchoolClassNames}
          existingSlot={editingTimetableSlot}
          onClose={() => {
            setTimetableModalOpen(false);
            setEditingTimetableSlot(null);
          }}
          onSave={(slot, existingId) => {
            if (existingId) {
              store.updateTimetableSlot(existingId, slot);
              onToast(`Updated ${slot.subject} (Period ${slot.period})`);
            } else {
              store.addTimetableSlot(slot);
              onToast(`Scheduled ${slot.subject} (Period ${slot.period})`);
            }
            setTimetableModalOpen(false);
            setEditingTimetableSlot(null);
          }}
        />
      )}

      {noticeModalOpen && (
        <AnnouncementFormModal
          schoolId={schoolId}
          authorName={account.fullName}
          onClose={() => setNoticeModalOpen(false)}
          onSave={(notice) => {
            store.addAnnouncement(notice);
            setNoticeModalOpen(false);
            onToast(`Published announcement & dispatched notifications: ${notice.title}`);
          }}
        />
      )}

      {staffAccessModal.open && (
        <StaffAccessModal
          schoolId={schoolId}
          schoolName={school?.name || branding.schoolName}
          students={schoolStudents}
          availableClasses={allSchoolClassNames}
          staffSeatsUsed={usedOwnerSeats}
          maxStaffSeats={maxOwnerSeats}
          existing={staffAccessModal.editing}
          onClose={() => setStaffAccessModal({ open: false, editing: null })}
          onSave={async (data) => {
            if (!guardWrite('update school access seats')) return;
            if (staffAccessModal.editing) {
              const res = await store.updateAccount(staffAccessModal.editing.id, data);
              onToast(
                res.emailDelivered
                  ? `Updated ${data.role} access for ${data.fullName} and emailed credentials via Gmail`
                  : `Updated portal access for ${data.fullName}`
              );
            } else {
              const res = await store.addAccount(data);
              onToast(
                res.emailDelivered
                  ? `Created ${data.role} login for ${data.fullName} & emailed credentials to ${data.email}`
                  : `Created ${data.role} login for ${data.fullName} (${data.email})`
              );
            }
            setStaffAccessModal({ open: false, editing: null });
          }}
        />
      )}

      {partialPaymentFee && (
        <RecordFeePaymentModal
          fee={partialPaymentFee}
          onClose={() => setPartialPaymentFee(null)}
          fetchPayments={store.fetchFeePayments}
          onRecordPayment={async (payload) => {
            if (!guardWrite('record payments')) return;
            const res = await store.recordPartialFeePayment(partialPaymentFee.id, payload);
            setPartialPaymentFee(res.fee);
            onToast(
              `Recorded ${formatPKR(payload.amountPKR)} payment for ${partialPaymentFee.studentName} · Remaining Due: ${formatPKR(res.fee.dueAmount)}`
            );
          }}
        />
      )}

      {printableDoc && (
        <PrintableDocumentModal
          branding={branding}
          doc={printableDoc}
          onClose={() => setPrintableDoc(null)}
          onToast={onToast}
        />
      )}
    </div>
  );
};
