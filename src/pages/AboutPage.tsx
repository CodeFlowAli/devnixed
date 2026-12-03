import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  Globe,
  GraduationCap,
  KeyRound,
  Layers,
  LayoutDashboard,
  Lightbulb,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { BRAND_ASSETS, USER_ROLES_INFO } from '../data/siteContent';
import { NavigateOptions, PageId } from '../types';
import { DEVNIX_PRO_URL, DevNixProLink, ResilientImage } from '../components/ui/BrandMark';
import { ClientVideoReviews } from '../components/sections/ClientVideoReviews';
import {
  InteractiveIconBadge,
  MotionButton,
  PREMIUM_EASE,
  PremiumCard,
  RevealBlock,
} from '../components/ui/MotionPrimitives';

interface AboutPageProps {
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
}

const ABOUT_OFFERINGS = [
  {
    title: 'Student Management',
    description:
      'Maintain organized student records and manage important student information from a centralized system.',
    primary: GraduationCap,
    alt: Award,
  },
  {
    title: 'Teacher Management',
    description:
      'Manage teacher profiles and keep staff information organized for school administration.',
    primary: Users,
    alt: UserCheck,
  },
  {
    title: 'Attendance Management',
    description: 'Record and monitor student attendance to maintain organized attendance records.',
    primary: CalendarCheck,
    alt: Clock,
  },
  {
    title: 'Fee Management',
    description:
      'Manage fee records, generate receipts, and monitor pending dues to make fee administration easier.',
    primary: CreditCard,
    alt: Receipt,
  },
  {
    title: 'Examination and Results',
    description:
      'Organize examination records, manage marks, and maintain student result information.',
    primary: FileSpreadsheet,
    alt: FileCheck2,
  },
  {
    title: 'Classes, Sections and Subjects',
    description: 'Organize academic structures, including classes, sections, and subjects.',
    primary: BookOpen,
    alt: Layers,
  },
  {
    title: 'Reports and Dashboard',
    description:
      'Access an overview of important school information and review available reports to support administrative decisions.',
    primary: BarChart3,
    alt: TrendingUp,
  },
];

const ROLE_ICON_PAIRS = [
  { primary: ShieldCheck, alt: KeyRound },
  { primary: Building2, alt: SlidersHorizontal },
  { primary: UserCheck, alt: ClipboardCheck },
  { primary: Wallet, alt: Receipt },
];

const APPROACH_PRINCIPLES = [
  {
    num: '01',
    title: 'Simplicity',
    description:
      'We aim to make everyday school management tasks easier through a clear and organized interface.',
    primary: Sparkles,
    alt: CheckCircle2,
  },
  {
    num: '02',
    title: 'Centralization',
    description: 'We bring essential administrative and academic records together in one platform.',
    primary: LayoutDashboard,
    alt: Layers,
  },
  {
    num: '03',
    title: 'Practical Innovation',
    description:
      'We focus on useful technology that addresses real operational needs instead of adding unnecessary complexity.',
    primary: Lightbulb,
    alt: TrendingUp,
  },
];

const WHY_DEVNIXEDU_ABOUT = [
  'Essential school management functions in one platform.',
  'Centralized management of academic and administrative records.',
  'Multi-school SaaS architecture.',
  'Role-based access for different school users.',
  'Organized student, teacher, attendance, fee, and examination records.',
  'A product developed by DevNix Pro.',
];

