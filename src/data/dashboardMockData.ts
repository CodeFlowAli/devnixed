import ceoPortraitImg from '../assets/images/ceo_devnix_pro_portrait_1795842762605.jpg';
import {
  AcademicSession,
  ActivityLogEntry,
  AttendanceStatus,
  BackupSnapshot,
  ClassSectionRecord,
  DemoEnquiryRecord,
  DevNixCompanyProfile,
  ExamResultRecord,
  ExamScheduleRecord,
  ExpenseRecord,
  FeeRecord,
  FeeStructureItem,
  IncomeRecord,
  LoginHistoryEntry,
  PortalAccount,
  SchoolAnnouncement,
  SchoolBranding,
  SchoolPermissionKey,
  SchoolTenant,
  StaffMemberRecord,
  StudentRecord,
  SubjectRecord,
  SubscriptionInvoice,
  SubscriptionPlanTier,
  TeacherRecord,
  TimetableSlot,
} from '../types';

export const ALL_SCHOOL_PERMISSIONS: SchoolPermissionKey[] = [
  'branding',
  'academics',
  'students',
  'teachers',
  'attendance',
  'exams',
  'timetable',
  'fees',
  'expenses',
  'documents',
  'announcements',
  'reports',
  'staff-access',
];

export const PERMISSION_LABELS: Record<
  SchoolPermissionKey,
  { label: string; description: string }
> = {
  branding: {
    label: 'School Profile & Branding',
    description: 'Logo, official stamp, address, timings, break & dismissal settings',
  },
  academics: {
    label: 'Classes, Subjects & Sessions',
    description: 'Manage classes, sections, subjects, sessions & promotion',
  },
  students: {
    label: 'Admissions & Students',
    description: 'Admit, approve, edit, transfer & promote students',
  },
  teachers: {
    label: 'Teachers & Staff',
    description: 'Faculty class links, portal logins, attendance & salary slips',
  },
  attendance: {
    label: 'Student Attendance',
    description: 'Daily Present/Absent/Late/Leave register & attendance history',
  },
  exams: {
    label: 'Examinations & Results',
    description: 'Schedule exams with alert emails, enter marks & report cards',
  },
  timetable: {
    label: 'Daily Timetable',
    description: 'Daily periods, break schedule & campus dismissal time',
  },
  fees: {
    label: 'Fee Structure & Collection',
    description: 'Per-class fees, vouchers, Free waivers & Fee Income sync',
  },
  expenses: {
    label: 'Income & Expenses',
    description: 'Daily/monthly school income, expenses & net balance',
  },
  documents: {
    label: 'ID Cards, Certificates & PDFs',
    description: 'Generate stamped ID cards, certificates & PDF exports',
  },
  announcements: {
    label: 'Communication & Notices',
    description: 'Announcements with bell + Gmail alerts to teachers & families',
  },
  reports: {
    label: 'Reports & Analytics',
    description: '1 Day, 7 Days, 1 Month & 1 Year student and finance reports',
  },
  'staff-access': {
    label: 'Users & Role Access',
    description: 'Assign up to 5 staff/co-admin logins & module permissions',
  },
};

export const PLAN_CATALOG: Record<
  SubscriptionPlanTier,
  {
    monthlyPKR: number;
    yearlyPKR: number;
    maxStudents: number;
    maxTeachers: number;
    maxStaff: number;
    maxUsers: number;
    label: string;
  }
> = {
  Basic: {
    monthlyPKR: 1999,
    yearlyPKR: 19990,
    maxStudents: 150,
    maxTeachers: 15,
    maxStaff: 10,
    maxUsers: 5,
    label: 'Basic (Up to 150 Students)',
  },
  Standard: {
    monthlyPKR: 3499,
    yearlyPKR: 34990,
    maxStudents: 400,
    maxTeachers: 40,
    maxStaff: 25,
    maxUsers: 15,
    label: 'Standard (Up to 400 Students)',
  },
  Premium: {
    monthlyPKR: 5999,
    yearlyPKR: 59990,
    maxStudents: 800,
    maxTeachers: 80,
    maxStaff: 50,
    maxUsers: 30,
    label: 'Premium (Up to 800 Students)',
  },
  Custom: {
    monthlyPKR: 9999,
    yearlyPKR: 99990,
    maxStudents: 1500,
    maxTeachers: 150,
    maxStaff: 100,
    maxUsers: 60,
    label: 'Custom Campus (1,500+ Students)',
  },
};

