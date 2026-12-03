import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Cloud,
  Code2,
  Cpu,
  Edit3,
  ExternalLink,
  Globe,
  Layers,
  Link2,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  Palette,
  Phone,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { usePlatformStore } from '../../context/PlatformStoreContext';
import {
  DevNixBacklinkItem,
  DevNixCompanyProfile,
  DevNixServiceCategory,
  DevNixServiceItem,
  UserRole,
} from '../../types';
import { AdminModalShell } from './SuperAdminModals';

interface DevNixCompanyHubProps {
  activeRole: UserRole;
  activeSchoolName?: string | null;
  onToast: (msg: string) => void;
}

const inputClass =
  'w-full rounded-xl border border-[#D8E0EC] bg-white px-3.5 py-2.5 text-sm text-[#12151C] placeholder:text-slate-400 transition-colors focus:border-[#0077F5] focus:outline-none focus:ring-2 focus:ring-[#0077F5]/15';
const labelClass = 'mb-1.5 block text-xs font-semibold text-[#334155]';

function getServiceIcon(service: DevNixServiceItem) {
  const t = `${service.title} ${service.category}`.toLowerCase();
  if (t.includes('ai') || t.includes('modern tech')) return Cpu;
  if (t.includes('business') || t.includes('e-commerce') || t.includes('erp')) return Briefcase;
  if (t.includes('mobile') || t.includes('app')) return Smartphone;
  if (t.includes('ui/ux') || t.includes('design') || t.includes('brand') || t.includes('creative'))
    return Palette;
  if (t.includes('marketing') || t.includes('seo') || t.includes('growth')) return Megaphone;
  if (t.includes('cloud')) return Cloud;
  if (t.includes('saas')) return Layers;
  return Code2;
}

const BacklinkPlatformIcon: React.FC<{ platform: string }> = ({ platform }) => {
  const key = platform.toLowerCase();
  if (key.includes('linkedin')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
        <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M8.34 17V10.67H6.24V17H8.34M7.29 9.81A1.22 1.22 0 1 0 7.29 7.37A1.22 1.22 0 0 0 7.29 9.81M17.76 17V13.53C17.76 11.67 16.77 10.52 15.13 10.52C14.12 10.52 13.48 11.08 13.19 11.6V10.67H11.09C11.12 11.27 11.09 17 11.09 17H13.19V13.46C13.19 13.27 13.2 13.08 13.26 12.95C13.41 12.57 13.75 12.18 14.34 12.18C15.1 12.18 15.44 12.76 15.44 13.6V17H17.76Z" />
      </svg>
    );
  }
  if (key.includes('facebook')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
        <path d="M13.5 21V12.8H16.2L16.6 9.6H13.5V7.55C13.5 6.62 13.76 6 15.09 6H16.75V3.14C16.46 3.1 15.47 3 14.32 3C11.91 3 10.26 4.47 10.26 7.17V9.6H7.5V12.8H10.26V21H13.5Z" />
      </svg>
    );
  }
  if (key.includes('instagram')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
        <path d="M7.8 2H16.2C19.4 2 22 4.6 22 7.8V16.2A5.8 5.8 0 0 1 16.2 22H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2M7.6 4A3.6 3.6 0 0 0 4 7.6V16.4C4 18.39 5.61 20 7.6 20H16.4A3.6 3.6 0 0 0 20 16.4V7.6C20 5.61 18.39 4 16.4 4H7.6M17.25 5.5A1.25 1.25 0 0 1 18.5 6.75A1.25 1.25 0 0 1 17.25 8A1.25 1.25 0 0 1 16 6.75A1.25 1.25 0 0 1 17.25 5.5M12 7A5 5 0 0 1 17 12A5 5 0 0 1 12 17A5 5 0 0 1 7 12A5 5 0 0 1 12 7M12 9A3 3 0 0 0 9 12A3 3 0 0 0 12 15A3 3 0 0 0 15 12A3 3 0 0 0 12 9Z" />
      </svg>
    );
  }
  if (key.includes('youtube')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
        <path d="M23.5 6.19A3.02 3.02 0 0 0 21.38 4.05C19.5 3.55 12 3.55 12 3.55C12 3.55 4.5 3.55 2.62 4.05A3.02 3.02 0 0 0 .5 6.19C0 8.08 0 12 0 12C0 12 0 15.92 .5 17.81A3.02 3.02 0 0 0 2.62 19.95C4.5 20.45 12 20.45 12 20.45C12 20.45 19.5 20.45 21.38 19.95A3.02 3.02 0 0 0 23.5 17.81C24 15.92 24 12 24 12C24 12 24 8.08 23.5 6.19M9.6 15.57V8.43L15.82 12L9.6 15.57Z" />
      </svg>
    );
  }
  if (key.includes('tiktok')) {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
        <path d="M19.59 6.69A4.83 4.83 0 0 1 15.82 2H12.4V15.4A2.89 2.89 0 1 1 9.5 12.5A2.9 2.9 0 0 1 10.4 12.64V9.13A6.35 6.35 0 1 0 15.82 15.4V8.69A8.2 8.2 0 0 0 20.5 10.17V6.81A4.85 4.85 0 0 1 19.59 6.69Z" />
      </svg>
    );
  }
  if (key.includes('team')) return <Users className="h-4 w-4 shrink-0" />;
  if (key.includes('product')) return <Layers className="h-4 w-4 shrink-0" />;
  return <Globe className="h-4 w-4 shrink-0" />;
};

function sanitizeExternalUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return 'https://devnixpro.com';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function formatDisplayHost(url: string): string {
  try {
    const parsed = new URL(sanitizeExternalUrl(url));
    return `${parsed.hostname.replace(/^www\./, '')}${parsed.pathname === '/' ? '' : parsed.pathname}`;
  } catch {
    return url;
  }
}

/* ============================================================================
   SUPER ADMIN LIVE EDITOR MODAL FOR DEVNIX PRO COMPANY PROFILE
   ============================================================================ */
const CompanyProfileEditorModal: React.FC<{
  profile: DevNixCompanyProfile;
  onClose: () => void;
  onSave: (updated: DevNixCompanyProfile) => void;
  onReset: () => void;
}> = ({ profile, onClose, onSave, onReset }) => {
  const [editorTab, setEditorTab] = useState<'ceo-about' | 'services' | 'backlinks'>('ceo-about');
  const [draft, setDraft] = useState<DevNixCompanyProfile>(() => ({
    ...profile,
    services: profile.services.map((s) => ({ ...s, deliverables: [...s.deliverables] })),
    backlinks: profile.backlinks.map((b) => ({ ...b })),
  }));

  const handleCeoPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        const maxSide = 480;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setDraft((prev) => ({ ...prev, ceoPhotoUrl: canvas.toDataURL('image/jpeg', 0.86) }));
        } else {
          setDraft((prev) => ({ ...prev, ceoPhotoUrl: dataUrl }));
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const updateService = (id: string, patch: Partial<DevNixServiceItem>) => {
    setDraft((prev) => ({
      ...prev,
      services: prev.services.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const addService = () => {
    const newItem: DevNixServiceItem = {
      id: `srv-${Date.now()}`,
      title: 'New Technology Service',
      category: 'Engineering',
      summary: 'Custom software and digital engineering tailored to institutional requirements.',
      deliverables: ['Requirement Analysis', 'Production Delivery', 'Ongoing Support'],
      url: draft.websiteUrl || 'https://devnixpro.com',
    };
    setDraft((prev) => ({ ...prev, services: [...prev.services, newItem] }));
  };

  const removeService = (id: string) => {
    setDraft((prev) => ({ ...prev, services: prev.services.filter((s) => s.id !== id) }));
  };

  const updateBacklink = (id: string, patch: Partial<DevNixBacklinkItem>) => {
    setDraft((prev) => ({
      ...prev,
      backlinks: prev.backlinks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const addBacklink = () => {
    const newItem: DevNixBacklinkItem = {
      id: `bl-${Date.now()}`,
      label: 'DevNix Pro Official Link',
      platform: 'Website',
      url: 'https://devnixpro.com',
      description: 'Official DevNix Pro company resource.',
    };
    setDraft((prev) => ({ ...prev, backlinks: [...prev.backlinks, newItem] }));
  };

  const removeBacklink = (id: string) => {
    setDraft((prev) => ({ ...prev, backlinks: prev.backlinks.filter((b) => b.id !== id) }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.companyName.trim() || !draft.ceoName.trim()) return;
    onSave({
      ...draft,
      companyName: draft.companyName.trim(),
      ceoName: draft.ceoName.trim(),
      websiteUrl: sanitizeExternalUrl(draft.websiteUrl),
      teamUrl: sanitizeExternalUrl(draft.teamUrl),
      productUrl: sanitizeExternalUrl(draft.productUrl),
      ceoLinkedInUrl: sanitizeExternalUrl(draft.ceoLinkedInUrl),
      services: draft.services.map((s) => ({
        ...s,
        title: s.title.trim() || 'DevNix Pro Service',
        url: sanitizeExternalUrl(s.url),
      })),
      backlinks: draft.backlinks.map((b) => ({
        ...b,
        label: b.label.trim() || b.platform,
        url: sanitizeExternalUrl(b.url),
      })),
    });
  };

  return (
    <AdminModalShell
      badge="Super Admin Live Company Sync"
      icon={Building2}
      title="Edit DevNix Pro Company Hub"
      subtitle="Changes sync live to the DevNix Pro section across all 8 admin and user panels."
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Segmented Editor Navigation */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1">
          {(
            [
              { id: 'ceo-about', label: 'CEO & Company About' },
              { id: 'services', label: `IT Services (${draft.services.length})` },
              { id: 'backlinks', label: `Official Backlinks (${draft.backlinks.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setEditorTab(t.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                editorTab === t.id
                  ? 'bg-[#12151C] text-white'
                  : 'text-[#475569] hover:text-[#12151C]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: CEO & COMPANY OVERVIEW */}
        {editorTab === 'ceo-about' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EEF2F7] pb-4">
                <div className="flex items-center gap-3.5">
                  {draft.ceoPhotoUrl ? (
                    <img
                      src={draft.ceoPhotoUrl}
                      alt={draft.ceoName}
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 shrink-0 rounded-xl border border-[#D8E0EC] object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#12151C] font-display text-base font-bold text-white">
                      {draft.ceoName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="text-xs font-bold text-[#12151C]">CEO Executive Portrait</p>
                    <p className="text-[11px] text-[#64748B]">
                      Upload a square or portrait studio photo. Automatically optimized for all panels.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer whitespace-nowrap">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload CEO Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCeoPhotoUpload}
                      className="hidden"
                    />
                  </label>
                  {draft.ceoPhotoUrl && (
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, ceoPhotoUrl: undefined })}
                      className="rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>CEO Full Name *</label>
                  <input
                    required
                    value={draft.ceoName}
                    onChange={(e) => setDraft({ ...draft, ceoName: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>CEO Title / Designation</label>
                  <input
                    value={draft.ceoTitle}
                    onChange={(e) => setDraft({ ...draft, ceoTitle: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>CEO Vision Quote</label>
                  <textarea
                    rows={2}
                    value={draft.ceoQuote}
                    onChange={(e) => setDraft({ ...draft, ceoQuote: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>CEO Leadership Bio</label>
                  <textarea
                    rows={2}
                    value={draft.ceoBio}
                    onChange={(e) => setDraft({ ...draft, ceoBio: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>CEO / Company LinkedIn URL</label>
                  <input
                    value={draft.ceoLinkedInUrl}
                    onChange={(e) => setDraft({ ...draft, ceoLinkedInUrl: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5 space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#12151C]">
                Company Overview &amp; Headquarters Contact
              </h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Company Name *</label>
                  <input
                    required
                    value={draft.companyName}
                    onChange={(e) => setDraft({ ...draft, companyName: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Company Tagline</label>
                  <input
                    value={draft.tagline}
                    onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Hero Introduction Summary</label>
                  <textarea
                    rows={2}
                    value={draft.heroSummary}
                    onChange={(e) => setDraft({ ...draft, heroSummary: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>About DevNix Pro</label>
                  <textarea
                    rows={3}
                    value={draft.aboutStory}
                    onChange={(e) => setDraft({ ...draft, aboutStory: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Official Website URL</label>
                  <input
                    value={draft.websiteUrl}
                    onChange={(e) => setDraft({ ...draft, websiteUrl: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Team Page URL</label>
                  <input
                    value={draft.teamUrl}
                    onChange={(e) => setDraft({ ...draft, teamUrl: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Phone Number</label>
                  <input
                    value={draft.phoneDisplay}
                    onChange={(e) => setDraft({ ...draft, phoneDisplay: e.target.value })}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Company Email</label>
                  <input
                    type="email"
                    value={draft.email}
                    onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Office Address</label>
                  <input
                    value={draft.address}
                    onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Markets Served</label>
                  <input
                    value={draft.marketsServed}
                    onChange={(e) => setDraft({ ...draft, marketsServed: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Business Hours</label>
                  <input
                    value={draft.businessHours}
                    onChange={(e) => setDraft({ ...draft, businessHours: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SERVICES MANAGER */}
        {editorTab === 'services' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#64748B]">
                Manage DevNix Pro IT services displayed inside every school &amp; staff panel.
              </p>
              <button
                type="button"
                onClick={addService}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Service</span>
              </button>
            </div>
            {draft.services.map((srv, idx) => (
              <div
                key={srv.id}
                className="rounded-2xl border border-[#E2E8F2] bg-white p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0077F5]">
                    Service {String(idx + 1).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeService(srv.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Remove</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>Service Title</label>
                    <input
                      value={srv.title}
                      onChange={(e) => updateService(srv.id, { title: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Category</label>
                    <select
                      value={srv.category}
                      onChange={(e) =>
                        updateService(srv.id, {
                          category: e.target.value as DevNixServiceCategory,
                        })
                      }
                      className={inputClass}
                    >
                      <option value="Engineering">Engineering</option>
                      <option value="Design & Growth">Design &amp; Growth</option>
                      <option value="Cloud & ERP">Cloud &amp; ERP</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Service Summary</label>
                    <textarea
                      rows={2}
                      value={srv.summary}
                      onChange={(e) => updateService(srv.id, { summary: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Deliverables (comma-separated)</label>
                    <input
                      value={srv.deliverables.join(', ')}
                      onChange={(e) =>
                        updateService(srv.id, {
                          deliverables: e.target.value
                            .split(',')
                            .map((d) => d.trim())
                            .filter(Boolean),
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Reference Backlink URL</label>
                    <input
                      value={srv.url}
                      onChange={(e) => updateService(srv.id, { url: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: OFFICIAL BACKLINKS MANAGER */}
        {editorTab === 'backlinks' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#64748B]">
                Manage official DevNix Pro &amp; DevNixEdu website, team, and social backlinks.
              </p>
              <button
                type="button"
                onClick={addBacklink}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Backlink</span>
              </button>
            </div>
            {draft.backlinks.map((bl) => (
              <div
                key={bl.id}
                className="rounded-2xl border border-[#E2E8F2] bg-white p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#12151C]">{bl.platform}</span>
                  <button
                    type="button"
                    onClick={() => removeBacklink(bl.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Remove</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={labelClass}>Platform</label>
                    <input
                      value={bl.platform}
                      onChange={(e) => updateBacklink(bl.id, { platform: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Display Title</label>
                    <input
                      value={bl.label}
                      onChange={(e) => updateBacklink(bl.id, { label: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass}>Destination URL</label>
                    <input
                      value={bl.url}
                      onChange={(e) => updateBacklink(bl.id, { url: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Short Description</label>
                    <input
                      value={bl.description}
                      onChange={(e) => updateBacklink(bl.id, { description: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F2] pt-4">
          <button
            type="button"
            onClick={() => {
              onReset();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E0EC] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#475569] hover:border-[#12151C] hover:text-[#12151C] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restore Defaults</span>
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#D8E0EC] bg-white px-4 py-2.5 text-xs font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save &amp; Sync All Panels</span>
            </button>
          </div>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* ============================================================================
   MAIN IN-DASHBOARD DEVNIX PRO COMPANY HUB (SHARED ACROSS ALL 8 ROLE PANELS)
   ============================================================================ */
export const DevNixCompanyHub: React.FC<DevNixCompanyHubProps> = ({
  activeRole,
  activeSchoolName,
  onToast,
}) => {
  const store = usePlatformStore();
  const profile = store.companyProfile;
  const isSuperAdmin = activeRole === 'Super Admin';

  const [categoryFilter, setCategoryFilter] = useState<'All' | DevNixServiceCategory>('All');
  const [editorOpen, setEditorOpen] = useState(false);
  const [ceoImageFailed, setCeoImageFailed] = useState(false);

  const filteredServices = useMemo(() => {
    if (categoryFilter === 'All') return profile.services;
    return profile.services.filter((s) => s.category === categoryFilter);
  }, [profile.services, categoryFilter]);

  const categoryCounts = useMemo(
    () => ({
      All: profile.services.length,
      Engineering: profile.services.filter((s) => s.category === 'Engineering').length,
      'Design & Growth': profile.services.filter((s) => s.category === 'Design & Growth').length,
      'Cloud & ERP': profile.services.filter((s) => s.category === 'Cloud & ERP').length,
    }),
    [profile.services]
  );

  const buildServiceWhatsAppHref = (serviceName: string) => {
    const context = activeSchoolName
      ? `${activeRole} at ${activeSchoolName}`
      : `${activeRole} Dashboard`;
    const msg = `Assalam-o-Alaikum DevNix Pro Team! I am reaching out from the DevNixEdu ${context} regarding "${serviceName}". Please share details and consultation availability.`;
    return `https://wa.me/${profile.whatsappIntl}?text=${encodeURIComponent(msg)}`;
  };

  const ceoInitials = profile.ceoName
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6">
      {/* 1. EXECUTIVE COMPANY HERO BANNER */}
      <section className="relative overflow-hidden rounded-2xl border border-[#1E293B] bg-[#12151C] p-6 sm:p-8 text-white">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#0077F5]/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold text-[#60A5FA]">
              {profile.companyName} · Official Technology &amp; Software Partner
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
              {profile.tagline}
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 max-w-2xl">
              {profile.heroSummary}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-slate-400 tabular-nums">
              <span>Founded {profile.foundedYear}</span>
              <span aria-hidden="true">·</span>
              <span>{profile.projectsDelivered}</span>
              <span aria-hidden="true">·</span>
              <span>{profile.activeSchools}</span>
              <span aria-hidden="true">·</span>
              <span>{profile.marketsServed}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setEditorOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Edit3 className="h-3.5 w-3.5 text-[#60A5FA]" />
                <span>Edit Company Profile</span>
              </button>
            )}
            <a
              href={sanitizeExternalUrl(profile.websiteUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] transition-colors whitespace-nowrap"
            >
              <span>Visit {formatDisplayHost(profile.websiteUrl)}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <a
              href={buildServiceWhatsAppHref('Custom Project Consultation')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#16A34A]/45 bg-[#16A34A]/20 px-4 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-[#16A34A]/30 transition-colors whitespace-nowrap"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp Consultation</span>
            </a>
          </div>
        </div>
      </section>

      {/* 2. CEO LEADERSHIP SPOTLIGHT + COMPANY ABOUT & CONTACT (BALANCED 2-COL SPLIT) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* CEO Leadership Card (5 Cols) */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E2E8F2] bg-white p-6 lg:col-span-5">
          <div>
            <p className="text-xs font-semibold text-[#0077F5]">Executive Leadership</p>
            <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="h-28 w-28 shrink-0 overflow-hidden rounded-2xl border border-[#E2E8F2] bg-[#F6F8FC]">
                {profile.ceoPhotoUrl && !ceoImageFailed ? (
                  <img
                    src={profile.ceoPhotoUrl}
                    alt={`${profile.ceoName} — ${profile.ceoTitle}`}
                    referrerPolicy="no-referrer"
                    onError={() => setCeoImageFailed(true)}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#12151C] to-[#1E293B] text-white">
                    <span className="font-display text-2xl font-bold">{ceoInitials || 'DP'}</span>
                    <span className="mt-0.5 text-[10px] text-[#93C5FD]">CEO</span>
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-xl font-bold text-[#12151C] leading-snug">
                  {profile.ceoName}
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-[#0077F5]">{profile.ceoTitle}</p>
                <p className="mt-1 text-xs text-[#64748B]">
                  {profile.companyName} · Lahore, Pakistan
                </p>
              </div>
            </div>

            <blockquote className="mt-5 border-t border-[#EEF2F7] pt-4 text-sm italic leading-relaxed text-[#334155]">
              “{profile.ceoQuote}”
            </blockquote>
            <p className="mt-3 text-xs leading-relaxed text-[#64748B]">{profile.ceoBio}</p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#EEF2F7] pt-4">
            <a
              href={sanitizeExternalUrl(profile.teamUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E0EC] bg-[#F8FAFD] px-3.5 py-2 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] transition-colors whitespace-nowrap"
            >
              <Users className="h-3.5 w-3.5 text-[#0077F5]" />
              <span>Meet Leadership Team</span>
              <ExternalLink className="h-3 w-3 opacity-60" />
            </a>
            <a
              href={sanitizeExternalUrl(profile.ceoLinkedInUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E0EC] bg-[#F8FAFD] px-3.5 py-2 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] transition-colors whitespace-nowrap"
            >
              <BacklinkPlatformIcon platform="LinkedIn" />
              <span>LinkedIn Company</span>
              <ExternalLink className="h-3 w-3 opacity-60" />
            </a>
          </div>
        </div>

        {/* About DevNix Pro & Direct Headquarters Card (7 Cols) */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E2E8F2] bg-white p-6 lg:col-span-7">
          <div>
            <p className="text-xs font-semibold text-[#0077F5]">About {profile.companyName}</p>
            <h2 className="mt-1 font-display text-xl font-bold text-[#12151C] [text-wrap:balance]">
              Engineering Dependable Digital Products &amp; School Systems
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#475569]">{profile.aboutStory}</p>

            {/* Clean Contact & Office Facts Grid (Hairline dividers, zero nested cards) */}
            <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-4 border-t border-[#EEF2F7] pt-5 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0077F5]" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#64748B]">Headquarters</p>
                  <p className="mt-0.5 text-xs font-semibold text-[#12151C] leading-relaxed">
                    {profile.address}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#0077F5]" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#64748B]">Working Hours</p>
                  <p className="mt-0.5 text-xs font-semibold text-[#12151C] tabular-nums">
                    {profile.businessHours}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#0077F5]" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#64748B]">Direct Phone &amp; WhatsApp</p>
                  <a
                    href={`tel:+${profile.whatsappIntl}`}
                    className="mt-0.5 block text-xs font-semibold text-[#12151C] hover:text-[#0077F5] tabular-nums"
                  >
                    {profile.phoneDisplay}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#0077F5]" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#64748B]">Official Email Desk</p>
                  <p className="mt-0.5 truncate text-xs font-semibold text-[#12151C]">
                    <a href={`mailto:${profile.email}`} className="hover:text-[#0077F5]">
                      {profile.email}
                    </a>{' '}
                    <span className="text-[#94A3B8]">·</span>{' '}
                    <a href={`mailto:${profile.supportEmail}`} className="hover:text-[#0077F5]">
                      {profile.supportEmail}
                    </a>
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF2F7] pt-4 text-xs">
            <div className="flex items-center gap-2 text-[#475569]">
              <Briefcase className="h-4 w-4 text-[#0077F5]" />
              <span>
                Need a school website, mobile app, or custom software? Talk directly to our team.
              </span>
            </div>
            <a
              href={`mailto:${profile.email}?subject=${encodeURIComponent(
                `Project Inquiry from DevNixEdu (${activeRole})`
              )}`}
              className="inline-flex items-center gap-1.5 font-semibold text-[#0077F5] hover:underline whitespace-nowrap"
            >
              <span>Email {profile.companyName}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* 3. FULL IT SERVICES DIRECTORY WITH CATEGORY FILTER */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#0077F5]">Full-Service IT Capabilities</p>
            <h2 className="mt-1 font-display text-xl font-bold text-[#12151C]">
              {profile.companyName} Services Portfolio
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              End-to-end engineering, product design, cloud, and digital marketing solutions built
              for schools and modern enterprises.
            </p>
          </div>

          {/* Interactive Category Filter Control */}
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1">
            {(['All', 'Engineering', 'Design & Growth', 'Cloud & ERP'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  categoryFilter === cat
                    ? 'bg-[#12151C] text-white'
                    : 'text-[#475569] hover:text-[#12151C]'
                }`}
              >
                {cat === 'All' ? 'All Services' : cat} ({categoryCounts[cat]})
              </button>
            ))}
          </div>
        </div>

        {filteredServices.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F2] bg-white p-10 text-center">
            <p className="text-sm font-semibold text-[#12151C]">
              No services listed in {categoryFilter} yet.
            </p>
            <button
              type="button"
              onClick={() => setCategoryFilter('All')}
              className="mt-3 rounded-xl bg-[#0077F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
            >
              Show All Services
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredServices.map((service, index) => {
              const Icon = getServiceIcon(service);
              const numberLabel = String(index + 1).padStart(2, '0');
              return (
                <article
                  key={service.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E8F2] bg-white p-5 transition-colors hover:border-[#0077F5]/45"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0077F5]/10 text-[#0077F5]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-[11px] font-medium text-[#64748B]">
                        {numberLabel} · {service.category}
                      </span>
                    </div>

                    <h3 className="mt-4 font-display text-base font-bold text-[#12151C]">
                      {service.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                      {service.summary}
                    </p>

                    <ul className="mt-4 space-y-1.5 border-t border-[#EEF2F7] pt-3.5">
                      {service.deliverables.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-xs text-[#334155]"
                        >
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0077F5]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#EEF2F7] pt-3.5">
                    <a
                      href={buildServiceWhatsAppHref(service.title)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0077F5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0065D1] transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Request Service</span>
                    </a>
                    <a
                      href={sanitizeExternalUrl(service.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#475569] hover:text-[#0077F5] transition-colors whitespace-nowrap"
                    >
                      <span>Details</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. OFFICIAL BACKLINKS & DIGITAL CHANNELS DIRECTORY */}
      <section className="rounded-2xl border border-[#E2E8F2] bg-white p-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#EEF2F7] pb-4">
          <div>
            <p className="text-xs font-semibold text-[#0077F5]">Verified Company &amp; Product Links</p>
            <h2 className="mt-1 font-display text-xl font-bold text-[#12151C]">
              Official {profile.companyName} &amp; DevNixEdu Backlinks
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Direct verified links to our corporate website, leadership team, LinkedIn company
              page, and official DevNixEdu channels.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#475569] tabular-nums">
            <Link2 className="h-4 w-4 text-[#0077F5]" />
            <span>{profile.backlinks.length} Verified Links</span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {profile.backlinks.map((link) => (
            <a
              key={link.id}
              href={sanitizeExternalUrl(link.url)}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col justify-between rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-4 transition-colors hover:border-[#0077F5] hover:bg-white"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[#12151C]">
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0077F5]">
                    <BacklinkPlatformIcon platform={link.platform} />
                    <span>{link.platform}</span>
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0077F5]" />
                </div>
                <p className="mt-2.5 font-display text-sm font-bold text-[#12151C] group-hover:text-[#0077F5] transition-colors">
                  {link.label}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
                  {link.description}
                </p>
              </div>
              <p className="mt-3 truncate border-t border-[#E2E8F2] pt-2.5 font-mono text-[10px] font-medium text-[#475569]">
                {formatDisplayHost(link.url)}
              </p>
            </a>
          ))}
        </div>
      </section>

      {/* SUPER ADMIN LIVE EDITOR MODAL */}
      {editorOpen && isSuperAdmin && (
        <CompanyProfileEditorModal
          profile={profile}
          onClose={() => setEditorOpen(false)}
          onSave={(updated) => {
            store.updateCompanyProfile(updated);
            setCeoImageFailed(false);
            setEditorOpen(false);
            onToast('Updated DevNix Pro Company Hub — changes saved');
          }}
          onReset={() => {
            store.resetCompanyProfile();
            setCeoImageFailed(false);
            onToast('Restored default DevNix Pro company profile, services & backlinks');
          }}
        />
      )}
    </div>
  );
};
