import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { BLOG_POSTS } from '../data/blogPosts';
import { CLIENT_VIDEO_REVIEWS } from '../data/clientReviews';
import {
  ALL_SCHOOL_PERMISSIONS,
  INITIAL_COMPANY_PROFILE,
  PLAN_CATALOG,
} from '../data/dashboardMockData';
import { apiClient, apiRequest } from '../services/apiClient';
import {
  AcademicSession,
  ActivityLogEntry,
  AttendanceStatus,
  BackupSnapshot,
  BillingCycle,
  BlogPost,
  ClassSectionRecord,
  ClientVideoReview,
  DemoEnquiryRecord,
  DevNixCompanyProfile,
  ExamResultRecord,
  ExamScheduleRecord,
  ExpenseRecord,
  FeePaymentEntry,
  FeeRecord,
  FeeStructureItem,
  IncomeRecord,
  LoginHistoryEntry,
  NotificationInboxItem,
  OwnerSeatSummary,
  PortalAccount,
  SchoolAccessMode,
  SchoolAnnouncement,
  SchoolBranding,
  SchoolOwnerSummary,
  SchoolPermissionKey,
  SchoolQuotaUsage,
  SchoolStatus,
  SchoolTenant,
  SubscriptionAdminAction,
  StaffMemberRecord,
  StudentAttendanceRecord,
  StudentRecord,
  SubjectRecord,
  SubscriptionHistoryEntry,
  SubscriptionInvoice,
  SubscriptionPlanConfig,
  SubscriptionPlanTier,
  TeacherRecord,
  TimetableSlot,
  UserRole,
} from '../types';
import { useAuth } from './AuthContext';

export interface PlatformState {
  schools: SchoolTenant[];
  subscriptionPlans: SubscriptionPlanConfig[];
  quotaUsage: SchoolQuotaUsage | null;
  subscriptionAccessMode: SchoolAccessMode;
  seatSummary: OwnerSeatSummary | null;
  brandings: Record<string, SchoolBranding>;
  sessions: AcademicSession[];
  subjects: SubjectRecord[];
  invoices: SubscriptionInvoice[];
  accounts: PortalAccount[];
  clientReviews: ClientVideoReview[];
  blogPosts: BlogPost[];
  demoEnquiries: DemoEnquiryRecord[];
  students: StudentRecord[];
  teachers: TeacherRecord[];
  staffMembers: StaffMemberRecord[];
  classes: ClassSectionRecord[];
  attendance: Record<string, AttendanceStatus>;
  attendanceHistory: StudentAttendanceRecord[];
  staffAttendance: Record<string, AttendanceStatus>;
  feeStructures: FeeStructureItem[];
  fees: FeeRecord[];
  incomes: IncomeRecord[];
  expenses: ExpenseRecord[];
  examSchedules: ExamScheduleRecord[];
  exams: ExamResultRecord[];
  timetable: TimetableSlot[];
  announcements: SchoolAnnouncement[];
  inboxNotifications: NotificationInboxItem[];
  unreadNotificationsCount: number;
  dismissedNotifications: string[];
  activityLogs: ActivityLogEntry[];
  loginHistory: LoginHistoryEntry[];
  backups: BackupSnapshot[];
  companyProfile: DevNixCompanyProfile;
}

