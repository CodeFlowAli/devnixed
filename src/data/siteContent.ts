import { FAQItem } from '../types';

export const BRAND_ASSETS = {
  heroCampus: '/src/assets/images/hero_modern_school_1795618302746.jpg',
  aboutCollaboration: '/src/assets/images/about_school_collaboration_1795618510134.jpg',
  avatarPrincipal: '/src/assets/images/avatar_principal_1795618303265.jpg',
};

export const CONTACT_DETAILS = {
  company: 'DevNix Pro',
  companyUrl: 'https://devnixpro.com',
  teamUrl: 'https://devnixpro.com/team',
  product: 'DevNixEdu',
  generalEmail: 'support@devnixedu.com',
  companyEmail: 'info@devnixpro.com',
  website: 'https://devnixedu.com',
  phoneRaw: '03200662211',
  phoneDisplay: '0320-0662211',
  phoneIntl: '+923200662211',
  whatsappIntl: '923200662211',
  address: 'Multan Road, Near Safari Garden, Abbasi Town',
  city: 'Lahore',
  country: 'Pakistan',
  workingDays: 'Monday – Saturday',
  businessHours: '9:00 AM – 6:00 PM',
  timeZone: 'Pakistan Standard Time (PKT)',
};

export const SOCIAL_LINKS = [
  {
    name: 'LinkedIn',
    href: 'https://www.linkedin.com/company/devnixpro',
    pageLabel: 'DevNix Pro (Company Page)',
  },
  {
    name: 'Facebook',
    href: 'https://www.facebook.com/devnixedu',
    pageLabel: 'DevNixEdu Official',
  },
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/devnixedu',
    pageLabel: '@devnixedu',
  },
  {
    name: 'YouTube',
    href: 'https://www.youtube.com/@devnixedu',
    pageLabel: '@devnixedu',
  },
  {
    name: 'TikTok',
    href: 'https://www.tiktok.com/@devnixedu',
    pageLabel: '@devnixedu',
  },
] as const;

export function buildWhatsAppUrl(sourceContext: string, extraDetails?: string): string {
  const detailsPart = extraDetails ? ` ${extraDetails}` : '';
  const message = `Assalam-o-Alaikum DevNixEdu Team! I am reaching out via the DevNixEdu website (${sourceContext}).${detailsPart} Please share details and assist us.`;
  return `https://wa.me/${CONTACT_DETAILS.whatsappIntl}?text=${encodeURIComponent(message)}`;
}

export function buildCallHref(): string {
  return `tel:${CONTACT_DETAILS.phoneIntl}`;
}

export function buildSmsHref(sourceContext: string): string {
  const body = `Hello DevNixEdu Team, I am messaging from DevNixEdu (${sourceContext}) regarding School Management Software. Please contact me.`;
  return `sms:${CONTACT_DETAILS.phoneIntl}?body=${encodeURIComponent(body)}`;
}

export const HERO_HIGHLIGHTS = [
  'Complete School Management',
  'Multi-School SaaS Platform',
  'Centralized School Dashboard',
  'Role-Based User Access',
];

export interface CoreFeatureItem {
  number: string;
  id: string;
  title: string;
  featurePageTitle: string;
  shortDesc: string[];
  featurePageDesc: string[];
  capabilities: string[];
  ctaLabel: string;
}

