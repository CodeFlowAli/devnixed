import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarCheck,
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
  Play,
  Receipt,
  Rocket,
  Server,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import {
  BRAND_ASSETS,
  CORE_FEATURES,
  HERO_HIGHLIGHTS,
  HOW_IT_WORKS_STEPS,
  MULTI_SCHOOL_PILLARS,
  USER_ROLES_INFO,
  WHY_CHOOSE_HOME,
} from '../data/siteContent';
import { NavigateOptions, PageId } from '../types';
import { ResilientImage } from '../components/ui/BrandMark';
import { ClientVideoReviews } from '../components/sections/ClientVideoReviews';
import {
  InteractiveIconBadge,
  MotionButton,
  PREMIUM_EASE,
  PremiumCard,
  RevealBlock,
} from '../components/ui/MotionPrimitives';

interface HomePageProps {
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
  onOpenDemo: () => void;
  onOpenVideo: () => void;
  onOpenPortal: () => void;
}

const FEATURE_ICON_PAIRS = [
  { primary: GraduationCap, alt: Award },
  { primary: Users, alt: UserCheck },
  { primary: CalendarCheck, alt: Clock },
  { primary: CreditCard, alt: Receipt },
  { primary: FileSpreadsheet, alt: FileCheck2 },
  { primary: BookOpen, alt: Layers },
  { primary: BarChart3, alt: TrendingUp },
  { primary: LayoutDashboard, alt: SlidersHorizontal },
];

const HERO_HIGHLIGHT_ICONS = [
  { primary: GraduationCap, alt: CheckCircle2 },
  { primary: Building2, alt: Globe },
  { primary: LayoutDashboard, alt: SlidersHorizontal },
  { primary: ShieldCheck, alt: KeyRound },
];

const MULTI_SCHOOL_ICONS = [
  { primary: Building2, alt: Layers },
  { primary: Lock, alt: ShieldCheck },
  { primary: Server, alt: Database },
  { primary: UserCog, alt: KeyRound },
  { primary: TrendingUp, alt: Globe },
];

const ROLE_ICON_PAIRS = [
  { primary: ShieldCheck, alt: KeyRound },
  { primary: Building2, alt: SlidersHorizontal },
  { primary: UserCheck, alt: ClipboardCheck },
  { primary: Wallet, alt: Receipt },
];

const HOW_IT_WORKS_ICONS = [
  { primary: Building2, alt: CheckCircle2 },
  { primary: Settings, alt: SlidersHorizontal },
  { primary: Rocket, alt: TrendingUp },
];

const WHY_CHOOSE_ICONS = [
  { primary: Layers, alt: CheckCircle2 },
  { primary: LayoutDashboard, alt: SlidersHorizontal },
  { primary: Users, alt: UserCheck },
  { primary: CreditCard, alt: Receipt },
  { primary: FileSpreadsheet, alt: Award },
  { primary: Building2, alt: Globe },
  { primary: ShieldCheck, alt: Lock },
  { primary: FolderKanban, alt: Sparkles },
];

