import { LegalPolicyId } from '../types';
import { CONTACT_DETAILS } from './siteContent';

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalPolicyDocument {
  id: LegalPolicyId;
  title: string;
  shortTitle: string;
  subtitle: string;
  effectiveDate: string;
  lastUpdated: string;
  summary: string;
  sections: LegalSection[];
}

export const LEGAL_POLICIES: LegalPolicyDocument[] = [
  {
    id: 'privacy-policy',
    title: 'Privacy Policy',
    shortTitle: 'Privacy Policy',
    subtitle: 'Combined Privacy Policy for DevNix Pro & DevNixEdu School Management Platform',
    effectiveDate: 'January 1, 2026',
    lastUpdated: 'November 2026',
    summary:
      'Explains how DevNix Pro and its flagship SaaS platform DevNixEdu collect, store, isolate, protect, and process institutional, administrative, staff, parent, and student data.',
    sections: [
      {
        heading: '1. Scope & Joint Entity Responsibility',
        paragraphs: [
          `This Privacy Policy applies to all websites, school administration portals, software services, demonstrations, and customer communications operated jointly by ${CONTACT_DETAILS.company} (${CONTACT_DETAILS.companyUrl}) and ${CONTACT_DETAILS.product} (${CONTACT_DETAILS.website}).`,
          'DevNix Pro acts as the parent software engineering organization and technology provider, while DevNixEdu operates as our multi-school Software-as-a-Service (SaaS) platform. When an educational institution subscribes to DevNixEdu, the school acts as the Data Controller for its student, parent, and staff records, and DevNix Pro / DevNixEdu acts as the authorized Data Processor.',
        ],
      },
      {
        heading: '2. Information We Collect',
        paragraphs: [
          'We collect only the information necessary to deliver reliable school administration software, subscription billing, onboarding, and technical support:',
        ],
        bullets: [
          'Institutional Account Information: School name, campus address, registration number, official logo, principal name, academic session details, and subscription plan records.',
          'User & Role Profile Data: Names, designations, official email addresses, phone numbers, and role-based access credentials for School Admins, Accountants, Teachers, Receptionists, Staff, Parents, and Students.',
          'Academic & Operational Records: Student admission details, attendance registers, examination schedules, subject marks, report cards, timetables, fee challans, payment receipts, and financial ledgers uploaded by authorized school personnel.',
          'Website & Demo Enquiries: Contact form details, demo booking requests, and communication history sent via email, phone, SMS, or WhatsApp.',
        ],
      },
      {
        heading: '3. How We Use Collected Information',
        paragraphs: [
          'DevNix Pro and DevNixEdu never sell, rent, or trade institutional or student data to third-party advertisers. Information is used strictly to:',
        ],
        bullets: [
          'Operate, maintain, and improve multi-school ERP modules and role-based dashboards.',
          'Generate school-branded documents including report cards, fee receipts, ID cards, salary slips, and financial statements.',
          'Provide technical onboarding, subscription renewal notifications, and responsive customer support.',
          'Maintain platform security, audit logs, role-access boundaries, and service availability.',
        ],
      },
      {
        heading: '4. Multi-School Isolation & Access Confidentiality',
        paragraphs: [
          'Each registered institution on DevNixEdu operates inside a logically isolated school workspace. School Admins can manage only their own school personnel and lower-tier roles, while Teachers, Accountants, Receptionists, Parents, Students, and Staff are restricted strictly to their assigned permissions and personal records.',
        ],
      },
      {
        heading: '5. Data Retention & Institutional Rights',
        paragraphs: [
          'Schools retain full ownership of their academic and financial records at all times. Authorized School Administrators may request data exports, corrections, or permanent account deletion upon subscription termination by emailing support@devnixedu.com.',
        ],
      },
      {
        heading: '6. Privacy Contact Details',
        paragraphs: [
          `For any privacy question, data export request, or security disclosure involving DevNix Pro or DevNixEdu, please contact our Privacy & Compliance Desk at ${CONTACT_DETAILS.generalEmail}, call/WhatsApp ${CONTACT_DETAILS.phoneDisplay}, or write to ${CONTACT_DETAILS.address}, ${CONTACT_DETAILS.city}, ${CONTACT_DETAILS.country}.`,
        ],
      },
    ],
  },
  {
    id: 'terms-conditions',
    title: 'Terms & Conditions',
    shortTitle: 'Terms & Conditions',
    subtitle: 'Master Service Agreement for DevNix Pro & DevNixEdu Subscriptions',
    effectiveDate: 'January 1, 2026',
    lastUpdated: 'November 2026',
    summary:
      'Governs platform licensing, multi-school SaaS subscriptions, PKR monthly & annual billing, account capacity limits, intellectual property, and service obligations.',
    sections: [
      {
        heading: '1. Acceptance of Terms',
        paragraphs: [
          `By accessing the DevNixEdu website, requesting a demo, or subscribing to the DevNixEdu School Management System developed by ${CONTACT_DETAILS.company}, your educational institution agrees to be bound by these Terms & Conditions.`,
        ],
      },
      {
        heading: '2. Subscription Tiers & Capacity Limits',
        paragraphs: [
          'DevNixEdu is licensed on a subscription basis according to active student and teacher capacity:',
        ],
        bullets: [
          'Basic Plan: Up to 150 active students and 15 teacher accounts (PKR 1,999/month or PKR 21,589/year with 10% annual savings).',
          'Standard Plan: Up to 400 active students and 40 teacher accounts (PKR 3,499/month or PKR 37,789/year with 10% annual savings).',
          'Premium Plan: Up to 800 active students and 80 teacher accounts (PKR 5,999/month or PKR 64,789/year with 10% annual savings).',
          'Custom / Enterprise Plan: Tailored capacity for 1,500+ students, multi-campus networks, and custom pricing terms agreed directly with DevNix Pro sales.',
        ],
      },
      {
        heading: '3. Billing, Renewals & Upgrades',
        paragraphs: [
          'Monthly subscriptions renew every 30 days and Annual subscriptions are billed in advance for 12 months with the published 10% discount. Schools may upgrade their package at any time as enrollment grows; Super Admin capacity upgrades take effect immediately upon confirmation.',
          'Applicable taxes, custom migration fees, or bespoke campus onboarding charges—if any—are always communicated transparently in writing prior to invoicing.',
        ],
      },
      {
        heading: '4. Intellectual Property Rights',
        paragraphs: [
          'All software architecture, source code, UI/UX interfaces, branding, logos, and documentation of DevNixEdu remain the exclusive intellectual property of DevNix Pro. Subscribing schools receive a non-exclusive, non-transferable right to use the platform during an active subscription term. Schools retain 100% ownership of all student, academic, and financial data entered into their workspace.',
        ],
      },
      {
        heading: '5. Account Responsibility & Role Governance',
        paragraphs: [
          'Each School Admin is responsible for safeguarding login credentials, assigning appropriate role permissions to Accountants, Teachers, Receptionists, and Staff, and ensuring accurate institutional records.',
        ],
      },
      {
        heading: '6. Governing Law & Support',
        paragraphs: [
          `These Terms are governed by the applicable commercial and electronic transaction laws of Pakistan. Official enquiries may be addressed to DevNix Pro (${CONTACT_DETAILS.address}, ${CONTACT_DETAILS.city}, ${CONTACT_DETAILS.country}) or ${CONTACT_DETAILS.generalEmail}.`,
        ],
      },
    ],
  },
  {
    id: 'refund-policy',
    title: 'Refund & Cancellation Policy',
    shortTitle: 'Refund Policy',
    subtitle: 'Transparent Billing, Plan Cancellation & Refund Guidelines for DevNix Pro & DevNixEdu',
    effectiveDate: 'January 1, 2026',
    lastUpdated: 'November 2026',
    summary:
      'Outlines how schools can cancel monthly or annual DevNixEdu subscriptions, request eligible refunds, export institutional data, and handle custom enterprise orders.',
    sections: [
      {
        heading: '1. Pre-Purchase Demo & Evaluation',
        paragraphs: [
          'DevNix Pro and DevNixEdu strongly encourage every institution to experience a guided product demonstration and review all modules before purchasing a subscription so that your team can confirm complete suitability for your school workflows.',
        ],
      },
      {
        heading: '2. Monthly Subscription Cancellation',
        paragraphs: [
          'Monthly plans may be cancelled at any time before the next renewal date by contacting support@devnixedu.com or messaging our support desk on WhatsApp at 0320-0662211. Your school portal remains accessible until the end of the current paid billing cycle without further charges.',
        ],
      },
      {
        heading: '3. Annual Subscription Refund Eligibility',
        paragraphs: [
          'For newly activated Annual subscriptions, institutions may submit a formal refund request within 7 calendar days of initial payment if core platform features fail to function as demonstrated and cannot be resolved by DevNix Pro technical support.',
        ],
        bullets: [
          'Approved refunds are processed back to the original bank account or payment channel within 7–14 business days.',
          'Duplicate or accidental billing errors are refunded 100% upon verification.',
          'One-time custom setup, data migration, on-site staff training, or custom software engineering deliverables billed by DevNix Pro are non-refundable once work has commenced.',
        ],
      },
      {
        heading: '4. Data Export Upon Cancellation',
        paragraphs: [
          'Before any school account is deactivated, authorized School Administrators are given a 30-day grace window to download student lists, fee records, exam sheets, and financial statements in CSV/PDF formats.',
        ],
      },
    ],
  },
  {
    id: 'cookie-policy',
    title: 'Cookie Policy',
    shortTitle: 'Cookie Policy',
    subtitle: 'How DevNix Pro & DevNixEdu Use Browser Cookies & Local Storage',
    effectiveDate: 'January 1, 2026',
    lastUpdated: 'November 2026',
    summary:
      'Details the essential cookies and browser storage mechanisms used to remember theme preferences, preserve portal sessions, and ensure smooth performance.',
    sections: [
      {
        heading: '1. What Are Cookies & Local Storage?',
        paragraphs: [
          'Cookies and browser local storage are small files stored on your device by your web browser to preserve user preferences, maintain secure dashboard sessions, and improve website responsiveness.',
        ],
      },
      {
        heading: '2. Categories of Storage We Use',
        paragraphs: [
          'DevNixEdu and DevNix Pro keep browser storage minimal, transparent, and privacy-respecting:',
        ],
        bullets: [
          'Strictly Necessary Session Storage: Required to keep authenticated Super Admins, School Admins, Teachers, Accountants, Parents, and Students signed into their respective dashboards.',
          'Interface Preference Storage: Remembers your Light/Dark theme selection and active workspace filters for a faster daily workflow.',
          'Performance & Diagnostics: Helps our engineering team measure page loading speeds and fix browser compatibility issues without tracking personal browsing history across unrelated websites.',
        ],
      },
      {
        heading: '3. Managing Browser Preferences',
        paragraphs: [
          'You may clear or disable cookies at any time through your browser settings. Please note that disabling essential storage may sign you out of the DevNixEdu portal or reset saved UI preferences.',
        ],
      },
    ],
  },
  {
    id: 'data-protection',
    title: 'Data Protection Policy',
    shortTitle: 'Data Protection',
    subtitle: 'Institutional Data Security, Role Isolation & Safeguards by DevNix Pro & DevNixEdu',
    effectiveDate: 'January 1, 2026',
    lastUpdated: 'November 2026',
    summary:
      'Explains our technical and organizational security architecture including strict downward role hierarchy, multi-tenant school boundaries, audit trails, and backups.',
    sections: [
      {
        heading: '1. Multi-School Tenant Isolation',
        paragraphs: [
          'DevNixEdu is engineered by DevNix Pro with strict tenant separation so that student profiles, fee transactions, attendance logs, and exam marks belonging to one school are never accessible to another institution.',
        ],
      },
      {
        heading: '2. Strict Role-Based Access Hierarchy',
        paragraphs: [
          'Our security architecture enforces clear downward-only privilege boundaries across every portal role:',
        ],
        bullets: [
          'Super Admin: Manages platform-wide subscriptions, school onboarding, content publishing, and system-level governance.',
          'School Admin / Owner: Full operational control strictly inside their own assigned school, including staff permission matrices and downward role inspection.',
          'Accountant, Teacher, Receptionist, Staff, Parent & Student: Strictly scoped access to their own authorized modules and personal records—never able to view higher-privilege panels or unauthorized financial data.',
        ],
      },
      {
        heading: '3. Activity Auditing & Account Safeguards',
        paragraphs: [
          'Key administrative operations—including fee collection, student admissions, staff account creation, password resets, and subscription updates—are recorded in timestamped Activity & Login Logs for school owner oversight and accountability.',
        ],
      },
      {
        heading: '4. Incident Response & Security Reporting',
        paragraphs: [
          `If a school administrator suspects unauthorized account access or discovers a security concern, contact our security team immediately at ${CONTACT_DETAILS.generalEmail} or ${CONTACT_DETAILS.phoneDisplay} so accounts can be paused and credentials rotated promptly.`,
        ],
      },
    ],
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable Use Policy',
    shortTitle: 'Acceptable Use',
    subtitle: 'Permitted Institutional Conduct & Fair Platform Usage for DevNix Pro & DevNixEdu',
    effectiveDate: 'January 1, 2026',
    lastUpdated: 'November 2026',
    summary:
      'Defines responsible use of DevNixEdu school accounts, communication tools, parent notifications, and security compliance standards.',
    sections: [
      {
        heading: '1. Legitimate Educational Administration',
        paragraphs: [
          'DevNixEdu is provided exclusively for lawful educational administration, student & faculty record management, academic assessment, fee accounting, and official school-parent communication.',
        ],
      },
      {
        heading: '2. Prohibited Activities',
        paragraphs: [
          'Users and subscribing institutions must not engage in any of the following prohibited actions on DevNixEdu or DevNix Pro infrastructure:',
        ],
        bullets: [
          'Attempting to bypass role-based permissions, access another school’s tenant workspace, or reverse-engineer platform security controls.',
          'Sharing Super Admin or School Admin credentials with unauthorized external parties.',
          'Uploading malicious scripts, fraudulent financial records, or unlawful content into notices, documents, or student profiles.',
          'Using platform communication tools to distribute unsolicited spam or content unrelated to school operations.',
        ],
      },
      {
        heading: '3. Enforcement & Suspension',
        paragraphs: [
          'DevNix Pro reserves the right to temporarily suspend accounts that violate this Acceptable Use Policy in order to protect the integrity and availability of the platform for all partner schools. Schools will be notified via official email and given an opportunity to remediate accidental misuse.',
        ],
      },
    ],
  },
];

export function getLegalPolicyById(id: LegalPolicyId): LegalPolicyDocument {
  return LEGAL_POLICIES.find((p) => p.id === id) || LEGAL_POLICIES[0];
}