export const CORE_FEATURES: CoreFeatureItem[] = [
  {
    number: '01',
    id: 'student-management',
    title: 'Student Management',
    featurePageTitle: '1. Student Management System',
    shortDesc: [
      'Manage student admissions, registrations, personal profiles, academic information, class assignments, and student records from one centralized system.',
      'Keep student information organized and easily accessible to authorized school administrators.',
    ],
    featurePageDesc: [
      'Manage student information through a centralized student management module.',
      'Keep important student records organized and accessible to authorized school users.',
    ],
    capabilities: [
      'Maintain student profiles and records.',
      'Organize students according to classes and sections.',
      'View and manage student information.',
      'Keep student records organized in one place.',
    ],
    ctaLabel: 'Explore Student Management',
  },
  {
    number: '02',
    id: 'teacher-management',
    title: 'Teacher & Staff Management',
    featurePageTitle: '2. Teacher Management System',
    shortDesc: [
      'Maintain organized teacher and staff records, personal information, professional details, and assigned responsibilities.',
      "Keep your school's teaching team information organized and accessible.",
    ],
    featurePageDesc: [
      'Manage teacher information and maintain organized staff records.',
      'The teacher management module helps school administrators maintain essential teacher information within the platform.',
    ],
    capabilities: [
      'Create and manage teacher profiles.',
      'Maintain teacher information.',
      'Organize teacher records.',
      'Provide relevant access according to user permissions.',
    ],
    ctaLabel: 'Explore Teacher Management',
  },
  {
    number: '03',
    id: 'attendance-management',
    title: 'Attendance Management',
    featurePageTitle: '3. Student Attendance Management',
    shortDesc: [
      'Record and manage daily student attendance with an organized attendance system.',
      'Monitor present, absent, and attendance records while accessing useful attendance summaries and reports.',
    ],
    featurePageDesc: [
      'Record and monitor student attendance through a centralized attendance management system.',
      'Keep attendance information organized and make it easier for authorized users to review attendance records.',
    ],
    capabilities: [
      'Record student attendance.',
      'Maintain attendance records.',
      'Review attendance information.',
      'Organize attendance by relevant academic groups.',
    ],
    ctaLabel: 'Explore Attendance Management',
  },
  {
    number: '04',
    id: 'fee-management',
    title: 'Fee Management',
    featurePageTitle: '4. School Fee Management System',
    shortDesc: [
      'Simplify school fee administration with centralized fee records and payment tracking.',
      'Manage fee structures, record student payments, generate payment receipts, track outstanding balances, and identify students with pending fees.',
    ],
    featurePageDesc: [
      'Simplify fee administration by managing student fee records, receipts, and outstanding dues in one place.',
      'DevNixEdu helps school administrators and accountants maintain organized financial records related to student fees.',
    ],
    capabilities: [
      'Manage student fee records.',
      'Generate fee receipts.',
      'Track pending fee dues.',
      'Review fee-related information.',
      'Maintain organized fee records.',
    ],
    ctaLabel: 'Explore Fee Management',
  },
  {
    number: '05',
    id: 'examination-results',
    title: 'Examination & Results',
    featurePageTitle: '5. Examination and Result Management',
    shortDesc: [
      'Organize school examinations and manage student academic performance.',
      'Create examination records, enter subject-wise marks, manage grades, and generate student result cards.',
    ],
    featurePageDesc: [
      'Organize examination information and manage student academic results through a dedicated module.',
      'Maintain examination records and student marks in a structured environment.',
    ],
    capabilities: [
      'Manage examination records.',
      'Enter and maintain student marks.',
      'Organize examination information.',
      'Maintain student result records.',
    ],
    ctaLabel: 'Explore Examination Management',
  },
  {
    number: '06',
    id: 'classes-sections',
    title: 'Classes & Sections Management',
    featurePageTitle: '6. Classes, Sections and Subject Management',
    shortDesc: [
      'Organize academic classes, sections, subjects, and student assignments.',
      'Maintain a structured academic setup and manage student placement within the appropriate classes and sections.',
    ],
    featurePageDesc: [
      "Organize your school's academic structure through a centralized system.",
      'Manage classes, sections, and subjects to maintain a structured academic environment.',
    ],
    capabilities: [
      'Manage school classes.',
      'Organize class sections.',
      'Maintain subject information.',
      'Structure academic records.',
    ],
    ctaLabel: 'Explore Academic Management',
  },
  {
    number: '07',
    id: 'reports-analytics',
    title: 'Reports & Analytics',
    featurePageTitle: '8. Reports and Record Management',
    shortDesc: [
      'Access organized school information through useful reports and dashboard summaries.',
      'Monitor student records, attendance, fee collection, outstanding dues, and examination performance to support informed decisions.',
    ],
    featurePageDesc: [
      'Keep important school information organized and review available records through the reporting functionality.',
      'Reports help school management review relevant academic and administrative information.',
    ],
    capabilities: [
      'Access available school reports.',
      'Review student-related information.',
      'Monitor attendance records.',
      'Review fee-related records.',
      'Access examination and result information.',
    ],
    ctaLabel: 'Explore Reports',
  },
  {
    number: '08',
    id: 'admin-dashboard',
    title: 'Centralized Admin Dashboard',
    featurePageTitle: '7. School Dashboard',
    shortDesc: [
      'Manage important school activities from one centralized dashboard.',
      'Get a convenient overview of students, teachers, attendance, fee records, and examination information through an organized administrative interface.',
    ],
    featurePageDesc: [
      'Get an overview of important school information through a centralized dashboard.',
      'The dashboard provides a convenient starting point for authorized users to access relevant information and manage their daily activities.',
    ],
    capabilities: [
      'Centralized dashboard interface.',
      'Overview of relevant school information.',
      'Convenient access to available modules.',
      'Role-based access to relevant information.',
    ],
    ctaLabel: 'Request a Demo',
  },
];