export const HomePage: React.FC<HomePageProps> = ({
  onNavigate,
  onOpenDemo,
  onOpenVideo,
  onOpenPortal,
}) => {
  const [previewTab, setPreviewTab] = useState<'overview' | 'fees' | 'attendance'>('overview');

  return (
    <div className="bg-white text-[#12151C] dark:bg-[#0D1016] dark:text-white transition-colors duration-200">
      {/* SECTION 02 – HERO SECTION */}
      <section className="bg-hero-surface relative overflow-hidden border-b border-[#E5EAF2] dark:border-white/10 text-[#12151C] dark:text-white">
        <div className="mx-auto max-w-7xl px-4 pt-6 pb-8 sm:px-6 lg:px-8 lg:pt-8 lg:pb-10">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left Copy Column */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: PREMIUM_EASE }}
              className="lg:col-span-6"
            >
              <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-[#12151C] dark:text-white sm:text-5xl lg:text-[54px]">
                Manage Your School Smarter with{' '}
                <span className="text-[#0077F5]">DevNixEdu</span>
              </h1>
              <p className="mt-5 text-lg font-medium leading-relaxed text-[#1E293B] dark:text-white/90 sm:text-xl">
                A Complete School Management System to Simplify Your Daily School Operations.
              </p>
              <p className="mt-3.5 text-base leading-relaxed text-[#475569] dark:text-slate-300">
                Manage students, teachers, attendance, fee collection, examinations, and academic
                records through one centralized platform. DevNixEdu brings essential school
                management tools together, helping educational institutions reduce paperwork,
                organize information, and manage everyday activities more efficiently.
              </p>

              {/* Hero Actions */}
              <div className="mt-7 flex flex-wrap items-center gap-4">
                <MotionButton
                  type="button"
                  variant="primary"
                  onClick={onOpenDemo}
                  className="px-7 py-4 text-[15px]"
                >
                  Request a Free Demo
                  <ArrowRight className="h-4.5 w-4.5" />
                </MotionButton>
                <MotionButton
                  type="button"
                  variant="outline"
                  onClick={onOpenVideo}
                  className="px-6 py-4 text-[15px]"
                >
                  <Play className="h-4.5 w-4.5 text-[#0077F5] fill-current" />
                  Watch video
                </MotionButton>
              </div>
            </motion.div>

            {/* Right Visual Product Showcase Card */}
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.12, ease: PREMIUM_EASE }}
              className="lg:col-span-6"
            >
              <div className="group overflow-hidden rounded-3xl border border-[#D8E0EC] dark:border-white/15 bg-white dark:bg-[#1A1F2B] shadow-2xl shadow-[#12151C]/10 dark:shadow-black/40 transition-colors duration-300 hover:border-[#0077F5]/50">
                {/* Campus Editorial Banner */}
                <div className="relative h-56 sm:h-64 w-full overflow-hidden">
                  <ResilientImage
                    src={BRAND_ASSETS.heroCampus}
                    alt="Modern school campus powered by DevNixEdu"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    fallbackTitle="DevNixEdu Smart School Management"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#12151C]/90 via-[#12151C]/35 to-transparent" />
                  <div className="absolute bottom-4 left-6 right-6 flex items-end justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#60A5FA]">
                        Centralized Cloud Workspace
                      </p>
                      <p className="font-display text-lg font-bold text-white">
                        DevNixEdu School ERP
                      </p>
                    </div>
                    <MotionButton
                      type="button"
                      variant="primary"
                      onClick={onOpenPortal}
                      className="rounded-lg px-3.5 py-2 text-xs"
                    >
                      Sign In to Portal
                    </MotionButton>
                  </div>
                </div>

                {/* Production Architecture Highlights inside Hero Card */}
                <div className="grid grid-cols-3 divide-x divide-[#E5EAF2] dark:divide-white/10 border-t border-[#E5EAF2] dark:border-white/10 bg-[#F8FAFD] dark:bg-[#151923]">
                  <div className="p-4 sm:p-5">
                    <p className="text-xs text-[#64748B] dark:text-slate-400">Security</p>
                    <p className="mt-1 font-display text-lg font-bold text-[#12151C] dark:text-white sm:text-xl">
                      Verified
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">Email code login</p>
                  </div>
                  <div className="p-4 sm:p-5">
                    <p className="text-xs text-[#64748B] dark:text-slate-400">Architecture</p>
                    <p className="mt-1 font-display text-lg font-bold text-[#0077F5] sm:text-xl">
                      Isolated
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">Per-school DB</p>
                  </div>
                  <div className="p-4 sm:p-5">
                    <p className="text-xs text-[#64748B] dark:text-slate-400">Access</p>
                    <p className="mt-1 font-display text-lg font-bold text-[#12151C] dark:text-white sm:text-xl">
                      Role-Based
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">Direct logins</p>
                  </div>
                </div>

                {/* Quick Module Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5EAF2] dark:border-white/10 px-6 py-4 text-xs text-[#475569] dark:text-slate-300">
                  <span>Students · Teachers · Attendance · Fees · Exams</span>
                  <span className="font-semibold text-[#0077F5]">Multi-School SaaS</span>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Supporting Highlights Bar */}
          <div className="mt-8 grid grid-cols-1 gap-4 border-t border-[#E5EAF2] dark:border-white/10 pt-6 sm:grid-cols-2 lg:grid-cols-4">
            {HERO_HIGHLIGHTS.map((highlight, idx) => {
              const pair = HERO_HIGHLIGHT_ICONS[idx % HERO_HIGHLIGHT_ICONS.length];
              return (
                <PremiumCard
                  key={highlight}
                  variant="light"
                  delay={idx * 0.06}
                  className="flex items-center gap-3.5 px-5 py-4"
                >
                  <InteractiveIconBadge
                    icon={pair.primary}
                    alternateIcon={pair.alt}
                    variant="light"
                    size="sm"
                    label={`Flip icon for ${highlight}`}
                  />
                  <span className="text-[15px] font-semibold text-[#12151C] dark:text-white">
                    {highlight}
                  </span>
                </PremiumCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 03 – INTRODUCTION / OVERVIEW */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-white dark:bg-[#0D1016] py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <RevealBlock className="lg:col-span-6">
              <p className="text-sm font-semibold text-[#0077F5]">Platform Overview</p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl lg:text-[42px] leading-[1.15]">
                Everything Your School Needs in One Platform
              </h2>
              <div className="mt-6 space-y-4 text-base leading-relaxed text-[#475569] dark:text-slate-300">
                <p>
                  Running a school involves managing students, teachers, attendance, fees,
                  examinations, and countless administrative responsibilities. DevNixEdu simplifies
                  these operations through an easy-to-use school management software solution.
                </p>
                <p>
                  From student admissions to examination results, schools can organize their
                  essential records and daily activities through one centralized digital platform.
                </p>
                <p>
                  Whether you manage a growing school or multiple educational institutions,
                  DevNixEdu provides a structured way to manage school operations.
                </p>
              </div>
              <div className="mt-8">
                <MotionButton
                  type="button"
                  variant="navy"
                  onClick={() => onNavigate('features')}
                  className="px-6 py-3.5 text-[15px]"
                >
                  Discover DevNixEdu
                  <ArrowRight className="h-4.5 w-4.5" />
                </MotionButton>
              </div>
            </RevealBlock>

            <RevealBlock delay={0.1} className="lg:col-span-6">
              <div className="group overflow-hidden rounded-3xl border border-[#E2E8F2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#1A1F2B] shadow-xl shadow-[#12151C]/5 dark:shadow-black/30 transition-shadow duration-300 hover:shadow-2xl hover:shadow-[#12151C]/10">
                <ResilientImage
                  src={BRAND_ASSETS.aboutCollaboration}
                  alt="School administrators organizing records with DevNixEdu"
                  className="h-[340px] sm:h-[400px] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  fallbackTitle="Centralized School Management"
                />
              </div>
            </RevealBlock>
          </div>
        </div>
      </section>

      {/* SECTION 04 – CORE FEATURES */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-semibold text-[#0077F5]">Core Modules</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl lg:text-[40px]">
              Powerful Features for Smarter School Management
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#475569] dark:text-slate-300">
              Everything you need to organize your school&apos;s essential academic and
              administrative activities.
            </p>
          </RevealBlock>

          <div className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_FEATURES.map((feature, index) => {
              const pair = FEATURE_ICON_PAIRS[index % FEATURE_ICON_PAIRS.length];
              const isDemoAction = feature.id === 'admin-dashboard';
              return (
                <PremiumCard
                  key={feature.id}
                  variant="light"
                  delay={(index % 4) * 0.06}
                  className="flex flex-col justify-between p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <InteractiveIconBadge
                        icon={pair.primary}
                        alternateIcon={pair.alt}
                        variant="light"
                        size="sm"
                        label={`Flip icon for ${feature.title}`}
                      />
                      <span className="font-display text-xs font-bold tracking-wider text-slate-400 dark:text-slate-500 tabular-nums transition-colors group-hover:text-[#0077F5]">
                        {feature.number}
                      </span>
                    </div>

                    <h3 className="mt-4 font-display text-[17px] font-bold leading-snug text-[#12151C] dark:text-white">
                      {feature.title}
                    </h3>
                    <div className="mt-2.5 space-y-2 text-[13.5px] leading-relaxed text-[#475569] dark:text-slate-300">
                      {feature.shortDesc.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 border-t border-slate-100 dark:border-white/10 pt-4">
                    <button
                      type="button"
                      onClick={() =>
                        isDemoAction
                          ? onOpenDemo()
                          : onNavigate('features', { featureId: feature.id })
                      }
                      className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0077F5] hover:text-[#0065D1] dark:hover:text-blue-400 transition-colors cursor-pointer"
                    >
                      <span>{feature.ctaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </button>
                  </div>
                </PremiumCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 05 – MULTI-SCHOOL SAAS PLATFORM */}
      <section className="bg-hero-surface border-b border-[#E5EAF2] dark:border-white/10 py-12 text-[#12151C] dark:text-white lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left Explanation + Visual Architecture Card */}
            <RevealBlock className="lg:col-span-5">
              <p className="text-sm font-semibold text-[#0077F5]">Multi-School SaaS Platform</p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
                One Platform. Multiple Schools. Independent Management.
              </h2>
              <p className="mt-5 text-base leading-relaxed text-[#475569] dark:text-slate-300">
                DevNixEdu is designed as a multi-school SaaS management platform that allows
                multiple educational institutions to use the same software while maintaining
                independent school accounts and private records.
              </p>
              <p className="mt-3 text-base leading-relaxed text-[#475569] dark:text-slate-300">
                Every registered school gets its own management environment, allowing administrators
                to manage their institution without accessing another school&apos;s information.
              </p>

              {/* Interactive Tenant Isolation Architecture Card */}
              <div className="mt-8 rounded-2xl border border-[#D8E0EC] dark:border-white/10 bg-white dark:bg-[#191E2A] p-6 shadow-xl shadow-[#12151C]/5 dark:shadow-black/25">
                <div className="rounded-xl bg-[#0077F5] px-4 py-3 text-center shadow-lg shadow-[#0077F5]/25">
                  <p className="font-display text-sm font-bold text-white">
                    DevNixEdu Central SaaS Platform
                  </p>
                  <p className="text-xs text-blue-100">Cloud-Isolated Multi-Tenant Infrastructure</p>
                </div>
                <div className="my-3 flex justify-center">
                  <div className="h-5 w-px bg-[#D8E0EC] dark:bg-white/25" />
                </div>
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  {['School Account 01', 'School Account 02', 'School Account 03'].map((sch) => (
                    <motion.div
                      key={sch}
                      whileHover={{ y: -3, borderColor: 'rgba(0,119,245,0.6)' }}
                      transition={{ duration: 0.2, ease: PREMIUM_EASE }}
                      className="group rounded-xl border border-[#E5EAF2] dark:border-white/10 bg-[#F8FAFD] dark:bg-[#12151C] px-2.5 py-3 flex flex-col items-center"
                    >
                      <InteractiveIconBadge
                        icon={Lock}
                        alternateIcon={ShieldCheck}
                        variant="light"
                        size="sm"
                        className="h-8 w-8 rounded-lg"
                        label={`Flip security icon for ${sch}`}
                      />
                      <p className="mt-2 text-xs font-semibold text-[#12151C] dark:text-white">{sch}</p>
                      <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-slate-400">Private Data</p>
                    </motion.div>
                  ))}
                </div>
              </div>

              <div className="mt-8">
                <MotionButton
                  type="button"
                  variant="primary"
                  onClick={() =>
                    onNavigate('features', { featureId: 'multi-school-architecture' })
                  }
                  className="px-6 py-3.5 text-[15px]"
                >
                  Learn About Multi-School Management
                  <ArrowRight className="h-4.5 w-4.5" />
                </MotionButton>
              </div>
            </RevealBlock>

            {/* Right 5 Capabilities */}
            <div className="space-y-4 lg:col-span-7">
              {MULTI_SCHOOL_PILLARS.map((pillar, idx) => {
                const pair = MULTI_SCHOOL_ICONS[idx % MULTI_SCHOOL_ICONS.length];
                return (
                  <PremiumCard
                    key={pillar.title}
                    variant="light"
                    delay={idx * 0.06}
                    className="p-6"
                  >
                    <div className="flex items-start gap-4">
                      <InteractiveIconBadge
                        icon={pair.primary}
                        alternateIcon={pair.alt}
                        variant="light"
                        size="md"
                        label={`Flip icon for ${pillar.title}`}
                      />
                      <div>
                        <h3 className="font-display text-lg font-bold text-[#12151C] dark:text-white">
                          {pillar.title}
                        </h3>
                        <p className="mt-1.5 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                          {pillar.description}
                        </p>
                      </div>
                    </div>
                  </PremiumCard>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 06 – USER ROLES & ACCESS */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-white dark:bg-[#0D1016] py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#0077F5]">User Roles &amp; Access</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
                Designed for Everyone Involved in School Management
              </h2>
              <p className="mt-2.5 text-base leading-relaxed text-[#475569] dark:text-slate-300">
                DevNixEdu provides role-based access so that every user can access the tools and
                information relevant to their responsibilities.
              </p>
            </div>
            <MotionButton
              type="button"
              variant="outline"
              onClick={() => onNavigate('features', { featureId: 'user-roles-section' })}
              className="px-5 py-3 text-sm"
            >
              Explore User Management
              <ArrowRight className="h-4 w-4" />
            </MotionButton>
          </RevealBlock>

          <div className="mt-9 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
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
                      label={`Flip icon for ${item.displayTitle || item.role}`}
                    />
                    <h3 className="mt-5 font-display text-xl font-bold text-[#12151C] dark:text-white">
                      {item.displayTitle || item.role}
                    </h3>
                    <p className="mt-3 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                      {item.homeDesc}
                    </p>
                  </div>
                  <div className="mt-6 border-t border-slate-100 dark:border-white/10 pt-4">
                    <button
                      type="button"
                      onClick={onOpenPortal}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0077F5] hover:text-[#0065D1] dark:hover:text-blue-400 cursor-pointer"
                    >
                      Sign In to {item.displayTitle || item.role} Portal
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </button>
                  </div>
                </PremiumCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 07 – HOW IT WORKS (Connected 3-Step Visual Journey) */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold text-[#0077F5]">How It Works</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
              Get Started with DevNixEdu in Three Simple Steps
            </h2>
            <p className="mt-2.5 text-base leading-relaxed text-[#475569] dark:text-slate-300">
              Managing your school&apos;s operations can be easier with a structured digital system.
            </p>
          </RevealBlock>

          <div className="relative mt-9 grid grid-cols-1 gap-6 md:grid-cols-3">
            {/* Desktop connecting line */}
            <div
              className="pointer-events-none absolute top-11 left-[16%] right-[16%] hidden h-0.5 bg-[#D8E0EC] dark:bg-white/15 md:block"
              aria-hidden="true"
            />
            {HOW_IT_WORKS_STEPS.map((item, idx) => {
              const pair = HOW_IT_WORKS_ICONS[idx % HOW_IT_WORKS_ICONS.length];
              return (
                <PremiumCard
                  key={item.step}
                  variant="light"
                  delay={idx * 0.09}
                  className="p-8 text-center"
                >
                  <div className="flex items-center justify-center">
                    <InteractiveIconBadge
                      icon={pair.primary}
                      alternateIcon={pair.alt}
                      variant="solid"
                      size="lg"
                      label={`Flip icon for ${item.step}`}
                    />
                  </div>
                  <p className="mt-5 text-xs font-semibold tracking-wide text-[#0077F5] uppercase">
                    {item.step} · 0{idx + 1}
                  </p>
                  <h3 className="mt-2 font-display text-xl font-bold text-[#12151C] dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                    {item.description}
                  </p>
                </PremiumCard>
              );
            })}
          </div>

          <div className="mt-9 text-center">
            <MotionButton
              type="button"
              variant="primary"
              onClick={onOpenDemo}
              className="px-7 py-3.5 text-[15px]"
            >
              Request Your Product Demo
              <ArrowRight className="h-4.5 w-4.5" />
            </MotionButton>
          </div>
        </div>
      </section>

      {/* SECTION 08 – WHY CHOOSE DEVNIXEDU? */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-white dark:bg-[#0D1016] py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-semibold text-[#0077F5]">Why Choose DevNixEdu?</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
              A Smarter Way to Manage Your School
            </h2>
            <p className="mt-2.5 text-base leading-relaxed text-[#475569] dark:text-slate-300">
              DevNixEdu brings essential school management activities together in one organized
              platform.
            </p>
          </RevealBlock>

          <div className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_CHOOSE_HOME.map((item, idx) => {
              const pair = WHY_CHOOSE_ICONS[idx % WHY_CHOOSE_ICONS.length];
              return (
                <PremiumCard
                  key={item.title}
                  variant="subtle"
                  delay={(idx % 4) * 0.06}
                  className="p-6"
                >
                  <InteractiveIconBadge
                    icon={pair.primary}
                    alternateIcon={pair.alt}
                    variant="light"
                    size="sm"
                    label={`Flip icon for ${item.title}`}
                  />
                  <h3 className="mt-4 font-display text-lg font-bold text-[#12151C] dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                    {item.description}
                  </p>
                </PremiumCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 09 – DASHBOARD PREVIEW */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#0077F5]">Dashboard Preview</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
                Your School Information. All in One Dashboard.
              </h2>
              <p className="mt-2.5 text-base leading-relaxed text-[#475569] dark:text-slate-300">
                Get a centralized view of your school&apos;s essential operations with the DevNixEdu
                administrative dashboard. Monitor student information, teacher records, attendance
                summaries, fee collections, pending dues, and examination activities from one
                organized interface.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <MotionButton
                type="button"
                variant="navy"
                onClick={onOpenPortal}
                className="px-5 py-3 text-sm"
              >
                Sign In to Your Portal
                <ArrowRight className="h-4 w-4" />
              </MotionButton>
              <MotionButton
                type="button"
                variant="primary"
                onClick={onOpenDemo}
                className="px-5 py-3 text-sm"
              >
                Request a Live Demo
              </MotionButton>
            </div>
          </RevealBlock>

          {/* Elevated Browser-Style Workspace Architecture Frame */}
          <RevealBlock delay={0.1}>
            <div className="mt-9 overflow-hidden rounded-3xl border border-[#D8E0EC] dark:border-white/10 bg-white dark:bg-[#1A1F2B] shadow-2xl shadow-[#12151C]/10 dark:shadow-black/40">
              {/* Dark Top Frame */}
              <div className="flex flex-wrap items-center justify-between gap-4 bg-[#12151C] px-6 py-4 text-white">
                <div className="flex items-center gap-3">
                  <span className="font-display text-base font-bold text-white">
                    DevNix<span className="text-[#0077F5]">Edu</span>
                  </span>
                  <span className="text-white/25">/</span>
                  <span className="text-sm text-slate-300">
                    School Administration Workspace
                  </span>
                </div>
                <div className="flex items-center gap-1 rounded-xl bg-white/10 p-1">
                  {(
                    [
                      { id: 'overview', label: 'Operations' },
                      { id: 'fees', label: 'Fee & Accounts' },
                      { id: 'attendance', label: 'Attendance & Exams' },
                    ] as const
                  ).map((tab) => {
                    const active = previewTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPreviewTab(tab.id)}
                        className={`relative rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          active ? 'text-white' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="home-preview-tab"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-lg bg-[#0077F5]"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Workspace Capability Matrix */}
              <div className="grid grid-cols-1 gap-6 p-6 sm:p-8 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={previewTab}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.24, ease: PREMIUM_EASE }}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-lg font-bold text-[#12151C] dark:text-white">
                          {previewTab === 'overview'
                            ? 'Real-Time School Command Center'
                            : previewTab === 'fees'
                            ? 'Complete Fee Challan, Receipt & Expense Ledger'
                            : 'Daily Class Attendance & Automated Grading'}
                        </h3>
                        <span className="rounded-lg bg-[#0077F5]/10 px-2.5 py-1 text-xs font-semibold text-[#0077F5]">
                          Live Cloud Sync
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-[#475569] dark:text-slate-300">
                        {previewTab === 'overview'
                          ? 'Every record created by your staff is saved immediately to your dedicated cloud database with strict per-school isolation, instant search, and printable ID cards.'
                          : previewTab === 'fees'
                          ? 'Define class-wise monthly tuition structures, apply scholarships or late fines, print branded fee receipts, and track campus income and expenses.'
                          : 'Teachers sign in directly with their assigned Gmail and password to mark class attendance, view daily periods, enter subject marks, and print official result cards.'}
                      </p>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-2">
                        {(previewTab === 'overview'
                          ? [
                              {
                                title: 'Student Admissions & Profiles',
                                desc: 'Digital admission forms, guardian contacts, passport photos, and CR80 PVC ID cards.',
                              },
                              {
                                title: 'Direct Teacher Logins',
                                desc: 'Provision teachers with Gmail & password for immediate access to assigned classes.',
                              },
                              {
                                title: 'Classes, Sections & Timetables',
                                desc: 'Organize grades, subject lists, rooms, and daily period schedules in one view.',
                              },
                              {
                                title: '6-Digit Email Verification',
                                desc: 'Verified sign-up, quick verification-code login, and secure password recovery.',
                              },
                            ]
                          : previewTab === 'fees'
                          ? [
                              {
                                title: 'Automated Fee Vouchers',
                                desc: 'Generate monthly challans with discounts, late fines, and partial payment tracking.',
                              },
                              {
                                title: 'Printable Fee Receipts',
                                desc: 'Issue branded receipts with unique receipt numbers and payment mode logs.',
                              },
                              {
                                title: 'Income & Expense Treasury',
                                desc: 'Track operational expenses, salaries, utilities, and real-time net cashflow.',
                              },
                              {
                                title: 'Defaulter Alerts',
                                desc: 'Instantly filter pending and partial tuition accounts by class and section.',
                              },
                            ]
                          : [
                              {
                                title: 'One-Click Daily Roll Call',
                                desc: 'Mark Present, Absent, or Late per student with automatic monthly percentages.',
                              },
                              {
                                title: 'Exam Schedules & Marks Entry',
                                desc: 'Schedule term assessments and record subject-wise obtained scores effortlessly.',
                              },
                              {
                                title: 'Official Result Cards',
                                desc: 'Print branded student transcripts with calculated grades and totals.',
                              },
                              {
                                title: 'Exams & Announcements',
                                desc: 'Publish exam dates and school circulars directly to class portals.',
                              },
                            ]
                        ).map((card) => (
                          <div
                            key={card.title}
                            className="rounded-2xl border border-[#E5EAF2] dark:border-white/10 bg-[#F8FAFD] dark:bg-[#12151C] p-4"
                          >
                            <p className="text-sm font-bold text-[#12151C] dark:text-white">
                              {card.title}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                              {card.desc}
                            </p>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="border-t border-[#E5EAF2] dark:border-white/10 pt-6 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#12151C] dark:text-white">
                      Included in Every School Account
                    </h3>
                    <div className="mt-4 space-y-3">
                      {[
                        'Dedicated school database scope with strict tenant isolation',
                        'Email verification codes for registration & password resets',
                        'Direct Teacher & Staff account creation from School Admin',
                        'Printable PVC Student/Teacher ID Cards & Fee Receipts',
                        'Live cloud persistence — zero local browser storage dependency',
                      ].map((line) => (
                        <div key={line} className="flex items-start gap-2.5">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0077F5]" />
                          <p className="text-sm text-[#334155] dark:text-slate-300">{line}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="mt-6 rounded-2xl border border-[#D8E0EC] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#12151C] p-4">
                    <p className="text-xs font-semibold text-[#12151C] dark:text-white">
                      Already registered your school?
                    </p>
                    <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                      Sign in with your school email &amp; password or request a 6-digit verification code.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenPortal}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#0077F5] hover:underline cursor-pointer"
                    >
                      Go to Secure Sign In
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </RevealBlock>
        </div>
      </section>

      {/* CLIENT VIDEO REVIEWS */}
      <ClientVideoReviews variant="light" onOpenDemo={onOpenDemo} />

      {/* FINAL CALL TO ACTION */}
      <section className="bg-[#F6F8FC] dark:bg-[#151923] py-12 lg:py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <PremiumCard variant="light" className="rounded-3xl p-8 text-center sm:p-10">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
              Ready to Simplify Your School Management?
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#475569] dark:text-slate-300">
              Bring your school&apos;s essential operations together with DevNixEdu. Manage
              students, teachers, attendance, fees, and examinations through one organized school
              management platform. Start building a smarter and more efficient school management
              experience.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <MotionButton
                type="button"
                variant="primary"
                onClick={onOpenDemo}
                className="px-7 py-4 text-[15px]"
              >
                Request a Free Demo
                <ArrowRight className="h-4.5 w-4.5" />
              </MotionButton>
              <a
                href="https://devnixpro.com/team"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8E0EC] dark:border-white/15 bg-white dark:bg-white/5 px-7 py-4 text-[15px] font-semibold text-[#12151C] dark:text-white hover:border-[#0077F5] hover:text-[#0077F5] transition-colors"
              >
                Contact Our Team
              </a>
            </div>
          </PremiumCard>
        </div>
      </section>
    </div>
  );
};