export const REVIEW_THUMBNAIL_PRESETS = [
  { label: 'Principal Interview · Lahore', src: '/src/assets/images/review_principal_lahore_1795693771845.jpg' },
  { label: 'Managing Director · Islamabad', src: '/src/assets/images/review_director_islamabad_1795693772083.jpg' },
  { label: 'Headmaster · Karachi', src: '/src/assets/images/review_principal_karachi_1795693772319.jpg' },
  { label: 'Academic Principal · Rawalpindi', src: '/src/assets/images/review_coordinator_rawalpindi_1795693774034.jpg' },
  { label: 'Campus Founder · Faisalabad', src: '/src/assets/images/review_founder_faisalabad_1795693779897.jpg' },
  { label: 'Senior Administrator · Multan', src: '/src/assets/images/review_principal_multan_1795693777167.jpg' },
];

export const BLOG_COVER_PRESETS = [
  { label: 'Digital School Administration', src: '/src/assets/images/blog_digital_school_admin_1795691881890.jpg' },
  { label: 'Fee Collection & Finance Desk', src: '/src/assets/images/blog_fee_management_1795691883641.jpg' },
  { label: 'Classroom Attendance & Academics', src: '/src/assets/images/blog_classroom_attendance_1795691883828.jpg' },
  { label: 'Multi-School SaaS Network', src: '/src/assets/images/blog_multi_school_saas_1795691884866.jpg' },
  { label: 'Modern School Campus', src: '/src/assets/images/hero_modern_school_1795618302746.jpg' },
  { label: 'Faculty Collaboration', src: '/src/assets/images/about_school_collaboration_1795618510134.jpg' },
];

// Production builds contain ZERO dummy/seed records; all operational data is stored in the cloud database.
export const INITIAL_SCHOOLS: SchoolTenant[] = [];
export const INITIAL_BRANDINGS: Record<string, SchoolBranding> = {};
export const INITIAL_SESSIONS: AcademicSession[] = [];
export const INITIAL_SUBJECTS: SubjectRecord[] = [];
export const INITIAL_INVOICES: SubscriptionInvoice[] = [];
export const INITIAL_ACCOUNTS: PortalAccount[] = [];
export const INITIAL_STUDENTS: StudentRecord[] = [];
export const INITIAL_TEACHERS: TeacherRecord[] = [];
export const INITIAL_STAFF_MEMBERS: StaffMemberRecord[] = [];
export const INITIAL_ATTENDANCE: Record<string, AttendanceStatus> = {};
export const INITIAL_STAFF_ATTENDANCE: Record<string, AttendanceStatus> = {};
export const INITIAL_FEE_STRUCTURES: FeeStructureItem[] = [];
export const INITIAL_FEES: FeeRecord[] = [];
export const INITIAL_INCOMES: IncomeRecord[] = [];
export const INITIAL_EXPENSES: ExpenseRecord[] = [];
export const INITIAL_EXAM_SCHEDULES: ExamScheduleRecord[] = [];
export const INITIAL_EXAMS: ExamResultRecord[] = [];
export const INITIAL_CLASSES: ClassSectionRecord[] = [];
export const INITIAL_TIMETABLE: TimetableSlot[] = [];
export const INITIAL_ANNOUNCEMENTS: SchoolAnnouncement[] = [];
export const INITIAL_DEMO_ENQUIRIES: DemoEnquiryRecord[] = [];
export const INITIAL_ACTIVITY_LOGS: ActivityLogEntry[] = [];
export const INITIAL_LOGIN_HISTORY: LoginHistoryEntry[] = [];
export const INITIAL_BACKUPS: BackupSnapshot[] = [];