const getEmptyState = (): PlatformState => ({
  schools: [],
  subscriptionPlans: [],
  quotaUsage: null,
  subscriptionAccessMode: 'active',
  seatSummary: null,
  brandings: {},
  sessions: [],
  subjects: [],
  invoices: [],
  accounts: [],
  clientReviews: CLIENT_VIDEO_REVIEWS.map((r) => ({
    ...r,
    rating: r.rating ?? 5,
    published: r.published ?? true,
  })),
  blogPosts: BLOG_POSTS.map((p) => ({
    ...p,
    status: p.status ?? 'Published',
  })),
  demoEnquiries: [],
  students: [],
  teachers: [],
  staffMembers: [],
  classes: [],
  attendance: {},
  attendanceHistory: [],
  staffAttendance: {},
  feeStructures: [],
  fees: [],
  incomes: [],
  expenses: [],
  examSchedules: [],
  exams: [],
  timetable: [],
  announcements: [],
  inboxNotifications: [],
  unreadNotificationsCount: 0,
  dismissedNotifications: [],
  activityLogs: [],
  loginHistory: [],
  backups: [],
  companyProfile: INITIAL_COMPANY_PROFILE,
});

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNowTimestamp(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${getTodayISO()} ${hh}:${mm}`;
}

export function addMonthsToISO(isoDate: string, months: number): string {
  const base = new Date(`${isoDate}T00:00:00.000Z`);
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setMonth(fallback.getMonth() + months);
    return fallback.toISOString().slice(0, 10);
  }
  const targetMonthStart = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + months, 1)
  );
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetMonthStart.getUTCFullYear(), targetMonthStart.getUTCMonth() + 1, 0)
  ).getUTCDate();
  targetMonthStart.setUTCDate(Math.min(base.getUTCDate(), lastDayOfTargetMonth));
  return targetMonthStart.toISOString().slice(0, 10);
}

export function getDaysRemaining(endIso: string): number {
  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  const end = new Date(`${endIso}T00:00:00.000Z`);
  if (Number.isNaN(end.getTime())) return 0;
  return Math.round((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatPKR(amount: number): string {
  return `PKR ${Number(amount || 0).toLocaleString('en-PK')}`;
}

export function generateSecurePassword(prefix = 'DNX'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let suffix = '';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(8);
    crypto.getRandomValues(arr);
    for (let i = 0; i < arr.length; i += 1) {
      suffix += chars[arr[i] % chars.length];
    }
  } else {
    for (let i = 0; i < 8; i += 1) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return `${prefix}-${suffix}`;
}

// --- Supabase row -> Frontend model mappers ---

function mapSchoolOwnerRow(o: Record<string, unknown>): SchoolOwnerSummary {
  return {
    membershipId: String(o.membershipId || o.membership_id || o.id || ''),
    userId: String(o.userId || o.user_id || ''),
    fullName: String(o.fullName || o.full_name || 'School Admin'),
    email: String(o.email || ''),
    phone: String(o.phone || ''),
    roleName: String(o.roleName || o.role_name || 'School Admin'),
    designation: String(o.designation || o.roleName || o.role_name || 'School Owner'),
    isPrimaryOwner: Boolean(o.isPrimaryOwner ?? o.is_primary_owner ?? false),
    ownerAccessLevel: o.ownerAccessLevel
      ? String(o.ownerAccessLevel)
      : o.owner_access_level
      ? String(o.owner_access_level)
      : undefined,
    status: String(o.status || 'Active'),
    createdAt: o.createdAt
      ? String(o.createdAt).slice(0, 10)
      : o.created_at
      ? String(o.created_at).slice(0, 10)
      : undefined,
  };
}

function mapSchoolRow(r: Record<string, unknown>): SchoolTenant {
  const ownersRaw = Array.isArray(r.owners) ? (r.owners as Record<string, unknown>[]) : [];
  return {
    id: String(r.id),
    name: String(r.name || ''),
    logoUrl: r.logo_url ? String(r.logo_url) : undefined,
    city: String(r.city || ''),
    address: r.address ? String(r.address) : '',
    plan: (r.plan as SubscriptionPlanTier) || 'Basic',
    billingCycle: (r.billing_cycle as BillingCycle) || 'Monthly',
    studentsCount: Number(r.students_count || 0),
    teachersCount: Number(r.teachers_count || 0),
    staffCount: Number(r.staff_count || 0),
    userCount: Number(r.user_count || 0),
    maxStudents: Number(r.max_students || 250),
    maxTeachers: Number(r.max_teachers || 15),
    maxStaff: Number(r.max_staff || 10),
    maxUsers: Number(r.max_users || 5),
    monthlyStudentLimit:
      r.monthly_student_limit !== undefined ? Number(r.monthly_student_limit) : undefined,
    monthlyStudentsAdded:
      r.monthly_students_added !== undefined ? Number(r.monthly_students_added) : undefined,
    maxAdditionalOwners:
      r.max_additional_owners !== undefined ? Number(r.max_additional_owners) : 5,
    remainingDays:
      r.remaining_days !== undefined ? Number(r.remaining_days) : undefined,
    createdAt: r.created_at ? String(r.created_at).slice(0, 10) : undefined,
    owners: ownersRaw.map(mapSchoolOwnerRow),
    rejectionReason: r.rejection_reason ? String(r.rejection_reason) : null,
    status: (r.status as SchoolStatus) || 'Active',
    subscriptionStatus: (r.subscription_status as SchoolTenant['subscriptionStatus']) || 'active',
    adminName: String(r.admin_name || ''),
    ownerEmail: String(r.owner_email || ''),
    ownerPhone: String(r.owner_phone || ''),
    monthlyFeePKR: Number(r.monthly_fee_pkr || 1999),
    subscriptionStart: String(r.subscription_start || getTodayISO()).slice(0, 10),
    subscriptionEnd: String(r.subscription_end || addMonthsToISO(getTodayISO(), 1)).slice(0, 10),
    paymentStatus: (r.payment_status as SchoolTenant['paymentStatus']) || 'Paid',
  };
}

function mapNotificationInboxRow(r: Record<string, unknown>): NotificationInboxItem {
  return {
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : null,
    recipientUserId: String(r.recipient_user_id || ''),
    recipientRole: String(r.recipient_role || ''),
    type: String(r.type || 'general'),
    title: String(r.title || ''),
    message: String(r.message || ''),
    priority: (r.priority as NotificationInboxItem['priority']) || 'Normal',
    metadata:
      r.metadata && typeof r.metadata === 'object'
        ? (r.metadata as Record<string, unknown>)
        : undefined,
    isRead: Boolean(r.is_read),
    readAt: r.read_at ? String(r.read_at) : null,
    createdAt: String(r.created_at || new Date().toISOString()),
  };
}

function mapSubscriptionPlanRow(r: Record<string, unknown>): SubscriptionPlanConfig {
  return {
    id: String(r.id),
    slug: String(r.slug || ''),
    name: String(r.name || ''),
    description: r.description ? String(r.description) : undefined,
    monthlyStudentLimit: Number(r.monthly_student_limit ?? r.monthlyStudentLimit ?? 100),
    maxStudents: Number(r.max_students ?? r.maxStudents ?? 1000),
    maxTeachers: Number(r.max_teachers ?? r.maxTeachers ?? 15),
    maxStaff: Number(r.max_staff ?? r.maxStaff ?? 10),
    maxAdditionalOwners: Number(r.max_additional_owners ?? r.maxAdditionalOwners ?? 5),
    monthlyPricePKR: Number(r.monthly_price_pkr ?? r.monthlyPricePKR ?? 1999),
    yearlyPricePKR: Number(r.yearly_price_pkr ?? r.yearlyPricePKR ?? 21589),
    features:
      r.features && typeof r.features === 'object'
        ? (r.features as Record<string, boolean>)
        : {},
    isActive: r.is_active !== false && r.isActive !== false,
    isCustom: Boolean(r.is_custom ?? r.isCustom ?? false),
    sortOrder: Number(r.sort_order ?? r.sortOrder ?? 0),
  };
}

function mapSubscriptionHistoryRow(r: Record<string, unknown>): SubscriptionHistoryEntry {
  return {
    id: String(r.id),
    schoolId: String(r.school_id || ''),
    action: String(r.action || ''),
    previousStatus: r.previous_status ? String(r.previous_status) : null,
    newStatus: r.new_status ? String(r.new_status) : null,
    previousPlan: r.previous_plan ? String(r.previous_plan) : null,
    newPlan: r.new_plan ? String(r.new_plan) : null,
    previousExpiry: r.previous_expiry ? String(r.previous_expiry).slice(0, 10) : null,
    newExpiry: r.new_expiry ? String(r.new_expiry).slice(0, 10) : null,
    daysDelta: r.days_delta !== null && r.days_delta !== undefined ? Number(r.days_delta) : null,
    actorName: r.actor_name ? String(r.actor_name) : null,
    actorEmail: r.actor_email ? String(r.actor_email) : null,
    reason: r.reason ? String(r.reason) : null,
    createdAt: String(r.created_at || ''),
  };
}

function mapFeePaymentRow(r: Record<string, unknown>): FeePaymentEntry {
  return {
    id: String(r.id),
    schoolId: String(r.school_id || ''),
    feeRecordId: String(r.fee_record_id || ''),
    studentId: String(r.student_id || ''),
    amountPKR: Number(r.amount_pkr ?? r.amountPKR ?? 0),
    paymentMethod:
      ((r.payment_method || r.paymentMethod) as FeePaymentEntry['paymentMethod']) || 'Cash',
    referenceNo: r.reference_no ? String(r.reference_no) : null,
    notes: r.notes ? String(r.notes) : null,
    recordedByName: r.recorded_by_name ? String(r.recorded_by_name) : null,
    paymentDate: String(r.payment_date || getTodayISO()).slice(0, 10),
    createdAt: String(r.created_at || ''),
  };
}

function mapBrandingRow(r: Record<string, unknown>): SchoolBranding {
  return {
    schoolId: String(r.school_id),
    schoolName: String(r.school_name || ''),
    tagline: String(r.tagline || ''),
    logoText: String(r.logo_text || 'SCH'),
    logoUrl: r.logo_url ? String(r.logo_url) : undefined,
    stampUrl: r.stamp_url ? String(r.stamp_url) : undefined,
    address: String(r.address || ''),
    phone: String(r.phone || ''),
    email: String(r.email || ''),
    website: r.website ? String(r.website) : undefined,
    principalName: String(r.principal_name || ''),
    principalSignature: String(r.principal_signature || r.principal_name || ''),
    stampLabel: String(r.stamp_label || 'OFFICIAL SCHOOL STAMP'),
    registrationNo: String(r.registration_no || ''),
    academicSession: String(r.academic_session || '2026–2027'),
    schoolTimings: String(r.school_timings || '08:00 AM – 01:45 PM'),
    workingDays: String(r.working_days || 'Monday – Saturday'),
    breakSchedule: Array.isArray(r.break_schedule)
      ? (r.break_schedule as SchoolBranding['breakSchedule'])
      : [],
    dismissalTime: r.dismissal_time ? String(r.dismissal_time) : '01:45 PM',
    passingPercentage: Number(r.passing_percentage || 40),
    footerNote: String(r.footer_note || ''),
  };
}

function mapStudentAttendanceRow(r: Record<string, unknown>): StudentAttendanceRecord {
  const st = (r.students || {}) as Record<string, unknown>;
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    studentId: String(r.student_id || ''),
    studentName: st.name ? String(st.name) : r.student_name ? String(r.student_name) : undefined,
    className: st.class_name ? String(st.class_name) : r.class_name ? String(r.class_name) : undefined,
    section: st.section ? String(st.section) : r.section ? String(r.section) : undefined,
    attendanceDate: String(r.attendance_date || getTodayISO()).slice(0, 10),
    status: (r.status as AttendanceStatus) || 'Present',
    notes: r.notes ? String(r.notes) : undefined,
  };
}

function mapMembershipToAccount(r: Record<string, unknown>): PortalAccount {
  const u = (r.users || {}) as Record<string, unknown>;
  return {
    id: String(r.id),
    userId: r.user_id ? String(r.user_id) : undefined,
    fullName: String(u.full_name || r.full_name || 'Portal User'),
    email: String(u.email || r.email || ''),
    password: '', // Passwords are never returned from API responses
    phone: String(u.phone || ''),
    role: (r.role_name as UserRole) || 'Staff',
    designation: String(r.designation || r.role_name || ''),
    schoolId: r.school_id ? String(r.school_id) : null,
    status: r.status === 'Suspended' ? 'Suspended' : 'Active',
    isPrimaryOwner: Boolean(r.is_primary_owner ?? r.isPrimaryOwner ?? false),
    ownerAccessLevel: r.owner_access_level
      ? String(r.owner_access_level)
      : r.ownerAccessLevel
      ? String(r.ownerAccessLevel)
      : undefined,
    permissions: Array.isArray(r.permissions) ? (r.permissions as SchoolPermissionKey[]) : [],
    assignedClasses: Array.isArray(r.assigned_classes) ? (r.assigned_classes as string[]) : [],
    linkedStudentIds: Array.isArray(r.linked_student_ids) ? (r.linked_student_ids as string[]) : [],
    createdAt: String(r.created_at || getTodayISO()).slice(0, 10),
    lastLogin: u.last_login_at ? String(u.last_login_at).slice(0, 16).replace('T', ' ') : 'Never',
  };
}

function mapStudentRow(r: Record<string, unknown>): StudentRecord {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    userId: r.user_id ? String(r.user_id) : null,
    admissionNo: String(r.admission_no || ''),
    registrationNo: r.registration_no ? String(r.registration_no) : undefined,
    name: String(r.name || ''),
    gender: r.gender === 'Female' ? 'Female' : 'Male',
    dob: r.dob ? String(r.dob).slice(0, 10) : undefined,
    className: String(r.class_name || ''),
    section: String(r.section || 'A'),
    academicSession: String(r.academic_session || '2026–2027'),
    guardianName: String(r.guardian_name || ''),
    guardianRelation: r.guardian_relation ? String(r.guardian_relation) : 'Father',
    guardianEmail: r.guardian_email ? String(r.guardian_email) : undefined,
    studentEmail: r.student_email ? String(r.student_email) : undefined,
    phone: String(r.phone || ''),
    emergencyPhone: r.emergency_phone ? String(r.emergency_phone) : undefined,
    address: r.address ? String(r.address) : '',
    previousSchool: r.previous_school ? String(r.previous_school) : undefined,
    photoUrl: r.photo_url ? String(r.photo_url) : undefined,
    feeStatus: (r.fee_status as StudentRecord['feeStatus']) || 'Pending',
    attendanceRate: Number(r.attendance_rate ?? 100),
    admissionDate: String(r.admission_date || getTodayISO()).slice(0, 10),
    status: (r.status as StudentRecord['status']) || 'Active',
    history: Array.isArray(r.history) ? (r.history as string[]) : [],
  };
}

function mapTeacherRow(r: Record<string, unknown>): TeacherRecord {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    userId: r.user_id ? String(r.user_id) : null,
    employeeId: String(r.employee_id || ''),
    name: String(r.name || ''),
    cnic: r.cnic ? String(r.cnic) : undefined,
    gender: r.gender === 'Female' ? 'Female' : r.gender === 'Male' ? 'Male' : undefined,
    subject: String(r.subject || ''),
    assignedClasses: String(r.assigned_classes || ''),
    qualification: String(r.qualification || ''),
    joiningDate: String(r.joining_date || getTodayISO()).slice(0, 10),
    phone: String(r.phone || ''),
    email: String(r.email || ''),
    address: r.address ? String(r.address) : '',
    photoUrl: r.photo_url ? String(r.photo_url) : undefined,
    salaryPKR: Number(r.salary_pkr || 0),
    status: r.status === 'On Leave' ? 'On Leave' : 'Active',
  };
}

function mapStaffRow(r: Record<string, unknown>): StaffMemberRecord {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    employeeId: String(r.employee_id || ''),
    name: String(r.name || ''),
    department: (r.department as StaffMemberRecord['department']) || 'Administration',
    designation: String(r.designation || ''),
    phone: String(r.phone || ''),
    email: String(r.email || ''),
    address: r.address ? String(r.address) : '',
    photoUrl: r.photo_url ? String(r.photo_url) : undefined,
    joiningDate: String(r.joining_date || getTodayISO()).slice(0, 10),
    salaryPKR: Number(r.salary_pkr || 0),
    status: r.status === 'On Leave' ? 'On Leave' : 'Active',
  };
}

function mapClassRow(r: Record<string, unknown>): ClassSectionRecord {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    className: String(r.class_name || ''),
    section: String(r.section || 'A'),
    description: r.description ? String(r.description) : undefined,
    classTeacher: String(r.class_teacher || ''),
    subjects: Array.isArray(r.subjects) ? (r.subjects as string[]) : [],
    studentCount: Number(r.student_count || 0),
    room: String(r.room || ''),
  };
}

function mapSessionRow(r: Record<string, unknown>): AcademicSession {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    name: String(r.name || ''),
    startDate: String(r.start_date || '').slice(0, 10),
    endDate: String(r.end_date || '').slice(0, 10),
    status: (r.status as AcademicSession['status']) || 'Upcoming',
  };
}

function mapSubjectRow(r: Record<string, unknown>): SubjectRecord {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    code: String(r.code || ''),
    name: String(r.name || ''),
    type: (r.type as SubjectRecord['type']) || 'Core',
    className: String(r.class_name || ''),
    teacherName: String(r.teacher_name || ''),
  };
}

function mapFeeStructureRow(r: Record<string, unknown>): FeeStructureItem {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    className: String(r.class_name || ''),
    feeType: (r.fee_type as FeeStructureItem['feeType']) || 'Monthly Tuition',
    frequency: (r.frequency as FeeStructureItem['frequency']) || 'Monthly',
    amountPKR: Number(r.amount_pkr || 0),
  };
}

function mapFeeRow(r: Record<string, unknown>): FeeRecord {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    receiptNo: String(r.receipt_no || ''),
    studentId: String(r.student_id || ''),
    studentName: String(r.student_name || ''),
    className: String(r.class_name || ''),
    month: String(r.month || ''),
    totalFee: Number(r.total_fee || 0),
    discountPKR: Number(r.discount_pkr || 0),
    lateFinePKR: Number(r.late_fine_pkr || 0),
    paidAmount: Number(r.paid_amount || 0),
    dueAmount: Number(r.due_amount || 0),
    paymentMethod: (r.payment_method as FeeRecord['paymentMethod']) || 'Cash',
    status: (r.status as FeeRecord['status']) || 'Pending',
    paymentDate: r.payment_date ? String(r.payment_date).slice(0, 10) : '—',
  };
}

function mapIncomeRow(r: Record<string, unknown>): IncomeRecord {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    receiptNo: String(r.receipt_no || ''),
    title: String(r.title || ''),
    category: (r.category as IncomeRecord['category']) || 'Fee Income',
    amountPKR: Number(r.amount_pkr || 0),
    date: String(r.date || getTodayISO()).slice(0, 10),
    receivedFrom: String(r.received_from || ''),
    paymentMethod: (r.payment_method as IncomeRecord['paymentMethod']) || 'Cash',
  };
}

function mapExpenseRow(r: Record<string, unknown>): ExpenseRecord {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    voucherNo: String(r.voucher_no || ''),
    title: String(r.title || ''),
    category: (r.category as ExpenseRecord['category']) || 'Other',
    amountPKR: Number(r.amount_pkr || 0),
    date: String(r.date || getTodayISO()).slice(0, 10),
    paidTo: String(r.paid_to || ''),
    status: r.status === 'Pending' ? 'Pending' : 'Paid',
    notes: r.notes ? String(r.notes) : '',
  };
}

function mapExamScheduleRow(r: Record<string, unknown>): ExamScheduleRecord {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    title: String(r.title || ''),
    examType: (r.exam_type as ExamScheduleRecord['examType']) || 'Mid-Term',
    academicSession: String(r.academic_session || '2026–2027'),
    className: String(r.class_name || ''),
    startDate: String(r.start_date || '').slice(0, 10),
    endDate: String(r.end_date || '').slice(0, 10),
    totalMarksPerSubject: Number(r.total_marks_per_subject || 100),
    passingMarksPerSubject: Number(r.passing_marks_per_subject || 40),
    status: (r.status as ExamScheduleRecord['status']) || 'Upcoming',
  };
}

function mapExamResultRow(r: Record<string, unknown>): ExamResultRecord {
  const m = (r.marks || {}) as Record<string, number>;
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    examTitle: String(r.exam_title || ''),
    academicSession: r.academic_session ? String(r.academic_session) : '2026–2027',
    studentId: String(r.student_id || ''),
    studentName: String(r.student_name || ''),
    className: String(r.class_name || ''),
    section: String(r.section || 'A'),
    absent: Boolean(r.absent),
    marks: {
      Mathematics: Number(m.Mathematics || 0),
      English: Number(m.English || 0),
      Science: Number(m.Science || 0),
      Computer: Number(m.Computer || 0),
      Urdu: Number(m.Urdu || 0),
    },
  };
}

function mapTimetableRow(r: Record<string, unknown>): TimetableSlot {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    className: String(r.class_name || ''),
    section: String(r.section || 'A'),
    day: (r.day as TimetableSlot['day']) || 'Daily',
    period: Number(r.period || 1),
    slotType: r.slot_type === 'Break' ? 'Break' : 'Period',
    timeRange: String(r.time_range || ''),
    subject: String(r.subject || ''),
    teacherName: String(r.teacher_name || ''),
    room: String(r.room || ''),
  };
}

function mapAnnouncementRow(r: Record<string, unknown>): SchoolAnnouncement {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    title: String(r.title || ''),
    message: String(r.message || ''),
    audience: (r.audience as SchoolAnnouncement['audience']) || 'All Staff & Parents',
    priority: (r.priority as SchoolAnnouncement['priority']) || 'Normal',
    channel: (r.channel as SchoolAnnouncement['channel']) || 'Notice Board',
    authorName: String(r.author_name || ''),
    publishedDate: String(r.published_date || getTodayISO()).slice(0, 10),
    expiryDate: r.expiry_date ? String(r.expiry_date).slice(0, 10) : undefined,
    pinned: Boolean(r.pinned),
  };
}

function mapInvoiceRow(r: Record<string, unknown>): SubscriptionInvoice {
  return {
    id: String(r.id),
    schoolId: String(r.school_id),
    schoolName: String(r.school_name || ''),
    invoiceNo: String(r.invoice_no || ''),
    plan: (r.plan as SubscriptionPlanTier) || 'Basic',
    billingCycle: (r.billing_cycle as BillingCycle) || 'Monthly',
    amountPKR: Number(r.amount_pkr || 0),
    billingDate: String(r.billing_date || '').slice(0, 10),
    periodEnd: String(r.period_end || '').slice(0, 10),
    status: (r.status as SubscriptionInvoice['status']) || 'Paid',
  };
}

function mapEnquiryRow(r: Record<string, unknown>): DemoEnquiryRecord {
  return {
    id: String(r.id),
    fullName: String(r.full_name || ''),
    schoolName: String(r.school_name || ''),
    email: String(r.email || ''),
    phone: String(r.phone || ''),
    city: String(r.city || ''),
    studentsRange: String(r.students_range || ''),
    preferredDate: r.preferred_date ? String(r.preferred_date).slice(0, 10) : undefined,
    features: Array.isArray(r.features) ? (r.features as string[]) : [],
    notes: String(r.notes || ''),
    status: (r.status as DemoEnquiryRecord['status']) || 'New',
    createdAt: String(r.created_at || getTodayISO()).slice(0, 10),
  };
}

function mapAuditRow(r: Record<string, unknown>): ActivityLogEntry {
  return {
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : null,
    actorName: String(r.actor_name || 'System'),
    actorRole: (r.actor_role as UserRole) || 'School Admin',
    module: String(r.module || 'System'),
    action: String(r.action || ''),
    timestamp: String(r.created_at || getNowTimestamp()).slice(0, 16).replace('T', ' '),
  };
}

function mapLoginHistoryRow(r: Record<string, unknown>): LoginHistoryEntry {
  return {
    id: String(r.id),
    email: String(r.email || ''),
    fullName: String(r.full_name || ''),
    role: (r.role_name as UserRole) || 'Staff',
    status: (r.status as LoginHistoryEntry['status']) || 'Success',
    timestamp: String(r.created_at || getNowTimestamp()).slice(0, 16).replace('T', ' '),
  };
}

function mapBackupRow(r: Record<string, unknown>): BackupSnapshot {
  return {
    id: String(r.id),
    label: String(r.label || 'Backup Snapshot'),
    createdAt: String(r.created_at || getNowTimestamp()).slice(0, 16).replace('T', ' '),
    recordsCount: Number(r.records_count || 0),
    sizeKB: Number(r.size_kb || 0),
  };
}

function mapReviewRow(r: Record<string, unknown>): ClientVideoReview {
  return {
    id: String(r.id),
    schoolName: String(r.school_name || ''),
    location: String(r.city || ''),
    clientName: String(r.client_name || ''),
    clientRole: String(r.designation || 'Principal'),
    studentsMeta: String(r.highlight_metric || 'Verified Campus'),
    duration: String(r.duration || '2:00'),
    durationSeconds: 18,
    thumbnail: String(r.thumbnail_url || '/src/assets/images/review_principal_lahore_1795693771845.jpg'),
    thumbnailAlt: `${r.client_name || 'Client'} - ${r.school_name || 'School'}`,
    review: String(r.quote || ''),
    videoUrl: r.video_url ? String(r.video_url) : undefined,
    videoCaptions: [{ startPct: 0, text: `“${String(r.quote || '')}”` }],
    rating: Number(r.rating || 5),
    published: r.published !== false,
  };
}

function mapBlogRow(r: Record<string, unknown>, idx: number): BlogPost {
  const sections = Array.isArray(r.content)
    ? (r.content as BlogPost['sections'])
    : [{ heading: 'Overview', paragraphs: [String(r.excerpt || '')] }];
  return {
    id: String(r.id),
    slug: String(r.slug || ''),
    number: String(idx + 1).padStart(2, '0'),
    category: String(r.category || 'School Administration'),
    title: String(r.title || ''),
    subtitle: String(r.meta_description || r.excerpt || ''),
    excerpt: String(r.excerpt || ''),
    readTime: String(r.read_time || '5 min read'),
    publishedDate: String(r.published_date || ''),
    isoDate: String(r.iso_date || getTodayISO()).slice(0, 10),
    author: String(r.author || 'DevNix Pro Editorial Team'),
    authorRole: String(r.author_role || 'Education Systems Desk'),
    coverImage: String(r.cover_image || '/src/assets/images/blog_digital_school_admin_1795691881890.jpg'),
    coverAlt: String(r.cover_alt || r.title || ''),
    keyTakeaways: Array.isArray(r.tags) ? (r.tags as string[]) : [],
    sections,
    status: r.status === 'Draft' ? 'Draft' : 'Published',
    seoTitle: r.meta_title ? String(r.meta_title) : undefined,
    seoDescription: r.meta_description ? String(r.meta_description) : undefined,
  };
}

export interface PlatformStoreContextValue extends PlatformState {
  isLoadingData: boolean;
  syncError: string | null;
  refreshWorkspace: (targetSchoolId?: string | null) => Promise<void>;

  // Branding & Settings
  getSchoolBranding: (schoolId: string) => SchoolBranding;
  updateSchoolBranding: (schoolId: string, updates: Partial<SchoolBranding>) => void;

  // DevNix Pro Company Hub
  updateCompanyProfile: (updates: Partial<DevNixCompanyProfile>) => void;
  resetCompanyProfile: () => void;

  // Academic Management
  addSession: (session: Omit<AcademicSession, 'id'>) => void;
  activateSession: (schoolId: string, sessionId: string) => void;
  addSubject: (subject: Omit<SubjectRecord, 'id'>) => void;
  deleteSubject: (id: string) => void;
  promoteClassStudents: (
    schoolId: string,
    fromClass: string,
    toClass: string,
    newSession: string
  ) => number;

  // Schools & Subscriptions
  addSchool: (
    school: Omit<SchoolTenant, 'id'>,
    ownerPassword?: string
  ) => { school: SchoolTenant; ownerAccount: PortalAccount };
  updateSchool: (id: string, updates: Partial<SchoolTenant>) => Promise<void>;
  setSchoolStatus: (id: string, status: SchoolStatus) => void;
  manageSchoolSubscription: (
    id: string,
    action: SubscriptionAdminAction,
    optionsOrDurationDays?:
      | number
      | {
          durationDays?: number;
          deltaDays?: number;
          expiryDate?: string;
          markPaid?: boolean;
          reason?: string;
        },
    markPaid?: boolean
  ) => Promise<void>;
  renewSchoolSubscription: (
    id: string,
    monthsToAdd: number,
    billingCycle?: BillingCycle
  ) => Promise<void>;
  changeSchoolPlan: (
    id: string,
    plan: SubscriptionPlanTier,
    billingCycle: BillingCycle,
    customOverrides?: {
      maxStudents?: number;
      maxTeachers?: number;
      maxStaff?: number;
      maxUsers?: number;
      monthlyStudentLimit?: number;
      maxAdditionalOwners?: number;
      monthlyFeePKR?: number;
    }
  ) => Promise<void>;
  deleteSchool: (id: string) => Promise<void>;
  createSubscriptionPlan: (
    payload: Omit<SubscriptionPlanConfig, 'id'>
  ) => Promise<SubscriptionPlanConfig>;
  updateSubscriptionPlan: (
    id: string,
    updates: Partial<SubscriptionPlanConfig>
  ) => Promise<SubscriptionPlanConfig>;
  deleteSubscriptionPlan: (id: string) => Promise<void>;
  fetchSubscriptionHistory: (schoolId: string) => Promise<SubscriptionHistoryEntry[]>;
  runExpiryReminders: () => Promise<{ checkedSchools: number; remindersSent: number }>;

  // Accounts & Access Provisioning
  addAccount: (
    account: Omit<PortalAccount, 'id' | 'createdAt' | 'lastLogin'>
  ) => Promise<{
    account: PortalAccount;
    emailDelivered?: boolean;
    emailSkipped?: boolean;
    emailError?: string;
    temporaryPassword?: string;
  }>;
  updateAccount: (
    id: string,
    updates: Partial<PortalAccount> & { sendCredentialsEmail?: boolean }
  ) => Promise<{
    account: PortalAccount;
    emailDelivered?: boolean;
    emailSkipped?: boolean;
    emailError?: string;
    temporaryPassword?: string;
  }>;
  toggleAccountStatus: (id: string) => void;
  deleteAccount: (id: string) => void;

  // Client Video Reviews CMS
  addClientReview: (review: Omit<ClientVideoReview, 'id'>) => ClientVideoReview;
  updateClientReview: (id: string, updates: Partial<ClientVideoReview>) => void;
  toggleClientReviewPublished: (id: string) => void;
  moveClientReview: (id: string, direction: 'up' | 'down') => void;
  deleteClientReview: (id: string) => void;

  // Blog Articles CMS
  addBlogPost: (post: Omit<BlogPost, 'id' | 'number'>) => BlogPost;
  updateBlogPost: (id: string, updates: Partial<BlogPost>) => void;
  toggleBlogStatus: (id: string) => void;
  deleteBlogPost: (id: string) => void;

  // Demo Enquiries
  addDemoEnquiry: (
    enquiry: Omit<DemoEnquiryRecord, 'id' | 'status' | 'createdAt'>
  ) => DemoEnquiryRecord;
  updateDemoEnquiryStatus: (id: string, status: DemoEnquiryRecord['status']) => void;
  convertEnquiryToSchool: (
    enquiryId: string,
    plan: SubscriptionPlanTier,
    billingCycle: BillingCycle
  ) => { school: SchoolTenant; ownerAccount: PortalAccount } | null;

  // Students, Teachers & Staff
  addStudent: (student: Omit<StudentRecord, 'id'>) => StudentRecord;
  updateStudent: (id: string, updates: Partial<StudentRecord>) => void;
  approveStudentAdmission: (id: string) => void;
  bulkImportStudents: (students: Omit<StudentRecord, 'id'>[]) => number;
  deleteStudent: (id: string) => void;

  addTeacher: (teacher: Omit<TeacherRecord, 'id'>) => Promise<{
    teacher: TeacherRecord;
    emailDelivered?: boolean;
    portalAccountProvisioned?: boolean;
  }>;
  updateTeacher: (id: string, updates: Partial<TeacherRecord>) => void;
  deleteTeacher: (id: string) => void;

  addStaffMember: (staff: Omit<StaffMemberRecord, 'id'>) => StaffMemberRecord;
  deleteStaffMember: (id: string) => void;

  addClassSection: (cls: Omit<ClassSectionRecord, 'id'>) => ClassSectionRecord;
  updateClassSection: (id: string, updates: Partial<ClassSectionRecord>) => void;
  deleteClassSection: (id: string) => void;

  // Attendance
  setStudentAttendance: (studentId: string, status: AttendanceStatus) => void;
  markStudentsAttendanceBulk: (studentIds: string[], status: AttendanceStatus) => void;
  setStaffAttendance: (memberId: string, status: AttendanceStatus) => void;
  fetchAttendanceHistory: (filters?: {
    fromDate?: string;
    toDate?: string;
    className?: string;
    studentId?: string;
  }) => Promise<StudentAttendanceRecord[]>;

  // Fees, Fee Structures, Income & Expenses
  addFeeStructure: (item: Omit<FeeStructureItem, 'id'>) => void;
  updateFeeStructure: (
    id: string,
    updates: Partial<Pick<FeeStructureItem, 'amountPKR' | 'frequency' | 'feeType' | 'className'>>
  ) => void;
  deleteFeeStructure: (id: string) => void;
  addFeeRecord: (fee: Omit<FeeRecord, 'id'>) => FeeRecord;
  updateFeeRecord: (
    id: string,
    updates: Partial<Pick<FeeRecord, 'totalFee' | 'discountPKR' | 'lateFinePKR' | 'paymentMethod' | 'month'>>
  ) => Promise<FeeRecord>;
  markFeePaid: (id: string) => void;
  recordPartialFeePayment: (
    feeId: string,
    payload: {
      amountPKR: number;
      paymentMethod?: 'Cash' | 'Bank Transfer' | 'Online';
      referenceNo?: string;
      notes?: string;
      paymentDate?: string;
      idempotencyKey?: string;
    }
  ) => Promise<{ feeRecord: FeeRecord; payment: FeePaymentEntry }>;
  fetchFeePayments: (feeId: string) => Promise<FeePaymentEntry[]>;
  addIncome: (income: Omit<IncomeRecord, 'id'>) => IncomeRecord;
  deleteIncome: (id: string) => void;
  addExpense: (expense: Omit<ExpenseRecord, 'id'>) => ExpenseRecord;
  toggleExpenseStatus: (id: string) => void;
  deleteExpense: (id: string) => void;

  // Exams, Timetable & Announcements
  addExamSchedule: (schedule: Omit<ExamScheduleRecord, 'id'>) => void;
  deleteExamSchedule: (id: string) => void;
  upsertExamResult: (exam: ExamResultRecord) => void;
  addTimetableSlot: (slot: Omit<TimetableSlot, 'id'>) => TimetableSlot;
  updateTimetableSlot: (id: string, updates: Partial<Omit<TimetableSlot, 'id' | 'schoolId'>>) => void;
  deleteTimetableSlot: (id: string) => void;
  syncTeacherClassesAndSchedule: (payload: {
    schoolId: string;
    teacherName: string;
    teacherEmail?: string;
    teacherPhone?: string;
    subject?: string;
    accountId?: string;
    teacherRecordId?: string;
    assignedClasses: string[];
    replaceSlots?: Omit<TimetableSlot, 'id'>[];
  }) => void;
  addAnnouncement: (notice: Omit<SchoolAnnouncement, 'id'>) => SchoolAnnouncement;
  toggleAnnouncementPin: (id: string) => void;
  deleteAnnouncement: (id: string) => void;
  refreshInboxNotifications: (targetSchoolId?: string | null) => Promise<void>;
  markInboxNotificationRead: (id: string) => Promise<void>;
  markAllInboxNotificationsRead: () => Promise<void>;
  dismissNotification: (id: string) => void;
  clearAllNotifications: (ids: string[]) => void;

  // Audit Logs & Backups
  logActivity: (
    schoolId: string | null,
    actorName: string,
    actorRole: UserRole,
    module: string,
    action: string
  ) => void;
  createBackupSnapshot: (label?: string) => BackupSnapshot;
  exportFullBackupJSON: () => string;
  restoreFromBackupJSON: (jsonString: string) => boolean;
}

const PlatformStoreContext = createContext<PlatformStoreContextValue | null>(null);

export const PlatformStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isSuperAdmin, activeSchoolId } = useAuth();
  const [state, setState] = useState<PlatformState>(() => getEmptyState());
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const schoolOperationsInFlight = useRef(new Set<string>());

  const reportError = useCallback((err: unknown) => {
    const msg = err instanceof Error ? err.message : 'Unable to sync changes with cloud service.';
    setSyncError(msg);
  }, []);

  const runSchoolOperation = async <T,>(
    schoolId: string,
    operation: () => Promise<T>
  ): Promise<T> => {
    if (schoolOperationsInFlight.current.has(schoolId)) {
      throw new Error('A subscription update is already in progress for this school.');
    }
    schoolOperationsInFlight.current.add(schoolId);
    try {
      return await operation();
    } finally {
      schoolOperationsInFlight.current.delete(schoolId);
    }
  };

  const replaceSchoolFromResponse = (row: Record<string, unknown>) => {
    const updatedSchool = mapSchoolRow(row);
    setState((prev) => ({
      ...prev,
      schools: prev.schools.map((school) =>
        school.id === updatedSchool.id ? updatedSchool : school
      ),
    }));
  };

  // Load public marketing CMS content from Supabase (falls back to editorial articles if CMS tables are empty)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{
          clientReviews: Record<string, unknown>[];
          blogPosts: Record<string, unknown>[];
          companyProfile: DevNixCompanyProfile | null;
        }>('/public/cms', { skipAuthRefresh: true });
        if (!active || !res.data) return;
        setState((prev) => ({
          ...prev,
          clientReviews:
            res.data.clientReviews && res.data.clientReviews.length > 0
              ? res.data.clientReviews.map(mapReviewRow)
              : prev.clientReviews,
          blogPosts:
            res.data.blogPosts && res.data.blogPosts.length > 0
              ? res.data.blogPosts.map(mapBlogRow)
              : prev.blogPosts,
          companyProfile: res.data.companyProfile
            ? { ...INITIAL_COMPANY_PROFILE, ...res.data.companyProfile }
            : prev.companyProfile,
        }));
      } catch {
        // Keep public editorial content if Supabase is not yet connected
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const lastLoadedSchoolIdRef = useRef<string | null>(null);

  const refreshInboxNotifications = useCallback(
    async (overrideSchoolId?: string | null) => {
      if (!isAuthenticated) return;
      const sid = overrideSchoolId !== undefined ? overrideSchoolId : activeSchoolId;
      try {
        const res = await apiClient.get<{
          items: Record<string, unknown>[];
          unreadCount: number;
        }>('/notifications/inbox', { schoolId: sid });
        const mapped = (res.data?.items || []).map(mapNotificationInboxRow);
        setState((prev) => ({
          ...prev,
          inboxNotifications: mapped,
          unreadNotificationsCount: Number(res.data?.unreadCount ?? mapped.filter((n) => !n.isRead).length),
        }));
      } catch {
        // Non-blocking notification inbox fetch
      }
    },
    [isAuthenticated, activeSchoolId]
  );

  // Hydrate authenticated platform / school workspace strictly from Supabase
  const refreshWorkspace = useCallback(
    async (overrideSchoolId?: string | null) => {
      if (!isAuthenticated) {
        lastLoadedSchoolIdRef.current = null;
        setState((prev) => ({
          ...getEmptyState(),
          clientReviews: prev.clientReviews,
          blogPosts: prev.blogPosts,
          companyProfile: prev.companyProfile,
        }));
        return;
      }

      const targetSid = overrideSchoolId !== undefined ? overrideSchoolId : activeSchoolId;
      // Immediately clear previous tenant's school-scoped slices when switching schools
      if (targetSid !== lastLoadedSchoolIdRef.current) {
        lastLoadedSchoolIdRef.current = targetSid ?? null;
        setState((prev) => ({
          ...prev,
          quotaUsage: null,
          seatSummary: null,
          sessions: [],
          classes: [],
          subjects: [],
          students: [],
          teachers: [],
          staffMembers: [],
          attendance: {},
          attendanceHistory: [],
          staffAttendance: {},
          feeStructures: [],
          fees: [],
          incomes: [],
          expenses: [],
          examSchedules: [],
          exams: [],
          timetable: [],
          announcements: [],
          inboxNotifications: [],
          unreadNotificationsCount: 0,
        }));
      }

      setIsLoadingData(true);
      setSyncError(null);
      try {
        const [loginHistRes, companyRes, inboxRes] = await Promise.all([
          apiClient.get<Record<string, unknown>[]>('/auth/login-history').catch(() => ({ data: [] })),
          apiClient.get<DevNixCompanyProfile | null>('/settings/company-profile').catch(() => ({ data: null })),
          apiClient
            .get<{ items: Record<string, unknown>[]; unreadCount: number }>('/notifications/inbox', {
              schoolId: targetSid,
            })
            .catch(() => ({ data: { items: [], unreadCount: 0 } })),
        ]);

        const inboxItems = (inboxRes.data?.items || []).map(mapNotificationInboxRow);
        const unreadCount = Number(
          inboxRes.data?.unreadCount ?? inboxItems.filter((n) => !n.isRead).length
        );

        if (isSuperAdmin) {
          const [summaryRes, cmsAdminRes] = await Promise.all([
            apiClient.get<{
              schools: Record<string, unknown>[];
              plans?: Record<string, unknown>[];
              brandings: Record<string, unknown>[];
              invoices: Record<string, unknown>[];
              demoEnquiries: Record<string, unknown>[];
              auditLogs: Record<string, unknown>[];
              memberships: Record<string, unknown>[];
              backups: Record<string, unknown>[];
            }>('/reports/platform-summary'),
            apiClient
              .get<{
                clientReviews: Record<string, unknown>[];
                blogPosts: Record<string, unknown>[];
              }>('/settings/cms-admin')
              .catch(() => ({ data: null })),
          ]);

          const brandingMap: Record<string, SchoolBranding> = {};
          (summaryRes.data.brandings || []).forEach((b) => {
            const mapped = mapBrandingRow(b);
            brandingMap[mapped.schoolId] = mapped;
          });

          setState((prev) => ({
            ...prev,
            schools: (summaryRes.data.schools || []).map(mapSchoolRow),
            subscriptionPlans: Array.isArray(summaryRes.data.plans)
              ? summaryRes.data.plans.map(mapSubscriptionPlanRow)
              : prev.subscriptionPlans,
            brandings: { ...prev.brandings, ...brandingMap },
            invoices: (summaryRes.data.invoices || []).map(mapInvoiceRow),
            demoEnquiries: (summaryRes.data.demoEnquiries || []).map(mapEnquiryRow),
            activityLogs: (summaryRes.data.auditLogs || []).map(mapAuditRow),
            accounts: (summaryRes.data.memberships || []).map(mapMembershipToAccount),
            backups: (summaryRes.data.backups || []).map(mapBackupRow),
            inboxNotifications: inboxItems,
            unreadNotificationsCount: unreadCount,
            loginHistory: (loginHistRes.data || []).map(mapLoginHistoryRow),
            companyProfile: companyRes.data
              ? { ...INITIAL_COMPANY_PROFILE, ...companyRes.data }
              : prev.companyProfile,
            clientReviews:
              cmsAdminRes.data && cmsAdminRes.data.clientReviews.length > 0
                ? cmsAdminRes.data.clientReviews.map(mapReviewRow)
                : prev.clientReviews,
            blogPosts:
              cmsAdminRes.data && cmsAdminRes.data.blogPosts.length > 0
                ? cmsAdminRes.data.blogPosts.map(mapBlogRow)
                : prev.blogPosts,
          }));
        }

        if (targetSid) {
          const wsRes = await apiClient.get<{
            school: Record<string, unknown> | null;
            quotaUsage?: SchoolQuotaUsage | null;
            subscriptionAccessMode?: SchoolAccessMode;
            branding: Record<string, unknown> | null;
            sessions: Record<string, unknown>[];
            classes: Record<string, unknown>[];
            subjects: Record<string, unknown>[];
            students: Record<string, unknown>[];
            teachers: Record<string, unknown>[];
            staffMembers: Record<string, unknown>[];
            attendance: Record<string, unknown>[];
            attendanceHistory?: Record<string, unknown>[];
            staffAttendance: Record<string, unknown>[];
            feeStructures: Record<string, unknown>[];
            fees: Record<string, unknown>[];
            incomes: Record<string, unknown>[];
            expenses: Record<string, unknown>[];
            examSchedules: Record<string, unknown>[];
            exams: Record<string, unknown>[];
            timetable: Record<string, unknown>[];
            announcements: Record<string, unknown>[];
            memberships: Record<string, unknown>[];
            dismissedNotifications?: string[];
          }>('/reports/school-workspace', { schoolId: targetSid });

          const d = wsRes.data;
          const stuAtt: Record<string, AttendanceStatus> = {};
          (d.attendance || []).forEach((a) => {
            stuAtt[String(a.student_id)] = (a.status as AttendanceStatus) || 'Present';
          });
          const stfAtt: Record<string, AttendanceStatus> = {};
          (d.staffAttendance || []).forEach((a) => {
            stfAtt[String(a.member_id)] = (a.status as AttendanceStatus) || 'Present';
          });

          const schoolObj = d.school ? mapSchoolRow(d.school) : null;
          const brandingObj = d.branding ? mapBrandingRow(d.branding) : null;

          setState((prev) => {
            const nextSchools = schoolObj
              ? prev.schools.some((s) => s.id === schoolObj.id)
                ? prev.schools.map((s) => (s.id === schoolObj.id ? schoolObj : s))
                : [...prev.schools, schoolObj]
              : prev.schools;

            const nextBrandings = brandingObj
              ? { ...prev.brandings, [brandingObj.schoolId]: brandingObj }
              : prev.brandings;

            const schoolMemberships = (d.memberships || []).map(mapMembershipToAccount);
            const mergedAccounts = isSuperAdmin
              ? prev.accounts
              : schoolMemberships;

            return {
              ...prev,
              schools: nextSchools,
              quotaUsage: d.quotaUsage ?? prev.quotaUsage,
              subscriptionAccessMode: d.subscriptionAccessMode || (d.quotaUsage?.isExpiredReadOnly ? 'read_only_expired' : 'active'),
              brandings: nextBrandings,
              sessions: (d.sessions || []).map(mapSessionRow),
              classes: (d.classes || []).map(mapClassRow),
              subjects: (d.subjects || []).map(mapSubjectRow),
              students: (d.students || []).map(mapStudentRow),
              teachers: (d.teachers || []).map(mapTeacherRow),
              staffMembers: (d.staffMembers || []).map(mapStaffRow),
              attendance: stuAtt,
              attendanceHistory: (d.attendanceHistory || []).map(mapStudentAttendanceRow),
              staffAttendance: stfAtt,
              feeStructures: (d.feeStructures || []).map(mapFeeStructureRow),
              fees: (d.fees || []).map(mapFeeRow),
              incomes: (d.incomes || []).map(mapIncomeRow),
              expenses: (d.expenses || []).map(mapExpenseRow),
              examSchedules: (d.examSchedules || []).map(mapExamScheduleRow),
              exams: (d.exams || []).map(mapExamResultRow),
              timetable: (d.timetable || []).map(mapTimetableRow),
              announcements: (d.announcements || []).map(mapAnnouncementRow),
              inboxNotifications: inboxItems,
              unreadNotificationsCount: unreadCount,
              dismissedNotifications: Array.isArray(d.dismissedNotifications)
                ? d.dismissedNotifications.map(String)
                : prev.dismissedNotifications,
              accounts: mergedAccounts,
              activityLogs: isSuperAdmin ? prev.activityLogs : [],
              backups: isSuperAdmin ? prev.backups : [],
              loginHistory: (loginHistRes.data || []).map(mapLoginHistoryRow),
              companyProfile: companyRes.data
                ? { ...INITIAL_COMPANY_PROFILE, ...companyRes.data }
                : prev.companyProfile,
            };
          });
        } else {
          const dismissedRes = await apiClient
            .get<{ dismissedIds: string[] }>('/auth/notifications/dismissed')
            .catch(() => ({ data: { dismissedIds: [] } }));
          setState((prev) => ({
            ...prev,
            inboxNotifications: inboxItems,
            unreadNotificationsCount: unreadCount,
            dismissedNotifications: dismissedRes.data?.dismissedIds || [],
          }));
        }
      } catch (err) {
        reportError(err);
      } finally {
        setIsLoadingData(false);
      }
    },
    [isAuthenticated, isSuperAdmin, activeSchoolId, reportError]
  );

  useEffect(() => {
    refreshWorkspace();
  }, [refreshWorkspace]);

  // --- Branding ---
  const getSchoolBranding = (schoolId: string): SchoolBranding => {
    const existing = state.brandings[schoolId];
    if (existing) return existing;
    const school = state.schools.find((s) => s.id === schoolId);
    const schoolName = school?.name || 'DevNixEdu Campus';
    return {
      schoolId,
      schoolName,
      tagline: 'Excellence in Modern Education',
      logoText:
        schoolName
          .split(/\s+/)
          .slice(0, 3)
          .map((w) => w[0] || '')
          .join('')
          .toUpperCase() || 'DNX',
      address: school?.address || `${school?.city || 'Pakistan'}`,
      phone: school?.ownerPhone || '',
      email: school?.ownerEmail || '',
      principalName: school?.adminName || 'Principal',
      principalSignature: school?.adminName || 'Principal',
      stampLabel: `OFFICIAL SEAL · ${schoolName.toUpperCase()}`,
      registrationNo: '',
      academicSession: '2026–2027',
      schoolTimings: '08:00 AM – 01:45 PM',
      workingDays: 'Monday – Saturday',
      breakSchedule: [{ label: 'Morning Break', startTime: '10:30 AM', endTime: '10:55 AM' }],
      dismissalTime: '01:45 PM',
      passingPercentage: 40,
      footerNote: `Official institutional document issued by ${schoolName}.`,
    };
  };

  const updateSchoolBranding = (schoolId: string, updates: Partial<SchoolBranding>) => {
    const merged = { ...getSchoolBranding(schoolId), ...updates, schoolId };
    setState((prev) => ({
      ...prev,
      brandings: { ...prev.brandings, [schoolId]: merged },
    }));
    void apiClient.put('/settings/school', updates, { schoolId }).catch(reportError);
  };

  // --- Company Profile ---
  const updateCompanyProfile = (updates: Partial<DevNixCompanyProfile>) => {
    const merged = { ...state.companyProfile, ...updates };
    setState((prev) => ({ ...prev, companyProfile: merged }));
    void apiClient.put('/settings/company-profile', merged).catch(reportError);
  };

  const resetCompanyProfile = () => {
    setState((prev) => ({ ...prev, companyProfile: INITIAL_COMPANY_PROFILE }));
    void apiClient.put('/settings/company-profile', INITIAL_COMPANY_PROFILE).catch(reportError);
  };

  // --- Academics ---
  const addSession = (session: Omit<AcademicSession, 'id'>) => {
    const tempId = `ses-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      sessions: [{ ...session, id: tempId }, ...prev.sessions],
    }));
    void apiClient
      .post<Record<string, unknown>>('/classes/sessions', session, { schoolId: session.schoolId })
      .then((res) => {
        const saved = mapSessionRow(res.data);
        setState((prev) => ({
          ...prev,
          sessions: prev.sessions.map((s) => (s.id === tempId ? saved : s)),
        }));
      })
      .catch(reportError);
  };

  const activateSession = (schoolId: string, sessionId: string) => {
    const target = state.sessions.find((s) => s.id === sessionId);
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.schoolId !== schoolId
          ? s
          : s.id === sessionId
          ? { ...s, status: 'Active' }
          : s.status === 'Active'
          ? { ...s, status: 'Archived' }
          : s
      ),
      brandings: target
        ? {
            ...prev.brandings,
            [schoolId]: { ...getSchoolBranding(schoolId), academicSession: target.name },
          }
        : prev.brandings,
    }));
    void apiClient
      .post(`/classes/sessions/${sessionId}/activate`, {}, { schoolId })
      .catch(reportError);
  };

  const addSubject = (subject: Omit<SubjectRecord, 'id'>) => {
    const tempId = `sub-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      subjects: [{ ...subject, id: tempId }, ...prev.subjects],
    }));
    void apiClient
      .post<Record<string, unknown>>('/classes/subjects', subject, { schoolId: subject.schoolId })
      .then((res) => {
        const saved = mapSubjectRow(res.data);
        setState((prev) => ({
          ...prev,
          subjects: prev.subjects.map((s) => (s.id === tempId ? saved : s)),
        }));
      })
      .catch(reportError);
  };

  const deleteSubject = (id: string) => {
    setState((prev) => ({ ...prev, subjects: prev.subjects.filter((s) => s.id !== id) }));
    void apiClient.delete(`/classes/subjects/${id}`).catch(reportError);
  };

  const promoteClassStudents = (
    schoolId: string,
    fromClass: string,
    toClass: string,
    newSession: string
  ): number => {
    const affected = state.students.filter(
      (s) => s.schoolId === schoolId && s.className === fromClass && s.status === 'Active'
    );
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (s.schoolId !== schoolId || s.className !== fromClass || s.status !== 'Active') return s;
        return {
          ...s,
          className: toClass === 'Graduated' ? s.className : toClass,
          status: toClass === 'Graduated' ? 'Graduated' : 'Active',
          academicSession: newSession,
          history: [
            ...(s.history || []),
            `${s.academicSession || 'Prior'}: ${fromClass} -> ${toClass} (${newSession})`,
          ],
        };
      }),
    }));
    void apiClient
      .post('/students/promote', { fromClass, toClass, newSession }, { schoolId })
      .catch(reportError);
    return affected.length;
  };

  // --- Schools & Subscriptions (Super Admin) ---
  const addSchool = (school: Omit<SchoolTenant, 'id'>, ownerPassword?: string) => {
    const tempSchoolId = `sch-${Date.now()}`;
    const pwd = ownerPassword?.trim() || generateSecurePassword('OWN');
    const newSchool: SchoolTenant = { ...school, id: tempSchoolId };
    const newOwner: PortalAccount = {
      id: `acc-${Date.now()}`,
      fullName: school.adminName,
      email: school.ownerEmail.trim().toLowerCase(),
      password: pwd,
      phone: school.ownerPhone,
      role: 'School Admin',
      designation: 'School Owner & Principal',
      schoolId: tempSchoolId,
      status: school.status === 'Suspended' ? 'Suspended' : 'Active',
      permissions: [...ALL_SCHOOL_PERMISSIONS],
      assignedClasses: [],
      createdAt: getTodayISO(),
      lastLogin: 'Never',
    };

    setState((prev) => ({
      ...prev,
      schools: [newSchool, ...prev.schools],
      accounts: [newOwner, ...prev.accounts],
    }));

    void apiClient
      .post<{ school: Record<string, unknown> }>('/schools', {
        name: school.name,
        city: school.city,
        address: school.address || '',
        plan: school.plan,
        billingCycle: school.billingCycle,
        maxStudents: school.maxStudents,
        maxTeachers: school.maxTeachers,
        maxStaff: school.maxStaff,
        maxUsers: school.maxUsers,
        status: school.status,
        subscriptionStatus: school.subscriptionStatus,
        adminName: school.adminName,
        ownerEmail: school.ownerEmail,
        ownerPhone: school.ownerPhone,
        ownerPassword: pwd,
        monthlyFeePKR: school.monthlyFeePKR,
        subscriptionStart: school.subscriptionStart,
        subscriptionEnd: school.subscriptionEnd,
      })
      .then(() => refreshWorkspace())
      .catch(reportError);

    return { school: newSchool, ownerAccount: newOwner };
  };

  const updateSchool = async (id: string, updates: Partial<SchoolTenant>): Promise<void> => {
    await runSchoolOperation(id, async () => {
      try {
        const response = await apiClient.patch<Record<string, unknown>>(`/schools/${id}`, updates);
        replaceSchoolFromResponse(response.data);
        await refreshWorkspace();
      } catch (err) {
        reportError(err);
        throw err;
      }
    });
  };

  const setSchoolStatus = (id: string, status: SchoolStatus) => {
    void updateSchool(id, { status }).catch(reportError);
  };

  const manageSchoolSubscription = async (
    id: string,
    action: SubscriptionAdminAction,
    optionsOrDurationDays?:
      | number
      | {
          durationDays?: number;
          deltaDays?: number;
          expiryDate?: string;
          markPaid?: boolean;
          reason?: string;
        },
    markPaid?: boolean
  ) => {
    await runSchoolOperation(id, async () => {
      try {
        const opts =
          typeof optionsOrDurationDays === 'object' && optionsOrDurationDays !== null
            ? optionsOrDurationDays
            : { durationDays: optionsOrDurationDays, markPaid };
        const response = await apiClient.post<Record<string, unknown>>(
          `/schools/${id}/subscription`,
          {
            action,
            ...(opts.durationDays !== undefined ? { durationDays: opts.durationDays } : {}),
            ...(opts.deltaDays !== undefined ? { deltaDays: opts.deltaDays } : {}),
            ...(opts.expiryDate ? { expiryDate: opts.expiryDate } : {}),
            ...(opts.markPaid !== undefined ? { markPaid: opts.markPaid } : {}),
            ...(opts.reason ? { reason: opts.reason } : {}),
          }
        );
        replaceSchoolFromResponse(response.data);
        await refreshWorkspace();
      } catch (err) {
        reportError(err);
        throw err;
      }
    });
  };

  const renewSchoolSubscription = async (
    id: string,
    monthsToAdd: number,
    billingCycle?: BillingCycle
  ): Promise<void> => {
    const existing = state.schools.find((s) => s.id === id);
    if (!existing) throw new Error('School not found.');
    await runSchoolOperation(id, async () => {
      try {
        const response = await apiClient.post<Record<string, unknown>>(`/schools/${id}/renew`, {
          monthsToAdd,
          billingCycle: billingCycle || existing.billingCycle,
        });
        replaceSchoolFromResponse(response.data);
        await refreshWorkspace();
      } catch (err) {
        reportError(err);
        throw err;
      }
    });
  };

  const changeSchoolPlan = async (
    id: string,
    plan: SubscriptionPlanTier,
    billingCycle: BillingCycle,
    customOverrides?: {
      maxStudents?: number;
      maxTeachers?: number;
      maxStaff?: number;
      maxUsers?: number;
      monthlyStudentLimit?: number;
      maxAdditionalOwners?: number;
      monthlyFeePKR?: number;
    }
  ): Promise<void> => {
    const catalog = PLAN_CATALOG[plan];
    await runSchoolOperation(id, async () => {
      try {
        const response = await apiClient.post<Record<string, unknown>>(`/schools/${id}/plan`, {
          plan,
          billingCycle,
          maxStudents: customOverrides?.maxStudents ?? catalog.maxStudents,
          maxTeachers: customOverrides?.maxTeachers ?? catalog.maxTeachers,
          maxStaff: customOverrides?.maxStaff ?? catalog.maxStaff,
          maxUsers: customOverrides?.maxUsers ?? catalog.maxUsers,
          ...(customOverrides?.monthlyStudentLimit !== undefined
            ? { monthlyStudentLimit: customOverrides.monthlyStudentLimit }
            : {}),
          ...(customOverrides?.maxAdditionalOwners !== undefined
            ? { maxAdditionalOwners: customOverrides.maxAdditionalOwners }
            : {}),
          monthlyFeePKR: customOverrides?.monthlyFeePKR ?? catalog.monthlyPKR,
        });
        replaceSchoolFromResponse(response.data);
        await refreshWorkspace();
      } catch (err) {
        reportError(err);
        throw err;
      }
    });
  };

  const createSubscriptionPlan = async (
    payload: Omit<SubscriptionPlanConfig, 'id'>
  ): Promise<SubscriptionPlanConfig> => {
    const res = await apiClient.post<Record<string, unknown>>('/schools/plans', payload);
    const created = mapSubscriptionPlanRow(res.data);
    setState((prev) => ({
      ...prev,
      subscriptionPlans: [...prev.subscriptionPlans, created],
    }));
    return created;
  };

  const updateSubscriptionPlan = async (
    id: string,
    updates: Partial<SubscriptionPlanConfig>
  ): Promise<SubscriptionPlanConfig> => {
    const res = await apiClient.patch<Record<string, unknown>>(`/schools/plans/${id}`, updates);
    const saved = mapSubscriptionPlanRow(res.data);
    setState((prev) => ({
      ...prev,
      subscriptionPlans: prev.subscriptionPlans.map((p) => (p.id === id ? saved : p)),
    }));
    return saved;
  };

  const deleteSubscriptionPlan = async (id: string): Promise<void> => {
    await apiClient.delete(`/schools/plans/${id}`);
    setState((prev) => ({
      ...prev,
      subscriptionPlans: prev.subscriptionPlans.filter((p) => p.id !== id),
    }));
  };

  const fetchSubscriptionHistory = async (schoolId: string): Promise<SubscriptionHistoryEntry[]> => {
    const res = await apiClient.get<Record<string, unknown>[]>(
      `/schools/${schoolId}/subscription-history`
    );
    return (res.data || []).map(mapSubscriptionHistoryRow);
  };

  const runExpiryReminders = async () => {
    const res = await apiClient.post<{ checkedSchools: number; remindersSent: number }>(
      '/notifications/run-expiry-reminders',
      {}
    );
    return res.data;
  };

  const deleteSchool = async (id: string): Promise<void> => {
    await runSchoolOperation(id, async () => {
      try {
        await apiClient.delete(`/schools/${id}`);
        setState((prev) => {
          const removedStudentIds = new Set(
            prev.students.filter((student) => student.schoolId === id).map((student) => student.id)
          );
          const removedStaffIds = new Set(
            prev.staffMembers.filter((member) => member.schoolId === id).map((member) => member.id)
          );
          const attendance = Object.fromEntries(
            Object.entries(prev.attendance).filter(([studentId]) => !removedStudentIds.has(studentId))
          );
          const staffAttendance = Object.fromEntries(
            Object.entries(prev.staffAttendance).filter(([memberId]) => !removedStaffIds.has(memberId))
          );
          const brandings = { ...prev.brandings };
          delete brandings[id];

          return {
            ...prev,
            schools: prev.schools.filter((school) => school.id !== id),
            brandings,
            activityLogs: prev.activityLogs.filter((log) => log.schoolId !== id),
            sessions: prev.sessions.filter((record) => record.schoolId !== id),
            subjects: prev.subjects.filter((record) => record.schoolId !== id),
            invoices: prev.invoices.filter((invoice) => invoice.schoolId !== id),
            accounts: prev.accounts.filter((account) => account.schoolId !== id),
            students: prev.students.filter((record) => record.schoolId !== id),
            teachers: prev.teachers.filter((record) => record.schoolId !== id),
            staffMembers: prev.staffMembers.filter((record) => record.schoolId !== id),
            classes: prev.classes.filter((record) => record.schoolId !== id),
            attendance,
            staffAttendance,
            feeStructures: prev.feeStructures.filter((record) => record.schoolId !== id),
            fees: prev.fees.filter((record) => record.schoolId !== id),
            incomes: prev.incomes.filter((record) => record.schoolId !== id),
            expenses: prev.expenses.filter((record) => record.schoolId !== id),
            examSchedules: prev.examSchedules.filter((record) => record.schoolId !== id),
            exams: prev.exams.filter((record) => record.schoolId !== id),
            timetable: prev.timetable.filter((record) => record.schoolId !== id),
            announcements: prev.announcements.filter((record) => record.schoolId !== id),
          };
        });
        await refreshWorkspace();
      } catch (err) {
        reportError(err);
        throw err;
      }
    });
  };

  // --- Accounts & Role Access (Supabase Memberships) ---
  const addAccount = async (account: Omit<PortalAccount, 'id' | 'createdAt' | 'lastLogin'>) => {
    try {
      const response = await apiClient.post<Record<string, unknown>>(
        '/memberships',
        {
          fullName: account.fullName,
          email: account.email.trim().toLowerCase(),
          phone: account.phone,
          password: account.password && account.password.length >= 8 ? account.password : undefined,
          roleName: account.role,
          designation: account.designation,
          permissions: account.permissions,
          assignedClasses: account.assignedClasses,
          linkedStudentIds: account.linkedStudentIds || [],
          ownerAccessLevel: account.ownerAccessLevel,
        },
        { schoolId: account.schoolId }
      );
      const data = response.data || {};
      const mapped = mapMembershipToAccount({
        ...data,
        users: {
          full_name: account.fullName,
          email: account.email.trim().toLowerCase(),
          phone: account.phone,
        },
      });
      const savedAccount: PortalAccount = {
        ...mapped,
        password: account.password || String(data.temporaryPassword || ''),
      };
      setState((prev) => ({
        ...prev,
        accounts: [savedAccount, ...prev.accounts.filter((a) => a.id !== savedAccount.id)],
      }));
      void refreshWorkspace(account.schoolId);
      return {
        account: savedAccount,
        emailDelivered: Boolean(data.emailDelivered),
        emailSkipped: Boolean(data.emailSkipped),
        emailError: data.emailError ? String(data.emailError) : undefined,
        temporaryPassword: data.temporaryPassword ? String(data.temporaryPassword) : account.password,
      };
    } catch (err) {
      reportError(err);
      throw err;
    }
  };

  const updateAccount = async (
    id: string,
    updates: Partial<PortalAccount> & { sendCredentialsEmail?: boolean }
  ) => {
    const target = state.accounts.find((a) => a.id === id);
    try {
      const response = await apiClient.patch<Record<string, unknown>>(
        `/memberships/${id}`,
        {
          roleName: updates.role,
          designation: updates.designation,
          permissions: updates.permissions,
          assignedClasses: updates.assignedClasses,
          linkedStudentIds: updates.linkedStudentIds,
          ownerAccessLevel: updates.ownerAccessLevel,
          status: updates.status,
          password: updates.password && updates.password.length >= 8 ? updates.password : undefined,
          sendCredentialsEmail: updates.sendCredentialsEmail,
        },
        { schoolId: target?.schoolId ?? activeSchoolId }
      );
      const data = response.data || {};
      const updatedAccount: PortalAccount = {
        ...(target || {
          id,
          fullName: updates.fullName || 'Portal User',
          email: updates.email || '',
          password: '',
          phone: updates.phone || '',
          role: updates.role || 'Staff',
          designation: updates.designation || '',
          schoolId: activeSchoolId ?? null,
          status: 'Active',
          permissions: [],
          assignedClasses: [],
          createdAt: getTodayISO(),
          lastLogin: 'Never',
        }),
        ...updates,
      };
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) => (a.id === id ? updatedAccount : a)),
      }));
      return {
        account: updatedAccount,
        emailDelivered: Boolean(data.emailDelivered),
        emailSkipped: Boolean(data.emailSkipped),
        emailError: data.emailError ? String(data.emailError) : undefined,
        temporaryPassword: data.temporaryPassword ? String(data.temporaryPassword) : updates.password,
      };
    } catch (err) {
      reportError(err);
      throw err;
    }
  };

  const toggleAccountStatus = (id: string) => {
    const target = state.accounts.find((a) => a.id === id);
    if (!target) return;
    const nextStatus = target.status === 'Active' ? 'Suspended' : 'Active';
    void updateAccount(id, { status: nextStatus }).catch(() => {});
  };

  const deleteAccount = (id: string) => {
    const target = state.accounts.find((a) => a.id === id);
    setState((prev) => ({ ...prev, accounts: prev.accounts.filter((a) => a.id !== id) }));
    void apiClient
      .delete(`/memberships/${id}`, { schoolId: target?.schoolId ?? activeSchoolId })
      .catch(reportError);
  };

  // --- Client Video Reviews CMS ---
  const addClientReview = (review: Omit<ClientVideoReview, 'id'>): ClientVideoReview => {
    const tempId = `rev-${Date.now()}`;
    const item: ClientVideoReview = { ...review, id: tempId };
    setState((prev) => ({ ...prev, clientReviews: [item, ...prev.clientReviews] }));
    void apiClient
      .post<Record<string, unknown>>('/settings/reviews', {
        clientName: review.clientName,
        designation: review.clientRole,
        schoolName: review.schoolName,
        city: review.location,
        rating: review.rating ?? 5,
        quote: review.review,
        thumbnailUrl: review.thumbnail,
        videoUrl: review.videoUrl || '',
        duration: review.duration,
        published: review.published !== false,
        highlightMetric: review.studentsMeta,
      })
      .then((res) => {
        const saved = mapReviewRow(res.data);
        setState((prev) => ({
          ...prev,
          clientReviews: prev.clientReviews.map((r) => (r.id === tempId ? saved : r)),
        }));
      })
      .catch(reportError);
    return item;
  };

  const updateClientReview = (id: string, updates: Partial<ClientVideoReview>) => {
    setState((prev) => ({
      ...prev,
      clientReviews: prev.clientReviews.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    }));
    void apiClient
      .patch(`/settings/reviews/${id}`, {
        clientName: updates.clientName,
        designation: updates.clientRole,
        schoolName: updates.schoolName,
        city: updates.location,
        rating: updates.rating,
        quote: updates.review,
        thumbnailUrl: updates.thumbnail,
        videoUrl: updates.videoUrl,
        duration: updates.duration,
        published: updates.published,
        highlightMetric: updates.studentsMeta,
      })
      .catch(reportError);
  };

  const toggleClientReviewPublished = (id: string) => {
    const target = state.clientReviews.find((r) => r.id === id);
    if (!target) return;
    updateClientReview(id, { published: target.published === false });
  };

  const moveClientReview = (id: string, direction: 'up' | 'down') => {
    setState((prev) => {
      const idx = prev.clientReviews.findIndex((r) => r.id === id);
      if (idx < 0) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.clientReviews.length) return prev;
      const copy = [...prev.clientReviews];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      copy.forEach((rev, i) => {
        void apiClient.patch(`/settings/reviews/${rev.id}`, { order: i }).catch(() => {});
      });
      return { ...prev, clientReviews: copy };
    });
  };

  const deleteClientReview = (id: string) => {
    setState((prev) => ({
      ...prev,
      clientReviews: prev.clientReviews.filter((r) => r.id !== id),
    }));
    void apiClient.delete(`/settings/reviews/${id}`).catch(reportError);
  };

  // --- Blog CMS ---
  const addBlogPost = (post: Omit<BlogPost, 'id' | 'number'>): BlogPost => {
    const tempId = `blog-${Date.now()}`;
    const created: BlogPost = {
      ...post,
      id: tempId,
      number: String(state.blogPosts.length + 1).padStart(2, '0'),
    };
    setState((prev) => ({ ...prev, blogPosts: [created, ...prev.blogPosts] }));
    void apiClient
      .post<Record<string, unknown>>('/settings/blogs', {
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        category: post.category,
        author: post.author,
        authorRole: post.authorRole,
        publishedDate: post.publishedDate,
        isoDate: post.isoDate,
        readTime: post.readTime,
        coverImage: post.coverImage,
        coverAlt: post.coverAlt,
        tags: post.keyTakeaways,
        status: post.status || 'Published',
        metaTitle: post.seoTitle || post.title,
        metaDescription: post.seoDescription || post.subtitle,
        content: post.sections,
      })
      .then((res) => {
        const saved = mapBlogRow(res.data, 0);
        setState((prev) => ({
          ...prev,
          blogPosts: prev.blogPosts.map((b) => (b.id === tempId ? saved : b)),
        }));
      })
      .catch(reportError);
    return created;
  };

  const updateBlogPost = (id: string, updates: Partial<BlogPost>) => {
    setState((prev) => ({
      ...prev,
      blogPosts: prev.blogPosts.map((b) => (b.id === id ? { ...b, ...updates } : b)),
    }));
    void apiClient
      .patch(`/settings/blogs/${id}`, {
        slug: updates.slug,
        title: updates.title,
        excerpt: updates.excerpt,
        category: updates.category,
        author: updates.author,
        authorRole: updates.authorRole,
        publishedDate: updates.publishedDate,
        isoDate: updates.isoDate,
        readTime: updates.readTime,
        coverImage: updates.coverImage,
        coverAlt: updates.coverAlt,
        tags: updates.keyTakeaways,
        status: updates.status,
        metaTitle: updates.seoTitle,
        metaDescription: updates.seoDescription,
        content: updates.sections,
      })
      .catch(reportError);
  };

  const toggleBlogStatus = (id: string) => {
    const target = state.blogPosts.find((b) => b.id === id);
    if (!target) return;
    updateBlogPost(id, { status: target.status === 'Draft' ? 'Published' : 'Draft' });
  };

  const deleteBlogPost = (id: string) => {
    setState((prev) => ({ ...prev, blogPosts: prev.blogPosts.filter((b) => b.id !== id) }));
    void apiClient.delete(`/settings/blogs/${id}`).catch(reportError);
  };

  // --- Demo Enquiries ---
  const addDemoEnquiry = (
    enquiry: Omit<DemoEnquiryRecord, 'id' | 'status' | 'createdAt'>
  ): DemoEnquiryRecord => {
    const tempId = `enq-${Date.now()}`;
    const item: DemoEnquiryRecord = {
      ...enquiry,
      id: tempId,
      status: 'New',
      createdAt: getTodayISO(),
    };
    setState((prev) => ({ ...prev, demoEnquiries: [item, ...prev.demoEnquiries] }));
    void apiRequest<Record<string, unknown>>('/public/enquiries', {
      method: 'POST',
      body: enquiry,
      skipAuthRefresh: true,
    })
      .then((res) => {
        const saved = mapEnquiryRow(res.data);
        setState((prev) => ({
          ...prev,
          demoEnquiries: prev.demoEnquiries.map((e) => (e.id === tempId ? saved : e)),
        }));
      })
      .catch(reportError);
    return item;
  };

  const updateDemoEnquiryStatus = (id: string, status: DemoEnquiryRecord['status']) => {
    setState((prev) => ({
      ...prev,
      demoEnquiries: prev.demoEnquiries.map((e) => (e.id === id ? { ...e, status } : e)),
    }));
    void apiClient.patch(`/notifications/enquiries/${id}`, { status }).catch(reportError);
  };

  const convertEnquiryToSchool = (
    enquiryId: string,
    plan: SubscriptionPlanTier,
    billingCycle: BillingCycle
  ) => {
    const enq = state.demoEnquiries.find((e) => e.id === enquiryId);
    if (!enq) return null;
    const cat = PLAN_CATALOG[plan];
    const start = getTodayISO();
    const end = addMonthsToISO(start, billingCycle === 'Yearly' ? 12 : 1);
    const created = addSchool({
      name: enq.schoolName,
      city: enq.city || 'Pakistan',
      plan,
      billingCycle,
      studentsCount: 0,
      teachersCount: 0,
      maxStudents: cat.maxStudents,
      maxTeachers: cat.maxTeachers,
      maxStaff: cat.maxStaff,
      maxUsers: cat.maxUsers,
      status: 'Active',
      subscriptionStatus: 'active',
      adminName: enq.fullName,
      ownerEmail: enq.email,
      ownerPhone: enq.phone,
      monthlyFeePKR: cat.monthlyPKR,
      subscriptionStart: start,
      subscriptionEnd: end,
      paymentStatus: 'Paid',
    });
    updateDemoEnquiryStatus(enquiryId, 'Converted');
    return created;
  };

  // --- Students ---
  const addStudent = (student: Omit<StudentRecord, 'id'>): StudentRecord => {
    const tempId = `stu-${Date.now()}`;
    const item: StudentRecord = { ...student, id: tempId };
    setState((prev) => ({ ...prev, students: [item, ...prev.students] }));
    void apiClient
      .post<Record<string, unknown>>('/students', student, { schoolId: student.schoolId })
      .then((res) => {
        const data = res.data || {};
        const saved = mapStudentRow(data);
        const createdFee = data.createdFee ? mapFeeRow(data.createdFee as Record<string, unknown>) : null;
        const createdIncome = data.createdIncome
          ? mapIncomeRow(data.createdIncome as Record<string, unknown>)
          : null;

        setState((prev) => ({
          ...prev,
          students: prev.students.map((s) => (s.id === tempId ? saved : s)),
          fees: createdFee ? [createdFee, ...prev.fees] : prev.fees,
          incomes: createdIncome ? [createdIncome, ...prev.incomes] : prev.incomes,
        }));

        if (
          data.parentAccountCreated ||
          data.studentAccountCreated ||
          student.guardianEmail ||
          student.studentEmail
        ) {
          void refreshWorkspace(student.schoolId);
        }
      })
      .catch((err) => {
        setState((prev) => ({
          ...prev,
          students: prev.students.filter((s) => s.id !== tempId),
        }));
        reportError(err);
      });
    return item;
  };

  const updateStudent = (id: string, updates: Partial<StudentRecord>) => {
    const target = state.students.find((s) => s.id === id);
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    }));
    void apiClient
      .patch(`/students/${id}`, updates, { schoolId: target?.schoolId ?? activeSchoolId })
      .then(() => {
        if (
          updates.guardianEmail ||
          updates.portalPassword ||
          updates.studentEmail ||
          updates.studentPortalPassword
        ) {
          void refreshWorkspace(target?.schoolId ?? activeSchoolId);
        }
      })
      .catch((err) => {
        if (target) {
          setState((prev) => ({
            ...prev,
            students: prev.students.map((s) => (s.id === id ? target : s)),
          }));
        }
        reportError(err);
      });
  };

  const approveStudentAdmission = (id: string) => {
    updateStudent(id, { status: 'Active' });
    void apiClient.post(`/students/${id}/approve`, {}).catch(reportError);
  };

  const bulkImportStudents = (students: Omit<StudentRecord, 'id'>[]): number => {
    if (students.length === 0) return 0;
    const schoolId = students[0].schoolId;
    const optimistic = students.map((s, idx) => ({ ...s, id: `stu-bulk-${Date.now()}-${idx}` }));
    setState((prev) => ({ ...prev, students: [...optimistic, ...prev.students] }));
    void apiClient
      .post('/students/bulk-import', { students }, { schoolId })
      .then(() => refreshWorkspace(schoolId))
      .catch(reportError);
    return students.length;
  };

  const deleteStudent = (id: string) => {
    setState((prev) => ({ ...prev, students: prev.students.filter((s) => s.id !== id) }));
    void apiClient.delete(`/students/${id}`).catch(reportError);
  };

  // --- Teachers (with optional direct portal login provisioning) ---
  const addTeacher = async (teacher: Omit<TeacherRecord, 'id'>) => {
    try {
      const res = await apiClient.post<Record<string, unknown>>('/teachers', teacher, {
        schoolId: teacher.schoolId,
      });
      const data = res.data || {};
      const saved = mapTeacherRow(data);
      setState((prev) => ({
        ...prev,
        teachers: [saved, ...prev.teachers],
      }));
      if (teacher.createLoginAccount) {
        void refreshWorkspace(teacher.schoolId);
      }
      return {
        teacher: saved,
        emailDelivered: Boolean(data.emailDelivered),
        portalAccountProvisioned: Boolean(data.portalAccountProvisioned),
      };
    } catch (err) {
      reportError(err);
      throw err;
    }
  };

  const updateTeacher = (id: string, updates: Partial<TeacherRecord>) => {
    const target = state.teachers.find((t) => t.id === id);
    setState((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    }));
    void apiClient
      .patch(`/teachers/${id}`, updates, { schoolId: target?.schoolId ?? activeSchoolId })
      .then(() => {
        if (updates.assignedClasses !== undefined || updates.portalPassword) {
          void refreshWorkspace(target?.schoolId ?? activeSchoolId);
        }
      })
      .catch(reportError);
  };

  const deleteTeacher = (id: string) => {
    setState((prev) => ({ ...prev, teachers: prev.teachers.filter((t) => t.id !== id) }));
    void apiClient.delete(`/teachers/${id}`).catch(reportError);
  };

  // --- Staff Members ---
  const addStaffMember = (staff: Omit<StaffMemberRecord, 'id'>): StaffMemberRecord => {
    const tempId = `stf-${Date.now()}`;
    const item: StaffMemberRecord = { ...staff, id: tempId };
    setState((prev) => ({ ...prev, staffMembers: [item, ...prev.staffMembers] }));
    void apiClient
      .post<Record<string, unknown>>('/staff', staff, { schoolId: staff.schoolId })
      .then((res) => {
        const saved = mapStaffRow(res.data);
        setState((prev) => ({
          ...prev,
          staffMembers: prev.staffMembers.map((st) => (st.id === tempId ? saved : st)),
        }));
      })
      .catch(reportError);
    return item;
  };

  const deleteStaffMember = (id: string) => {
    setState((prev) => ({ ...prev, staffMembers: prev.staffMembers.filter((s) => s.id !== id) }));
    void apiClient.delete(`/staff/${id}`).catch(reportError);
  };

  // --- Classes ---
  const addClassSection = (cls: Omit<ClassSectionRecord, 'id'>): ClassSectionRecord => {
    const tempId = `cls-${Date.now()}`;
    const item: ClassSectionRecord = { ...cls, id: tempId };
    setState((prev) => ({ ...prev, classes: [item, ...prev.classes] }));
    void apiClient
      .post<Record<string, unknown>>('/classes', cls, { schoolId: cls.schoolId })
      .then((res) => {
        const saved = mapClassRow(res.data);
        setState((prev) => ({
          ...prev,
          classes: prev.classes.map((c) => (c.id === tempId ? saved : c)),
        }));
      })
      .catch(reportError);
    return item;
  };

  const updateClassSection = (id: string, updates: Partial<ClassSectionRecord>) => {
    setState((prev) => ({
      ...prev,
      classes: prev.classes.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    }));
    void apiClient.patch(`/classes/${id}`, updates).catch(reportError);
  };

  const deleteClassSection = (id: string) => {
    setState((prev) => ({ ...prev, classes: prev.classes.filter((c) => c.id !== id) }));
    void apiClient.delete(`/classes/${id}`).catch(reportError);
  };

  // --- Attendance ---
  const setStudentAttendance = (studentId: string, status: AttendanceStatus) => {
    const today = getTodayISO();
    const stu = state.students.find((s) => s.id === studentId);
    setState((prev) => {
      const existingIdx = prev.attendanceHistory.findIndex(
        (h) => h.studentId === studentId && h.attendanceDate === today
      );
      const nextEntry: StudentAttendanceRecord = {
        id: existingIdx >= 0 ? prev.attendanceHistory[existingIdx].id : `att-${studentId}-${today}`,
        schoolId: stu?.schoolId || activeSchoolId || '',
        studentId,
        studentName: stu?.name,
        className: stu?.className,
        section: stu?.section,
        attendanceDate: today,
        status,
      };
      const nextHistory =
        existingIdx >= 0
          ? prev.attendanceHistory.map((h, i) => (i === existingIdx ? nextEntry : h))
          : [nextEntry, ...prev.attendanceHistory];
      return {
        ...prev,
        attendance: { ...prev.attendance, [studentId]: status },
        attendanceHistory: nextHistory,
      };
    });
    void apiClient
      .post('/attendance/students', {
        attendanceDate: today,
        records: [{ studentId, status }],
      })
      .catch(reportError);
  };

  const markStudentsAttendanceBulk = (studentIds: string[], status: AttendanceStatus) => {
    if (studentIds.length === 0) return;
    const today = getTodayISO();
    setState((prev) => {
      const next = { ...prev.attendance };
      let nextHistory = [...prev.attendanceHistory];
      studentIds.forEach((id) => {
        next[id] = status;
        const stu = prev.students.find((s) => s.id === id);
        const idx = nextHistory.findIndex((h) => h.studentId === id && h.attendanceDate === today);
        const entry: StudentAttendanceRecord = {
          id: idx >= 0 ? nextHistory[idx].id : `att-${id}-${today}`,
          schoolId: stu?.schoolId || activeSchoolId || '',
          studentId: id,
          studentName: stu?.name,
          className: stu?.className,
          section: stu?.section,
          attendanceDate: today,
          status,
        };
        if (idx >= 0) {
          nextHistory[idx] = entry;
        } else {
          nextHistory = [entry, ...nextHistory];
        }
      });
      return { ...prev, attendance: next, attendanceHistory: nextHistory };
    });
    void apiClient
      .post('/attendance/students', {
        attendanceDate: today,
        records: studentIds.map((studentId) => ({ studentId, status })),
      })
      .catch(reportError);
  };

  const setStaffAttendance = (memberId: string, status: AttendanceStatus) => {
    setState((prev) => ({
      ...prev,
      staffAttendance: { ...prev.staffAttendance, [memberId]: status },
    }));
    void apiClient
      .post('/attendance/staff', {
        attendanceDate: getTodayISO(),
        memberId,
        status,
      })
      .catch(reportError);
  };

  const fetchAttendanceHistory = async (filters?: {
    fromDate?: string;
    toDate?: string;
    className?: string;
    studentId?: string;
  }): Promise<StudentAttendanceRecord[]> => {
    const params = new URLSearchParams();
    if (filters?.fromDate) params.set('fromDate', filters.fromDate);
    if (filters?.toDate) params.set('toDate', filters.toDate);
    if (filters?.className) params.set('className', filters.className);
    if (filters?.studentId) params.set('studentId', filters.studentId);
    const qs = params.toString();
    const res = await apiClient.get<Record<string, unknown>[]>(
      `/attendance/students/history${qs ? `?${qs}` : ''}`
    );
    const mapped = (res.data || []).map(mapStudentAttendanceRow);
    setState((prev) => ({ ...prev, attendanceHistory: mapped }));
    return mapped;
  };

  // --- Fees, Incomes & Expenses ---
  const addFeeStructure = (item: Omit<FeeStructureItem, 'id'>) => {
    const tempId = `fs-${Date.now()}`;
    setState((prev) => ({ ...prev, feeStructures: [{ ...item, id: tempId }, ...prev.feeStructures] }));
    void apiClient
      .post<Record<string, unknown>>('/fees/structures', item, { schoolId: item.schoolId })
      .then((res) => {
        const saved = mapFeeStructureRow(res.data);
        setState((prev) => ({
          ...prev,
          feeStructures: prev.feeStructures.map((f) => (f.id === tempId ? saved : f)),
        }));
      })
      .catch(reportError);
  };

  const updateFeeStructure = (
    id: string,
    updates: Partial<Pick<FeeStructureItem, 'amountPKR' | 'frequency' | 'feeType' | 'className'>>
  ) => {
    const target = state.feeStructures.find((f) => f.id === id);
    setState((prev) => ({
      ...prev,
      feeStructures: prev.feeStructures.map((f) => (f.id === id ? { ...f, ...updates } : f)),
    }));
    void apiClient
      .patch<Record<string, unknown>>(`/fees/structures/${id}`, updates, {
        schoolId: target?.schoolId ?? activeSchoolId,
      })
      .catch(reportError);
  };

  const deleteFeeStructure = (id: string) => {
    setState((prev) => ({ ...prev, feeStructures: prev.feeStructures.filter((f) => f.id !== id) }));
    void apiClient.delete(`/fees/structures/${id}`).catch(reportError);
  };

  const addFeeRecord = (fee: Omit<FeeRecord, 'id'>): FeeRecord => {
    const tempId = `fee-${Date.now()}`;
    const tempIncId = `inc-fee-${Date.now()}`;
    const item: FeeRecord = { ...fee, id: tempId };
    const optimisticIncome: IncomeRecord | null =
      fee.status === 'Paid' && fee.paidAmount > 0
        ? {
            id: tempIncId,
            schoolId: fee.schoolId,
            receiptNo: fee.receiptNo,
            title: `${fee.month} Fee — ${fee.studentName} (${fee.className})`,
            category: 'Fee Income',
            amountPKR: fee.paidAmount,
            date: fee.paymentDate && fee.paymentDate !== '—' ? fee.paymentDate : getTodayISO(),
            receivedFrom: fee.studentName,
            paymentMethod: fee.paymentMethod,
          }
        : null;

    setState((prev) => ({
      ...prev,
      fees: [item, ...prev.fees],
      incomes: optimisticIncome ? [optimisticIncome, ...prev.incomes] : prev.incomes,
      students: prev.students.map((s) =>
        s.id === fee.studentId ? { ...s, feeStatus: fee.status } : s
      ),
    }));
    void apiClient
      .post<Record<string, unknown>>('/fees', fee, { schoolId: fee.schoolId })
      .then((res) => {
        const data = res.data || {};
        const saved = mapFeeRow(data);
        const syncedIncome = data.createdIncome
          ? mapIncomeRow(data.createdIncome as Record<string, unknown>)
          : null;
        setState((prev) => ({
          ...prev,
          fees: prev.fees.map((f) => (f.id === tempId ? saved : f)),
          incomes: syncedIncome
            ? optimisticIncome
              ? prev.incomes.map((inc) => (inc.id === tempIncId ? syncedIncome : inc))
              : [syncedIncome, ...prev.incomes]
            : prev.incomes,
        }));
      })
      .catch(reportError);
    return item;
  };

  const updateFeeRecord = async (
    id: string,
    updates: Partial<Pick<FeeRecord, 'totalFee' | 'discountPKR' | 'lateFinePKR' | 'paymentMethod' | 'month'>>
  ): Promise<FeeRecord> => {
    const target = state.fees.find((f) => f.id === id);
    const res = await apiClient.patch<Record<string, unknown>>(`/fees/${id}`, updates, {
      schoolId: target?.schoolId ?? activeSchoolId,
    });
    const saved = mapFeeRow(res.data);
    setState((prev) => ({
      ...prev,
      fees: prev.fees.map((f) => (f.id === id ? saved : f)),
      students: prev.students.map((s) =>
        s.id === saved.studentId ? { ...s, feeStatus: saved.status } : s
      ),
    }));
    return saved;
  };

  const recordPartialFeePayment = async (
    feeId: string,
    payload: {
      amountPKR: number;
      paymentMethod?: 'Cash' | 'Bank Transfer' | 'Online';
      referenceNo?: string;
      notes?: string;
      paymentDate?: string;
      idempotencyKey?: string;
    }
  ): Promise<{ feeRecord: FeeRecord; payment: FeePaymentEntry }> => {
    const target = state.fees.find((f) => f.id === feeId);
    const res = await apiClient.post<{
      feeRecord: Record<string, unknown>;
      payment: Record<string, unknown>;
      syncedIncome?: Record<string, unknown> | null;
    }>(`/fees/${feeId}/payments`, payload, {
      schoolId: target?.schoolId ?? activeSchoolId,
    });
    const savedFee = mapFeeRow(res.data.feeRecord);
    const savedPayment = mapFeePaymentRow(res.data.payment);
    const syncedIncome = res.data.syncedIncome ? mapIncomeRow(res.data.syncedIncome) : null;
    setState((prev) => ({
      ...prev,
      fees: prev.fees.map((f) => (f.id === feeId ? savedFee : f)),
      incomes: syncedIncome ? [syncedIncome, ...prev.incomes] : prev.incomes,
      students: prev.students.map((s) =>
        s.id === savedFee.studentId ? { ...s, feeStatus: savedFee.status } : s
      ),
    }));
    return { feeRecord: savedFee, payment: savedPayment };
  };

  const fetchFeePayments = async (feeId: string): Promise<FeePaymentEntry[]> => {
    const target = state.fees.find((f) => f.id === feeId);
    const res = await apiClient.get<Record<string, unknown>[]>(`/fees/${feeId}/payments`, {
      schoolId: target?.schoolId ?? activeSchoolId,
    });
    return (res.data || []).map(mapFeePaymentRow);
  };

  const markFeePaid = (id: string) => {
    const target = state.fees.find((f) => f.id === id);
    if (!target) return;
    const netTotal = Math.max(0, target.totalFee - (target.discountPKR || 0) + (target.lateFinePKR || 0));
    const collectedNow = Math.max(0, netTotal - target.paidAmount);
    const today = getTodayISO();
    const tempIncId = `inc-paid-${Date.now()}`;
    const optimisticIncome: IncomeRecord | null =
      collectedNow > 0
        ? {
            id: tempIncId,
            schoolId: target.schoolId,
            receiptNo: target.receiptNo,
            title: `${target.month} Fee — ${target.studentName} (${target.className})`,
            category: 'Fee Income',
            amountPKR: collectedNow,
            date: today,
            receivedFrom: target.studentName,
            paymentMethod: target.paymentMethod || 'Cash',
          }
        : null;

    setState((prev) => ({
      ...prev,
      fees: prev.fees.map((f) =>
        f.id === id
          ? { ...f, paidAmount: netTotal, dueAmount: 0, status: 'Paid', paymentDate: today }
          : f
      ),
      incomes: optimisticIncome ? [optimisticIncome, ...prev.incomes] : prev.incomes,
      students: prev.students.map((s) =>
        s.id === target.studentId ? { ...s, feeStatus: 'Paid' } : s
      ),
    }));
    void apiClient
      .post<Record<string, unknown>>(`/fees/${id}/mark-paid`, {}, { schoolId: target.schoolId })
      .then((res) => {
        const syncedIncome = res.data?.syncedIncome
          ? mapIncomeRow(res.data.syncedIncome as Record<string, unknown>)
          : null;
        if (syncedIncome) {
          setState((prev) => ({
            ...prev,
            incomes: optimisticIncome
              ? prev.incomes.map((inc) => (inc.id === tempIncId ? syncedIncome : inc))
              : [syncedIncome, ...prev.incomes],
          }));
        }
      })
      .catch(reportError);
  };

  const addIncome = (income: Omit<IncomeRecord, 'id'>): IncomeRecord => {
    const tempId = `inc-${Date.now()}`;
    const item: IncomeRecord = { ...income, id: tempId };
    setState((prev) => ({ ...prev, incomes: [item, ...prev.incomes] }));
    void apiClient
      .post<Record<string, unknown>>('/fees/incomes', income, { schoolId: income.schoolId })
      .then((res) => {
        const saved = mapIncomeRow(res.data);
        setState((prev) => ({
          ...prev,
          incomes: prev.incomes.map((i) => (i.id === tempId ? saved : i)),
        }));
      })
      .catch(reportError);
    return item;
  };

  const deleteIncome = (id: string) => {
    setState((prev) => ({ ...prev, incomes: prev.incomes.filter((i) => i.id !== id) }));
    void apiClient.delete(`/fees/incomes/${id}`).catch(reportError);
  };

  const addExpense = (expense: Omit<ExpenseRecord, 'id'>): ExpenseRecord => {
    const tempId = `exp-${Date.now()}`;
    const item: ExpenseRecord = { ...expense, id: tempId };
    setState((prev) => ({ ...prev, expenses: [item, ...prev.expenses] }));
    void apiClient
      .post<Record<string, unknown>>('/fees/expenses', expense, { schoolId: expense.schoolId })
      .then((res) => {
        const saved = mapExpenseRow(res.data);
        setState((prev) => ({
          ...prev,
          expenses: prev.expenses.map((e) => (e.id === tempId ? saved : e)),
        }));
      })
      .catch(reportError);
    return item;
  };

  const toggleExpenseStatus = (id: string) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) =>
        e.id === id ? { ...e, status: e.status === 'Paid' ? 'Pending' : 'Paid' } : e
      ),
    }));
    void apiClient.patch(`/fees/expenses/${id}/toggle-status`, {}).catch(reportError);
  };

  const deleteExpense = (id: string) => {
    setState((prev) => ({ ...prev, expenses: prev.expenses.filter((e) => e.id !== id) }));
    void apiClient.delete(`/fees/expenses/${id}`).catch(reportError);
  };

  // --- Exams, Homework, Timetable & Announcements ---
  const addExamSchedule = (schedule: Omit<ExamScheduleRecord, 'id'>) => {
    const tempId = `exsch-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      examSchedules: [{ ...schedule, id: tempId }, ...prev.examSchedules],
    }));
    void apiClient
      .post<Record<string, unknown>>('/examinations', schedule, { schoolId: schedule.schoolId })
      .then((res) => {
        const saved = mapExamScheduleRow(res.data);
        setState((prev) => ({
          ...prev,
          examSchedules: prev.examSchedules.map((e) => (e.id === tempId ? saved : e)),
        }));
      })
      .catch(reportError);
  };

  const deleteExamSchedule = (id: string) => {
    setState((prev) => ({
      ...prev,
      examSchedules: prev.examSchedules.filter((e) => e.id !== id),
    }));
    void apiClient.delete(`/examinations/${id}`).catch(reportError);
  };

  const upsertExamResult = (exam: ExamResultRecord) => {
    setState((prev) => {
      const idx = prev.exams.findIndex(
        (e) =>
          e.schoolId === exam.schoolId &&
          e.examTitle === exam.examTitle &&
          e.studentId === exam.studentId
      );
      if (idx >= 0) {
        const next = [...prev.exams];
        next[idx] = exam;
        return { ...prev, exams: next };
      }
      return { ...prev, exams: [exam, ...prev.exams] };
    });
    void apiClient
      .post<Record<string, unknown>>('/results', exam, { schoolId: exam.schoolId })
      .then((res) => {
        const saved = mapExamResultRow(res.data);
        setState((prev) => ({
          ...prev,
          exams: prev.exams.map((e) =>
            e.studentId === saved.studentId && e.examTitle === saved.examTitle ? saved : e
          ),
        }));
      })
      .catch(reportError);
  };

  const addTimetableSlot = (slot: Omit<TimetableSlot, 'id'>): TimetableSlot => {
    const tempId = `tt-${Date.now()}`;
    const item: TimetableSlot = { ...slot, id: tempId };
    setState((prev) => ({ ...prev, timetable: [...prev.timetable, item] }));
    void apiClient
      .post<Record<string, unknown>>('/timetable', slot, { schoolId: slot.schoolId })
      .then((res) => {
        const saved = mapTimetableRow(res.data);
        setState((prev) => ({
          ...prev,
          timetable: prev.timetable.map((t) => (t.id === tempId ? saved : t)),
        }));
      })
      .catch(reportError);
    return item;
  };

  const updateTimetableSlot = (
    id: string,
    updates: Partial<Omit<TimetableSlot, 'id' | 'schoolId'>>
  ) => {
    const target = state.timetable.find((t) => t.id === id);
    setState((prev) => ({
      ...prev,
      timetable: prev.timetable.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    }));
    void apiClient
      .patch(`/timetable/${id}`, updates, { schoolId: target?.schoolId ?? activeSchoolId })
      .catch(reportError);
  };

  const deleteTimetableSlot = (id: string) => {
    setState((prev) => ({ ...prev, timetable: prev.timetable.filter((t) => t.id !== id) }));
    void apiClient.delete(`/timetable/${id}`).catch(reportError);
  };

  const syncTeacherClassesAndSchedule = (payload: {
    schoolId: string;
    teacherName: string;
    teacherEmail?: string;
    teacherPhone?: string;
    subject?: string;
    accountId?: string;
    teacherRecordId?: string;
    assignedClasses: string[];
    replaceSlots?: Omit<TimetableSlot, 'id'>[];
  }) => {
    const classStr = payload.assignedClasses.join(', ');
    if (payload.accountId) {
      void updateAccount(payload.accountId, { assignedClasses: payload.assignedClasses }).catch(() => {});
    }
    if (payload.teacherRecordId) {
      updateTeacher(payload.teacherRecordId, { assignedClasses: classStr });
    }
    if (payload.replaceSlots) {
      const existingSlots = state.timetable.filter(
        (t) =>
          t.schoolId === payload.schoolId &&
          t.teacherName.trim().toLowerCase() === payload.teacherName.trim().toLowerCase()
      );
      existingSlots.forEach((s) => deleteTimetableSlot(s.id));
      payload.replaceSlots.forEach((slot) => addTimetableSlot(slot));
    }
  };

  const addAnnouncement = (notice: Omit<SchoolAnnouncement, 'id'>): SchoolAnnouncement => {
    const tempId = `ann-${Date.now()}`;
    const item: SchoolAnnouncement = { ...notice, id: tempId };
    setState((prev) => ({ ...prev, announcements: [item, ...prev.announcements] }));
    void apiClient
      .post<Record<string, unknown>>('/notifications', notice, { schoolId: notice.schoolId })
      .then((res) => {
        const saved = mapAnnouncementRow(res.data);
        setState((prev) => ({
          ...prev,
          announcements: prev.announcements.map((a) => (a.id === tempId ? saved : a)),
        }));
      })
      .catch(reportError);
    return item;
  };

  const toggleAnnouncementPin = (id: string) => {
    setState((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) =>
        a.id === id ? { ...a, pinned: !a.pinned } : a
      ),
    }));
    void apiClient.patch(`/notifications/${id}/toggle-pin`, {}).catch(reportError);
  };

  const deleteAnnouncement = (id: string) => {
    setState((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== id),
    }));
    void apiClient.delete(`/notifications/${id}`).catch(reportError);
  };

  const markInboxNotificationRead = async (id: string) => {
    setState((prev) => {
      const nextItems = prev.inboxNotifications.map((n) =>
        n.id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n
      );
      return {
        ...prev,
        inboxNotifications: nextItems,
        unreadNotificationsCount: nextItems.filter((n) => !n.isRead).length,
      };
    });
    await apiClient.patch(`/notifications/inbox/${id}/read`, {}).catch(() => {});
  };

  const markAllInboxNotificationsRead = async () => {
    setState((prev) => ({
      ...prev,
      inboxNotifications: prev.inboxNotifications.map((n) => ({
        ...n,
        isRead: true,
        readAt: n.readAt || new Date().toISOString(),
      })),
      unreadNotificationsCount: 0,
    }));
    await apiClient.post('/notifications/inbox/read-all', {}).catch(() => {});
  };

  const dismissNotification = (id: string) => {
    setState((prev) => {
      if (prev.dismissedNotifications.includes(id)) return prev;
      const nextIds = [...prev.dismissedNotifications, id].slice(-200);
      void apiClient
        .put('/auth/notifications/dismissed', { dismissedIds: nextIds })
        .catch(() => {});
      return { ...prev, dismissedNotifications: nextIds };
    });
  };

  const clearAllNotifications = (ids: string[]) => {
    setState((prev) => {
      const merged = Array.from(new Set([...prev.dismissedNotifications, ...ids])).slice(-200);
      void apiClient
        .put('/auth/notifications/dismissed', { dismissedIds: merged })
        .catch(() => {});
      return { ...prev, dismissedNotifications: merged };
    });
  };

  // --- Audit Logs & Backups ---
  const logActivity = (
    schoolId: string | null,
    actorName: string,
    actorRole: UserRole,
    module: string,
    action: string
  ) => {
    const entry: ActivityLogEntry = {
      id: `log-${Date.now()}`,
      schoolId,
      actorName,
      actorRole,
      module,
      action,
      timestamp: getNowTimestamp(),
    };
    setState((prev) => ({
      ...prev,
      activityLogs: [entry, ...prev.activityLogs].slice(0, 150),
    }));
  };

  const createBackupSnapshot = (label?: string): BackupSnapshot => {
    const snapLabel = label || `Platform Backup Snapshot — ${getNowTimestamp()}`;
    const tempSnap: BackupSnapshot = {
      id: `bkp-${Date.now()}`,
      label: snapLabel,
      createdAt: getNowTimestamp(),
      recordsCount: state.students.length + state.teachers.length + state.fees.length,
      sizeKB: Math.max(8, Math.round(JSON.stringify(state).length / 1024)),
    };
    setState((prev) => ({ ...prev, backups: [tempSnap, ...prev.backups] }));
    void apiClient
      .post<Record<string, unknown>>('/reports/backups', { label: snapLabel })
      .then((res) => {
        const saved = mapBackupRow(res.data);
        setState((prev) => ({
          ...prev,
          backups: prev.backups.map((b) => (b.id === tempSnap.id ? saved : b)),
        }));
      })
      .catch(reportError);
    return tempSnap;
  };

  const exportFullBackupJSON = () => JSON.stringify(state, null, 2);

  const restoreFromBackupJSON = (_jsonString: string): boolean => {
    // Direct client-side restore is disabled in production to protect database integrity.
    return false;
  };

  const value: PlatformStoreContextValue = {
    ...state,
    isLoadingData,
    syncError,
    refreshWorkspace,
    getSchoolBranding,
    updateSchoolBranding,
    updateCompanyProfile,
    resetCompanyProfile,
    addSession,
    activateSession,
    addSubject,
    deleteSubject,
    promoteClassStudents,
    addSchool,
    updateSchool,
    setSchoolStatus,
    manageSchoolSubscription,
    renewSchoolSubscription,
    changeSchoolPlan,
    deleteSchool,
    createSubscriptionPlan,
    updateSubscriptionPlan,
    deleteSubscriptionPlan,
    fetchSubscriptionHistory,
    runExpiryReminders,
    addAccount,
    updateAccount,
    toggleAccountStatus,
    deleteAccount,
    addClientReview,
    updateClientReview,
    toggleClientReviewPublished,
    moveClientReview,
    deleteClientReview,
    addBlogPost,
    updateBlogPost,
    toggleBlogStatus,
    deleteBlogPost,
    addDemoEnquiry,
    updateDemoEnquiryStatus,
    convertEnquiryToSchool,
    addStudent,
    updateStudent,
    approveStudentAdmission,
    bulkImportStudents,
    deleteStudent,
    addTeacher,
    updateTeacher,
    deleteTeacher,
    addStaffMember,
    deleteStaffMember,
    addClassSection,
    updateClassSection,
    deleteClassSection,
    setStudentAttendance,
    markStudentsAttendanceBulk,
    setStaffAttendance,
    fetchAttendanceHistory,
    addFeeStructure,
    updateFeeStructure,
    deleteFeeStructure,
    addFeeRecord,
    updateFeeRecord,
    markFeePaid,
    recordPartialFeePayment,
    fetchFeePayments,
    addIncome,
    deleteIncome,
    addExpense,
    toggleExpenseStatus,
    deleteExpense,
    addExamSchedule,
    deleteExamSchedule,
    upsertExamResult,
    addTimetableSlot,
    updateTimetableSlot,
    deleteTimetableSlot,
    syncTeacherClassesAndSchedule,
    addAnnouncement,
    toggleAnnouncementPin,
    deleteAnnouncement,
    refreshInboxNotifications,
    markInboxNotificationRead,
    markAllInboxNotificationsRead,
    dismissNotification,
    clearAllNotifications,
    logActivity,
    createBackupSnapshot,
    exportFullBackupJSON,
    restoreFromBackupJSON,
  };

  return (
    <PlatformStoreContext.Provider value={value}>
      {children}
    </PlatformStoreContext.Provider>
  );
};

export function usePlatformStore(): PlatformStoreContextValue {
  const ctx = useContext(PlatformStoreContext);
  if (!ctx) throw new Error('usePlatformStore must be used within PlatformStoreProvider');
  return ctx;
}
