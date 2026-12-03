import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
} from 'lucide-react';
import {
  buildCallHref,
  buildSmsHref,
  buildWhatsAppUrl,
  CONTACT_DETAILS,
  SOCIAL_LINKS,
} from '../../data/siteContent';
import { LegalPolicyId, NavigateOptions, PageId } from '../../types';
import { DEVNIX_PRO_TEAM_URL, DevNixProLink } from '../ui/BrandMark';
import { MotionButton, PremiumCard } from '../ui/MotionPrimitives';

interface FooterProps {
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
  onOpenDemo: () => void;
}

const SocialBrandIcon: React.FC<{ name: (typeof SOCIAL_LINKS)[number]['name'] }> = ({ name }) => {
  switch (name) {
    case 'LinkedIn':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true">
          <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M8.34 17V10.67H6.24V17H8.34M7.29 9.81A1.22 1.22 0 1 0 7.29 7.37A1.22 1.22 0 0 0 7.29 9.81M17.76 17V13.53C17.76 11.67 16.77 10.52 15.13 10.52C14.12 10.52 13.48 11.08 13.19 11.6V10.67H11.09C11.12 11.27 11.09 17 11.09 17H13.19V13.46C13.19 13.27 13.2 13.08 13.26 12.95C13.41 12.57 13.75 12.18 14.34 12.18C15.1 12.18 15.44 12.76 15.44 13.6V17H17.76Z" />
        </svg>
      );
    case 'Facebook':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true">
          <path d="M13.5 21V12.8H16.2L16.6 9.6H13.5V7.55C13.5 6.62 13.76 6 15.09 6H16.75V3.14C16.46 3.1 15.47 3 14.32 3C11.91 3 10.26 4.47 10.26 7.17V9.6H7.5V12.8H10.26V21H13.5Z" />
        </svg>
      );
    case 'Instagram':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true">
          <path d="M7.8 2H16.2C19.4 2 22 4.6 22 7.8V16.2A5.8 5.8 0 0 1 16.2 22H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2M7.6 4A3.6 3.6 0 0 0 4 7.6V16.4C4 18.39 5.61 20 7.6 20H16.4A3.6 3.6 0 0 0 20 16.4V7.6C20 5.61 18.39 4 16.4 4H7.6M17.25 5.5A1.25 1.25 0 0 1 18.5 6.75A1.25 1.25 0 0 1 17.25 8A1.25 1.25 0 0 1 16 6.75A1.25 1.25 0 0 1 17.25 5.5M12 7A5 5 0 0 1 17 12A5 5 0 0 1 12 17A5 5 0 0 1 7 12A5 5 0 0 1 12 7M12 9A3 3 0 0 0 9 12A3 3 0 0 0 12 15A3 3 0 0 0 15 12A3 3 0 0 0 12 9Z" />
        </svg>
      );
    case 'YouTube':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true">
          <path d="M23.5 6.19A3.02 3.02 0 0 0 21.38 4.05C19.5 3.55 12 3.55 12 3.55C12 3.55 4.5 3.55 2.62 4.05A3.02 3.02 0 0 0 .5 6.19C0 8.08 0 12 0 12C0 12 0 15.92 .5 17.81A3.02 3.02 0 0 0 2.62 19.95C4.5 20.45 12 20.45 12 20.45C12 20.45 19.5 20.45 21.38 19.95A3.02 3.02 0 0 0 23.5 17.81C24 15.92 24 12 24 12C24 12 24 8.08 23.5 6.19M9.6 15.57V8.43L15.82 12L9.6 15.57Z" />
        </svg>
      );
    case 'TikTok':
      return (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true">
          <path d="M19.59 6.69A4.83 4.83 0 0 1 15.82 2H12.4V15.4A2.89 2.89 0 1 1 9.5 12.5A2.9 2.9 0 0 1 10.4 12.64V9.13A6.35 6.35 0 1 0 15.82 15.4V8.69A8.2 8.2 0 0 0 20.5 10.17V6.81A4.85 4.85 0 0 1 19.59 6.69Z" />
        </svg>
      );
  }
};