export const MULTI_SCHOOL_PILLARS = [
  {
    title: 'Independent School Accounts',
    description: 'Each school receives its own account and school-specific management dashboard.',
  },
  {
    title: 'Private School Data',
    description:
      'Student information, teacher records, attendance, fees, and examination data are isolated through school-level access controls.',
  },
  {
    title: 'Centralized SaaS Platform',
    description:
      'Multiple schools can operate through one centralized software platform without requiring separate software installations.',
  },
  {
    title: 'Independent Administration',
    description:
      'Every school manages its own students, teachers, classes, fee records, attendance, and examination activities.',
  },
  {
    title: 'Scalable Multi-Campus Governance',
    description:
      'Support growing school networks with structured onboarding, plan capacity management, and continuous cloud reliability.',
  },
];

export const USER_ROLES_INFO = [
  {
    role: 'School Admin' as const,
    displayTitle: 'School Administrator',
    homeDesc:
      'Manage school operations, students, teachers, classes, attendance, fees, and examinations through a centralized dashboard.',
    aboutDesc: 'Manages school information, users, and administrative activities.',
    featuresDesc: 'Manage school operations, information, and authorized users.',
  },
  {
    role: 'Teacher' as const,
    displayTitle: 'Teachers',
    homeDesc:
      'Access assigned classes, student information, attendance management, and examination-related responsibilities according to their permissions.',
    aboutDesc: 'Accesses relevant academic and student-related information.',
    featuresDesc:
      'Access relevant academic and student-related information according to assigned permissions.',
  },
  {
    role: 'Accountant' as const,
    homeDesc:
      'Manage student fee records, payment entries, receipts, outstanding dues, and financial reports.',
    aboutDesc: 'Handles fee records, receipts, and pending dues.',
    featuresDesc: 'Manage fee records, receipts, and pending dues according to assigned permissions.',
  },
  {
    role: 'Receptionist' as const,
    displayTitle: 'Front Desk & Reception',
    homeDesc:
      'Handle new student admissions, parent enquiries, daily campus notices, and verified student directory lookups.',
    aboutDesc: 'Coordinates admissions desk, campus enquiries, and parent communication.',
    featuresDesc: 'Coordinate admissions intake, campus notices, and daily front-desk workflows.',
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: 'Step 01',
    title: 'Register Your School',
    description:
      "Get your school registered on DevNixEdu and establish your school's dedicated account.",
  },
  {
    step: 'Step 02',
    title: 'Set Up Your School',
    description:
      "Configure classes, sections, teachers, students, and fee structures according to your school's requirements.",
  },
  {
    step: 'Step 03',
    title: 'Manage Your School',
    description:
      'Start organizing attendance, fee collection, examinations, student information, and everyday administrative activities through your school dashboard.',
  },
];

