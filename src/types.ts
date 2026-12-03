export type PageId =
  | 'home'
  | 'about'
  | 'features'
  | 'pricing'
  | 'blog'
  | 'contact'
  | 'legal'
  | 'login'
  | 'dashboard';

export type LegalPolicyId =
  | 'privacy-policy'
  | 'terms-conditions'
  | 'refund-policy'
  | 'cookie-policy'
  | 'data-protection'
  | 'acceptable-use';

export interface NavigateOptions {
  sectionId?: string;
  featureId?: string;
  contactTab?: 'message' | 'demo';
  enquiryType?: string;
  blogSlug?: string;
  legalPolicy?: LegalPolicyId;
  authMode?: 'login' | 'register' | 'forgot-password';
  returnTo?: string;
}

export interface DemoPrefill {
  planName?: string;
  selectedPackage?: string;
  students?: string;
  studentsCount?: string;
  customStudentsCount?: string;
  teachers?: string;
  source?: string;
  note?: string;
  notes?: string;
}

export interface FAQItem {
  question: string;
  answer: string;
}

export type UserRole =
  | 'Super Admin'
  | 'School Owner'
  | 'School Partner'
  | 'School Admin'
  | 'Accountant'
  | 'Teacher'
  | 'Receptionist'
  | 'Parent'
  | 'Student'
  | 'Staff';

export type SchoolPermissionKey =
  | 'branding'
  | 'academics'
  | 'students'
  | 'teachers'
  | 'attendance'
  | 'exams'
  | 'timetable'
  | 'fees'
  | 'expenses'
  | 'documents'
  | 'announcements'
  | 'reports'
  | 'staff-access';

export type SchoolModuleId = 'overview' | SchoolPermissionKey;

export type SuperAdminModuleId =
  | 'sa-overview'
  | 'sa-schools'
  | 'sa-subscriptions'
  | 'sa-owners'
  | 'sa-enquiries'
  | 'sa-security'
  | 'sa-reviews'
  | 'sa-blogs';

export type SubscriptionPlanTier = 'Basic' | 'Standard' | 'Premium' | 'Custom';
export type BillingCycle = 'Monthly' | 'Yearly';
export type SchoolStatus = 'Active' | 'Trial' | 'Suspended' | 'Onboarding';
export type SubscriptionStatus =
  | 'pending_approval'
  | 'approved'
  | 'active'
  | 'inactive'
  | 'suspended'
  | 'expired'
  | 'rejected';
export type SchoolAccessMode = 'active' | 'read_only_expired';
export type SubscriptionAdminAction =
  | 'approve'
  | 'reject'
  | 'verify_payment'
  | 'toggle_payment'
  | 'activate'
  | 'reactivate'
  | 'deactivate'
  | 'suspend'
  | 'set_duration'
  | 'increase_days'
  | 'decrease_days'
  | 'set_expiry_date';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Leave';
export type WeekDay = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';

export interface SchoolOwnerSummary {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  roleName: string;
  designation: string;
  isPrimaryOwner: boolean;
  ownerAccessLevel?: string;
  status: string;
  createdAt?: string;
}

export interface SubscriptionPlanConfig {
  id: string;
  slug: string;
  name: string;
  description?: string;
  monthlyStudentLimit: number;
  maxStudents: number;
  maxTeachers: number;
  maxStaff: number;
  maxAdditionalOwners: number;
  monthlyPricePKR: number;
  yearlyPricePKR: number;
  features: Record<string, boolean>;
  isActive: boolean;
  isCustom?: boolean;
  sortOrder?: number;
}

export interface SchoolQuotaUsage {
  plan: string;
  subscriptionStatus: SubscriptionStatus;
  subscriptionEnd: string;
  remainingDays: number;
  isExpiredReadOnly: boolean;
  monthlyStudentsAdded: number;
  monthlyStudentLimit: number;
  monthlyStudentsRemaining: number;
  totalStudents: number;
  maxStudents: number;
  teachersCount: number;
  maxTeachers: number;
  additionalOwnersCount: number;
  maxAdditionalOwners: number;
}

export interface OwnerSeatSummary {
  primaryOwnerCount: number;
  additionalOwnersUsed: number;
  maxAdditionalOwners: number;
  remainingAdditionalOwnerSeats: number;
}

