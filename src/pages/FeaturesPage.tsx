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
  CreditCard,
  Database,
  FileCheck2,
  FileSpreadsheet,
  FolderKanban,
  Globe,
  GraduationCap,
  KeyRound,
  Layers,
  LayoutDashboard,
  Lock,
  LucideIcon,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { CORE_FEATURES, FEATURES_FAQS, USER_ROLES_INFO } from '../data/siteContent';
import { NavigateOptions, PageId } from '../types';
import { DEVNIX_PRO_URL } from '../components/ui/BrandMark';
import { Accordion } from '../components/ui/Accordion';
import {
  InteractiveIconBadge,
  MotionButton,
  PREMIUM_EASE,
  PremiumCard,
  RevealBlock,
} from '../components/ui/MotionPrimitives';

interface FeaturesPageProps {
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
  onOpenDemo: () => void;
  onOpenPortal: () => void;
}

const FEATURES_PAGE_ORDERED_IDS = [
  'student-management',
  'teacher-management',
  'attendance-management',
  'fee-management',
  'examination-results',
  'classes-sections',
  'admin-dashboard',
  'reports-analytics',
];

const ICON_PAIR_BY_ID: Record<string, { primary: LucideIcon; alt: LucideIcon }> = {
  'student-management': { primary: GraduationCap, alt: Award },
  'teacher-management': { primary: Users, alt: UserCheck },
  'attendance-management': { primary: CalendarCheck, alt: Clock },
  'fee-management': { primary: CreditCard, alt: Receipt },
  'examination-results': { primary: FileSpreadsheet, alt: FileCheck2 },
  'classes-sections': { primary: BookOpen, alt: Layers },
  'admin-dashboard': { primary: LayoutDashboard, alt: SlidersHorizontal },
  'reports-analytics': { primary: BarChart3, alt: TrendingUp },
};

const ROLE_ICON_PAIRS = [
  { primary: ShieldCheck, alt: KeyRound },
  { primary: Building2, alt: SlidersHorizontal },
  { primary: UserCheck, alt: ClipboardCheck },
  { primary: Wallet, alt: Receipt },
];

const MULTI_SCHOOL_BENEFITS = [
  'Centralized software platform.',
  'Individual school accounts.',
  'School-specific access permissions.',
  'Organized school information.',
  'A platform designed to support multiple institutions.',
];

const WHY_CHOOSE_FEATURES = [
  {
    title: 'Organized School Administration',
    description: 'Keep essential school records and administrative activities in one platform.',
    primary: FolderKanban,
    alt: CheckCircle2,
  },
  {
    title: 'Centralized Information',
    description:
      'Manage important student, teacher, attendance, fee, and examination information through a common system.',
    primary: Database,
    alt: Layers,
  },
  {
    title: 'Role-Based Access',
    description:
      'Provide different user roles with access relevant to their responsibilities.',
    primary: ShieldCheck,
    alt: KeyRound,
  },
  {
    title: 'Simplified Daily Operations',
    description:
      'Reduce dependence on scattered records and make routine management more organized.',
    primary: Sparkles,
    alt: SlidersHorizontal,
  },
  {
    title: 'Multi-School Platform',
    description:
      'Support multiple schools through a centralized SaaS architecture with individual school accounts.',
    primary: Building2,
    alt: Globe,
  },
];