export const WHY_CHOOSE_HOME = [
  {
    title: 'Simplified Administration',
    description:
      'Manage important school records and daily administrative activities through one centralized system.',
  },
  {
    title: 'Better Organization',
    description:
      'Keep student, teacher, attendance, fee, and examination records organized and accessible.',
  },
  {
    title: 'Time-Saving Management',
    description: 'Reduce repetitive paperwork and simplify routine school management activities.',
  },
  {
    title: 'Financial Tracking',
    description: 'Monitor fee collection, payment records, receipts, and outstanding student dues.',
  },
  {
    title: 'Role-Based Access',
    description: 'Provide different users with access according to their assigned responsibilities.',
  },
  {
    title: 'Multi-School Architecture',
    description:
      'Manage multiple educational institutions through one centralized SaaS platform while maintaining school-level data isolation.',
  },
  {
    title: 'Convenient Information Access',
    description: 'Access important school information through an organized dashboard.',
  },
  {
    title: 'Designed for Growing Institutions',
    description:
      "Build your school's digital management foundation with a platform designed to support multiple schools.",
  },
];

export const SECURITY_PILLARS = [
  {
    title: 'School-Level Data Isolation',
    description: 'Each school operates within its own logical data environment.',
  },
  {
    title: 'Role-Based Permissions',
    description: 'User access is controlled according to assigned roles and permissions.',
  },
  {
    title: 'Centralized Administration',
    description: 'Platform-level management is separated from individual school administration.',
  },
  {
    title: 'Controlled Information Access',
    description: 'Users can access school information according to their assigned responsibilities.',
  },
];

export const HOME_FAQS: FAQItem[] = [
  {
    question: 'What is DevNixEdu?',
    answer:
      'DevNixEdu is a school management software solution designed to help educational institutions manage students, teachers, attendance, fees, examinations, and academic records through one centralized platform.',
  },
  {
    question: 'What is a multi-school SaaS school management system?',
    answer:
      'A multi-school SaaS system allows multiple schools to use the same software platform through independent accounts, with their respective records protected through school-level access controls.',
  },
  {
    question: 'Can multiple schools use DevNixEdu?',
    answer:
      'Yes. DevNixEdu is designed to support multiple schools through one centralized SaaS platform.',
  },
  {
    question: 'Can each school manage its own students and teachers?',
    answer:
      'Yes. Each school can manage its own student and teacher records within its authorized school account.',
  },
  {
    question: 'Does DevNixEdu support student attendance?',
    answer:
      'Yes. The attendance module is designed to manage daily student attendance and attendance records.',
  },
  {
    question: 'Can schools manage student fees?',
    answer:
      'Yes. The fee management module supports fee records, payment tracking, receipts, and outstanding dues.',
  },
  {
    question: 'Can we manage examinations and student results?',
    answer:
      'Yes. Schools can manage examination records, subject-wise marks, grades, and student result cards.',
  },
  {
    question: 'Does DevNixEdu provide different user accounts?',
    answer:
      'The platform provides dedicated role-based portals for School Administrators, Teachers, Accountants, Receptionists, Parents, and Students.',
  },
  {
    question: 'Can we access DevNixEdu through a web browser?',
    answer:
      'DevNixEdu is being developed as a web-based school management platform. Access requirements and supported devices will be confirmed in the product release.',
  },
  {
    question: 'How can our school get started?',
    answer:
      'Contact the DevNixEdu team to request a product demonstration and discuss school registration and onboarding.',
  },
];

