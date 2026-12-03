import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CheckCircle2, Play, X } from 'lucide-react';
import { MotionButton, PREMIUM_EASE } from '../ui/MotionPrimitives';

interface VideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRequestDemo: () => void;
  onOpenDashboard: () => void;
}

const WALKTHROUGH_CHAPTERS = [
  {
    id: 'overview',
    label: '01. Centralized Dashboard',
    duration: '01:15',
    title: 'Your School Information. All in One Dashboard.',
    summary:
      'Review students, teachers, daily attendance summaries, monthly fee collections, pending dues, and examination updates from one organized workspace.',
    highlights: [
      'Real-time overview of enrolled students and teaching staff',
      'Quick access to daily attendance and pending fee dues',
      'Role-based navigation tailored for School Admin, Teacher, Accountant, and Front Desk staff',
    ],
  },
  {
    id: 'academics',
    label: '02. Students, Staff & Classes',
    duration: '01:40',
    title: 'Structured Student, Teacher & Academic Records',
    summary:
      'Organize admissions, profiles, class and section assignments, subject mappings, and teacher responsibilities without scattered registers.',
    highlights: [
      'Centralized student profiles and class-section placement',
      'Complete teacher profiles and assigned class schedules',
      'Clean daily attendance recording by class and section',
    ],
  },
  {
    id: 'finance-exams',
    label: '03. Fees & Examinations',
    duration: '02:05',
    title: 'Fee Receipts, Pending Dues & Student Result Cards',
    summary:
      'Track fee payments in PKR, generate instant fee receipts, flag outstanding balances, enter subject-wise marks, and issue structured result cards.',
    highlights: [
      'Payment tracking with paid, partial, and pending balance views',
      'Structured receipt generation for school accountants',
      'Subject-wise marks entry with automated grade calculation',
    ],
  },
  {
    id: 'multi-school',
    label: '04. Multi-School SaaS',
    duration: '01:20',
    title: 'One Platform. Multiple Schools. Independent Management.',
    summary:
      'Operate multiple educational institutions under one centralized platform while preserving strict school-level data isolation and independent administration.',
    highlights: [
      'Dedicated account and isolated data environment per school',
      'Centralized multi-school cloud infrastructure with independent campus workspaces',
      'Role-based permissions separating administrative, academic, and financial operations',
    ],
  },
];

export const VideoModal: React.FC<VideoModalProps> = ({
  isOpen,
  onClose,
  onRequestDemo,
  onOpenDashboard,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const chapter = WALKTHROUGH_CHAPTERS[activeIndex];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#12151C]/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.28, ease: PREMIUM_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#151923]"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0077F5]/10 text-[#0077F5] dark:bg-[#0077F5]/20 dark:text-[#60A5FA]">
                  <Play className="h-4 w-4 fill-current" />
                </span>
                <div>
                  <h3 id="video-modal-title" className="font-display text-base font-bold text-[#12151C] dark:text-white">
                    DevNixEdu Platform Walkthrough
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Interactive product overview · 4 Core Chapters
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-[#12151C] dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                aria-label="Close walkthrough modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12">
              {/* Chapter Sidebar */}
              <div className="border-b border-slate-200 bg-[#F8FAFC] p-4 md:col-span-4 md:border-r md:border-b-0 dark:border-white/10 dark:bg-[#10141D]">
                <p className="px-2 pb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">Walkthrough Chapters</p>
                <div className="space-y-1.5">
                  {WALKTHROUGH_CHAPTERS.map((item, idx) => {
                    const isSelected = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className={`relative flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                          isSelected
                            ? 'font-semibold text-white'
                            : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-white/10'
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId="walkthrough-active-chapter"
                            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                            className="absolute inset-0 rounded-lg bg-[#12151C] dark:bg-[#0077F5]"
                          />
                        )}
                        <span className="relative z-10 truncate">{item.label}</span>
                        <span
                          className={`relative z-10 ml-2 font-semibold tabular-nums ${
                            isSelected ? 'text-blue-200' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {item.duration}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Walkthrough Stage */}
              <div className="p-6 md:col-span-8">
                <div className="rounded-xl border border-transparent bg-[#12151C] p-6 text-white dark:border-white/10 dark:bg-[#0D1016]">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={chapter.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22, ease: PREMIUM_EASE }}
                    >
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>DevNixEdu Product Tour</span>
                        <span className="font-semibold tabular-nums">
                          Chapter {activeIndex + 1} / {WALKTHROUGH_CHAPTERS.length} · {chapter.duration}
                        </span>
                      </div>
                      <h4 className="mt-4 font-display text-xl font-bold text-white">{chapter.title}</h4>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{chapter.summary}</p>
                      <div className="mt-5 space-y-2.5 border-t border-white/10 pt-5">
                        {chapter.highlights.map((h) => (
                          <div key={h} className="flex items-start gap-2.5 text-sm text-slate-200">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0077F5]" />
                            <span>{h}</span>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                  <MotionButton
                    type="button"
                    variant="outline"
                    onClick={() => {
                      onClose();
                      onOpenDashboard();
                    }}
                    className="px-4 py-2.5 text-sm"
                  >
                    Sign In to Portal
                  </MotionButton>
                  <MotionButton
                    type="button"
                    variant="primary"
                    onClick={() => {
                      onClose();
                      onRequestDemo();
                    }}
                    className="px-5 py-2.5 text-sm"
                  >
                    Request a Free Demo
                    <ArrowRight className="h-4 w-4" />
                  </MotionButton>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