export interface NotificationInboxItem {
  id: string;
  schoolId: string | null;
  recipientUserId: string;
  recipientRole: string;
  type: string;
  title: string;
  message: string;
  priority: 'Normal' | 'Important' | 'Urgent';
  metadata?: Record<string, unknown>;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface SubscriptionHistoryEntry {
  id: string;
  schoolId: string;
  action: string;
  previousStatus?: string | null;
  newStatus?: string | null;
  previousPlan?: string | null;
  newPlan?: string | null;
  previousExpiry?: string | null;
  newExpiry?: string | null;
  daysDelta?: number | null;
  actorName?: string | null;
  actorEmail?: string | null;
  reason?: string | null;
  createdAt: string;
}

export interface FeePaymentEntry {
  id: string;
  schoolId: string;
  feeRecordId: string;
  studentId: string;
  amountPKR: number;
  paymentMethod: 'Cash' | 'Bank Transfer' | 'Online';
  referenceNo?: string | null;
  notes?: string | null;
  recordedByName?: string | null;
  paymentDate: string;
  createdAt: string;
}

export interface SchoolTenant {
  id: string;
  name: string;
  logoUrl?: string;
  city: string;
  address?: string;
  plan: SubscriptionPlanTier;
  billingCycle: BillingCycle;
  studentsCount: number;
  teachersCount: number;
  staffCount?: number;
  userCount?: number;
  maxStudents: number;
  maxTeachers: number;
  maxStaff: number;
  maxUsers: number;
  monthlyStudentLimit?: number;
  monthlyStudentsAdded?: number;
  maxAdditionalOwners?: number;
  remainingDays?: number;
  createdAt?: string;
  owners?: SchoolOwnerSummary[];
  rejectionReason?: string | null;
  status: SchoolStatus;
  subscriptionStatus: SubscriptionStatus;
  adminName: string;
  ownerEmail: string;
  ownerPhone: string;
  monthlyFeePKR: number;
  subscriptionStart: string;
  subscriptionEnd: string;
  paymentStatus: 'Paid' | 'Pending' | 'Due Soon' | 'Overdue';
}

export interface BreakScheduleEntry {
  label: string;
  startTime: string;
  endTime: string;
}

export interface SchoolBranding {
  schoolId: string;
  schoolName: string;
  tagline: string;
  logoText: string;
  logoUrl?: string;
  stampUrl?: string;
  address: string;
  phone: string;
  email: string;
  website?: string;
  principalName: string;
  principalSignature: string;
  stampLabel: string;
  registrationNo: string;
  academicSession: string;
  schoolTimings: string;
  workingDays: string;
  breakSchedule?: BreakScheduleEntry[];
  dismissalTime?: string;
  passingPercentage: number;
  footerNote: string;
}

export interface StudentAttendanceRecord {
  id: string;
  schoolId: string;
  studentId: string;
  studentName?: string;
  className?: string;
  section?: string;
  attendanceDate: string;
  status: AttendanceStatus;
  notes?: string;
}

export interface AcademicSession {
  id: string;
  schoolId: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'Active' | 'Upcoming' | 'Archived';
}

export interface SubjectRecord {
  id: string;
  schoolId: string;
  code: string;
  name: string;
  type: 'Core' | 'Elective' | 'Lab';
  className: string;
  teacherName: string;
}

export interface SubscriptionInvoice {
  id: string;
  schoolId: string;
  schoolName: string;
  invoiceNo: string;
  plan: SubscriptionPlanTier;
  billingCycle: BillingCycle;
  amountPKR: number;
  billingDate: string;
  periodEnd: string;
  status: 'Paid' | 'Pending' | 'Overdue';
}

export interface PortalAccount {
  id: string;
  userId?: string;
  fullName: string;
  email: string;
  password: string;
  phone: string;
  role: UserRole;
  designation: string;
  schoolId: string | null;
  status: 'Active' | 'Suspended';
  isPrimaryOwner?: boolean;
  ownerAccessLevel?: string;
  permissions: SchoolPermissionKey[];
  assignedClasses: string[];
  linkedStudentIds?: string[];
  createdAt: string;
  lastLogin: string;
}

export interface StudentRecord {
  id: string;
  schoolId: string;
  userId?: string | null;
  admissionNo: string;
  registrationNo?: string;
  name: string;
  gender: 'Male' | 'Female';
  dob?: string;
  className: string;
  section: string;
  academicSession?: string;
  guardianName: string;
  guardianRelation?: string;
  guardianEmail?: string;
  studentEmail?: string;
  phone: string;
  emergencyPhone?: string;
  address?: string;
  previousSchool?: string;
  photoUrl?: string;
  feeStatus: 'Paid' | 'Pending' | 'Partial' | 'Free';
  feeAmountPKR?: number;
  feeDiscountPKR?: number;
  paymentMethod?: 'Cash' | 'Bank Transfer' | 'Online';
  portalPassword?: string;
  parentPortalPassword?: string;
  createStudentLogin?: boolean;
  studentPortalPassword?: string;
  sendCredentialsEmail?: boolean;
  attendanceRate: number;
  admissionDate: string;
  status: 'Active' | 'Pending Approval' | 'Withdrawn' | 'Inactive' | 'Transferred' | 'Graduated';
  history?: string[];
}

export interface TeacherRecord {
  id: string;
  schoolId: string;
  userId?: string | null;
  employeeId: string;
  name: string;
  cnic?: string;
  gender?: 'Male' | 'Female';
  subject: string;
  assignedClasses: string;
  qualification: string;
  joiningDate: string;
  phone: string;
  email: string;
  address?: string;
  photoUrl?: string;
  salaryPKR: number;
  status: 'Active' | 'On Leave';
  createLoginAccount?: boolean;
  portalPassword?: string;
}

export interface StaffMemberRecord {
  id: string;
  schoolId: string;
  employeeId: string;
  name: string;
  department: 'Administration' | 'Accounts' | 'Reception' | 'Library' | 'Lab Support' | 'Transport' | 'Security';
  designation: string;
  phone: string;
  email: string;
  address?: string;
  photoUrl?: string;
  joiningDate: string;
  salaryPKR: number;
  status: 'Active' | 'On Leave';
}

export interface ClassSectionRecord {
  id: string;
  schoolId: string;
  className: string;
  section: string;
  description?: string;
  classTeacher: string;
  subjects: string[];
  studentCount: number;
  room: string;
}

export interface FeeStructureItem {
  id: string;
  schoolId: string;
  className: string;
  feeType:
    | 'Monthly Tuition'
    | 'Admission Fee'
    | 'Annual Charges'
    | 'Examination Fee'
    | 'Computer Lab'
    | 'Transport Fee'
    | 'Library Fee';
  frequency: 'Monthly' | 'Annual' | 'One-Time';
  amountPKR: number;
}

export interface FeeRecord {
  id: string;
  schoolId: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  className: string;
  month: string;
  totalFee: number;
  discountPKR?: number;
  lateFinePKR?: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: 'Cash' | 'Bank Transfer' | 'Online';
  status: 'Paid' | 'Pending' | 'Partial' | 'Free';
  paymentDate: string;
}

export interface IncomeRecord {
  id: string;
  schoolId: string;
  receiptNo: string;
  title: string;
  category: 'Fee Income' | 'Admission Income' | 'Books & Uniform' | 'Other Income';
  amountPKR: number;
  date: string;
  receivedFrom: string;
  paymentMethod: 'Cash' | 'Bank Transfer' | 'Online';
}

export type ExpenseCategory =
  | 'Staff Salaries'
  | 'Teacher Salaries'
  | 'Utilities'
  | 'Maintenance'
  | 'Lab & Supplies'
  | 'Stationery'
  | 'Transport & Events'
  | 'Other';

export interface ExpenseRecord {
  id: string;
  schoolId: string;
  voucherNo: string;
  title: string;
  category: ExpenseCategory;
  amountPKR: number;
  date: string;
  paidTo: string;
  status: 'Paid' | 'Pending';
  notes?: string;
}

export interface ExamScheduleRecord {
  id: string;
  schoolId: string;
  title: string;
  examType: 'Monthly Test' | 'Mid-Term' | 'Final Term';
  academicSession: string;
  className: string;
  startDate: string;
  endDate: string;
  totalMarksPerSubject: number;
  passingMarksPerSubject: number;
  status: 'Upcoming' | 'Ongoing' | 'Completed';
}

export interface ExamResultRecord {
  id: string;
  schoolId: string;
  examTitle: string;
  academicSession?: string;
  studentId: string;
  studentName: string;
  className: string;
  section: string;
  absent?: boolean;
  marks: {
    Mathematics: number;
    English: number;
    Science: number;
    Computer: number;
    Urdu: number;
  };
}

export interface TimetableSlot {
  id: string;
  schoolId: string;
  className: string;
  section: string;
  day: 'Daily' | WeekDay;
  period: number;
  slotType?: 'Period' | 'Break';
  timeRange: string;
  subject: string;
  teacherName: string;
  room: string;
}

export type AnnouncementAudience =
  | 'Everyone'
  | 'All Staff & Parents'
  | 'Teachers Only'
  | 'Parents & Students'
  | 'Administration';

export type AnnouncementPriority = 'Normal' | 'Important' | 'Urgent';

export interface SchoolAnnouncement {
  id: string;
  schoolId: string;
  title: string;
  message: string;
  audience: AnnouncementAudience;
  priority: AnnouncementPriority;
  channel?: 'Notice Board' | 'Notice + Email' | 'Notice + SMS / WhatsApp';
  authorName: string;
  publishedDate: string;
  expiryDate?: string;
  pinned: boolean;
}

export interface DemoEnquiryRecord {
  id: string;
  fullName: string;
  schoolName: string;
  email: string;
  phone: string;
  city: string;
  studentsRange: string;
  preferredDate?: string;
  features: string[];
  notes?: string;
  status: 'New' | 'Demo Scheduled' | 'Converted';
  createdAt: string;
}

export interface VideoCaptionSegment {
  startPct: number;
  text: string;
}

export interface ClientVideoReview {
  id: string;
  schoolName: string;
  location: string;
  clientName: string;
  clientRole: string;
  studentsMeta: string;
  duration: string;
  durationSeconds: number;
  thumbnail: string;
  thumbnailAlt: string;
  review: string;
  videoCaptions: VideoCaptionSegment[];
  videoUrl?: string;
  rating?: number;
  published?: boolean;
}

export interface BlogArticleSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export type BlogSection = BlogArticleSection;

export interface BlogPost {
  id: string;
  slug: string;
  number: string;
  category: string;
  title: string;
  subtitle: string;
  excerpt: string;
  readTime: string;
  publishedDate: string;
  isoDate: string;
  author: string;
  authorRole: string;
  coverImage: string;
  coverAlt: string;
  keyTakeaways: string[];
  sections: BlogSection[];
  status?: 'Published' | 'Draft';
  seoTitle?: string;
  seoDescription?: string;
}

export interface ActivityLogEntry {
  id: string;
  schoolId: string | null;
  actorName: string;
  actorRole: UserRole;
  module: string;
  action: string;
  timestamp: string;
}

export interface LoginHistoryEntry {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: 'Success' | 'Failed' | 'Blocked';
  timestamp: string;
}

export interface BackupSnapshot {
  id: string;
  label: string;
  createdAt: string;
  recordsCount: number;
  sizeKB: number;
}

export type DevNixServiceCategory = 'Engineering' | 'Cloud & ERP' | 'Design & Growth';

export interface DevNixServiceItem {
  id: string;
  title: string;
  category: DevNixServiceCategory;
  summary: string;
  deliverables: string[];
  url: string;
}

export interface DevNixBacklinkItem {
  id: string;
  label: string;
  platform: string;
  url: string;
  description: string;
}

export interface DevNixCompanyProfile {
  companyName: string;
  tagline: string;
  heroSummary: string;
  aboutStory: string;
  marketsServed: string;
  foundedYear: string;
  projectsDelivered: string;
  activeSchools: string;
  websiteUrl: string;
  teamUrl: string;
  productUrl: string;
  email: string;
  supportEmail: string;
  phoneDisplay: string;
  whatsappIntl: string;
  address: string;
  businessHours: string;
  ceoName: string;
  ceoTitle: string;
  ceoPhotoUrl?: string;
  ceoQuote: string;
  ceoBio: string;
  ceoLinkedInUrl: string;
  services: DevNixServiceItem[];
  backlinks: DevNixBacklinkItem[];
}