export const FEATURES_FAQS: FAQItem[] = [
  {
    question: 'What is DevNixEdu?',
    answer:
      'DevNixEdu is a school management system developed by DevNix Pro to help educational institutions manage student records, teachers, attendance, fees, examinations, and other essential school activities.',
  },
  {
    question: 'What features are included in DevNixEdu?',
    answer:
      'DevNixEdu includes student management, teacher management, attendance management, fee management, examination and result management, classes and sections, dashboard, and reports.',
  },
  {
    question: 'Can multiple schools use DevNixEdu?',
    answer:
      'Yes. DevNixEdu is designed with a multi-school SaaS architecture that allows multiple schools to use the centralized platform through their individual school accounts.',
  },
  {
    question: 'Which user roles are supported?',
    answer:
      'The platform supports School Admin, Teacher, Accountant, Receptionist, Parent, and Student roles, with access strictly controlled by assigned permissions.',
  },
  {
    question: 'Who develops DevNixEdu?',
    answer: 'DevNixEdu is a software product developed by DevNix Pro.',
  },
  {
    question: 'Is DevNixEdu suitable for schools?',
    answer:
      'DevNixEdu is designed to support school administration and academic record management through its core management modules.',
  },
];

export interface PricingPlan {
  id: 'Basic' | 'Standard' | 'Premium' | 'Custom';
  name: string;
  badge?: string;
  audience: string;
  monthlyPrice: number | null;
  annualPrice: number | null;
  annualSavings: number | null;
  studentLimitLabel: string;
  maxStudents: number;
  maxTeachers: number;
  description: string;
  includedHeader: string;
  includedItems: string[];
  idealFor: string;
  primaryCta: string;
  secondaryCta: string;
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'Basic',
    name: 'BASIC PLAN',
    audience: 'For Small Schools',
    monthlyPrice: 1999,
    annualPrice: 21589,
    annualSavings: 2399,
    studentLimitLabel: 'Up to 150 Students',
    maxStudents: 150,
    maxTeachers: 15,
    description:
      'A suitable starting package for small educational institutions looking to organize their daily academic and administrative activities.',
    includedHeader: "What's Included:",
    includedItems: [
      'Student Management',
      'Teacher Management',
      'Classes & Sections Management',
      'Student Attendance Management',
      'Teacher Attendance Management',
      'Fee Management',
      'Examination Management',
      'Student Result Management',
      'Basic School Reports',
      'School Admin Dashboard',
      'Student Record Management',
      'Up to 150 Student Accounts',
      'Up to 15 Teacher Accounts',
      'Standard User Access',
      'Standard Support',
    ],
    idealFor:
      'Small schools that want to move from manual paperwork to organized digital school management.',
    primaryCta: 'Get Started',
    secondaryCta: 'Request a Demo',
  },
  {
    id: 'Standard',
    name: 'STANDARD PLAN',
    badge: 'MOST POPULAR',
    audience: 'For Growing Schools',
    monthlyPrice: 3499,
    annualPrice: 37789,
    annualSavings: 4199,
    studentLimitLabel: 'Up to 400 Students',
    maxStudents: 400,
    maxTeachers: 40,
    description:
      'A flexible package for growing schools that need additional student capacity and more comprehensive administrative management.',
    includedHeader: 'Everything in Basic, Plus:',
    includedItems: [
      'Up to 400 Student Accounts',
      'Up to 40 Teacher Accounts',
      'Complete Fee Tracking',
      'Fee Collection Reports',
      'Attendance Reports',
      'Examination & Result Reports',
      'Expanded Reporting Capabilities',
      'Improved Administrative Management',
      'Expanded User Access',
      'Standard Support',
    ],
    idealFor:
      'Growing schools that require organized student records, fee management, attendance monitoring, and examination administration.',
    primaryCta: 'Get Started',
    secondaryCta: 'Request a Demo',
  },
  {
    id: 'Premium',
    name: 'PREMIUM PLAN',
    audience: 'For Large Schools',
    monthlyPrice: 5999,
    annualPrice: 64789,
    annualSavings: 7199,
    studentLimitLabel: 'Up to 800 Students',
    maxStudents: 800,
    maxTeachers: 80,
    description:
      'A higher-capacity subscription for established educational institutions managing larger student populations and administrative requirements.',
    includedHeader: 'Everything in Standard, Plus:',
    includedItems: [
      'Up to 800 Student Accounts',
      'Up to 80 Teacher Accounts',
      'Comprehensive School Reports',
      'Advanced Reporting Capabilities',
      'Higher Account Capacity',
      'Expanded Administrative Access',
      'Centralized School Management',
      'Priority Support (subject to availability)',
      'Assistance with Subscription Management',
    ],
    idealFor:
      'Large schools that need higher student capacity and more extensive school management capabilities.',
    primaryCta: 'Get Started',
    secondaryCta: 'Request a Demo',
  },
  {
    id: 'Custom',
    name: 'CUSTOM PLAN',
    audience: 'For Large Institutions & School Groups',
    monthlyPrice: null,
    annualPrice: null,
    annualSavings: null,
    studentLimitLabel: '1500+ Students / Custom Capacity',
    maxStudents: 2500,
    maxTeachers: 250,
    description:
      'Need 1,500+ students, custom capacity, or multi-campus management? Enter your exact student count and request a tailored subscription quote.',
    includedHeader: 'Custom Package Benefits:',
    includedItems: [
      'Customized Student Capacity (1500+ / Any Count)',
      'Customized Teacher & Staff Capacity',
      'Additional School & Campus Accounts',
      'Multi-School Management Architecture',
      'Custom Monthly & Annual Pricing Terms',
      'Personalized Product Demonstration',
      'Dedicated Sales & Onboarding Assistance',
      'Customized Pricing Proposal',
    ],
    idealFor:
      'Large educational institutions, school networks, and organizations managing 1500+ students or multiple campuses.',
    primaryCta: 'Request Custom Quote',
    secondaryCta: 'Contact Sales',
  },
];

