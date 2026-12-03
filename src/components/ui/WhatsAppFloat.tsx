import React from 'react';
import { MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl, CONTACT_DETAILS } from '../../data/siteContent';
import { PageId } from '../../types';

interface WhatsAppFloatProps {
  activePage: PageId;
}

const PAGE_LABELS: Record<PageId, string> = {
  home: 'Home Page',
  about: 'About Us Page',
  features: 'Features & ERP Modules Page',
  pricing: 'Pricing & Plans Page',
  blog: 'Blog & Guides Page',
  contact: 'Contact & Support Page',
  legal: 'Legal & Policies Page',
  login: 'Login Portal',
  dashboard: 'School Admin Dashboard',
};

export const WhatsAppFloat: React.FC<WhatsAppFloatProps> = ({ activePage }) => {
  const pageContext = PAGE_LABELS[activePage] || 'Website';
  const href = buildWhatsAppUrl(
    pageContext,
    'I would like quick information about DevNixEdu School Management Software.'
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat with DevNixEdu on WhatsApp (${CONTACT_DETAILS.phoneDisplay})`}
      title={`WhatsApp DevNixEdu: ${CONTACT_DETAILS.phoneDisplay}`}
      className="no-print group fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-2xl bg-[#16A34A] px-4 py-3 text-white shadow-xl shadow-[#16A34A]/30 ring-1 ring-white/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#15803D]"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
        <MessageCircle className="h-5 w-5" />
      </span>
      <span className="hidden sm:flex flex-col text-left leading-tight">
        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">
          WhatsApp Us
        </span>
        <span className="text-xs font-extrabold tabular-nums text-white">
          {CONTACT_DETAILS.phoneDisplay}
        </span>
      </span>
    </a>
  );
};