export const AboutPage: React.FC<AboutPageProps> = ({ onNavigate }) => {
  return (
    <div className="bg-white text-[#12151C] dark:bg-[#0D1016] dark:text-white transition-colors duration-200">
      {/* Adaptive Architectural Page Hero */}
      <section className="bg-hero-surface border-b border-[#E5EAF2] dark:border-white/10 pt-6 pb-8 text-[#12151C] dark:text-white lg:pt-8 lg:pb-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: PREMIUM_EASE }}
              className="lg:col-span-6"
            >
              <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight text-[#12151C] dark:text-white sm:text-5xl">
                Simplifying School Management Through Technology
              </h1>
              <div className="mt-5 space-y-4 text-base leading-relaxed text-[#475569] dark:text-slate-300">
                <p>
                  DevNixEdu is a school management system developed by{' '}
                  <DevNixProLink className="font-semibold text-[#0077F5] hover:text-[#0065D1] dark:hover:text-blue-400 underline-offset-4 hover:underline transition-colors" />{' '}
                  to help educational institutions manage their daily administrative and academic
                  activities through one centralized digital platform.
                </p>
                <p>
                  We aim to make school management more organized, efficient, and accessible by
                  bringing essential school operations together in one system. From student and
                  teacher records to attendance, fee management, examinations, and academic reports,
                  DevNixEdu helps schools manage important information with greater convenience.
                </p>
                <p>
                  Our goal is to simplify routine school administration so that school management
                  teams can spend less time handling manual processes and more time focusing on
                  education.
                </p>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.1, ease: PREMIUM_EASE }}
              className="lg:col-span-6"
            >
              <div className="group overflow-hidden rounded-3xl border border-[#D8E0EC] dark:border-white/15 bg-white dark:bg-[#1A1F2B] shadow-2xl shadow-[#12151C]/10 dark:shadow-black/40">
                <ResilientImage
                  src={BRAND_ASSETS.aboutCollaboration}
                  alt="School administrators and teachers collaborating on DevNixEdu"
                  className="h-[320px] sm:h-[380px] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  fallbackTitle="DevNixEdu — Built by DevNix Pro"
                />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Who We Are, Mission, Vision — Executive Asymmetric Architectural Layout */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#0077F5]">Our Foundation</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
                Purpose, Mission &amp; Long-Term Vision
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
              Practical school management software engineered by{' '}
              <DevNixProLink /> for structured daily administration.
            </p>
          </RevealBlock>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Flagship Navy Identity Card — Who We Are */}
            <PremiumCard
              variant="dark"
              delay={0}
              className="bg-navy-grid flex flex-col justify-between rounded-3xl !bg-[#12151C] p-8 text-white shadow-2xl shadow-[#12151C]/15 sm:p-10 lg:col-span-5"
            >
              <div>
                <div className="flex items-center justify-between gap-4">
                  <InteractiveIconBadge
                    icon={Layers}
                    alternateIcon={Building2}
                    variant="solid"
                    size="md"
                    label="Flip icon for Who We Are"
                  />
                  <span className="font-display text-xs font-bold tracking-widest text-[#0077F5] uppercase">
                    01 · Identity
                  </span>
                </div>

                <h3 className="mt-7 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Who We Are
                </h3>

                <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-slate-300">
                  <p>
                    DevNixEdu is a software product by{' '}
                    <DevNixProLink className="font-semibold text-[#0077F5] hover:text-blue-400 underline-offset-4 hover:underline transition-colors" />
                    , a technology and digital solutions company.
                  </p>
                  <p>
                    We believe technology should solve real problems and make everyday business and
                    institutional operations easier. With this approach, we are developing practical
                    software solutions designed around the needs of their users.
                  </p>
                  <p>
                    DevNixEdu represents our commitment to bringing useful technology into the
                    education sector through a structured, accessible, and centralized school
                    management platform.
                  </p>
                </div>
              </div>

              <div className="mt-8 border-t border-white/10 pt-5 flex items-center justify-between text-xs text-slate-400">
                <span className="font-semibold text-white">
                  Developed by{' '}
                  <DevNixProLink className="text-white hover:text-[#0077F5] underline-offset-4 hover:underline transition-colors" />
                </span>
                <span className="text-[#0077F5] font-semibold">Education Technology</span>
              </div>
            </PremiumCard>

            {/* Right Column: Stacked Executive Mission & Vision Split Cards */}
            <div className="flex flex-col gap-6 lg:col-span-7">
              {/* 02 · Our Mission */}
              <PremiumCard
                variant="light"
                delay={0.08}
                className="flex-1 rounded-3xl p-8 sm:p-9"
              >
                <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                  <div className="flex shrink-0 items-center justify-between sm:flex-col sm:items-start sm:gap-4">
                    <InteractiveIconBadge
                      icon={Target}
                      alternateIcon={CheckCircle2}
                      variant="light"
                      size="lg"
                      label="Flip icon for Our Mission"
                    />
                    <span className="font-display text-3xl font-bold tracking-tight text-slate-200 dark:text-white/15 tabular-nums transition-colors group-hover:text-[#0077F5]/40">
                      02
                    </span>
                  </div>

                  <div className="flex-1 sm:border-l sm:border-[#E5EAF2] dark:sm:border-white/10 sm:pl-7">
                    <p className="text-xs font-bold tracking-wider text-[#0077F5] uppercase">
                      Core Purpose
                    </p>
                    <h3 className="mt-1.5 font-display text-2xl font-bold text-[#12151C] dark:text-white">
                      Our Mission
                    </h3>
                    <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                      <p>
                        Our mission is to simplify school administration through reliable and
                        practical software solutions.
                      </p>
                      <p>
                        We aim to help educational institutions organize their records, manage
                        academic activities, monitor daily operations, and improve administrative
                        workflows through technology.
                      </p>
                    </div>
                  </div>
                </div>
              </PremiumCard>

              {/* 03 · Our Vision */}
              <PremiumCard
                variant="light"
                delay={0.16}
                className="flex-1 rounded-3xl p-8 sm:p-9"
              >
                <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                  <div className="flex shrink-0 items-center justify-between sm:flex-col sm:items-start sm:gap-4">
                    <InteractiveIconBadge
                      icon={Compass}
                      alternateIcon={Globe}
                      variant="navy"
                      size="lg"
                      label="Flip icon for Our Vision"
                    />
                    <span className="font-display text-3xl font-bold tracking-tight text-slate-200 dark:text-white/15 tabular-nums transition-colors group-hover:text-[#0077F5]/40">
                      03
                    </span>
                  </div>

                  <div className="flex-1 sm:border-l sm:border-[#E5EAF2] dark:sm:border-white/10 sm:pl-7">
                    <p className="text-xs font-bold tracking-wider text-[#0077F5] uppercase">
                      Future Direction
                    </p>
                    <h3 className="mt-1.5 font-display text-2xl font-bold text-[#12151C] dark:text-white">
                      Our Vision
                    </h3>
                    <div className="mt-4 space-y-3 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                      <p>
                        Our vision is to contribute to a more digitally organized education sector
                        by making school management technology accessible and useful for educational
                        institutions.
                      </p>
                      <p>
                        We want to build solutions that can grow with schools and support their
                        evolving management needs.
                      </p>
                    </div>
                  </div>
                </div>
              </PremiumCard>
            </div>
          </div>
        </div>
      </section>

      {/* What DevNixEdu Offers */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-white dark:bg-[#0D1016] py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-[#0077F5]">What We Provide</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
              What DevNixEdu Offers
            </h2>
            <p className="mt-2.5 text-base text-[#475569] dark:text-slate-300">
              DevNixEdu brings essential school management activities together in one platform.
            </p>
          </RevealBlock>
          <div className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {ABOUT_OFFERINGS.map((item, idx) => (
              <PremiumCard
                key={item.title}
                variant="light"
                delay={(idx % 3) * 0.06}
                className="p-7"
              >
                <InteractiveIconBadge
                  icon={item.primary}
                  alternateIcon={item.alt}
                  variant="light"
                  size="sm"
                  label={`Flip icon for ${item.title}`}
                />
                <h3 className="mt-4 font-display text-lg font-bold text-[#12151C] dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                  {item.description}
                </p>
              </PremiumCard>
            ))}
          </div>
        </div>
      </section>

      {/* Multi-School Platform & Roles */}
      <section className="bg-hero-surface border-b border-[#E5EAF2] dark:border-white/10 py-12 text-[#12151C] dark:text-white lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            <RevealBlock className="lg:col-span-5">
              <p className="text-sm font-semibold text-[#0077F5]">Multi-School Architecture</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white">
                A Centralized Platform for Multiple Schools
              </h2>
              <div className="mt-5 space-y-4 text-base leading-relaxed text-[#475569] dark:text-slate-300">
                <p>DevNixEdu is designed around a multi-school SaaS architecture.</p>
                <p>
                  This means multiple schools can use the same centralized platform while accessing
                  their own individual school accounts and information.
                </p>
                <p>
                  Each school operates within its assigned environment, with access controlled
                  according to its account and user permissions. This approach helps provide a
                  structured way to manage multiple institutions through one software platform.
                </p>
              </div>
            </RevealBlock>

            <div className="lg:col-span-7">
              <RevealBlock>
                <h3 className="font-display text-2xl font-bold text-[#12151C] dark:text-white">
                  Designed for Different School Roles
                </h3>
                <p className="mt-2.5 text-[15px] text-[#475569] dark:text-slate-300">
                  Different users have different responsibilities. DevNixEdu supports role-based
                  access for its core user types:
                </p>
              </RevealBlock>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {USER_ROLES_INFO.map((roleItem, idx) => {
                  const pair = ROLE_ICON_PAIRS[idx % ROLE_ICON_PAIRS.length];
                  return (
                    <PremiumCard
                      key={roleItem.role}
                      variant="light"
                      delay={idx * 0.06}
                      className="p-6"
                    >
                      <InteractiveIconBadge
                        icon={pair.primary}
                        alternateIcon={pair.alt}
                        variant="light"
                        size="sm"
                        label={`Flip icon for ${roleItem.role}`}
                      />
                      <h4 className="mt-4 font-display text-lg font-bold text-[#12151C] dark:text-white">
                        {roleItem.role}
                      </h4>
                      <p className="mt-2 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                        {roleItem.aboutDesc}
                      </p>
                    </PremiumCard>
                  );
                })}
              </div>
              <p className="mt-5 text-sm text-[#64748B] dark:text-slate-400">
                Access to information and activities is managed according to assigned permissions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Our Approach & Why DevNixEdu */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-white dark:bg-[#0D1016] py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-[#0077F5]">Our Principles</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
              Our Approach
            </h2>
            <p className="mt-2.5 text-base text-[#475569] dark:text-slate-300">
              We focus on building software that is practical, organized, and easy to understand.
              Our approach is based on three principles:
            </p>
          </RevealBlock>
          <div className="mt-9 grid grid-cols-1 gap-5 md:grid-cols-3">
            {APPROACH_PRINCIPLES.map((p, idx) => (
              <PremiumCard key={p.title} variant="light" delay={idx * 0.08} className="p-8">
                <div className="flex items-center justify-between">
                  <InteractiveIconBadge
                    icon={p.primary}
                    alternateIcon={p.alt}
                    variant="solid"
                    size="md"
                    label={`Flip icon for ${p.title}`}
                  />
                  <span className="font-display text-sm font-bold text-slate-400 dark:text-slate-500 tabular-nums group-hover:text-[#0077F5] transition-colors">
                    {p.num}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-xl font-bold text-[#12151C] dark:text-white">
                  {p.title}
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                  {p.description}
                </p>
              </PremiumCard>
            ))}
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 border-t border-[#E5EAF2] dark:border-white/10 pt-10 lg:grid-cols-12">
            <RevealBlock className="lg:col-span-6">
              <h2 className="font-display text-2xl font-bold text-[#12151C] dark:text-white sm:text-3xl">
                Why DevNixEdu?
              </h2>
              <ul className="mt-6 space-y-3.5">
                {WHY_DEVNIXEDU_ABOUT.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-3 text-[15px] text-[#334155] dark:text-slate-300"
                  >
                    <Check className="mt-1 h-4.5 w-4.5 shrink-0 text-[#0077F5]" />
                    <span>
                      {point === 'A product developed by DevNix Pro.' ? (
                        <>
                          A product developed by <DevNixProLink />.
                        </>
                      ) : (
                        point
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </RevealBlock>

            <PremiumCard variant="subtle" delay={0.08} className="p-8 sm:p-10 lg:col-span-6">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm font-semibold text-[#0077F5]">Parent Company</p>
                <InteractiveIconBadge
                  icon={Building2}
                  alternateIcon={Globe}
                  variant="navy"
                  size="sm"
                  label="Flip icon for DevNix Pro"
                />
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#12151C] dark:text-white sm:text-3xl">
                Built by{' '}
                <DevNixProLink className="text-[#12151C] dark:text-white hover:text-[#0077F5] underline-offset-4 hover:underline transition-colors" />
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                DevNixEdu is part of the technology solutions developed by <DevNixProLink />. Our
                focus is on creating digital products that help organizations improve how they
                manage their everyday operations. Through DevNixEdu, we are bringing that focus to
                school administration and academic management.
              </p>
              <p className="mt-4 text-[15px] font-semibold text-[#12151C] dark:text-white">
                Learn more about our company and technology services at <DevNixProLink />.
              </p>
              <motion.a
                href={DEVNIX_PRO_URL}
                target="_blank"
                rel="noopener noreferrer"
                whileHover={{ y: -1.5 }}
                whileTap={{ scale: 0.975 }}
                className="btn-sheen relative mt-6 inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#12151C] dark:bg-white px-5 py-3 text-sm font-semibold text-white dark:text-[#12151C] shadow-md shadow-[#12151C]/15 hover:bg-[#1E2330] dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Visit DevNixPro.com</span>
                <ArrowRight className="h-4 w-4" />
              </motion.a>
            </PremiumCard>
          </div>
        </div>
      </section>

      {/* Client Video Reviews */}
      <ClientVideoReviews variant="subtle" />

      {/* Final CTA */}
      <section className="bg-white dark:bg-[#0D1016] py-12 lg:py-14">
        <RevealBlock className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
            Let&apos;s Make School Management More Organized
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#475569] dark:text-slate-300">
            Give your institution a more structured way to manage its daily academic and
            administrative activities. Explore DevNixEdu and discover how a centralized school
            management system can support your institution.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <MotionButton
              type="button"
              variant="primary"
              onClick={() => onNavigate('features')}
              className="px-7 py-3.5 text-[15px]"
            >
              Explore DevNixEdu
              <ArrowRight className="h-4.5 w-4.5" />
            </MotionButton>
            <a
              href="https://devnixpro.com/team"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8E0EC] dark:border-white/15 bg-white dark:bg-white/5 px-7 py-3.5 text-[15px] font-semibold text-[#12151C] dark:text-white hover:border-[#0077F5] hover:text-[#0077F5] transition-colors"
            >
              Contact Our Team
            </a>
          </div>
        </RevealBlock>
      </section>
    </div>
  );
};