export const FEATURE_COMPARISON_ROWS = [
  { feature: 'Student Management', basic: 'Yes', standard: 'Yes', premium: 'Yes', custom: 'Yes' },
  { feature: 'Teacher Management', basic: 'Yes', standard: 'Yes', premium: 'Yes', custom: 'Yes' },
  { feature: 'Classes & Sections', basic: 'Yes', standard: 'Yes', premium: 'Yes', custom: 'Yes' },
  { feature: 'Student Attendance', basic: 'Yes', standard: 'Yes', premium: 'Yes', custom: 'Yes' },
  { feature: 'Teacher Attendance', basic: 'Yes', standard: 'Yes', premium: 'Yes', custom: 'Yes' },
  { feature: 'Fee Management', basic: 'Yes', standard: 'Yes', premium: 'Yes', custom: 'Yes' },
  { feature: 'Examination Management', basic: 'Yes', standard: 'Yes', premium: 'Yes', custom: 'Yes' },
  { feature: 'Result Management', basic: 'Yes', standard: 'Yes', premium: 'Yes', custom: 'Yes' },
  { feature: 'School Dashboard', basic: 'Yes', standard: 'Yes', premium: 'Yes', custom: 'Yes' },
  { feature: 'Basic Reports', basic: 'Yes', standard: 'Yes', premium: 'Yes', custom: 'Yes' },
  { feature: 'Fee Collection Reports', basic: 'Yes', standard: 'Yes', premium: 'Yes', custom: 'Yes' },
  { feature: 'Attendance Reports', basic: 'Yes', standard: 'Yes', premium: 'Yes', custom: 'Yes' },
  { feature: 'Examination Reports', basic: 'Yes', standard: 'Yes', premium: 'Yes', custom: 'Yes' },
  { feature: 'Student Capacity', basic: '150', standard: '400', premium: '800', custom: '1500+ / Custom' },
  { feature: 'Teacher Capacity', basic: '15', standard: '40', premium: '80', custom: 'Custom' },
  { feature: 'User Access', basic: 'Standard', standard: 'Expanded', premium: 'Expanded', custom: 'Unlimited Roles' },
  { feature: 'Support', basic: 'Standard', standard: 'Standard', premium: 'Priority*', custom: 'Dedicated' },
];

