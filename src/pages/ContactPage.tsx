import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  CreditCard,
  ExternalLink,
  Handshake,
  Headphones,
  Layers,
  LifeBuoy,
  Mail,
  MailCheck,
  MapPin,
  MessageCircle,
  MessageSquare,
  MonitorPlay,
  Navigation,
  Phone,
  Settings,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  Wrench,
} from 'lucide-react';
import {
  buildCallHref,
  buildSmsHref,
  buildWhatsAppUrl,
  CONTACT_DESIGNATIONS,
  CONTACT_DETAILS,
  CONTACT_ENQUIRY_TYPES,
  CONTACT_FAQS,
  DEMO_FEATURE_OPTIONS,
  DEMO_STUDENT_OPTIONS,
  DEMO_TEACHER_OPTIONS,
  DEMO_TIME_OPTIONS,
  STUDENT_RANGE_OPTIONS,
} from '../data/siteContent';
import { Accordion } from '../components/ui/Accordion';
import { DEVNIX_PRO_TEAM_URL, DEVNIX_PRO_URL, DevNixProLink } from '../components/ui/BrandMark';
import { usePlatformStore } from '../context/PlatformStoreContext';
import {
  InteractiveIconBadge,
  MotionButton,
  PREMIUM_EASE,
  PremiumCard,
  RevealBlock,
} from '../components/ui/MotionPrimitives';
import { NavigateOptions, PageId } from '../types';

interface ContactPageProps {
  initialTab?: 'message' | 'demo';
  initialEnquiryType?: string;
  onNavigate?: (page: PageId, options?: NavigateOptions) => void;
}

const SALES_SUPPORT_CARDS = [
  {
    title: 'Sales Enquiries',
    description:
      'Looking for the right school management software for your institution? Our sales team can help you understand subscription packages, features, and pricing options.',
    cta: 'Contact Sales',
    tab: 'message' as const,
    enquiryType: 'Sales Enquiry',
    primary: Briefcase,
    alt: CreditCard,
  },
  {
    title: 'Product Demonstration',
    description:
      'Want to see how DevNixEdu works before making a decision? Request a personalized product demonstration.',
    cta: 'Book a Demo',
    tab: 'demo' as const,
    enquiryType: 'Request a Demo',
    primary: MonitorPlay,
    alt: Calendar,
  },
  {
    title: 'Technical Support',
    description:
      'Already using DevNixEdu? Contact our support team for assistance with account access, software functionality, and technical issues.',
    cta: 'Get Technical Support',
    tab: 'message' as const,
    enquiryType: 'Technical Support',
    primary: Wrench,
    alt: LifeBuoy,
  },
  {
    title: 'Customized Packages',
    description: 'Need more student capacity, teacher accounts, or a customized subscription?',
    cta: 'Request Custom Pricing',
    tab: 'message' as const,
    enquiryType: 'Customized Package',
    primary: SlidersHorizontal,
    alt: Settings,
  },
  {
    title: 'Business Partnerships',
    description:
      'Interested in collaborating with DevNix Pro or discussing business opportunities related to DevNixEdu?',
    cta: 'Discuss Partnership',
    tab: 'message' as const,
    enquiryType: 'Business Partnership',
    primary: Handshake,
    alt: Building2,
  },
];

const WHY_CONTACT_POINTS = [
  {
    title: 'Personalized Assistance',
    description: "Get information according to your school's size, requirements, and management needs.",
    primary: UserCheck,
    alt: CheckCircle2,
  },
  {
    title: 'Product Guidance',
    description: 'Understand the features and capabilities of DevNixEdu before selecting a subscription.',
    primary: Compass,
    alt: Sparkles,
  },
  {
    title: 'Flexible Subscription Information',
    description: 'Explore Basic, Standard, Premium, and customized pricing options.',
    primary: Layers,
    alt: CreditCard,
  },
  {
    title: 'Demo Assistance',
    description: 'See how the platform works and understand its core management modules.',
    primary: MonitorPlay,
    alt: Calendar,
  },
  {
    title: 'Customer Support',
    description: 'Reach the appropriate team for product-related questions and assistance.',
    primary: Headphones,
    alt: LifeBuoy,
  },
];

const INPUT_CLASS =
  'w-full rounded-xl border border-[#D8E0EC] dark:border-white/15 bg-white dark:bg-[#141821] px-4 py-3 text-[15px] text-[#12151C] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#0077F5] focus:outline-none focus:ring-2 focus:ring-[#0077F5]/20';