export const FeaturesPage: React.FC<FeaturesPageProps> = ({
  onNavigate,
  onOpenDemo,
  onOpenPortal,
}) => {
  const orderedFeatures = FEATURES_PAGE_ORDERED_IDS.map(
    (id) => CORE_FEATURES.find((f) => f.id === id)!
  );

  const scrollToModule = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="bg-white text-[#12151C] dark:bg-[#0D1016] dark:text-white transition-colors duration-200">
      {/* Adaptive Architectural Hero */}
      <section className="bg-hero-surface border-b border-[#E5EAF2] dark:border-white/10 pt-6 pb-8 text-[#12151C] dark:text-white lg:pt-8 lg:pb-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: PREMIUM_EASE }}
            className="max-w-3xl"
          >
            <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight text-[#12151C] dark:text-white sm:text-5xl">
              Everything Your School Needs to Manage Daily Operations
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#475569] dark:text-slate-300">
              DevNixEdu is a school management system designed to simplify academic and
              administrative activities through one centralized platform. Manage student records,
              teacher information, attendance, fees, examinations, and academic reports in an
              organized digital environment. With dedicated access for different school roles,
              DevNixEdu helps institutions manage their everyday operations more efficiently.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <MotionButton
                type="button"
                variant="primary"
                onClick={onOpenPortal}
                className="px-7 py-3.5 text-[15px]"
              >
                Sign In to Portal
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
          </motion.div>

          {/* Quick Module Jump Bar */}
          <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#E5EAF2] dark:border-white/10 pt-5">
            {orderedFeatures.map((feat) => (
              <motion.button
                key={feat.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => scrollToModule(feat.id)}
                className="rounded-xl border border-[#D8E0EC] dark:border-white/15 bg-white dark:bg-white/[0.04] px-4 py-2 text-sm font-medium text-[#334155] dark:text-slate-200 hover:border-[#0077F5] hover:bg-[#0077F5] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {feat.title}
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* Core Features Grid */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-[#0077F5]">Complete Module Suite</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
              Core Features of DevNixEdu
            </h2>
          </RevealBlock>

          <div className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {orderedFeatures.map((feature, idx) => {
              const pair = ICON_PAIR_BY_ID[feature.id];
              return (
                <PremiumCard
                  key={feature.id}
                  id={feature.id}
                  variant="light"
                  delay={(idx % 4) * 0.06}
                  className="scroll-mt-24 flex flex-col justify-between p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <InteractiveIconBadge
                        icon={pair.primary}
                        alternateIcon={pair.alt}
                        variant="light"
                        size="sm"
                        label={`Flip icon for ${feature.featurePageTitle}`}
                      />
                      <span className="font-display text-xs font-bold tracking-wider text-slate-400 dark:text-slate-500 tabular-nums transition-colors group-hover:text-[#0077F5]">
                        0{idx + 1}
                      </span>
                    </div>

                    <h3 className="mt-4 font-display text-[17px] font-bold leading-snug text-[#12151C] dark:text-white">
                      {feature.featurePageTitle}
                    </h3>

                    <div className="mt-2.5 space-y-2 text-[13.5px] leading-relaxed text-[#475569] dark:text-slate-300">
                      {feature.featurePageDesc.map((p) => (
                        <p key={p}>{p}</p>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 border-t border-slate-100 dark:border-white/10 pt-4">
                    <p className="text-xs font-bold tracking-wide text-[#12151C] dark:text-white uppercase">
                      Key capabilities
                    </p>
                    <ul className="mt-2.5 space-y-1.5">
                      {feature.capabilities.map((cap) => (
                        <li
                          key={cap}
                          className="flex items-start gap-2 text-[13px] leading-snug text-[#334155] dark:text-slate-300"
                        >
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0077F5]" />
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </PremiumCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* Designed for Different School Users */}
      <section
        id="user-roles-section"
        className="scroll-mt-20 border-b border-[#E5EAF2] dark:border-white/10 bg-white dark:bg-[#0D1016] py-12 lg:py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="max-w-2xl">
            <p className="text-sm font-semibold text-[#0077F5]">Role-Based Access</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
              Designed for Different School Users
            </h2>
            <p className="mt-2.5 text-base text-[#475569] dark:text-slate-300">
              DevNixEdu provides role-based access to help different users perform their relevant
              responsibilities.
            </p>
          </RevealBlock>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {USER_ROLES_INFO.map((item, idx) => {
              const pair = ROLE_ICON_PAIRS[idx % ROLE_ICON_PAIRS.length];
              return (
                <PremiumCard
                  key={item.role}
                  variant="light"
                  delay={idx * 0.07}
                  className="flex flex-col justify-between p-7"
                >
                  <div>
                    <InteractiveIconBadge
                      icon={pair.primary}
                      alternateIcon={pair.alt}
                      variant="navy"
                      size="md"
                      label={`Flip icon for ${item.role}`}
                    />
                    <h3 className="mt-5 font-display text-xl font-bold text-[#12151C] dark:text-white">
                      {item.role}
                    </h3>
                    <p className="mt-3 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                      {item.featuresDesc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenPortal}
                    className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0077F5] hover:text-[#0065D1] dark:hover:text-blue-400 cursor-pointer"
                  >
                    Sign In as {item.displayTitle || item.role}
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                </PremiumCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* Multi-School SaaS Architecture */}
      <section
        id="multi-school-architecture"
        className="scroll-mt-20 bg-hero-surface border-b border-[#E5EAF2] dark:border-white/10 py-12 text-[#12151C] dark:text-white lg:py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <RevealBlock className="lg:col-span-7">
              <p className="text-sm font-semibold text-[#0077F5]">Multi-School SaaS Architecture</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
                One Platform. Separate School Accounts.
              </h2>
              <div className="mt-5 space-y-4 text-base leading-relaxed text-[#475569] dark:text-slate-300">
                <p>
                  DevNixEdu is designed as a multi-school SaaS platform that allows multiple
                  educational institutions to use one centralized software system.
                </p>
                <p>
                  Each school operates through its own account and accesses its own school
                  information according to assigned permissions. This architecture provides a
                  structured way to manage multiple schools without mixing their operational
                  records.
                </p>
              </div>
            </RevealBlock>
            <PremiumCard variant="light" delay={0.1} className="p-8 lg:col-span-5">
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-display text-lg font-bold text-[#12151C] dark:text-white">
                  Key benefits:
                </h3>
                <InteractiveIconBadge
                  icon={Lock}
                  alternateIcon={ShieldCheck}
                  variant="light"
                  size="sm"
                  label="Flip multi-school architecture icon"
                />
              </div>
              <ul className="mt-5 space-y-3.5">
                {MULTI_SCHOOL_BENEFITS.map((benefit) => (
                  <li
                    key={benefit}
                    className="flex items-start gap-3 text-[15px] text-[#334155] dark:text-slate-200"
                  >
                    <Check className="mt-1 h-4.5 w-4.5 shrink-0 text-[#0077F5]" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </PremiumCard>
          </div>
        </div>
      </section>

      {/* Why Choose DevNixEdu? */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-white dark:bg-[#0D1016] py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
              Why Choose DevNixEdu?
            </h2>
          </RevealBlock>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_CHOOSE_FEATURES.map((item, idx) => (
              <PremiumCard
                key={item.title}
                variant="subtle"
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

      {/* CTA Banner */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] py-12 lg:py-14">
        <RevealBlock className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
            Manage Your School with DevNixEdu
          </h2>
          <p className="mx-auto mt-3.5 max-w-2xl text-base leading-relaxed text-[#475569] dark:text-slate-300">
            Bring your essential school management activities together with a centralized digital
            solution. Whether you want to organize student records, manage attendance, track fee
            dues, or maintain examination information, DevNixEdu provides essential tools to support
            your school&apos;s daily operations.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
            <MotionButton
              type="button"
              variant="primary"
              onClick={onOpenDemo}
              className="px-7 py-3.5 text-[15px]"
            >
              Request a Demo
              <ArrowRight className="h-4.5 w-4.5" />
            </MotionButton>
            <motion.a
              href={DEVNIX_PRO_URL}
              target="_blank"
              rel="noopener noreferrer"
              whileHover={{ y: -1.5 }}
              whileTap={{ scale: 0.975 }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] dark:border-white/20 bg-white dark:bg-white/5 px-7 py-3.5 text-[15px] font-semibold text-[#12151C] dark:text-white hover:border-[#0077F5] hover:text-[#0077F5] dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            >
              Visit DevNix Pro
            </motion.a>
          </div>
        </RevealBlock>
      </section>

      {/* Features FAQ */}
      <section className="bg-white dark:bg-[#0D1016] py-12 lg:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="mb-8 text-center">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
              Frequently Asked Questions
            </h2>
          </RevealBlock>
          <Accordion items={FEATURES_FAQS} defaultOpenIndex={0} />
        </div>
      </section>
    </div>
  );
};