export const CALCULATOR_STUDENT_OPTIONS = [
  { label: '150 Students (Basic)', value: 150 },
  { label: '400 Students (Standard)', value: 400 },
  { label: '800 Students (Premium)', value: 800 },
  { label: '1,500 Students (Enterprise)', value: 1500 },
  { label: 'Custom (Enter Student Count)', value: -1 },
];

export const CALCULATOR_TEACHER_OPTIONS = [
  { label: '5 Teachers', value: 5 },
  { label: '10 Teachers', value: 10 },
  { label: '15 Teachers', value: 15 },
  { label: '20 Teachers', value: 20 },
  { label: '30 Teachers', value: 30 },
  { label: '40 Teachers', value: 40 },
  { label: '50 Teachers', value: 50 },
  { label: '80 Teachers', value: 80 },
  { label: 'More Than 80 Teachers', value: 100 },
];

export const ADDITIONAL_SERVICES = [
  'Additional Student Capacity',
  'Additional Teacher Accounts',
  'Additional School Accounts',
  'Multi-Campus Requirements',
  'Data Import Assistance',
  'Staff Onboarding',
  'Training and Implementation',
  'Customized Reporting',
  'Additional Technical Support',
];

export const PRICING_FAQS: FAQItem[] = [
  {
    question: 'Q1. How much does DevNixEdu cost?',
    answer:
      "DevNixEdu's proposed subscription plans start at PKR 1,999 per month for up to 150 students. Additional plans are available for larger institutions.",
  },
  {
    question: 'Q2. What is included in the Basic Plan?',
    answer:
      'The Basic Plan includes student management, teacher management, attendance, fee management, examinations, classes, sections, and basic reports within the specified account limits.',
  },
  {
    question: 'Q3. What is the difference between Basic, Standard, and Premium?',
    answer:
      'The primary differences include student capacity, teacher capacity, reporting capabilities, administrative access, and support provisions.',
  },
  {
    question: 'Q4. Can I pay annually?',
    answer:
      'Yes. DevNixEdu plans to offer annual subscriptions with a proposed 10% discount compared to monthly billing.',
  },
  {
    question: 'Q5. Can I upgrade my subscription?',
    answer:
      'Schools can request an upgrade when their student or teacher capacity exceeds their current plan limits, subject to applicable upgrade terms.',
  },
  {
    question: 'Q6. What happens if my school exceeds the student limit?',
    answer:
      'You can contact our sales team to upgrade your subscription or request a customized package.',
  },
  {
    question: 'Q7. Can multiple schools register on DevNixEdu?',
    answer:
      'Yes. DevNixEdu is designed as a multi-school SaaS platform. Each registered school operates through its own account and separate school-specific data environment.',
  },
  {
    question: 'Q8. Is there any setup fee?',
    answer:
      'Any applicable onboarding or setup charges will be communicated before subscription confirmation.',
  },
  {
    question: 'Q9. Can I request a product demonstration before purchasing?',
    answer:
      "Yes. You can request a product demonstration to explore DevNixEdu's features before choosing a subscription.",
  },
  {
    question: 'Q10. Are there any additional charges?',
    answer:
      'Additional services, customization, extra capacity, or other optional services may have separate charges. Applicable charges will be communicated before purchase.',
  },
  {
    question: 'Q11. Can I cancel my subscription?',
    answer:
      'Subscription cancellation will be governed by the published Terms & Conditions and Refund & Cancellation Policy.',
  },
  {
    question: 'Q12. Are taxes included in the displayed prices?',
    answer:
      'Displayed prices should clearly state whether applicable taxes are included or excluded. Final tax treatment will be communicated during checkout.',
  },
  {
    question: 'Q13. Is technical support included in every package?',
    answer:
      'Each package will include the support level specified in its subscription details.',
  },
  {
    question: 'Q14. Can I purchase a package for more than 800 students?',
    answer:
      'Yes. Schools with more than 800 students can contact our sales team for customized pricing.',
  },
  {
    question: 'Q15. Are mobile apps included?',
    answer:
      'The current proposed plans focus on the web-based school management platform. Mobile application availability and pricing will be announced separately if introduced.',
  },
];