export const ContactPage: React.FC<ContactPageProps> = ({
  initialTab = 'message',
  initialEnquiryType = 'General Enquiry',
  onNavigate,
}) => {
  const { addDemoEnquiry } = usePlatformStore();
  const [activeTab, setActiveTab] = useState<'message' | 'demo'>(initialTab);

  const [contactForm, setContactForm] = useState({
    fullName: '',
    schoolName: '',
    email: '',
    phone: '',
    designation: CONTACT_DESIGNATIONS[0],
    enquiryType: initialEnquiryType,
    studentsRange: STUDENT_RANGE_OPTIONS[1],
    customStudentsCount: '',
    message: '',
    consent: false,
  });
  const [contactStatus, setContactStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [contactErrorText, setContactErrorText] = useState('');

  const [demoForm, setDemoForm] = useState({
    fullName: '',
    schoolName: '',
    email: '',
    phone: '',
    city: '',
    students: DEMO_STUDENT_OPTIONS[1],
    customStudentsCount: '',
    teachers: '',
    preferredDate: '',
    preferredTime: '',
    features: ['Student Management', 'Attendance Management', 'Fee Management'] as string[],
    requirements: '',
  });
  const [demoStatus, setDemoStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [demoErrorText, setDemoErrorText] = useState('');
  const [directionsNote, setDirectionsNote] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialEnquiryType) {
      setContactForm((prev) => ({ ...prev, enquiryType: initialEnquiryType }));
    }
  }, [initialEnquiryType]);

  const scrollToForms = (tab: 'message' | 'demo', enquiryType?: string) => {
    setActiveTab(tab);
    if (enquiryType) {
      setContactForm((prev) => ({ ...prev, enquiryType }));
    }
    const el = document.getElementById('contact-forms');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !contactForm.fullName.trim() ||
      !contactForm.schoolName.trim() ||
      !contactForm.email.trim() ||
      !contactForm.phone.trim() ||
      !contactForm.message.trim() ||
      !contactForm.consent
    ) {
      setContactStatus('error');
      setContactErrorText(
        'Something went wrong while submitting your enquiry. Please complete all required fields and accept the privacy consent.'
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactForm.email.trim())) {
      setContactStatus('error');
      setContactErrorText(
        'Something went wrong while submitting your enquiry. Please enter a valid official email address.'
      );
      return;
    }
    const resolvedStudents =
      contactForm.studentsRange.startsWith('Custom') && contactForm.customStudentsCount.trim()
        ? `Custom (${Number(contactForm.customStudentsCount).toLocaleString()} Students)`
        : contactForm.studentsRange;
    addDemoEnquiry({
      fullName: contactForm.fullName.trim(),
      schoolName: contactForm.schoolName.trim(),
      email: contactForm.email.trim().toLowerCase(),
      phone: contactForm.phone.trim(),
      city: 'Website Enquiry',
      studentsRange: resolvedStudents,
      features: [contactForm.enquiryType],
      notes: `[${contactForm.designation} · ${contactForm.enquiryType}] ${contactForm.message.trim()}`,
    });
    setContactErrorText('');
    setContactStatus('success');
  };

  const handleDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !demoForm.fullName.trim() ||
      !demoForm.schoolName.trim() ||
      !demoForm.email.trim() ||
      !demoForm.phone.trim() ||
      !demoForm.city.trim() ||
      !demoForm.students
    ) {
      setDemoStatus('error');
      setDemoErrorText('Please complete all required fields marked with *.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(demoForm.email.trim())) {
      setDemoStatus('error');
      setDemoErrorText('Please enter a valid email address.');
      return;
    }
    const resolvedDemoStudents =
      demoForm.students.startsWith('Custom') && demoForm.customStudentsCount.trim()
        ? `Custom (${Number(demoForm.customStudentsCount).toLocaleString()} Students)`
        : demoForm.students;
    addDemoEnquiry({
      fullName: demoForm.fullName.trim(),
      schoolName: demoForm.schoolName.trim(),
      email: demoForm.email.trim().toLowerCase(),
      phone: demoForm.phone.trim(),
      city: demoForm.city.trim(),
      studentsRange: resolvedDemoStudents,
      preferredDate: demoForm.preferredDate || undefined,
      features: demoForm.features,
      notes: [
        demoForm.teachers ? `Teachers: ${demoForm.teachers}` : '',
        demoForm.preferredTime ? `Time: ${demoForm.preferredTime}` : '',
        demoForm.requirements.trim(),
      ]
        .filter(Boolean)
        .join(' · ') || undefined,
    });
    setDemoErrorText('');
    setDemoStatus('success');
  };

  const toggleDemoFeature = (feature: string) => {
    setDemoForm((prev) => ({
      ...prev,
      features: prev.features.includes(feature)
        ? prev.features.filter((f) => f !== feature)
        : [...prev.features, feature],
    }));
  };

  return (
    <div className="bg-white text-[#12151C] dark:bg-[#0D1016] dark:text-white transition-colors duration-200">
      {/* 1. ADAPTIVE ARCHITECTURAL CONTACT HERO */}
      <section className="bg-hero-surface border-b border-[#E5EAF2] dark:border-white/10 pt-6 pb-8 text-[#12151C] dark:text-white lg:pt-8 lg:pb-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: PREMIUM_EASE }}
          className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8"
        >
          <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight text-[#12151C] dark:text-white sm:text-5xl">
            Get in Touch with DevNixEdu
          </h1>
          <p className="mt-4 text-lg font-medium text-[#1E293B] dark:text-white/90">
            We&apos;re Here to Help Your School Move Forward.
          </p>
          <p className="mx-auto mt-3 max-w-2xl text-base leading-relaxed text-[#475569] dark:text-slate-300">
            Have questions about DevNixEdu, our school management software, subscription plans, or
            product features? Our team is ready to assist you.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
            <MotionButton
              type="button"
              variant="primary"
              onClick={() => scrollToForms('demo')}
              className="px-7 py-3.5 text-[15px]"
            >
              Request a Demo
              <ArrowRight className="h-4.5 w-4.5" />
            </MotionButton>
            <MotionButton
              type="button"
              variant="outline"
              onClick={() => scrollToForms('message')}
              className="px-7 py-3.5 text-[15px]"
            >
              Send Us a Message
            </MotionButton>
          </div>
        </motion.div>
      </section>

      {/* 2. CONTACT INFORMATION */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] py-10 lg:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold text-[#12151C] dark:text-white">
                Contact Our Team
              </h2>
              <p className="mt-2 text-base text-[#475569] dark:text-slate-300">
                Have a question or need assistance? Reach out to the DevNixEdu team through your
                preferred contact channel, or meet the engineering team behind DevNixEdu.
              </p>
            </div>
            <a
              href={DEVNIX_PRO_TEAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 self-start sm:self-auto rounded-xl border border-[#D8E0EC] dark:border-white/15 bg-white dark:bg-[#1A1F2B] px-4 py-2.5 text-sm font-semibold text-[#12151C] dark:text-white hover:border-[#0077F5] hover:text-[#0077F5] transition-colors shrink-0"
            >
              <span>Meet DevNix Pro Team</span>
              <ExternalLink className="h-4 w-4 text-[#0077F5]" />
            </a>
          </RevealBlock>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <PremiumCard variant="light" delay={0} className="p-6">
              <InteractiveIconBadge
                icon={Phone}
                alternateIcon={MessageCircle}
                variant="light"
                size="sm"
                label="Flip icon for Call, SMS & WhatsApp"
              />
              <h3 className="mt-4 font-display text-base font-bold text-[#12151C] dark:text-white">
                Call, SMS &amp; WhatsApp
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
                Instant school software guidance, demo booking, and onboarding support.
              </p>
              <a
                href={buildCallHref()}
                className="mt-3 block font-display text-lg font-extrabold text-[#0077F5] hover:underline tabular-nums"
              >
                {CONTACT_DETAILS.phoneDisplay}
              </a>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <a
                  href={buildCallHref()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8E0EC] dark:border-white/15 px-2.5 py-1 text-xs font-semibold text-[#12151C] dark:text-white hover:border-[#0077F5] hover:text-[#0077F5]"
                >
                  <Phone className="h-3 w-3" />
                  Call
                </a>
                <a
                  href={buildSmsHref('Contact Page')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8E0EC] dark:border-white/15 px-2.5 py-1 text-xs font-semibold text-[#12151C] dark:text-white hover:border-[#0077F5] hover:text-[#0077F5]"
                >
                  <MessageSquare className="h-3 w-3" />
                  SMS
                </a>
                <a
                  href={buildWhatsAppUrl(
                    'Contact Page — Quick Connect',
                    'I would like to discuss DevNixEdu School Management Software.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  <MessageCircle className="h-3 w-3" />
                  WhatsApp
                </a>
              </div>
            </PremiumCard>

            <PremiumCard variant="light" delay={0.06} className="p-6">
              <InteractiveIconBadge
                icon={Mail}
                alternateIcon={MailCheck}
                variant="light"
                size="sm"
                label="Flip icon for Support Email"
              />
              <h3 className="mt-4 font-display text-base font-bold text-[#12151C] dark:text-white">
                Support &amp; Enquiries Email
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
                For general questions about DevNixEdu, packages, support, and school onboarding.
              </p>
              <a
                href={`mailto:${CONTACT_DETAILS.generalEmail}`}
                className="mt-3 inline-block text-sm font-semibold text-[#0077F5] hover:underline break-all"
              >
                {CONTACT_DETAILS.generalEmail}
              </a>
            </PremiumCard>

            <PremiumCard variant="light" delay={0.12} className="p-6">
              <InteractiveIconBadge
                icon={MapPin}
                alternateIcon={Navigation}
                variant="light"
                size="sm"
                label="Flip icon for Office Location"
              />
              <h3 className="mt-4 font-display text-base font-bold text-[#12151C] dark:text-white">
                Office Location
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
                {CONTACT_DETAILS.address}
              </p>
              <p className="mt-3 text-sm font-semibold text-[#12151C] dark:text-white">
                {CONTACT_DETAILS.city}, {CONTACT_DETAILS.country}
              </p>
            </PremiumCard>

            <PremiumCard variant="light" delay={0.18} className="p-6">
              <InteractiveIconBadge
                icon={Clock}
                alternateIcon={Calendar}
                variant="light"
                size="sm"
                label="Flip icon for Business Hours"
              />
              <h3 className="mt-4 font-display text-base font-bold text-[#12151C] dark:text-white">
                Business Hours
              </h3>
              <div className="mt-2 space-y-1 text-sm text-[#475569] dark:text-slate-300">
                <p>{CONTACT_DETAILS.workingDays}</p>
                <p className="font-semibold text-[#12151C] dark:text-white">
                  {CONTACT_DETAILS.businessHours}
                </p>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  {CONTACT_DETAILS.timeZone}
                </p>
              </div>
            </PremiumCard>
          </div>
        </div>
      </section>

      {/* 3 & 4. INTERACTIVE FORMS */}
      <section
        id="contact-forms"
        className="scroll-mt-20 border-b border-[#E5EAF2] dark:border-white/10 bg-white dark:bg-[#0D1016] py-12 lg:py-16"
      >
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div className="inline-flex rounded-2xl border border-[#D8E0EC] dark:border-white/15 bg-[#F6F8FC] dark:bg-[#1A1F2B] p-1.5">
              {(
                [
                  { id: 'message', label: 'Send Us a Message' },
                  { id: 'demo', label: 'Request a Demo' },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative rounded-xl px-6 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'text-white'
                        : 'text-[#475569] dark:text-slate-300 hover:text-[#12151C] dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="contact-form-tab"
                        transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                        className={`absolute inset-0 rounded-xl ${
                          tab.id === 'demo' ? 'bg-[#0077F5]' : 'bg-[#12151C] dark:bg-white/20'
                        }`}
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Fields marked with <span className="text-rose-600 dark:text-rose-400">*</span> are required.
            </p>
          </div>

          <AnimatePresence mode="wait">
            {activeTab === 'message' ? (
              <motion.div
                key="contact-message-form"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.28, ease: PREMIUM_EASE }}
                className="rounded-3xl border border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] p-8 sm:p-10"
              >
                <h2 className="font-display text-2xl font-bold text-[#12151C] dark:text-white sm:text-3xl">
                  Send Us a Message
                </h2>
                <p className="mt-2 text-[15px] text-[#475569] dark:text-slate-300">
                  We&apos;d love to hear from you. Fill out the form below and tell us how we can
                  help. Our team will get in touch with you regarding your enquiry.
                </p>

                {contactStatus === 'success' ? (
                  <div className="mt-8 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-6">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <h3 className="font-display text-lg font-bold text-emerald-900 dark:text-emerald-300">
                          Enquiry Submitted
                        </h3>
                        <p className="mt-1 text-[15px] text-emerald-800 dark:text-emerald-200/90">
                          Thank you for contacting DevNixEdu! Your enquiry has been submitted
                          successfully. Our team will contact you as soon as possible.
                        </p>
                        <MotionButton
                          type="button"
                          variant="navy"
                          onClick={() => {
                            setContactStatus('idle');
                            setContactForm({
                              fullName: '',
                              schoolName: '',
                              email: '',
                              phone: '',
                              designation: CONTACT_DESIGNATIONS[0],
                              enquiryType: 'General Enquiry',
                              studentsRange: STUDENT_RANGE_OPTIONS[1],
                              customStudentsCount: '',
                              message: '',
                              consent: false,
                            });
                          }}
                          className="mt-4 px-5 py-2.5 text-sm"
                        >
                          Send Another Message
                        </MotionButton>
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} className="mt-8 space-y-5" noValidate>
                    {contactStatus === 'error' && (
                      <div className="flex items-start gap-3 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300">
                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                        <span>
                          {contactErrorText ||
                            'Something went wrong while submitting your enquiry. Please try again or contact our team directly.'}
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          Full Name <span className="text-rose-600 dark:text-rose-400">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={contactForm.fullName}
                          onChange={(e) =>
                            setContactForm({ ...contactForm, fullName: e.target.value })
                          }
                          placeholder="Enter your full name."
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          School / Institution Name <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={contactForm.schoolName}
                          onChange={(e) =>
                            setContactForm({ ...contactForm, schoolName: e.target.value })
                          }
                          placeholder="Enter your school or institution name."
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          Email Address <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          value={contactForm.email}
                          onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                          placeholder="Enter your official email address."
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          Phone Number <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          value={contactForm.phone}
                          onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                          placeholder="Enter your contact number with country code."
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          Your Designation <span className="text-rose-600">*</span>
                        </label>
                        <select
                          required
                          value={contactForm.designation}
                          onChange={(e) =>
                            setContactForm({ ...contactForm, designation: e.target.value })
                          }
                          className={INPUT_CLASS}
                        >
                          {CONTACT_DESIGNATIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          Subject / Enquiry Type <span className="text-rose-600">*</span>
                        </label>
                        <select
                          required
                          value={contactForm.enquiryType}
                          onChange={(e) =>
                            setContactForm({ ...contactForm, enquiryType: e.target.value })
                          }
                          className={INPUT_CLASS}
                        >
                          {CONTACT_ENQUIRY_TYPES.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className={contactForm.studentsRange.startsWith('Custom') ? '' : 'sm:col-span-2'}>
                          <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                            Number of Students <span className="text-rose-600">*</span>
                          </label>
                          <select
                            required
                            value={contactForm.studentsRange}
                            onChange={(e) =>
                              setContactForm({ ...contactForm, studentsRange: e.target.value })
                            }
                            className={INPUT_CLASS}
                          >
                            {STUDENT_RANGE_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                        {contactForm.studentsRange.startsWith('Custom') && (
                          <div>
                            <label className="mb-2 block text-sm font-semibold text-[#0077F5]">
                              Custom Student Count <span className="text-rose-600">*</span>
                            </label>
                            <input
                              type="number"
                              min={1}
                              required
                              value={contactForm.customStudentsCount}
                              onChange={(e) =>
                                setContactForm({
                                  ...contactForm,
                                  customStudentsCount: e.target.value,
                                })
                              }
                              placeholder="e.g., 2500 students"
                              className={INPUT_CLASS}
                            />
                          </div>
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          Your Message <span className="text-rose-600">*</span>
                        </label>
                        <textarea
                          rows={4}
                          required
                          value={contactForm.message}
                          onChange={(e) =>
                            setContactForm({ ...contactForm, message: e.target.value })
                          }
                          placeholder="Tell us about your requirements or how we can assist you."
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>

                    <label className="flex items-start gap-3 text-sm leading-relaxed text-[#475569] dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={contactForm.consent}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, consent: e.target.checked })
                        }
                        className="mt-1 h-4 w-4 accent-[#0077F5]"
                      />
                      <span>
                        I agree to the{' '}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate?.('legal', { legalPolicy: 'privacy-policy' });
                          }}
                          className="font-semibold text-[#0077F5] hover:underline cursor-pointer"
                        >
                          Privacy Policy
                        </button>{' '}
                        and consent to being contacted by the DevNixEdu team regarding my enquiry.{' '}
                        <span className="text-rose-600 dark:text-rose-400">*</span>
                      </span>
                    </label>

                    <div className="pt-2">
                      <MotionButton
                        type="submit"
                        variant="primary"
                        className="px-8 py-3.5 text-[15px]"
                      >
                        Send Message
                        <ArrowRight className="h-4.5 w-4.5" />
                      </MotionButton>
                    </div>
                  </form>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="contact-demo-form"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.28, ease: PREMIUM_EASE }}
                className="rounded-3xl border border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] p-8 sm:p-10"
              >
                <h2 className="font-display text-2xl font-bold text-[#12151C] dark:text-white sm:text-3xl">
                  Experience DevNixEdu in Action
                </h2>
                <p className="mt-2 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                  See how DevNixEdu can help your institution organize its academic and administrative
                  activities through one centralized platform. Request a personalized product
                  demonstration and explore the essential tools available for managing your school.
                </p>

                {demoStatus === 'success' ? (
                  <div className="mt-8 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-6">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <h3 className="font-display text-lg font-bold text-emerald-900 dark:text-emerald-300">
                          Demo Request Received
                        </h3>
                        <p className="mt-1 text-[15px] text-emerald-800 dark:text-emerald-200/90">
                          Thank you for your interest in DevNixEdu! Your demo request has been
                          received. Our team will contact you to arrange a suitable demonstration.
                        </p>
                        <MotionButton
                          type="button"
                          variant="navy"
                          onClick={() => setDemoStatus('idle')}
                          className="mt-4 px-5 py-2.5 text-sm"
                        >
                          Submit Another Request
                        </MotionButton>
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleDemoSubmit} className="mt-8 space-y-5" noValidate>
                    {demoStatus === 'error' && (
                      <div className="flex items-start gap-3 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300">
                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                        <span>{demoErrorText}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          Full Name <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={demoForm.fullName}
                          onChange={(e) => setDemoForm({ ...demoForm, fullName: e.target.value })}
                          placeholder="Enter your full name"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          School Name <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={demoForm.schoolName}
                          onChange={(e) => setDemoForm({ ...demoForm, schoolName: e.target.value })}
                          placeholder="Enter your school name"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          Email Address <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          value={demoForm.email}
                          onChange={(e) => setDemoForm({ ...demoForm, email: e.target.value })}
                          placeholder="Enter your official email address"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          Phone Number <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          value={demoForm.phone}
                          onChange={(e) => setDemoForm({ ...demoForm, phone: e.target.value })}
                          placeholder="Enter your phone number"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          City <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={demoForm.city}
                          onChange={(e) => setDemoForm({ ...demoForm, city: e.target.value })}
                          placeholder="e.g., Lahore, Islamabad, Karachi"
                          className={INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          Number of Students <span className="text-rose-600">*</span>
                        </label>
                        <select
                          required
                          value={demoForm.students}
                          onChange={(e) => setDemoForm({ ...demoForm, students: e.target.value })}
                          className={INPUT_CLASS}
                        >
                          {DEMO_STUDENT_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      {demoForm.students.startsWith('Custom') && (
                        <div className="sm:col-span-2 rounded-xl border border-[#0077F5]/30 bg-[#0077F5]/[0.06] dark:bg-[#0077F5]/10 p-4">
                          <label className="mb-1.5 block text-sm font-bold text-[#0077F5]">
                            Enter Custom Student Capacity (1500+ / Any Count) <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="number"
                            min={1}
                            required
                            value={demoForm.customStudentsCount}
                            onChange={(e) =>
                              setDemoForm({ ...demoForm, customStudentsCount: e.target.value })
                            }
                            placeholder="e.g., 2400 students across 3 campuses"
                            className={INPUT_CLASS}
                          />
                        </div>
                      )}
                      <div>
                        <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                          Number of Teachers (Optional)
                        </label>
                        <select
                          value={demoForm.teachers}
                          onChange={(e) => setDemoForm({ ...demoForm, teachers: e.target.value })}
                          className={INPUT_CLASS}
                        >
                          <option value="">Select teacher count</option>
                          {DEMO_TEACHER_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                            Preferred Date
                          </label>
                          <input
                            type="date"
                            value={demoForm.preferredDate}
                            onChange={(e) =>
                              setDemoForm({ ...demoForm, preferredDate: e.target.value })
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                            Preferred Time
                          </label>
                          <select
                            value={demoForm.preferredTime}
                            onChange={(e) =>
                              setDemoForm({ ...demoForm, preferredTime: e.target.value })
                            }
                            className={INPUT_CLASS}
                          >
                            <option value="">Select time</option>
                            {DEMO_TIME_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="mb-2.5 block text-sm font-semibold text-[#12151C] dark:text-white">
                        Features You Want to Explore (Optional)
                      </label>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
                        {DEMO_FEATURE_OPTIONS.map((feature) => {
                          const checked = demoForm.features.includes(feature);
                          return (
                            <label
                              key={feature}
                              className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-sm cursor-pointer transition-colors ${
                                checked
                                  ? 'border-[#0077F5] bg-[#0077F5]/10 font-semibold text-[#12151C] dark:text-white'
                                  : 'border-[#D8E0EC] dark:border-white/15 bg-white dark:bg-[#141821] text-[#475569] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.05]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleDemoFeature(feature)}
                                className="h-4 w-4 accent-[#0077F5]"
                              />
                              <span>{feature}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-[#12151C] dark:text-white">
                        Additional Requirements (Optional)
                      </label>
                      <textarea
                        rows={3}
                        value={demoForm.requirements}
                        onChange={(e) => setDemoForm({ ...demoForm, requirements: e.target.value })}
                        placeholder="Tell us about your school's requirements."
                        className={INPUT_CLASS}
                      />
                    </div>

                    <div className="pt-2">
                      <MotionButton
                        type="submit"
                        variant="primary"
                        className="px-8 py-3.5 text-[15px]"
                      >
                        Request My Demo
                        <ArrowRight className="h-4.5 w-4.5" />
                      </MotionButton>
                    </div>
                  </form>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* 5. SALES & SUPPORT CONTACT SECTION */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
              How Can We Help You?
            </h2>
          </RevealBlock>
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {SALES_SUPPORT_CARDS.map((card, idx) => (
              <PremiumCard
                key={card.title}
                variant="light"
                delay={(idx % 3) * 0.07}
                className="flex flex-col justify-between p-7"
              >
                <div>
                  <InteractiveIconBadge
                    icon={card.primary}
                    alternateIcon={card.alt}
                    variant="light"
                    size="md"
                    label={`Flip icon for ${card.title}`}
                  />
                  <h3 className="mt-5 font-display text-xl font-bold text-[#12151C] dark:text-white">
                    {card.title}
                  </h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                    {card.description}
                  </p>
                </div>
                <div className="mt-6 border-t border-slate-100 dark:border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={() => scrollToForms(card.tab, card.enquiryType)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0077F5] hover:text-[#0065D1] dark:hover:text-blue-400 cursor-pointer"
                  >
                    {card.cta}
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                </div>
              </PremiumCard>
            ))}
          </div>
        </div>
      </section>

      {/* 6. WHY CONTACT DEVNIXEDU */}
      <section className="border-b border-[#E5EAF2] dark:border-white/10 bg-white dark:bg-[#0D1016] py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="max-w-2xl">
            <p className="text-sm font-semibold text-[#0077F5]">Why Contact DevNixEdu?</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
              We&apos;re Ready to Support Your School
            </h2>
          </RevealBlock>
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {WHY_CONTACT_POINTS.map((item, idx) => (
              <PremiumCard
                key={item.title}
                variant="subtle"
                delay={idx * 0.06}
                className="p-6"
              >
                <InteractiveIconBadge
                  icon={item.primary}
                  alternateIcon={item.alt}
                  variant="light"
                  size="sm"
                  label={`Flip icon for ${item.title}`}
                />
                <h3 className="mt-4 font-display text-base font-bold text-[#12151C] dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-slate-300">{item.description}</p>
              </PremiumCard>
            ))}
          </div>
        </div>
      </section>

      {/* 7 & 8. OFFICE LOCATION + PARENT COMPANY */}
      <section className="bg-hero-surface border-b border-[#E5EAF2] dark:border-white/10 py-12 text-[#12151C] dark:text-white lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <PremiumCard variant="light" className="rounded-3xl p-8 sm:p-10">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm font-semibold text-[#0077F5]">Office Location</p>
                <InteractiveIconBadge
                  icon={MapPin}
                  alternateIcon={Navigation}
                  variant="light"
                  size="sm"
                  label="Flip Office Location icon"
                />
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#12151C] dark:text-white sm:text-3xl">
                Visit Our Office
              </h2>
              <p className="mt-2.5 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                We&apos;d be happy to connect with you and discuss your school&apos;s digital
                management requirements.
              </p>

              <dl className="mt-6 space-y-3 border-y border-[#E5EAF2] dark:border-white/10 py-6 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#64748B] dark:text-slate-400">Company</dt>
                  <dd className="font-semibold text-[#12151C] dark:text-white">
                    <DevNixProLink className="font-semibold text-[#12151C] dark:text-white hover:text-[#0077F5] underline-offset-4 hover:underline transition-colors" />
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#64748B] dark:text-slate-400">Product</dt>
                  <dd className="font-semibold text-[#12151C] dark:text-white">
                    DevNixEdu – School Management Software
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#64748B] dark:text-slate-400">Office Address</dt>
                  <dd className="text-right text-[#334155] dark:text-slate-200">{CONTACT_DETAILS.address}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#64748B] dark:text-slate-400">City &amp; Country</dt>
                  <dd className="text-[#334155] dark:text-slate-200">
                    {CONTACT_DETAILS.city}, {CONTACT_DETAILS.country}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#64748B] dark:text-slate-400">Phone / WhatsApp</dt>
                  <dd className="font-semibold tabular-nums text-[#0077F5]">
                    <a href={buildCallHref()} className="hover:underline">
                      {CONTACT_DETAILS.phoneDisplay}
                    </a>
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#64748B] dark:text-slate-400">Business Hours</dt>
                  <dd className="text-right text-[#334155] dark:text-slate-200">
                    {CONTACT_DETAILS.workingDays}, {CONTACT_DETAILS.businessHours} (PKT)
                  </dd>
                </div>
              </dl>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <MotionButton
                  type="button"
                  variant="outline"
                  onClick={() => setDirectionsNote((prev) => !prev)}
                  className="px-5 py-3 text-sm"
                >
                  Get Directions
                  <ArrowRight className="h-4 w-4" />
                </MotionButton>
                <a
                  href={buildWhatsAppUrl(
                    'Contact Page — Office Visit',
                    'I would like to schedule a meeting or visit your office regarding DevNixEdu.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#15803D] transition-colors"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>WhatsApp Us</span>
                </a>
                {directionsNote && (
                  <p className="mt-2 w-full text-sm text-[#475569] dark:text-slate-300">
                    {CONTACT_DETAILS.address}, {CONTACT_DETAILS.city}, {CONTACT_DETAILS.country}.
                    Call or WhatsApp {CONTACT_DETAILS.phoneDisplay} for live location pin.
                  </p>
                )}
              </div>
            </PremiumCard>

            <PremiumCard
              variant="light"
              delay={0.08}
              className="flex flex-col justify-between rounded-3xl p-8 sm:p-10"
            >
              <div>
                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm font-semibold text-[#0077F5]">Parent Company</p>
                  <InteractiveIconBadge
                    icon={Building2}
                    alternateIcon={Sparkles}
                    variant="light"
                    size="sm"
                    label="Flip DevNix Pro icon"
                  />
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold text-[#12151C] dark:text-white sm:text-3xl">
                  Developed by{' '}
                  <DevNixProLink className="text-[#12151C] dark:text-white hover:text-[#0077F5] underline-offset-4 hover:underline transition-colors" />
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                  DevNixEdu is engineered and supported by{' '}
                  <DevNixProLink className="font-semibold text-[#0077F5] hover:text-[#0065D1] dark:hover:text-blue-400 underline-offset-4 hover:underline transition-colors" />
                  , a technology and software solutions company focused on practical institutional
                  platforms.
                </p>
                <div className="mt-6 rounded-2xl border border-[#E5EAF2] dark:border-white/10 bg-[#F8FAFD] dark:bg-[#12151C] p-6 space-y-2">
                  <p className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
                    Official DevNixEdu Support Contact
                  </p>
                  <a
                    href={`mailto:${CONTACT_DETAILS.generalEmail}`}
                    className="block font-display text-xl font-bold text-[#12151C] dark:text-white hover:text-[#0077F5] break-all"
                  >
                    {CONTACT_DETAILS.generalEmail}
                  </a>
                  <p className="text-sm font-semibold text-[#0077F5] tabular-nums">
                    Call / SMS / WhatsApp: {CONTACT_DETAILS.phoneDisplay}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    {CONTACT_DETAILS.workingDays} · {CONTACT_DETAILS.businessHours} (PKT)
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <motion.a
                  whileHover={{ y: -1.5 }}
                  whileTap={{ scale: 0.975 }}
                  href={DEVNIX_PRO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-sheen relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-[#0077F5] px-6 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-[#0077F5]/25 hover:bg-[#0065D1] transition-colors"
                >
                  <span>Visit DevNixPro.com</span>
                  <ExternalLink className="h-4 w-4" />
                </motion.a>
                <motion.a
                  whileHover={{ y: -1.5 }}
                  whileTap={{ scale: 0.975 }}
                  href={DEVNIX_PRO_TEAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D8E0EC] dark:border-white/15 bg-white dark:bg-white/5 px-5 py-3.5 text-sm font-semibold text-[#12151C] dark:text-white hover:border-[#0077F5] hover:text-[#0077F5] transition-colors"
                >
                  <span>Meet Our Team</span>
                  <ExternalLink className="h-4 w-4" />
                </motion.a>
                <p className="w-full text-xs text-[#64748B] dark:text-slate-400">
                  Explore our company and digital technology services at devnixpro.com (opens in a
                  new tab).
                </p>
              </div>
            </PremiumCard>
          </div>
        </div>
      </section>

      {/* 9. CONTACT FAQ */}
      <section
        id="contact-faq"
        className="scroll-mt-20 border-b border-[#E5EAF2] dark:border-white/10 bg-[#F6F8FC] dark:bg-[#151923] py-12 lg:py-16"
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <RevealBlock className="mb-8 text-center">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
              Frequently Asked Questions
            </h2>
          </RevealBlock>
          <Accordion items={CONTACT_FAQS} defaultOpenIndex={0} />
        </div>
      </section>

      {/* 10. FINAL CALL TO ACTION */}
      <section className="bg-white dark:bg-[#0D1016] py-12 lg:py-14">
        <RevealBlock className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-4xl">
            Let&apos;s Build a Smarter School Management Experience
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#475569] dark:text-slate-300">
            Every school deserves an organized and efficient way to manage its daily academic and
            administrative activities. Connect with DevNixEdu and discover how a centralized school
            management platform can support your institution.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <MotionButton
              type="button"
              variant="primary"
              onClick={() => scrollToForms('demo')}
              className="px-7 py-3.5 text-[15px]"
            >
              Request a Demo
              <ArrowRight className="h-4.5 w-4.5" />
            </MotionButton>
            <a
              href={DEVNIX_PRO_TEAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-[#D8E0EC] dark:border-white/15 bg-white dark:bg-white/5 px-7 py-3.5 text-[15px] font-semibold text-[#12151C] dark:text-white hover:border-[#0077F5] hover:text-[#0077F5] transition-colors"
            >
              <span>Contact Our Team</span>
              <ExternalLink className="h-4 w-4" />
            </a>
            <a
              href={buildWhatsAppUrl(
                'Contact Page — Bottom CTA',
                'I would like to connect with DevNixEdu regarding school management software.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-6 py-3.5 text-[15px] font-semibold text-white hover:bg-[#15803D] transition-colors"
            >
              <MessageCircle className="h-4.5 w-4.5" />
              <span>WhatsApp {CONTACT_DETAILS.phoneDisplay}</span>
            </a>
          </div>
          <p className="mt-5 text-sm font-medium text-[#64748B] dark:text-slate-400">
            DevNixEdu – A Smarter Way to Manage Your School.
          </p>
        </RevealBlock>
      </section>
    </div>
  );
};
