import React from 'react';
import { ArrowLeft, Calendar, FileText, Mail, ShieldCheck } from 'lucide-react';
import { LEGAL_POLICIES } from '../data/legalPolicies';
import { CONTACT_DETAILS } from '../data/siteContent';
import { LegalPolicyId, NavigateOptions, PageId } from '../types';

interface LegalPageProps {
  policyId: LegalPolicyId;
  onSelectPolicy: (id: LegalPolicyId) => void;
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
  onOpenDemo: () => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({
  policyId,
  onSelectPolicy,
  onNavigate,
  onOpenDemo,
}) => {
  const activeDoc =
    LEGAL_POLICIES.find((p) => p.id === policyId) || LEGAL_POLICIES[0];

  return (
    <div className="bg-white dark:bg-[#0D1016] text-[#12151C] dark:text-white min-h-screen py-14 sm:py-18">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#555B6E] dark:text-slate-400 hover:text-[#246BFD] mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sidebar Navigation */}
          <aside className="lg:col-span-3 space-y-2">
            <div className="rounded-2xl border border-[#E2E8F2] dark:border-slate-800 bg-[#F8FAFD] dark:bg-[#141923] p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#246BFD] mb-3">
                <ShieldCheck className="h-4 w-4" />
                Legal & Compliance
              </div>
              <nav className="space-y-1">
                {LEGAL_POLICIES.map((doc) => {
                  const isActive = doc.id === activeDoc.id;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => onSelectPolicy(doc.id)}
                      className={`w-full text-left rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#246BFD] text-white font-semibold'
                          : 'text-[#475569] dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800/70'
                      }`}
                    >
                      {doc.shortTitle}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="rounded-2xl border border-[#E2E8F2] dark:border-slate-800 bg-white dark:bg-[#141923] p-5 text-xs space-y-3">
              <div className="font-semibold text-sm">Questions about compliance?</div>
              <p className="text-[#555B6E] dark:text-slate-400 leading-relaxed">
                Contact our institutional compliance desk for data processing agreements or school
                privacy inquiries.
              </p>
              <a
                href={`mailto:${CONTACT_DETAILS.generalEmail}`}
                className="inline-flex items-center gap-1.5 font-semibold text-[#246BFD] hover:underline"
              >
                <Mail className="h-3.5 w-3.5" />
                {CONTACT_DETAILS.generalEmail}
              </a>
              <button
                type="button"
                onClick={onOpenDemo}
                className="w-full mt-2 rounded-xl bg-[#12151C] dark:bg-white text-white dark:text-[#12151C] px-3.5 py-2 text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                Request Institutional Demo
              </button>
            </div>
          </aside>

          {/* Document Body */}
          <article className="lg:col-span-9 rounded-2xl border border-[#E2E8F2] dark:border-slate-800 bg-white dark:bg-[#141923] p-6 sm:p-10 shadow-sm">
            <div className="border-b border-[#E8EDF5] dark:border-slate-800 pb-6 mb-8">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#246BFD]">
                <FileText className="h-3.5 w-3.5" />
                Official Policy Document
              </div>
              <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight">
                {activeDoc.title}
              </h1>
              <p className="mt-2 text-sm text-[#555B6E] dark:text-slate-300">
                {activeDoc.subtitle}
              </p>
              <div className="mt-4 flex flex-wrap gap-4 text-xs text-[#64748B] dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  Effective: {activeDoc.effectiveDate}
                </span>
                <span>Last Updated: {activeDoc.lastUpdated}</span>
              </div>
              <p className="mt-4 rounded-xl bg-[#F8FAFD] dark:bg-[#0F131C] border border-[#E6ECF5] dark:border-slate-800 p-4 text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
                {activeDoc.summary}
              </p>
            </div>

            <div className="space-y-8">
              {activeDoc.sections.map((sec) => (
                <section key={sec.heading} className="space-y-3">
                  <h2 className="font-display text-xl font-bold text-[#12151C] dark:text-white">
                    {sec.heading}
                  </h2>
                  {sec.paragraphs.map((p, idx) => (
                    <p
                      key={idx}
                      className="text-sm leading-relaxed text-[#475569] dark:text-slate-300"
                    >
                      {p}
                    </p>
                  ))}
                  {sec.bullets && sec.bullets.length > 0 && (
                    <ul className="list-disc pl-5 space-y-2 text-sm text-[#475569] dark:text-slate-300">
                      {sec.bullets.map((b, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>
          </article>
        </div>
      </div>
    </div>
  );
};