export const CONTACT_FAQS: FAQItem[] = [
  {
    question: 'Q1. How can I contact DevNixEdu?',
    answer:
      'You can contact our team through the website contact form or our official general email address.',
  },
  {
    question: 'Q2. How can I request a DevNixEdu demonstration?',
    answer:
      'Fill out the Request a Demo form with your name, school information, contact details, and requirements. Our team will contact you to arrange a demonstration.',
  },
  {
    question: 'Q3. Can I get information about DevNixEdu pricing?',
    answer:
      'Yes. You can visit our Pricing page or submit a sales enquiry to learn about available subscription packages.',
  },
  {
    question: 'Q4. Can I request a customized school management package?',
    answer:
      'Yes. Schools with additional student capacity or specific requirements can contact our sales team to discuss customized subscription options.',
  },
  {
    question: 'Q5. How can existing customers get technical support?',
    answer:
      'Existing customers can contact the technical support team through the designated support email or official support channel.',
  },
  {
    question: 'Q6. Can I contact DevNixEdu for business partnerships?',
    answer: 'Yes. You can submit a partnership enquiry through our contact form.',
  },
  {
    question: 'Q7. What information should I provide when requesting a demo?',
    answer:
      'We recommend providing your name, school name, contact details, student capacity, and the features you would like to explore.',
  },
  {
    question: 'Q8. When will I receive a response?',
    answer:
      'Our team will respond during official business hours. The expected response time depends on the nature of your enquiry and team availability.',
  },
  {
    question: 'Q9. Does DevNixEdu support schools in Pakistan?',
    answer:
      "DevNixEdu is being positioned for educational institutions in Pakistan. Contact our team to discuss your school's requirements and service availability.",
  },
];

export const CONTACT_DESIGNATIONS = [
  'School Owner',
  'Principal',
  'School Administrator',
  'Teacher',
  'Accountant',
  'IT Administrator',
  'Other',
];

export const CONTACT_ENQUIRY_TYPES = [
  'General Enquiry',
  'Request a Demo',
  'Pricing Information',
  'Sales Enquiry',
  'Technical Support',
  'Customized Package',
  'Business Partnership',
  'Other',
];

export const STUDENT_RANGE_OPTIONS = [
  'Up to 150 Students',
  '151–400 Students',
  '401–800 Students',
  '801–1500 Students',
  'Custom (1500+ Students)',
];

export const DEMO_STUDENT_OPTIONS = [
  'Up to 150',
  '151–400',
  '401–800',
  '801–1500',
  'Custom (1500+ Students)',
];

export const DEMO_TEACHER_OPTIONS = [
  'Below 10',
  '10–25',
  '26–50',
  '51–100',
  'More than 100',
];

export const DEMO_TIME_OPTIONS = ['Morning', 'Afternoon', 'Evening'];

export const DEMO_FEATURE_OPTIONS = [
  'Student Management',
  'Teacher Management',
  'Attendance Management',
  'Fee Management',
  'Examination & Results',
  'Classes & Sections',
  'Reports & Dashboard',
  'Multi-School Management',
];