export const MONTHLY_FEE_TREND: { month: string; collected: number; expenses: number; pending: number }[] = [];
export const WEEKLY_ATTENDANCE_TREND: { day: string; present: number; absent: number }[] = [];
export const PLATFORM_MRR_TREND: { month: string; mrr: number; schools: number }[] = [];

export const INITIAL_COMPANY_PROFILE: DevNixCompanyProfile = {
  companyName: 'DevNix Pro',
  tagline: 'Full-Stack Software Engineering, EdTech SaaS & Digital Transformation',
  heroSummary:
    'DevNix Pro is the parent technology company behind DevNixEdu — building high-reliability web platforms, mobile apps, enterprise school ERPs, UI/UX systems, SEO growth engines, and cloud solutions for institutions worldwide.',
  aboutStory:
    'Headquartered in Lahore and serving clients across Pakistan, the UAE, Saudi Arabia, the UK, and North America, DevNix Pro brings senior software architects, product designers, and growth engineers under one roof. From flagship education platforms like DevNixEdu to bespoke enterprise software, we focus on clean engineering, responsive support, and measurable business outcomes.',
  marketsServed: 'Pakistan · UAE · UK · Global',
  foundedYear: '2021',
  projectsDelivered: '140+ Projects',
  activeSchools: '50+ Campuses',
  websiteUrl: 'https://devnixpro.com',
  teamUrl: 'https://devnixpro.com/team',
  productUrl: 'https://devnixedu.com',
  email: 'info@devnixpro.com',
  supportEmail: 'info@devnixpro.com',
  phoneDisplay: '+92 (320) 0662211',
  whatsappIntl: '923200662211',
  address: 'Multan Road, near Safari Garden, Abbasi Town, Lahore, Pakistan',
  businessHours: 'Mon – Sat · 9:00 AM – 6:00 PM',
  ceoName: 'Malik Touqeer',
  ceoTitle: 'Founder & Chief Executive Officer (CEO)',
  ceoPhotoUrl: ceoPortraitImg,
  ceoQuote:
    'Our mission at DevNix Pro is to give schools and growing businesses enterprise-grade software that feels effortless on day one and scales seamlessly for the next decade.',
  ceoBio:
    'Malik Touqeer founded DevNix Pro to bridge world-class software engineering with accessible SaaS, AI automation, and cloud solutions for educational institutions and modern businesses across Pakistan and globally.',
  ceoLinkedInUrl: 'https://www.linkedin.com/company/devnixpro',
  services: [
    {
      id: 'srv-development',
      title: 'Development Services',
      category: 'Engineering',
      summary:
        'Custom web applications, full-stack SaaS portals, mobile apps (iOS & Android), and scalable API backends engineered with TypeScript, React, Next.js, and Node.js.',
      deliverables: [
        'Custom Web Portals & Full-Stack Applications',
        'Cross-Platform Mobile Apps (iOS & Android)',
        'High-Reliability REST APIs & System Integrations',
      ],
      url: 'https://devnixpro.com',
    },
    {
      id: 'srv-design',
      title: 'Design & Creative',
      category: 'Design & Growth',
      summary:
        'User-centered UI/UX product design, scalable Figma component libraries, brand identities, and high-converting digital experiences tailored to your audience.',
      deliverables: [
        'Complete UI/UX Systems & Interactive Prototypes',
        'Corporate Brand Identity, Logos & Guidelines',
        'Visual Creative Assets & Product Polish',
      ],
      url: 'https://devnixpro.com',
    },
    {
      id: 'srv-marketing',
      title: 'Digital Marketing',
      category: 'Design & Growth',
      summary:
        'Result-driven SEO, local search optimization, Google & Meta paid acquisition campaigns, and conversion analytics built to grow admissions and revenue.',
      deliverables: [
        'Technical, On-Page & Local SEO Growth',
        'Performance Paid Media (Google, Meta & LinkedIn)',
        'Conversion Tracking & Lead Attribution Reports',
      ],
      url: 'https://devnixpro.com',
    },
    {
      id: 'srv-business-ecommerce',
      title: 'Business & E-Commerce',
      category: 'Cloud & ERP',
      summary:
        'End-to-end business automation, school & enterprise ERP suites like DevNixEdu, CRM pipelines, and custom high-converting e-commerce storefronts.',
      deliverables: [
        'Multi-Tenant School & Enterprise ERP Systems',
        'Custom E-Commerce Storefronts & Checkout Flows',
        'Billing, Inventory & Accounting Workflow Sync',
      ],
      url: 'https://devnixpro.com',
    },
    {
      id: 'srv-ai-modern-tech',
      title: 'AI & Modern Tech',
      category: 'Engineering',
      summary:
        'Practical AI automation, intelligent assistants, smart document processing, and modern predictive analytics integrated directly into daily operations.',
      deliverables: [
        'Custom AI Assistants & Workflow Automation',
        'Intelligent Document & Data Extraction',
        'Modern Analytics & Decision Dashboards',
      ],
      url: 'https://devnixpro.com',
    },
    {
      id: 'srv-cloud-it',
      title: 'Cloud & IT',
      category: 'Cloud & ERP',
      summary:
        'Managed cloud infrastructure, automated daily backups, SSL security hardening, CI/CD deployments, and ongoing IT infrastructure support.',
      deliverables: [
        'Managed Cloud Hosting & CI/CD Pipelines',
        'Automated Backups & Access Hardening',
        '99.9% Uptime Monitoring & Technical Support',
      ],
      url: 'https://devnixpro.com',
    },
  ],
  backlinks: [
    {
      id: 'bl-devnixpro',
      label: 'DevNix Pro Official Website',
      platform: 'Website',
      url: 'https://devnixpro.com',
      description: 'Explore our software engineering company, portfolio, and IT services.',
    },
    {
      id: 'bl-team',
      label: 'DevNix Pro Leadership & Team',
      platform: 'Team',
      url: 'https://devnixpro.com/team',
      description: 'Meet the founders, architects, designers, and engineers behind DevNixEdu.',
    },
    {
      id: 'bl-devnixedu',
      label: 'DevNixEdu Official Portal',
      platform: 'Product',
      url: 'https://devnixedu.com',
      description: 'Flagship multi-school SaaS ERP platform for campuses and academies.',
    },
    {
      id: 'bl-linkedin',
      label: 'DevNix Pro on LinkedIn',
      platform: 'LinkedIn',
      url: 'https://www.linkedin.com/company/devnixpro',
      description: 'Follow official company updates, engineering news, and partnerships.',
    },
    {
      id: 'bl-facebook',
      label: 'DevNixEdu Official Facebook',
      platform: 'Facebook',
      url: 'https://www.facebook.com/devnixedu',
      description: 'School management guides, product releases, and community highlights.',
    },
    {
      id: 'bl-instagram',
      label: 'DevNixEdu Official Instagram',
      platform: 'Instagram',
      url: 'https://www.instagram.com/devnixedu',
      description: 'Visual product showcases, school success stories, and reels.',
    },
    {
      id: 'bl-youtube',
      label: 'DevNixEdu Official YouTube',
      platform: 'YouTube',
      url: 'https://www.youtube.com/@devnixedu',
      description: 'Video walkthroughs, teacher tutorials, and admin training sessions.',
    },
    {
      id: 'bl-tiktok',
      label: 'DevNixEdu Official TikTok',
      platform: 'TikTok',
      url: 'https://www.tiktok.com/@devnixedu',
      description: 'Quick EdTech tips, campus digitalization clips, and updates.',
    },
  ],
};