export const Footer: React.FC<FooterProps> = ({ onNavigate, onOpenDemo }) => {
  const quickLinks: { label: string; action: () => void }[] = [
    { label: 'Home', action: () => onNavigate('home') },
    { label: 'About Us', action: () => onNavigate('about') },
    { label: 'Features', action: () => onNavigate('features') },
    { label: 'Pricing', action: () => onNavigate('pricing') },
    { label: 'Blog', action: () => onNavigate('blog') },
    { label: 'Contact Us', action: () => onNavigate('contact') },
    { label: 'Request a Demo', action: onOpenDemo },
  ];

  const featureLinks: { label: string; featureId?: string }[] = [
    { label: 'Student Management', featureId: 'student-management' },
    { label: 'Teacher Management', featureId: 'teacher-management' },
    { label: 'Attendance Management', featureId: 'attendance-management' },
    { label: 'Fee Management', featureId: 'fee-management' },
    { label: 'Examination Management', featureId: 'examination-results' },
    { label: 'Result Management', featureId: 'examination-results' },
    { label: 'Classes & Sections', featureId: 'classes-sections' },
    { label: 'School Reports', featureId: 'reports-analytics' },
    { label: 'School Dashboard', featureId: 'admin-dashboard' },
    { label: 'Multi-School Management', featureId: 'multi-school-architecture' },
  ];

  const resourceLinks = [
    'School Management Blog',
    'Education Technology Insights',
    'School ERP Guides',
    'School Administration Tips',
    'Student Management Guides',
    'Attendance Management Guides',
    'Fee Management Guides',
    'Help & Support',
  ];

  const legalLinks: { label: string; id: LegalPolicyId }[] = [
    { label: 'Privacy Policy', id: 'privacy-policy' },
    { label: 'Terms & Conditions', id: 'terms-conditions' },
    { label: 'Refund & Cancellation Policy', id: 'refund-policy' },
    { label: 'Cookie Policy', id: 'cookie-policy' },
    { label: 'Data Protection Policy', id: 'data-protection' },
    { label: 'Acceptable Use Policy', id: 'acceptable-use' },
  ];

  const bottomLegalLinks: { label: string; id: LegalPolicyId }[] = [
    { label: 'Privacy Policy', id: 'privacy-policy' },
    { label: 'Terms & Conditions', id: 'terms-conditions' },
    { label: 'Refund Policy', id: 'refund-policy' },
    { label: 'Cookie Policy', id: 'cookie-policy' },
  ];

  const supportLinks: { label: string; action: () => void }[] = [
    {
      label: 'DevNixEdu Support Center',
      action: () =>
        onNavigate('contact', { enquiryType: 'Technical Support', sectionId: 'contact-forms' }),
    },
    { label: 'Request a Demo', action: onOpenDemo },
    {
      label: 'Sales Enquiries',
      action: () =>
        onNavigate('contact', { enquiryType: 'Sales Enquiry', sectionId: 'contact-forms' }),
    },
    {
      label: 'Technical Assistance',
      action: () =>
        onNavigate('contact', { enquiryType: 'Technical Support', sectionId: 'contact-forms' }),
    },
    { label: 'Subscription Information', action: () => onNavigate('pricing') },
    {
      label: 'Report an Issue',
      action: () =>
        onNavigate('contact', { enquiryType: 'Technical Support', sectionId: 'contact-forms' }),
    },
  ];

  return (
    <footer className="border-t border-[#E5EAF2] bg-[#F6F8FC] text-[#12151C] transition-colors duration-200 dark:border-white/10 dark:bg-[#12151C] dark:text-white">
      {/* 10. Footer Call to Action Banner */}
      <div className="border-b border-[#E5EAF2] dark:border-white/10">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <PremiumCard
            variant="light"
            className="flex flex-col items-start justify-between gap-6 rounded-3xl p-7 md:flex-row md:items-center md:p-9"
          >
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#12151C] dark:text-white sm:text-3xl">
                Ready to Manage Your School Smarter?
              </h2>
              <p className="mt-2.5 text-[15px] leading-relaxed text-[#475569] dark:text-slate-300">
                Discover how DevNixEdu can help your institution organize student records, manage
                attendance, track fees, and simplify academic administration. Start your digital
                school management journey today.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3.5 shrink-0">
              <MotionButton
                type="button"
                variant="primary"
                onClick={onOpenDemo}
                className="px-6 py-3 text-sm"
              >
                Request a Demo
                <ArrowRight className="h-4 w-4" />
              </MotionButton>
              <MotionButton
                type="button"
                variant="outline"
                onClick={() => onNavigate('pricing')}
                className="px-6 py-3 text-sm"
              >
                Explore Pricing
              </MotionButton>
            </div>
          </PremiumCard>
        </div>
      </div>

      {/* Main Footer Grid: 4 Columns */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {/* 4 Primary Footer Columns */}
        <div className="grid grid-cols-1 gap-8 pb-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Quick Links */}
          <div>
            <h3 className="font-display text-sm font-semibold text-[#12151C] dark:text-white">
              Quick Links
            </h3>
            <ul className="mt-4 space-y-2.5">
              {quickLinks.map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={link.action}
                    className="text-sm text-[#475569] hover:text-[#0077F5] dark:text-slate-300 dark:hover:text-[#0077F5] transition-colors cursor-pointer"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
              <li>
                <a
                  href={DEVNIX_PRO_TEAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-[#475569] hover:text-[#0077F5] dark:text-slate-300 dark:hover:text-[#0077F5] transition-colors"
                >
                  <span>Our Team (DevNix Pro)</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>

          {/* Column 2: School Management Features */}
          <div>
            <h3 className="font-display text-sm font-semibold text-[#12151C] dark:text-white">
              School Management Features
            </h3>
            <ul className="mt-4 space-y-2.5">
              {featureLinks.map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={() => onNavigate('features', { featureId: item.featureId })}
                    className="text-sm text-[#475569] hover:text-[#0077F5] dark:text-slate-300 dark:hover:text-[#0077F5] transition-colors text-left cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => onNavigate('features')}
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#0077F5] hover:text-[#0065D1] dark:hover:text-blue-400 cursor-pointer"
            >
              Explore All Features
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Column 3: Useful Resources */}
          <div>
            <h3 className="font-display text-sm font-semibold text-[#12151C] dark:text-white">
              Resources
            </h3>
            <ul className="mt-4 space-y-2.5">
              {resourceLinks.map((label) => (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => {
                      if (label === 'Help & Support') {
                        onNavigate('contact', {
                          enquiryType: 'Technical Support',
                          sectionId: 'contact-forms',
                        });
                      } else if (label === 'Fee Management Guides') {
                        onNavigate('blog', { blogSlug: 'streamlining-school-fee-collection' });
                      } else if (label === 'Attendance Management Guides') {
                        onNavigate('blog', { blogSlug: 'daily-digital-attendance-insights' });
                      } else if (label === 'School ERP Guides') {
                        onNavigate('blog', { blogSlug: 'multi-school-saas-architecture-guide' });
                      } else if (
                        label === 'School Administration Tips' ||
                        label === 'Student Management Guides'
                      ) {
                        onNavigate('blog', { blogSlug: 'digital-school-administration' });
                      } else {
                        onNavigate('blog');
                      }
                    }}
                    className="text-sm text-[#475569] hover:text-[#0077F5] dark:text-slate-300 dark:hover:text-[#0077F5] transition-colors text-left cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Get in Touch */}
          <div>
            <h3 className="font-display text-sm font-semibold text-[#12151C] dark:text-white">
              Get in Touch
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
              Have questions about DevNixEdu? Our team is ready to help you find the right school
              management solution.
            </p>
            <div className="mt-4 space-y-2.5 text-sm text-[#475569] dark:text-slate-300">
              <p className="font-medium text-[#12151C] dark:text-white">
                <DevNixProLink className="text-[#12151C] hover:text-[#0077F5] dark:text-white dark:hover:text-[#0077F5] transition-colors underline-offset-4 hover:underline" />{' '}
                · {CONTACT_DETAILS.product}
              </p>

              <a
                href={`mailto:${CONTACT_DETAILS.generalEmail}`}
                className="flex items-start gap-2.5 hover:text-[#0077F5] transition-colors"
              >
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#0077F5]" />
                <span className="text-xs font-medium break-all">{CONTACT_DETAILS.generalEmail}</span>
              </a>

              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#0077F5]" />
                <div className="text-xs space-y-1">
                  <a
                    href={buildCallHref()}
                    className="font-bold text-[#12151C] dark:text-white hover:text-[#0077F5] tabular-nums"
                  >
                    {CONTACT_DETAILS.phoneDisplay}
                  </a>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <a
                      href={buildCallHref()}
                      className="font-semibold text-[#0077F5] hover:underline"
                    >
                      Call
                    </a>
                    <span className="text-slate-400">·</span>
                    <a
                      href={buildSmsHref('Footer Contact')}
                      className="inline-flex items-center gap-1 font-semibold text-[#475569] dark:text-slate-300 hover:text-[#0077F5]"
                    >
                      <MessageSquare className="h-3 w-3" />
                      SMS
                    </a>
                    <span className="text-slate-400">·</span>
                    <a
                      href={buildWhatsAppUrl(
                        'Footer — Get in Touch',
                        'I would like to speak with the DevNixEdu team regarding school management software.'
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#16A34A] hover:underline"
                    >
                      <MessageCircle className="h-3 w-3" />
                      WhatsApp
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0077F5]" />
                <p className="text-xs leading-relaxed">
                  {CONTACT_DETAILS.address}, {CONTACT_DETAILS.city}, {CONTACT_DETAILS.country}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <a
                href={DEVNIX_PRO_TEAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E0EC] bg-white px-4 py-2 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10 transition-colors"
              >
                <span>Contact Our Team</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={buildWhatsAppUrl(
                  'Footer Quick WhatsApp',
                  'I would like quick information about DevNixEdu.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#15803D] transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        </div>

        {/* Secondary Row: Legal & Policies, Customer Support, Social Media */}
        <div className="grid grid-cols-1 gap-8 border-t border-[#E5EAF2] dark:border-white/10 pt-8 md:grid-cols-3">
          {/* Legal & Policies */}
          <div>
            <h4 className="font-display text-sm font-semibold text-[#12151C] dark:text-white">
              Legal &amp; Policies
            </h4>
            <p className="mt-2 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
              Combined DevNix Pro &amp; DevNixEdu policies explaining data protection, privacy,
              billing terms, refunds, cookies, and acceptable platform usage.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
              {legalLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate('legal', { legalPolicy: item.id })}
                  className="text-xs font-medium text-[#475569] hover:text-[#0077F5] dark:text-slate-300 dark:hover:text-[#0077F5] transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Customer Support Links (DevNixEdu Support) */}
          <div>
            <h4 className="font-display text-sm font-semibold text-[#12151C] dark:text-white">
              Need Assistance?
            </h4>
            <p className="mt-2 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
              Direct DevNixEdu support for school onboarding, demo bookings, subscriptions, and
              technical assistance.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
              {supportLinks.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.action}
                  className="text-xs font-medium text-[#475569] hover:text-[#0077F5] dark:text-slate-300 dark:hover:text-[#0077F5] transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() =>
                  onNavigate('contact', {
                    enquiryType: 'Technical Support',
                    sectionId: 'contact-forms',
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0077F5] hover:text-[#0065D1] dark:hover:text-blue-400 cursor-pointer"
              >
                Get DevNixEdu Support
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <a
                href={buildWhatsAppUrl(
                  'Footer — Customer Support',
                  'I need DevNixEdu customer support assistance.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A] hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>WhatsApp Support</span>
              </a>
            </div>
          </div>

          {/* Social Media Links (LinkedIn: DevNix Pro Company Page; FB/IG/YT/TikTok: Official DevNixEdu Pages) */}
          <div>
            <h4 className="font-display text-sm font-semibold text-[#12151C] dark:text-white">
              Follow Us
            </h4>
            <p className="mt-2 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
              Connect with our company{' '}
              <DevNixProLink className="font-semibold text-[#0077F5] hover:underline" /> on
              LinkedIn and follow official <strong className="text-[#12151C] dark:text-white">DevNixEdu</strong>{' '}
              pages on Facebook, Instagram, YouTube &amp; TikTok.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {SOCIAL_LINKS.map((social) => (
                <motion.a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`${social.name} — ${social.pageLabel}`}
                  aria-label={`${social.name} — ${social.pageLabel}`}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.96 }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E0EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:border-[#0077F5] hover:bg-[#0077F5]/10 hover:text-[#0077F5] dark:border-white/15 dark:bg-transparent dark:text-slate-200 dark:hover:border-[#0077F5] dark:hover:bg-[#0077F5]/10 dark:hover:text-white transition-colors"
                >
                  <SocialBrandIcon name={social.name} />
                  <span>{social.name}</span>
                  <ExternalLink className="h-3 w-3 opacity-55" />
                </motion.a>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 11. Footer Bottom Bar */}
      <div className="border-t border-[#E5EAF2] bg-white dark:border-white/10 dark:bg-[#0D1016]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-[#64748B] dark:text-slate-400 sm:px-6 md:flex-row lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center md:justify-start">
            <span className="text-[#334155] dark:text-slate-300">
              © 2026 DevNixEdu. All Rights Reserved.
            </span>
            <span aria-hidden="true">·</span>
            <span>
              A Product of{' '}
              <DevNixProLink className="font-semibold text-[#12151C] hover:text-[#0077F5] dark:text-white dark:hover:text-[#0077F5] transition-colors underline-offset-4 hover:underline" />
              .
            </span>
            <span aria-hidden="true">·</span>
            <a
              href={buildCallHref()}
              className="font-semibold text-[#334155] dark:text-slate-300 hover:text-[#0077F5] tabular-nums"
            >
              {CONTACT_DETAILS.phoneDisplay}
            </a>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {bottomLegalLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate('legal', { legalPolicy: item.id })}
                className="hover:text-[#12151C] dark:hover:text-white transition-colors cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="hover:text-[#12151C] dark:hover:text-white transition-colors cursor-pointer"
            >
              Contact Us
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
