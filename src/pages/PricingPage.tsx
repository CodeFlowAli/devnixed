import React, { useMemo, useState } from 'react';
import { ArrowRight, Calculator, Check, CheckCircle2, Sparkles } from 'lucide-react';
import { Accordion } from '../components/ui/Accordion';
import { RevealBlock as Reveal } from '../components/ui/MotionPrimitives';
import {
  ADDITIONAL_SERVICES,
  CALCULATOR_STUDENT_OPTIONS,
  CALCULATOR_TEACHER_OPTIONS,
  FEATURE_COMPARISON_ROWS,
  PRICING_FAQS,
  PRICING_PLANS,
} from '../data/siteContent';
import { DemoPrefill, NavigateOptions, PageId } from '../types';

interface PricingPageProps {
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
  onOpenDemo: (prefill?: DemoPrefill) => void;
}

export const PricingPage: React.FC<PricingPageProps> = ({ onNavigate, onOpenDemo }) => {
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');
  const [selectedStudentTier, setSelectedStudentTier] = useState<number>(400);
  const [customStudents, setCustomStudents] = useState<number>(1500);
  const [selectedTeachers, setSelectedTeachers] = useState<number>(20);

  const recommended = useMemo(() => {
    const count = selectedStudentTier === -1 ? customStudents : selectedStudentTier;
    if (count <= 150) {
      return {
        plan: PRICING_PLANS[0],
        estimatedMonthly: PRICING_PLANS[0].monthlyPrice,
        estimatedAnnual: PRICING_PLANS[0].annualPrice,
      };
    }
    if (count <= 400) {
      return {
        plan: PRICING_PLANS[1],
        estimatedMonthly: PRICING_PLANS[1].monthlyPrice,
        estimatedAnnual: PRICING_PLANS[1].annualPrice,
      };
    }
    if (count <= 800) {
      return {
        plan: PRICING_PLANS[2],
        estimatedMonthly: PRICING_PLANS[2].monthlyPrice,
        estimatedAnnual: PRICING_PLANS[2].annualPrice,
      };
    }
    return {
      plan: PRICING_PLANS[3],
      estimatedMonthly: null,
      estimatedAnnual: null,
    };
  }, [selectedStudentTier, customStudents]);

  return (
    <div className="bg-white dark:bg-[#0D1016] text-[#12151C] dark:text-white">
      {/* Hero */}
      <section className="relative border-b border-[#E8EDF5] dark:border-slate-800/80 bg-[#F7F9FD] dark:bg-[#111520] py-16 sm:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-lg border border-[#D4E2FF] dark:border-blue-500/30 bg-[#EEF4FF] dark:bg-blue-950/40 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#246BFD]">
              <Sparkles className="h-3.5 w-3.5" />
              Transparent School Pricing
            </span>
            <h1 className="mt-5 font-display text-4xl sm:text-5xl font-bold tracking-tight">
              Simple, Scalable Plans for Every Campus Size
            </h1>
            <p className="mt-4 max-w-2xl mx-auto text-base sm:text-lg text-[#555B6E] dark:text-slate-300">
              Start with a dedicated school workspace and upgrade seamlessly as student enrollment
              grows. Save 10% with annual billing.
            </p>

            {/* Billing Toggle */}
            <div className="mt-8 inline-flex items-center rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-white dark:bg-[#141923] p-1">
              <button
                type="button"
                onClick={() => setBilling('monthly')}
                className={`rounded-lg px-5 py-2 text-sm font-semibold transition-all ${
                  billing === 'monthly'
                    ? 'bg-[#246BFD] text-white'
                    : 'text-[#555B6E] dark:text-slate-300'
                }`}
              >
                Monthly Billing
              </button>
              <button
                type="button"
                onClick={() => setBilling('annual')}
                className={`rounded-lg px-5 py-2 text-sm font-semibold transition-all ${
                  billing === 'annual'
                    ? 'bg-[#246BFD] text-white'
                    : 'text-[#555B6E] dark:text-slate-300'
                }`}
              >
                Annual Billing (Save 10%)
              </button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Plans Grid */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {PRICING_PLANS.map((plan) => {
              const isPopular = Boolean(plan.badge);
              const priceValue =
                billing === 'monthly' ? plan.monthlyPrice : plan.annualPrice;

              return (
                <div
                  key={plan.id}
                  className={`relative flex flex-col rounded-2xl border p-6 transition-all ${
                    isPopular
                      ? 'border-[#246BFD] bg-[#F8FAFF] dark:bg-[#141D30] shadow-lg shadow-blue-500/10'
                      : 'border-[#E2E8F2] dark:border-slate-800 bg-white dark:bg-[#141923]'
                  }`}
                >
                  {plan.badge && (
                    <span className="self-start mb-3 rounded-md bg-[#246BFD] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                      {plan.badge}
                    </span>
                  )}
                  <h2 className="font-display text-lg font-bold tracking-tight">{plan.name}</h2>
                  <p className="text-xs font-medium text-[#555B6E] dark:text-slate-400">
                    {plan.audience}
                  </p>

                  <div className="mt-5 pb-5 border-b border-[#E6ECF5] dark:border-slate-800">
                    {priceValue !== null ? (
                      <>
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-display text-3xl font-extrabold tabular-nums">
                            PKR {priceValue.toLocaleString('en-PK')}
                          </span>
                          <span className="text-xs font-medium text-[#555B6E] dark:text-slate-400">
                            /{billing === 'monthly' ? 'mo' : 'year'}
                          </span>
                        </div>
                        {billing === 'annual' && plan.annualSavings && (
                          <p className="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            Save PKR {plan.annualSavings.toLocaleString('en-PK')} / year
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="font-display text-3xl font-extrabold">Custom Quote</div>
                    )}
                    <p className="mt-2 text-xs font-semibold text-[#246BFD]">
                      {plan.studentLimitLabel}
                    </p>
                  </div>

                  <p className="mt-4 text-xs leading-relaxed text-[#555B6E] dark:text-slate-300">
                    {plan.description}
                  </p>

                  <div className="mt-5 flex-1">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#12151C] dark:text-slate-200 mb-3">
                      {plan.includedHeader}
                    </div>
                    <ul className="space-y-2 text-xs text-[#475569] dark:text-slate-300">
                      {plan.includedItems.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <Check className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#246BFD]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 space-y-2.5 pt-4 border-t border-[#E6ECF5] dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() =>
                        plan.id === 'Custom'
                          ? onOpenDemo({
                              planName: plan.name,
                              studentsCount: '1500+ Students',
                              source: 'Pricing Custom Plan',
                            })
                          : onNavigate('login', { authMode: 'register' })
                      }
                      className={`w-full inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                        isPopular
                          ? 'bg-[#246BFD] text-white hover:bg-[#1A58DA]'
                          : 'bg-[#12151C] dark:bg-white text-white dark:text-[#12151C] hover:opacity-90'
                      }`}
                    >
                      {plan.primaryCta}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenDemo({
                          planName: plan.name,
                          studentsCount: plan.studentLimitLabel,
                          source: 'Pricing Plan Card',
                        })
                      }
                      className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 px-4 py-2 text-xs font-semibold text-[#475569] dark:text-slate-300 hover:border-[#246BFD] hover:text-[#246BFD] transition-colors"
                    >
                      {plan.secondaryCta}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Plan Calculator */}
      <section className="py-16 bg-[#F7F9FD] dark:bg-[#111520] border-y border-[#E8EDF5] dark:border-slate-800/80">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-[#DCE3EF] dark:border-slate-800 bg-white dark:bg-[#141923] p-6 sm:p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF4FF] dark:bg-blue-950/60 text-[#246BFD]">
                <Calculator className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold">Campus Capacity Estimator</h2>
                <p className="text-sm text-[#555B6E] dark:text-slate-400">
                  Estimate the best subscription tier based on your student enrollment and faculty
                  count.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1.5">
                    Student Strength
                  </label>
                  <select
                    value={selectedStudentTier}
                    onChange={(e) => setSelectedStudentTier(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] px-3.5 py-2.5 text-sm"
                  >
                    {CALCULATOR_STUDENT_OPTIONS.map((opt) => (
                      <option key={opt.label} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedStudentTier === -1 && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1.5">
                      Exact Number of Students
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={customStudents}
                      onChange={(e) => setCustomStudents(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1.5">
                    Teaching Faculty Size
                  </label>
                  <select
                    value={selectedTeachers}
                    onChange={(e) => setSelectedTeachers(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] px-3.5 py-2.5 text-sm"
                  >
                    {CALCULATOR_TEACHER_OPTIONS.map((opt) => (
                      <option key={opt.label} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-[#D4E2FF] dark:border-blue-500/30 bg-[#F4F8FF] dark:bg-[#0F172A] p-6 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#246BFD]">
                    Recommended Plan
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-bold">{recommended.plan.name}</h3>
                  <p className="mt-1 text-xs text-[#555B6E] dark:text-slate-300">
                    Configured for{' '}
                    {selectedStudentTier === -1 ? customStudents : selectedStudentTier} students and{' '}
                    {selectedTeachers} teachers.
                  </p>
                  <div className="mt-4">
                    {recommended.estimatedMonthly !== null ? (
                      <div className="font-display text-3xl font-extrabold tabular-nums">
                        PKR{' '}
                        {(billing === 'monthly'
                          ? recommended.estimatedMonthly
                          : recommended.estimatedAnnual || 0
                        ).toLocaleString('en-PK')}
                        <span className="text-sm font-medium text-[#555B6E] dark:text-slate-400">
                          /{billing === 'monthly' ? 'month' : 'year'}
                        </span>
                      </div>
                    ) : (
                      <div className="font-display text-2xl font-extrabold">
                        Tailored Enterprise Quote
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onOpenDemo({
                      planName: recommended.plan.name,
                      studentsCount: `${
                        selectedStudentTier === -1 ? customStudents : selectedStudentTier
                      } Students`,
                      source: 'Pricing Estimator',
                    })
                  }
                  className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#246BFD] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1A58DA] transition-colors"
                >
                  Request Onboarding Demo
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Comparison Table */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="font-display text-3xl font-bold">Compare Plan Capabilities</h2>
            <p className="mt-2 text-sm text-[#555B6E] dark:text-slate-400">
              Every plan includes core school ERP modules, cloud persistence, and role-based access
              controls.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] dark:border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFD] dark:bg-[#141923] border-b border-[#E2E8F2] dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Module / Feature</th>
                  <th className="px-5 py-3.5 font-semibold text-center">Basic</th>
                  <th className="px-5 py-3.5 font-semibold text-center text-[#246BFD]">Standard</th>
                  <th className="px-5 py-3.5 font-semibold text-center">Premium</th>
                  <th className="px-5 py-3.5 font-semibold text-center">Custom</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7] dark:divide-slate-800/80 bg-white dark:bg-[#0F131C]">
                {FEATURE_COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature}>
                    <td className="px-5 py-3 font-medium">{row.feature}</td>
                    <td className="px-5 py-3 text-center text-[#475569] dark:text-slate-300">
                      {row.basic}
                    </td>
                    <td className="px-5 py-3 text-center font-semibold text-[#246BFD]">
                      {row.standard}
                    </td>
                    <td className="px-5 py-3 text-center text-[#475569] dark:text-slate-300">
                      {row.premium}
                    </td>
                    <td className="px-5 py-3 text-center text-[#475569] dark:text-slate-300">
                      {row.custom}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Optional Add-ons */}
          <div className="mt-12 rounded-2xl border border-[#E2E8F2] dark:border-slate-800 bg-[#F8FAFD] dark:bg-[#141923] p-6 sm:p-8">
            <h3 className="font-display text-xl font-bold mb-4">
              Optional Onboarding & Multi-Campus Services
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ADDITIONAL_SERVICES.map((srv) => (
                <div
                  key={srv}
                  className="flex items-center gap-2.5 text-sm text-[#334155] dark:text-slate-300"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#246BFD]" />
                  <span>{srv}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pricing FAQs */}
      <section className="py-16 bg-[#F7F9FD] dark:bg-[#111520] border-t border-[#E8EDF5] dark:border-slate-800/80">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-bold text-center mb-8">
            Pricing & Subscription FAQs
          </h2>
          <Accordion items={PRICING_FAQS} />
        </div>
      </section>
    </div>
  );
};
