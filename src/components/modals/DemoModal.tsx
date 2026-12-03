import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Layers,
  MessageCircle,
  MonitorPlay,
  Phone,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  buildCallHref,
  buildWhatsAppUrl,
  CONTACT_DETAILS,
  DEMO_FEATURE_OPTIONS,
  DEMO_STUDENT_OPTIONS,
  DEMO_TEACHER_OPTIONS,
  DEMO_TIME_OPTIONS,
} from '../../data/siteContent';
import { DemoPrefill } from '../../types';
import { usePlatformStore } from '../../context/PlatformStoreContext';
import { MotionButton, PREMIUM_EASE } from '../ui/MotionPrimitives';

interface DemoModalProps {
  isOpen: boolean;
  prefill?: DemoPrefill | null;
  onClose: () => void;
}

const FIELD_CLASS =
  'w-full rounded-xl border border-[#D8E0EC] dark:border-white/15 bg-white dark:bg-[#141821] px-3.5 py-2.5 text-sm text-[#12151C] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors focus:border-[#0077F5] focus:outline-none focus:ring-2 focus:ring-[#0077F5]/15';

export const DemoModal: React.FC<DemoModalProps> = ({ isOpen, prefill, onClose }) => {
  const { addDemoEnquiry } = usePlatformStore();
  const [fullName, setFullName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [students, setStudents] = useState(DEMO_STUDENT_OPTIONS[1]);
  const [customStudentsCount, setCustomStudentsCount] = useState('');
  const [teachers, setTeachers] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([
    'Student Management',
    'Attendance Management',
    'Fee Management',
  ]);
  const [requirements, setRequirements] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const isCustomStudentTier = students.startsWith('Custom');

  useEffect(() => {
    if (isOpen && prefill) {
      if (prefill.students) setStudents(prefill.students);
      if (prefill.customStudentsCount) setCustomStudentsCount(prefill.customStudentsCount);
      if (prefill.teachers) setTeachers(prefill.teachers);
      if (prefill.note) setRequirements(prefill.note);
    }
  }, [isOpen, prefill]);

  const toggleFeature = (feature: string) => {
    setSelectedFeatures((prev) =>
      prev.includes(feature) ? prev.filter((item) => item !== feature) : [...prev, feature]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !schoolName.trim() || !email.trim() || !phone.trim() || !city.trim() || !students) {
      setErrorMsg('Please fill in all required fields marked with *.');
      return;
    }
    if (isCustomStudentTier && (!customStudentsCount.trim() || Number(customStudentsCount) <= 0)) {
      setErrorMsg('Please enter your custom student count so our team can prepare an accurate quote.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    const resolvedStudentsRange =
      isCustomStudentTier && customStudentsCount.trim()
        ? `Custom (${Number(customStudentsCount).toLocaleString()} Students)`
        : students;

    addDemoEnquiry({
      fullName: fullName.trim(),
      schoolName: schoolName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      city: city.trim(),
      studentsRange: resolvedStudentsRange,
      preferredDate: preferredDate || undefined,
      features: selectedFeatures,
      notes:
        [
          teachers ? `Teachers: ${teachers}` : '',
          preferredTime ? `Preferred Time: ${preferredTime}` : '',
          requirements.trim(),
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
    });
    setErrorMsg('');
    setSubmitted(true);
  };

  const handleResetAndClose = () => {
    setSubmitted(false);
    setErrorMsg('');
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={handleResetAndClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/80 p-4 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.26, ease: PREMIUM_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="my-6 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#1E293B]/30 dark:border-white/15 bg-[#F8FAFC] dark:bg-[#141821] shadow-2xl"
          >
            {/* Deep Navy Branded Header */}
            <div className="relative shrink-0 overflow-hidden bg-[#12151C] px-6 py-5 text-white border-b border-white/10">
              <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[#0077F5]/20 blur-2xl" />
              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0077F5] text-white shadow-lg shadow-[#0077F5]/30">
                    <MonitorPlay className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#60A5FA]">
                      <Sparkles className="h-3 w-3" />
                      {prefill?.selectedPackage === 'Custom'
                        ? 'Custom Quote & Live Walkthrough'
                        : 'Personalized Live Walkthrough'}
                    </span>
                    <h3 id="demo-modal-title" className="mt-0.5 font-display text-xl font-bold text-white">
                      {prefill?.selectedPackage === 'Custom'
                        ? 'Request Custom Plan Quote'
                        : 'Experience DevNixEdu in Action'}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-300">
                      Share your institution details and we&apos;ll schedule a live tailored demo.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
                  aria-label="Close Request a Demo modal"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>

            {submitted ? (
              <div className="bg-white dark:bg-[#1A1F2B] p-8 sm:p-10 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h4 className="mt-4 font-display text-2xl font-bold text-[#12151C] dark:text-white">
                  {isCustomStudentTier ? 'Custom Quote Request Received' : 'Demo Request Received'}
                </h4>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Thank you, <span className="font-semibold text-[#12151C] dark:text-white">{fullName}</span>! Your request for{' '}
                  <span className="font-semibold text-[#0077F5]">{schoolName}</span> has been logged directly in our onboarding desk. Our team will reach out shortly.
                </p>
                <MotionButton
                  type="button"
                  variant="primary"
                  onClick={handleResetAndClose}
                  className="mt-6 px-7 py-2.5 text-sm"
                >
                  Done
                </MotionButton>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
                <div className="flex-1 overflow-y-auto p-6 space-y-5">
                  {errorMsg && (
                    <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                      {errorMsg}
                    </div>
                  )}

                  {/* Section 1: Contact & Institution */}
                  <div className="rounded-2xl border border-[#E2E8F2] dark:border-white/10 bg-white dark:bg-[#1A1F2B] p-5 space-y-4">
                    <div className="flex items-center gap-2 border-b border-[#EEF2F7] dark:border-white/10 pb-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0077F5]/10 text-[#0077F5]">
                        <Building2 className="h-3.5 w-3.5" />
                      </span>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#12151C] dark:text-white">
                        1. Contact &amp; Institution Details
                      </h4>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-slate-200">
                          Full Name <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g., Dr. Ahmed Raza"
                          className={FIELD_CLASS}
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-slate-200">
                          School / Institution Name <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={schoolName}
                          onChange={(e) => setSchoolName(e.target.value)}
                          placeholder="e.g., Beacon Grammar School"
                          className={FIELD_CLASS}
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-slate-200">
                          Official Email <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="principal@school.edu.pk"
                          className={FIELD_CLASS}
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-slate-200">
                          Phone / WhatsApp <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+92 300 1234567"
                          className={FIELD_CLASS}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-slate-200">
                          City <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="e.g., Lahore, Karachi, Islamabad, Rawalpindi"
                          className={FIELD_CLASS}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Capacity & Preferred Schedule */}
                  <div className="rounded-2xl border border-[#E2E8F2] dark:border-white/10 bg-white dark:bg-[#1A1F2B] p-5 space-y-4">
                    <div className="flex items-center gap-2 border-b border-[#EEF2F7] dark:border-white/10 pb-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0077F5]/10 text-[#0077F5]">
                        <Users className="h-3.5 w-3.5" />
                      </span>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#12151C] dark:text-white">
                        2. Campus Capacity &amp; Demo Schedule
                      </h4>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-slate-200">
                          Number of Students <span className="text-rose-600">*</span>
                        </label>
                        <select
                          required
                          value={students}
                          onChange={(e) => setStudents(e.target.value)}
                          className={FIELD_CLASS}
                        >
                          {DEMO_STUDENT_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-slate-200">
                          Number of Teachers
                        </label>
                        <select
                          value={teachers}
                          onChange={(e) => setTeachers(e.target.value)}
                          className={FIELD_CLASS}
                        >
                          <option value="">Select teacher range</option>
                          {DEMO_TEACHER_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      {isCustomStudentTier && (
                        <div className="sm:col-span-2 rounded-xl border border-[#0077F5]/35 bg-[#0077F5]/[0.06] dark:bg-[#0077F5]/10 p-3.5">
                          <label className="mb-1.5 block text-xs font-bold text-[#0077F5]">
                            Enter Custom Student Count <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="number"
                            min={1}
                            required
                            value={customStudentsCount}
                            onChange={(e) => setCustomStudentsCount(e.target.value)}
                            placeholder="e.g., 2200 students (1500+ or multi-campus total)"
                            className={FIELD_CLASS}
                          />
                        </div>
                      )}

                      <div>
                        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#334155] dark:text-slate-200">
                          <Calendar className="h-3.5 w-3.5 text-[#0077F5]" />
                          Preferred Demo Date
                        </label>
                        <input
                          type="date"
                          value={preferredDate}
                          onChange={(e) => setPreferredDate(e.target.value)}
                          className={FIELD_CLASS}
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-slate-200">
                          Preferred Time Slot
                        </label>
                        <select
                          value={preferredTime}
                          onChange={(e) => setPreferredTime(e.target.value)}
                          className={FIELD_CLASS}
                        >
                          <option value="">Any available slot</option>
                          {DEMO_TIME_OPTIONS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Modules & Requirements */}
                  <div className="rounded-2xl border border-[#E2E8F2] dark:border-white/10 bg-white dark:bg-[#1A1F2B] p-5 space-y-4">
                    <div className="flex items-center gap-2 border-b border-[#EEF2F7] dark:border-white/10 pb-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0077F5]/10 text-[#0077F5]">
                        <Layers className="h-3.5 w-3.5" />
                      </span>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#12151C] dark:text-white">
                        3. Modules &amp; Notes
                      </h4>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {DEMO_FEATURE_OPTIONS.map((feature) => {
                        const checked = selectedFeatures.includes(feature);
                        return (
                          <label
                            key={feature}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'border-[#0077F5] bg-[#0077F5]/10 text-[#12151C] dark:text-white font-semibold'
                                : 'border-[#E2E8F2] dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleFeature(feature)}
                              className="h-3.5 w-3.5 accent-[#0077F5]"
                            />
                            <span className="truncate">{feature}</span>
                          </label>
                        );
                      })}
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#334155] dark:text-slate-200">
                        Additional Requirements (Optional)
                      </label>
                      <textarea
                        rows={2}
                        value={requirements}
                        onChange={(e) => setRequirements(e.target.value)}
                        placeholder="Share any custom pricing, multi-branch, or migration notes..."
                        className={FIELD_CLASS}
                      />
                    </div>
                  </div>
                </div>

                {/* Sticky Footer Action Bar */}
                <div className="flex flex-wrap shrink-0 items-center justify-between gap-3 border-t border-[#E2E8F2] dark:border-white/10 bg-white dark:bg-[#1A1F2B] px-6 py-4">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#64748B] dark:text-slate-400">
                    <a
                      href={buildWhatsAppUrl(
                        'Demo Request Popup',
                        schoolName.trim()
                          ? `Requesting a DevNixEdu demo for ${schoolName.trim()} (${students}).`
                          : 'I would like to book a live DevNixEdu demo.'
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A]/10 px-2.5 py-1.5 font-semibold text-[#15803D] dark:text-emerald-400 hover:bg-[#16A34A]/20 transition-colors"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp {CONTACT_DETAILS.phoneDisplay}</span>
                    </a>
                    <a
                      href={buildCallHref()}
                      className="hidden sm:inline-flex items-center gap-1 font-semibold text-[#0077F5] hover:underline tabular-nums"
                    >
                      <Phone className="h-3 w-3" />
                      <span>Call {CONTACT_DETAILS.phoneDisplay}</span>
                    </a>
                  </div>
                  <div className="flex items-center gap-2.5 ml-auto">
                    <button
                      type="button"
                      onClick={handleResetAndClose}
                      className="rounded-xl border border-[#D8E0EC] dark:border-white/15 px-4 py-2.5 text-xs font-semibold text-[#475569] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <MotionButton
                      type="submit"
                      variant="primary"
                      className="px-6 py-2.5 text-xs font-semibold"
                    >
                      {isCustomStudentTier ? 'Request Custom Quote' : 'Request My Demo'}
                    </MotionButton>
                  </div>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
