import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  CirclePause,
  Check,
  Copy,
  CreditCard,
  FileText,
  KeyRound,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  addMonthsToISO,
  formatPKR,
  generateSecurePassword,
  getDaysRemaining,
  getTodayISO,
} from '../../context/PlatformStoreContext';
import {
  BLOG_COVER_PRESETS,
  PLAN_CATALOG,
  REVIEW_THUMBNAIL_PRESETS,
} from '../../data/dashboardMockData';
import {
  BillingCycle,
  BlogArticleSection,
  BlogPost,
  ClientVideoReview,
  PortalAccount,
  SchoolStatus,
  SchoolTenant,
  SubscriptionAdminAction,
  SubscriptionHistoryEntry,
  SubscriptionInvoice,
  SubscriptionPlanConfig,
  SubscriptionPlanTier,
} from '../../types';
import { ResilientImage } from '../ui/BrandMark';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  badge?: string;
  icon?: React.ComponentType<{ className?: string }>;
  onClose: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const AdminModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  badge,
  icon: Icon,
  onClose,
  maxWidthClass = 'max-w-xl',
  children,
}) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/80 p-4 backdrop-blur-sm overflow-y-auto"
    onClick={onClose}
    role="dialog"
    aria-modal="true"
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className={`my-6 flex max-h-[90vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-2xl border border-[#1E293B]/30 bg-[#F8FAFC] shadow-2xl`}
    >
      {/* Deep Navy Branded Modal Header */}
      <div className="relative shrink-0 overflow-hidden border-b border-white/10 bg-[#12151C] px-6 py-4.5 text-white">
        <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#0077F5]/20 blur-2xl" />
        <div className="relative flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            {Icon && (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0077F5] text-white shadow-lg shadow-[#0077F5]/25">
                <Icon className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              {badge && (
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#60A5FA]">
                  {badge}
                </p>
              )}
              <h3 className="font-display text-lg font-bold leading-snug text-white">{title}</h3>
              {subtitle && <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 hover:bg-white/15 hover:text-white transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-6">{children}</div>
    </div>
  </div>
);

export const ModalSectionCard: React.FC<{
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}> = ({ title, icon: Icon, children }) => (
  <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5 space-y-4">
    <div className="flex items-center gap-2 border-b border-[#EEF2F7] pb-2.5">
      {Icon && (
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0077F5]/10 text-[#0077F5]">
          <Icon className="h-3.5 w-3.5" />
        </span>
      )}
      <h4 className="text-xs font-bold uppercase tracking-wider text-[#12151C]">{title}</h4>
    </div>
    {children}
  </div>
);

const inputClass =
  'w-full rounded-xl border border-[#D8E0EC] bg-white px-3.5 py-2.5 text-sm text-[#12151C] placeholder:text-slate-400 transition-colors focus:border-[#0077F5] focus:outline-none focus:ring-2 focus:ring-[#0077F5]/15';
const labelClass = 'mb-1.5 block text-xs font-semibold text-[#334155]';

/* 1. ONBOARD / EDIT SCHOOL MODAL */
interface SchoolFormModalProps {
  existing?: SchoolTenant | null;
  onClose: () => void;
  onSave: (data: Omit<SchoolTenant, 'id'>, ownerPassword?: string) => void | Promise<void>;
}

export const SchoolFormModal: React.FC<SchoolFormModalProps> = ({
  existing,
  onClose,
  onSave,
}) => {
  const today = getTodayISO();
  const [name, setName] = useState(existing?.name ?? '');
  const [city, setCity] = useState(existing?.city ?? '');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [logoUrl, setLogoUrl] = useState<string | undefined>(existing?.logoUrl);
  const [plan, setPlan] = useState<SubscriptionPlanTier>(existing?.plan ?? 'Standard');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    existing?.billingCycle ?? 'Yearly'
  );
  const [status, setStatus] = useState<SchoolStatus>(existing?.status ?? 'Active');
  const [subscriptionStart, setSubscriptionStart] = useState(
    existing?.subscriptionStart ?? today
  );
  const [subscriptionEnd, setSubscriptionEnd] = useState(
    existing?.subscriptionEnd ?? addMonthsToISO(today, 12)
  );
  const [adminName, setAdminName] = useState(existing?.adminName ?? '');
  const [ownerEmail, setOwnerEmail] = useState(existing?.ownerEmail ?? '');
  const [ownerPhone, setOwnerPhone] = useState(existing?.ownerPhone ?? '+92 300 ');
  const [ownerPassword, setOwnerPassword] = useState(() => generateSecurePassword('OWN'));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [customMaxStudents, setCustomMaxStudents] = useState(
    existing?.plan === 'Custom' ? String(existing.maxStudents) : '2000'
  );
  const [customMaxTeachers, setCustomMaxTeachers] = useState(
    existing?.plan === 'Custom' ? String(existing.maxTeachers) : '150'
  );
  const [customMaxStaff, setCustomMaxStaff] = useState(
    existing?.plan === 'Custom' ? String(existing.maxStaff) : '100'
  );
  const [customMaxUsers, setCustomMaxUsers] = useState(
    existing?.plan === 'Custom' ? String(existing.maxUsers) : '60'
  );
  const [customMonthlyFee, setCustomMonthlyFee] = useState(
    existing?.plan === 'Custom'
      ? String(existing.monthlyFeePKR)
      : String(PLAN_CATALOG.Custom.monthlyPKR)
  );

  useEffect(() => {
    if (!existing) {
      setSubscriptionEnd(
        addMonthsToISO(subscriptionStart, billingCycle === 'Yearly' ? 12 : 1)
      );
    }
  }, [billingCycle, subscriptionStart, existing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !name.trim() || !city.trim() || !adminName.trim() || !ownerEmail.trim()) return;
    const planMeta = PLAN_CATALOG[plan];
    const resolvedMaxStudents =
      plan === 'Custom' ? Math.max(100, Number(customMaxStudents) || 2000) : planMeta.maxStudents;
    const resolvedMaxTeachers =
      plan === 'Custom' ? Math.max(1, Number(customMaxTeachers) || 150) : planMeta.maxTeachers;
    const resolvedMaxStaff =
      plan === 'Custom' ? Math.max(1, Number(customMaxStaff) || 100) : planMeta.maxStaff;
    const resolvedMaxUsers =
      plan === 'Custom' ? Math.max(1, Number(customMaxUsers) || 60) : planMeta.maxUsers;
    const resolvedMonthlyFee =
      plan === 'Custom' ? Math.max(0, Number(customMonthlyFee) || planMeta.monthlyPKR) : planMeta.monthlyPKR;
    setSaving(true);
    setSaveError('');
    try {
      await onSave(
        {
        name: name.trim(),
        city: city.trim(),
        address: address.trim(),
        logoUrl,
        plan,
        billingCycle,
        studentsCount: existing?.studentsCount ?? 0,
        teachersCount: existing?.teachersCount ?? 0,
        maxStudents: resolvedMaxStudents,
        maxTeachers: resolvedMaxTeachers,
        maxStaff: resolvedMaxStaff,
        maxUsers: resolvedMaxUsers,
        status,
        subscriptionStatus: existing?.subscriptionStatus ?? 'active',
        adminName: adminName.trim(),
        ownerEmail: ownerEmail.trim().toLowerCase(),
        ownerPhone: ownerPhone.trim(),
        monthlyFeePKR: resolvedMonthlyFee,
        subscriptionStart,
        subscriptionEnd,
        paymentStatus: existing?.paymentStatus ?? (status === 'Suspended' ? 'Overdue' : 'Paid'),
        },
        existing ? undefined : ownerPassword
      );
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to save the school.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminModalShell
      badge="Multi-School Tenant Onboarding"
      icon={Building2}
      title={existing ? `Edit School · ${existing.name}` : 'Onboard New School Tenant'}
      subtitle={
        existing
          ? 'Update institutional profile, plan limits, custom pricing, and subscription validity.'
          : 'Creates an isolated school workspace and automatically provisions a School Owner login.'
      }
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <ModalSectionCard title="1. Institution & Subscription Plan" icon={Building2}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>School Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Summit Grammar School"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>City *</label>
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g., Lahore, Islamabad, Karachi"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Campus Address (Printed on PDF Headers, Footers &amp; ID Cards)</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, block, or sector address"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-3">
              <div className="flex items-center gap-3">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={name || 'School Logo'}
                    className="h-11 w-11 shrink-0 rounded-xl border border-[#D8E0EC] bg-white object-contain p-1"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#12151C] font-display text-xs font-extrabold text-white">
                    {(name || 'SCH')
                      .split(/\s+/)
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 3)
                      .toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-xs font-bold text-[#12151C]">School Official Logo (Optional)</p>
                  <p className="text-[11px] text-[#64748B]">
                    Auto-syncs to this school&apos;s PDF headers, stamps &amp; PVC ID cards.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#0077F5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{logoUrl ? 'Change' : 'Upload Logo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        const result = typeof reader.result === 'string' ? reader.result : '';
                        if (!result) return;
                        const img = new Image();
                        img.onload = () => {
                          const scale = Math.min(1, 240 / Math.max(img.width, img.height));
                          const canvas = document.createElement('canvas');
                          canvas.width = Math.max(1, Math.round(img.width * scale));
                          canvas.height = Math.max(1, Math.round(img.height * scale));
                          const ctx = canvas.getContext('2d');
                          if (ctx) {
                            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                            setLogoUrl(canvas.toDataURL('image/png'));
                          } else {
                            setLogoUrl(result);
                          }
                        };
                        img.src = result;
                      };
                      reader.readAsDataURL(file);
                      e.target.value = '';
                    }}
                  />
                </label>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl(undefined)}
                    className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className={labelClass}>Subscription Plan</label>
              <select
                value={plan}
                onChange={(e) => setPlan(e.target.value as SubscriptionPlanTier)}
                className={inputClass}
              >
                {(Object.keys(PLAN_CATALOG) as SubscriptionPlanTier[]).map((p) => (
                  <option key={p} value={p}>
                    {p === 'Custom'
                      ? 'Custom Plan — Editable Capacity & Price'
                      : `${PLAN_CATALOG[p].label} — ${formatPKR(PLAN_CATALOG[p].monthlyPKR)}/mo`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Billing Cycle</label>
              <select
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                className={inputClass}
              >
                <option value="Monthly">Monthly Billing</option>
                <option value="Yearly">Yearly Billing (Save 10%)</option>
              </select>
            </div>

            {existing && (
              <p className="sm:col-span-2 rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] px-3.5 py-3 text-xs leading-relaxed text-[#64748B]">
                Subscription status and expiry are managed in the subscription controls so access
                checks and dates stay synchronized.
              </p>
            )}

            {plan === 'Custom' && (
              <div className="sm:col-span-2 rounded-xl border border-[#0077F5]/30 bg-[#0077F5]/[0.05] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0077F5]">
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Custom Capacity &amp; Negotiated Pricing
                  </span>
                  <span className="text-[11px] font-semibold text-[#475569] tabular-nums">
                    Yearly Est: {formatPKR(Math.round((Number(customMonthlyFee) || 0) * 12 * 0.9))}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>Custom Student Capacity (Max Seats) *</label>
                    <input
                      type="number"
                      min={100}
                      required
                      value={customMaxStudents}
                      onChange={(e) => setCustomMaxStudents(e.target.value)}
                      placeholder="e.g., 2500"
                      className={`${inputClass} tabular-nums font-semibold`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Custom Monthly Price (PKR) *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={customMonthlyFee}
                      onChange={(e) => setCustomMonthlyFee(e.target.value)}
                      placeholder="e.g., 14500"
                      className={`${inputClass} tabular-nums font-semibold`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Maximum Teachers *</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={customMaxTeachers}
                      onChange={(e) => setCustomMaxTeachers(e.target.value)}
                      className={`${inputClass} tabular-nums font-semibold`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Maximum Staff *</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={customMaxStaff}
                      onChange={(e) => setCustomMaxStaff(e.target.value)}
                      className={`${inputClass} tabular-nums font-semibold`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Maximum Additional Users *</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={customMaxUsers}
                      onChange={(e) => setCustomMaxUsers(e.target.value)}
                      className={`${inputClass} tabular-nums font-semibold`}
                    />
                  </div>
                </div>
              </div>
            )}

            {!existing && (
              <>
                <div>
                  <label className={labelClass}>Subscription Start Date</label>
                  <input
                    type="date"
                    required
                    value={subscriptionStart}
                    onChange={(e) => setSubscriptionStart(e.target.value)}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Subscription Expiry Date</label>
                  <input
                    type="date"
                    required
                    value={subscriptionEnd}
                    onChange={(e) => setSubscriptionEnd(e.target.value)}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
              </>
            )}
          </div>
        </ModalSectionCard>

        <ModalSectionCard title="2. School Owner Account Details" icon={KeyRound}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Owner / Principal Name *</label>
              <input
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Full name of school owner"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Owner Phone</label>
              <input
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                placeholder="+92 300 0000000"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Owner Login Email *</label>
              <input
                type="email"
                required
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="owner@school.edu.pk"
                className={inputClass}
              />
            </div>
            {!existing ? (
              <div>
                <label className={labelClass}>Initial Portal Password *</label>
                <div className="flex items-center gap-2">
                  <input
                    required
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setOwnerPassword(generateSecurePassword('OWN'))}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D8E0EC] text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                    title="Generate new password"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <label className={labelClass}>School Access</label>
                <p className="rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] px-3.5 py-2.5 text-sm text-[#475569]">
                  {status} · change through Subscription Management
                </p>
              </div>
            )}
          </div>
        </ModalSectionCard>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-[#D8E0EC] bg-white px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? 'Saving…'
              : existing
              ? 'Save School Changes'
              : 'Onboard School & Create Owner Login'}
          </button>
        </div>
        {saveError && (
          <p role="alert" className="text-right text-xs font-medium text-rose-700">
            {saveError}
          </p>
        )}
      </form>
    </AdminModalShell>
  );
};

/* 2. MANAGE SUBSCRIPTION & INVOICES MODAL */
interface SubscriptionActionPayload {
  durationDays?: number;
  deltaDays?: number;
  expiryDate?: string;
  markPaid?: boolean;
  reason?: string;
}

interface SubscriptionModalProps {
  school: SchoolTenant;
  invoices: SubscriptionInvoice[];
  fetchHistory?: (schoolId: string) => Promise<SubscriptionHistoryEntry[]>;
  onClose: () => void;
  onRenew: (months: number, cycle: BillingCycle) => Promise<void>;
  onDelete: () => Promise<void>;
  onSubscriptionAction: (
    action: SubscriptionAdminAction,
    options?: SubscriptionActionPayload
  ) => Promise<void>;
  onChangePlan: (
    plan: SubscriptionPlanTier,
    cycle: BillingCycle,
    customOverrides?: {
      maxStudents?: number;
      maxTeachers?: number;
      maxStaff?: number;
      maxUsers?: number;
      monthlyStudentLimit?: number;
      maxAdditionalOwners?: number;
      monthlyFeePKR?: number;
    }
  ) => Promise<void>;
}

export const ManageSubscriptionModal: React.FC<SubscriptionModalProps> = ({
  school,
  invoices,
  fetchHistory,
  onClose,
  onRenew,
  onDelete,
  onSubscriptionAction,
  onChangePlan,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanTier>(school.plan);
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>(school.billingCycle);
  const [customizeLimits, setCustomizeLimits] = useState(school.plan === 'Custom');
  const [customMaxStudents, setCustomMaxStudents] = useState(String(school.maxStudents));
  const [customMonthlyStudentLimit, setCustomMonthlyStudentLimit] = useState(
    String(school.monthlyStudentLimit ?? 150)
  );
  const [customMaxTeachers, setCustomMaxTeachers] = useState(String(school.maxTeachers));
  const [customMaxStaff, setCustomMaxStaff] = useState(String(school.maxStaff));
  const [customMaxUsers, setCustomMaxUsers] = useState(String(school.maxUsers));
  const [customMaxAdditionalOwners, setCustomMaxAdditionalOwners] = useState(
    String(school.maxAdditionalOwners ?? 5)
  );
  const [customMonthlyFee, setCustomMonthlyFee] = useState(String(school.monthlyFeePKR));
  const [markPaidOnActivate, setMarkPaidOnActivate] = useState(
    school.paymentStatus === 'Paid' || school.subscriptionStatus === 'pending_approval'
  );
  const [durationDays, setDurationDays] = useState(() => {
    const remainingDays = getDaysRemaining(school.subscriptionEnd);
    return String(
      remainingDays >= 0
        ? remainingDays
        : school.billingCycle === 'Yearly'
        ? 365
        : 30
    );
  });
  const [exactExpiryDate, setExactExpiryDate] = useState(school.subscriptionEnd || getTodayISO());
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [historyEntries, setHistoryEntries] = useState<SubscriptionHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionPending, setActionPending] = useState(false);
  const operationInProgress = useRef(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

  const loadHistory = async () => {
    if (!fetchHistory) return;
    setHistoryLoading(true);
    try {
      const items = await fetchHistory(school.id);
      setHistoryEntries(items);
    } catch {
      // Ignore transient errors in history preview
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, [school.id, school.subscriptionEnd, school.subscriptionStatus]);

  useEffect(() => {
    setSelectedPlan(school.plan);
    setSelectedCycle(school.billingCycle);
    setCustomizeLimits(school.plan === 'Custom');
    setCustomMaxStudents(String(school.maxStudents));
    setCustomMonthlyStudentLimit(String(school.monthlyStudentLimit ?? 150));
    setCustomMaxTeachers(String(school.maxTeachers));
    setCustomMaxStaff(String(school.maxStaff));
    setCustomMaxUsers(String(school.maxUsers));
    setCustomMaxAdditionalOwners(String(school.maxAdditionalOwners ?? 5));
    setCustomMonthlyFee(String(school.monthlyFeePKR));
    setMarkPaidOnActivate(
      school.paymentStatus === 'Paid' || school.subscriptionStatus === 'pending_approval'
    );
    setExactExpiryDate(school.subscriptionEnd || getTodayISO());
    const remainingDays = getDaysRemaining(school.subscriptionEnd);
    setDurationDays(
      String(
        remainingDays >= 0
          ? remainingDays
          : school.billingCycle === 'Yearly'
          ? 365
          : 30
      )
    );
  }, [
    school.id,
    school.plan,
    school.billingCycle,
    school.maxStudents,
    school.monthlyStudentLimit,
    school.maxTeachers,
    school.maxStaff,
    school.maxUsers,
    school.maxAdditionalOwners,
    school.monthlyFeePKR,
    school.subscriptionEnd,
    school.paymentStatus,
    school.subscriptionStatus,
  ]);

  const subscriptionStatus =
    school.status === 'Suspended' || school.subscriptionStatus === 'suspended'
      ? 'suspended'
      : school.subscriptionStatus === 'active' && getDaysRemaining(school.subscriptionEnd) < 0
      ? 'expired'
      : school.subscriptionStatus;
  const isPaid = school.paymentStatus === 'Paid';
  const rawDurationNum = Number(durationDays);
  const isValidDurationInput =
    durationDays.trim() !== '' &&
    Number.isInteger(rawDurationNum) &&
    rawDurationNum >= 0 &&
    rawDurationNum <= 3650;
  const parsedDurationDays = isValidDurationInput ? rawDurationNum : 30;
  const adjustDurationDays = (delta: number) => {
    const current = Number.isFinite(Number(durationDays)) ? Math.round(Number(durationDays)) : 0;
    const next = Math.min(3650, Math.max(0, current + delta));
    setDurationDays(String(next));
  };
  const canRenew = ['active', 'inactive', 'expired', 'suspended'].includes(subscriptionStatus);
  const runOperation = async (operation: () => Promise<void>): Promise<boolean> => {
    if (operationInProgress.current) return false;
    operationInProgress.current = true;
    setActionPending(true);
    setActionError('');
    try {
      await operation();
      void loadHistory();
      return true;
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Subscription update failed.');
      return false;
    } finally {
      operationInProgress.current = false;
      setActionPending(false);
    }
  };
  const runSubscriptionAction = (
    action: SubscriptionAdminAction,
    options?: SubscriptionActionPayload
  ) => runOperation(() => onSubscriptionAction(action, options));

  const currentYearlyFee =
    school.plan === 'Custom'
      ? Math.round(school.monthlyFeePKR * 12 * 0.9)
      : PLAN_CATALOG[school.plan].yearlyPKR;

  return (
    <AdminModalShell
      badge="Subscription & Billing Engine"
      icon={CreditCard}
      title={`Subscription · ${school.name}`}
      subtitle={`${school.city} · Current Plan: ${school.plan} (${school.maxStudents.toLocaleString()} seats · ${formatPKR(school.monthlyFeePKR)}/mo) · Expires ${school.subscriptionEnd}`}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        <ModalSectionCard title="1-Click Subscription Activation & Days Control" icon={Check}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2 text-xs">
              <span
                className={`rounded-full px-3 py-1 font-semibold ${
                  subscriptionStatus === 'active'
                    ? 'bg-emerald-100 text-emerald-800'
                    : subscriptionStatus === 'pending_approval'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                Access: {subscriptionStatus.replace('_', ' ')}
              </span>
              <span
                className={`rounded-full px-3 py-1 font-semibold ${
                  isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}
              >
                Payment: {school.paymentStatus}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700 tabular-nums">
                Expires: {school.subscriptionEnd}
              </span>
            </div>

            <button
              type="button"
              disabled={actionPending}
              onClick={() => void runSubscriptionAction('toggle_payment', { markPaid: !isPaid })}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                isPaid
                  ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }`}
            >
              <CreditCard className="h-3.5 w-3.5" />
              {isPaid ? 'Mark Unpaid (Pending)' : 'Mark Payment Paid'}
            </button>
          </div>

          <div className="rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-4 space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <label className={labelClass}>Active Days (0 = Expire Immediately)</label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={actionPending}
                    onClick={() => adjustDurationDays(-30)}
                    className="rounded-lg border border-[#D8E0EC] bg-white px-2.5 py-2 text-xs font-semibold text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                  >
                    -30d
                  </button>
                  <button
                    type="button"
                    disabled={actionPending}
                    onClick={() => adjustDurationDays(-7)}
                    className="rounded-lg border border-[#D8E0EC] bg-white px-2.5 py-2 text-xs font-semibold text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                  >
                    -7d
                  </button>
                  <button
                    type="button"
                    disabled={actionPending}
                    onClick={() => adjustDurationDays(-1)}
                    className="rounded-lg border border-[#D8E0EC] bg-white px-2.5 py-2 text-xs font-semibold text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                  >
                    -1d
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={3650}
                    value={durationDays}
                    onChange={(event) => setDurationDays(event.target.value)}
                    disabled={actionPending}
                    className="w-24 rounded-xl border border-[#D8E0EC] bg-white px-3 py-2 text-center text-sm font-bold text-[#12151C] tabular-nums focus:border-[#0077F5] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={actionPending}
                    onClick={() => adjustDurationDays(1)}
                    className="rounded-lg border border-[#D8E0EC] bg-white px-2.5 py-2 text-xs font-semibold text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                  >
                    +1d
                  </button>
                  <button
                    type="button"
                    disabled={actionPending}
                    onClick={() => adjustDurationDays(7)}
                    className="rounded-lg border border-[#D8E0EC] bg-white px-2.5 py-2 text-xs font-semibold text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                  >
                    +7d
                  </button>
                  <button
                    type="button"
                    disabled={actionPending}
                    onClick={() => adjustDurationDays(30)}
                    className="rounded-lg border border-[#D8E0EC] bg-white px-2.5 py-2 text-xs font-semibold text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                  >
                    +30d
                  </button>
                  <button
                    type="button"
                    disabled={actionPending}
                    onClick={() => setDurationDays('0')}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    0d (Expire)
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={actionPending || !isValidDurationInput}
                onClick={() =>
                  void runSubscriptionAction('set_duration', { durationDays: parsedDurationDays })
                }
                className={`rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer whitespace-nowrap ${
                  parsedDurationDays === 0
                    ? 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
                    : 'border-[#0077F5] bg-white text-[#0077F5] hover:bg-[#0077F5]/5'
                }`}
              >
                {parsedDurationDays === 0
                  ? 'Set 0d (Expire Now)'
                  : `Update Days (${parsedDurationDays}d)`}
              </button>
            </div>

            <div className="flex flex-wrap items-end gap-3 border-t border-[#E2E8F2] pt-3">
              <div>
                <label className={labelClass}>Or Set Exact Expiry Date</label>
                <input
                  type="date"
                  value={exactExpiryDate}
                  onChange={(e) => setExactExpiryDate(e.target.value)}
                  disabled={actionPending}
                  className="rounded-xl border border-[#D8E0EC] bg-white px-3 py-2 text-xs font-semibold text-[#12151C] focus:border-[#0077F5] focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={actionPending || !exactExpiryDate}
                onClick={() =>
                  void runSubscriptionAction('set_expiry_date', { expiryDate: exactExpiryDate })
                }
                className="rounded-xl border border-[#D8E0EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] disabled:opacity-50 cursor-pointer"
              >
                Apply Exact Expiry Date
              </button>
            </div>

            {subscriptionStatus !== 'active' && (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={markPaidOnActivate}
                  onChange={(e) => setMarkPaidOnActivate(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#0077F5]"
                />
                <span>Mark payment as Paid upon activation (recommended after confirming payment)</span>
              </label>
            )}

            <p className="text-[11px] leading-relaxed text-[#64748B]">
              Setting remaining days to 0 immediately expires the school into read-only mode (for previously approved schools) without losing data.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {subscriptionStatus !== 'active' && (
              <button
                type="button"
                disabled={actionPending}
                onClick={() =>
                  void runSubscriptionAction(
                    subscriptionStatus === 'suspended' ? 'reactivate' : 'activate',
                    {
                      durationDays: Math.max(1, parsedDurationDays || 30),
                      markPaid: markPaidOnActivate,
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0065D1] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Power className="h-3.5 w-3.5" />
                {subscriptionStatus === 'suspended'
                  ? `1-Click Reactivate (${Math.max(1, parsedDurationDays || 30)}d)`
                  : `1-Click Approve & Activate (${Math.max(1, parsedDurationDays || 30)}d)`}
              </button>
            )}
            {subscriptionStatus === 'pending_approval' && (
              <button
                type="button"
                disabled={actionPending}
                onClick={() => setShowRejectBox((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Reject Application
              </button>
            )}
            {['active', 'suspended', 'approved'].includes(subscriptionStatus) && (
              <button
                type="button"
                disabled={actionPending}
                onClick={() => void runSubscriptionAction('deactivate')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <Power className="h-3.5 w-3.5" />
                Deactivate
              </button>
            )}
            {subscriptionStatus !== 'suspended' && (
              <button
                type="button"
                disabled={actionPending}
                onClick={() => void runSubscriptionAction('suspend')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <CirclePause className="h-3.5 w-3.5" />
                Suspend
              </button>
            )}
          </div>

          {showRejectBox && subscriptionStatus === 'pending_approval' && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 space-y-2.5">
              <label className="block text-xs font-semibold text-rose-900">
                Rejection Reason (sent to applicant)
              </label>
              <input
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Incomplete school verification details..."
                className={inputClass}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRejectBox(false)}
                  className="rounded-lg border border-[#D8E0EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={actionPending}
                  onClick={async () => {
                    const ok = await runSubscriptionAction('reject', {
                      reason: rejectReason.trim() || 'Application declined by platform administration.',
                    });
                    if (ok) setShowRejectBox(false);
                  }}
                  className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          )}

          {actionPending && (
            <p aria-live="polite" className="text-xs font-medium text-[#475569]">
              Updating subscription…
            </p>
          )}
          {actionError && (
            <p role="alert" className="text-xs font-medium text-rose-700">
              {actionError}
            </p>
          )}
        </ModalSectionCard>

        {/* Quick Renewal Strip */}
        {canRenew && (
          <ModalSectionCard title="Quick Subscription Renewal" icon={Sparkles}>
            <p className="text-xs text-[#64748B]">
              Confirm the renewal payment and extend access cleanly without losing any existing school data.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={actionPending}
                onClick={() => void runOperation(() => onRenew(1, 'Monthly'))}
                className="rounded-xl bg-[#0077F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] transition-colors cursor-pointer"
              >
                Renew +1 Month ({formatPKR(school.monthlyFeePKR)})
              </button>
              <button
                type="button"
                disabled={actionPending}
                onClick={() => void runOperation(() => onRenew(6, 'Monthly'))}
                className="rounded-xl bg-[#12151C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E2432] transition-colors cursor-pointer"
              >
                Renew +6 Months
              </button>
              <button
                type="button"
                disabled={actionPending}
                onClick={() => void runOperation(() => onRenew(12, 'Yearly'))}
                className="rounded-xl border border-[#0077F5] bg-white px-4 py-2 text-xs font-semibold text-[#0077F5] hover:bg-[#0077F5]/5 transition-colors cursor-pointer"
              >
                Renew +1 Year ({formatPKR(currentYearlyFee)})
              </button>
            </div>
          </ModalSectionCard>
        )}

        {/* Upgrade / Change Tier (With Editable Capacity & Price) */}
        <ModalSectionCard title="Plan Tier & Seat Limits" icon={SlidersHorizontal}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>Plan Tier</label>
              <select
                value={selectedPlan}
                onChange={(e) => {
                  const nextPlan = e.target.value as SubscriptionPlanTier;
                  setSelectedPlan(nextPlan);
                  if (nextPlan === 'Custom') {
                    setCustomizeLimits(true);
                  } else if (!customizeLimits) {
                    setCustomMaxStudents(String(PLAN_CATALOG[nextPlan].maxStudents));
                    setCustomMaxTeachers(String(PLAN_CATALOG[nextPlan].maxTeachers));
                    setCustomMaxStaff(String(PLAN_CATALOG[nextPlan].maxStaff));
                    setCustomMaxUsers(String(PLAN_CATALOG[nextPlan].maxUsers));
                    setCustomMonthlyFee(String(PLAN_CATALOG[nextPlan].monthlyPKR));
                  }
                }}
                className={inputClass}
              >
                {(Object.keys(PLAN_CATALOG) as SubscriptionPlanTier[]).map((tier) => (
                  <option key={tier} value={tier}>
                    {tier === 'Custom'
                      ? 'Custom Plan (Editable Seats & Price)'
                      : `${tier} (${PLAN_CATALOG[tier].maxStudents} max · ${formatPKR(PLAN_CATALOG[tier].monthlyPKR)}/mo)`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Billing Cycle</label>
              <select
                value={selectedCycle}
                onChange={(e) => setSelectedCycle(e.target.value as BillingCycle)}
                className={inputClass}
              >
                <option value="Monthly">Monthly</option>
                <option value="Yearly">Yearly (10% Discount)</option>
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={customizeLimits || selectedPlan === 'Custom'}
              onChange={(e) => setCustomizeLimits(e.target.checked)}
              className="h-4 w-4 rounded accent-[#0077F5]"
            />
            <span>Customize student, teacher, staff, and portal user seat limits &amp; price</span>
          </label>

          {(customizeLimits || selectedPlan === 'Custom') && (
            <div className="rounded-xl border border-[#0077F5]/30 bg-[#0077F5]/[0.05] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0077F5]">
                  Set Capacity Limits &amp; Monthly Price
                </span>
                <span className="text-[11px] font-semibold text-[#475569] tabular-nums">
                  Yearly Total: {formatPKR(Math.round((Number(customMonthlyFee) || 0) * 12 * 0.9))}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Max Students *</label>
                  <input
                    type="number"
                    min={10}
                    value={customMaxStudents}
                    onChange={(e) => setCustomMaxStudents(e.target.value)}
                    className={`${inputClass} tabular-nums font-semibold`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Monthly Price (PKR) *</label>
                  <input
                    type="number"
                    min={0}
                    value={customMonthlyFee}
                    onChange={(e) => setCustomMonthlyFee(e.target.value)}
                    className={`${inputClass} tabular-nums font-semibold`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Max Teachers *</label>
                  <input
                    type="number"
                    min={1}
                    value={customMaxTeachers}
                    onChange={(e) => setCustomMaxTeachers(e.target.value)}
                    className={`${inputClass} tabular-nums font-semibold`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Max Staff *</label>
                  <input
                    type="number"
                    min={1}
                    value={customMaxStaff}
                    onChange={(e) => setCustomMaxStaff(e.target.value)}
                    className={`${inputClass} tabular-nums font-semibold`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Monthly Student Admissions Limit *</label>
                  <input
                    type="number"
                    min={1}
                    value={customMonthlyStudentLimit}
                    onChange={(e) => setCustomMonthlyStudentLimit(e.target.value)}
                    className={`${inputClass} tabular-nums font-semibold`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Max Additional Owners / Partners *</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={customMaxAdditionalOwners}
                    onChange={(e) => setCustomMaxAdditionalOwners(e.target.value)}
                    className={`${inputClass} tabular-nums font-semibold`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Max Additional Portal Users *</label>
                  <input
                    type="number"
                    min={1}
                    value={customMaxUsers}
                    onChange={(e) => setCustomMaxUsers(e.target.value)}
                    className={`${inputClass} tabular-nums font-semibold`}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={actionPending}
              onClick={() =>
                void runOperation(() =>
                  onChangePlan(
                    selectedPlan,
                    selectedCycle,
                    customizeLimits || selectedPlan === 'Custom'
                      ? {
                          maxStudents: Math.max(10, Number(customMaxStudents) || 250),
                          monthlyStudentLimit: Math.max(1, Number(customMonthlyStudentLimit) || 150),
                          maxTeachers: Math.max(1, Number(customMaxTeachers) || 15),
                          maxStaff: Math.max(1, Number(customMaxStaff) || 10),
                          maxUsers: Math.max(1, Number(customMaxUsers) || 15),
                          maxAdditionalOwners: Math.max(0, Number(customMaxAdditionalOwners) || 5),
                          monthlyFeePKR: Math.max(0, Number(customMonthlyFee) || 0),
                        }
                      : undefined
                  )
                )
              }
              className="rounded-xl bg-[#12151C] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E2432] transition-colors cursor-pointer"
            >
              {customizeLimits || selectedPlan === 'Custom'
                ? 'Apply Custom Limits & Plan'
                : 'Update Plan Tier'}
            </button>
          </div>
        </ModalSectionCard>

        {/* Billing Invoice History */}
        <div>
          <p className="mb-2.5 font-display text-sm font-bold text-[#12151C]">
            Billing & Invoice History ({invoices.length})
          </p>
          {invoices.length === 0 ? (
            <p className="rounded-xl border border-[#E5EAF2] p-4 text-xs text-[#64748B]">
              No invoices recorded for this school yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E5EAF2]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-[#475569]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Invoice No</th>
                    <th className="px-3.5 py-2.5 font-semibold">Plan</th>
                    <th className="px-3.5 py-2.5 font-semibold">Billed</th>
                    <th className="px-3.5 py-2.5 font-semibold">Valid Until</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Amount</th>
                    <th className="px-3.5 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="px-3.5 py-2.5 font-mono text-[#12151C]">{inv.invoiceNo}</td>
                      <td className="px-3.5 py-2.5 text-[#475569]">
                        {inv.plan} · {inv.billingCycle}
                      </td>
                      <td className="px-3.5 py-2.5 tabular-nums text-[#475569]">
                        {inv.billingDate}
                      </td>
                      <td className="px-3.5 py-2.5 tabular-nums text-[#475569]">{inv.periodEnd}</td>
                      <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-[#12151C]">
                        {formatPKR(inv.amountPKR)}
                      </td>
                      <td className="px-3.5 py-2.5 font-semibold">
                        <span
                          className={
                            inv.status === 'Paid'
                              ? 'text-[#16A34A]'
                              : inv.status === 'Overdue'
                              ? 'text-[#DC2626]'
                              : 'text-[#D97706]'
                          }
                        >
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Subscription Action History */}
        {fetchHistory && (
          <div>
            <p className="mb-2.5 font-display text-sm font-bold text-[#12151C]">
              Subscription Audit Timeline ({historyEntries.length})
            </p>
            {historyLoading ? (
              <p className="rounded-xl border border-[#E5EAF2] p-4 text-xs text-[#64748B]">
                Loading subscription history…
              </p>
            ) : historyEntries.length === 0 ? (
              <p className="rounded-xl border border-[#E5EAF2] p-4 text-xs text-[#64748B]">
                No subscription lifecycle events recorded yet.
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto rounded-xl border border-[#E5EAF2] divide-y divide-[#F1F5F9]">
                {historyEntries.map((entry) => (
                  <div key={entry.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-[#12151C] capitalize">
                        {entry.action.replace(/_/g, ' ')}
                        {entry.previousStatus && entry.newStatus && entry.previousStatus !== entry.newStatus
                          ? ` (${entry.previousStatus} → ${entry.newStatus})`
                          : ''}
                      </p>
                      {(entry.previousEndDate || entry.newEndDate) && (
                        <p className="text-[11px] text-[#475569] tabular-nums">
                          Expiry: {entry.previousEndDate || '—'} → {entry.newEndDate || '—'}
                          {entry.daysDelta ? ` (${entry.daysDelta > 0 ? '+' : ''}${entry.daysDelta}d)` : ''}
                        </p>
                      )}
                      {entry.reason && (
                        <p className="text-[11px] italic text-[#64748B]">{entry.reason}</p>
                      )}
                    </div>
                    <span className="shrink-0 text-[10px] text-[#64748B] tabular-nums">
                      {new Date(entry.createdAt).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-rose-800">
                Permanently remove school
              </h4>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-rose-700">
                Permanently deletes the school, all tenant records, uploaded files, active login
                sessions, and exclusive user accounts in the cloud database. Deleted users will no longer be
                able to sign in.
              </p>
            </div>
            <button
              type="button"
              disabled={actionPending}
              onClick={() => {
                setActionError('');
                setDeleteConfirmation('');
                setConfirmDelete(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete School
            </button>
          </div>
        </div>
      </div>

      {confirmDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0B0E14]/70 p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-school-title"
          onClick={(event) => {
            event.stopPropagation();
            if (!actionPending) setConfirmDelete(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
              <Trash2 className="h-5 w-5" />
            </div>
            <h3 id="delete-school-title" className="mt-4 font-display text-lg font-bold text-[#12151C]">
              Delete {school.name}?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              The school, its workspace data, uploaded storage files, active sessions, exclusive
              user accounts, and invoices will be permanently deleted from the cloud database. This cannot be
              undone.
            </p>
            <label htmlFor="delete-school-confirmation" className="mt-4 block text-xs font-semibold text-[#334155]">
              Type <span className="font-bold text-rose-700">{school.name}</span> to confirm.
            </label>
            <input
              id="delete-school-confirmation"
              value={deleteConfirmation}
              onChange={(event) => setDeleteConfirmation(event.target.value)}
              disabled={actionPending}
              autoComplete="off"
              className={`${inputClass} mt-1.5`}
            />
            {actionError && (
              <p role="alert" className="mt-3 text-xs font-medium text-rose-700">
                {actionError}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={actionPending}
                onClick={() => setConfirmDelete(false)}
                className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-xs font-semibold text-[#475569] hover:bg-[#F6F8FC] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Keep School
              </button>
              <button
                type="button"
                disabled={
                  actionPending ||
                  deleteConfirmation.trim() !== school.name
                }
                onClick={() =>
                  void runOperation(onDelete).then((deleted) => {
                    if (deleted) setConfirmDelete(false);
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {actionPending ? 'Deleting…' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminModalShell>
  );
};

/* 3. PROVISION / EDIT SCHOOL OWNER ACCESS MODAL */
interface OwnerAccessModalProps {
  schools: SchoolTenant[];
  existing?: PortalAccount | null;
  onClose: () => void;
  onSave: (data: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
    designation: string;
    schoolId: string;
    status: 'Active' | 'Suspended';
  }) => Promise<void> | void;
}

export const OwnerAccessModal: React.FC<OwnerAccessModalProps> = ({
  schools,
  existing,
  onClose,
  onSave,
}) => {
  const [schoolId, setSchoolId] = useState(existing?.schoolId ?? schools[0]?.id ?? '');
  const [fullName, setFullName] = useState(existing?.fullName ?? '');
  const [designation, setDesignation] = useState(
    existing?.designation ?? 'School Owner & Principal'
  );
  const [email, setEmail] = useState(existing?.email ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '+92 300 ');
  const [password, setPassword] = useState(
    existing?.password ?? generateSecurePassword('OWN')
  );
  const [status, setStatus] = useState<'Active' | 'Suspended'>(existing?.status ?? 'Active');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const handleCopy = () => {
    navigator.clipboard?.writeText(
      `DevNixEdu School Owner Login\nEmail: ${email}\nPassword: ${password}`
    );
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId || !fullName.trim() || !email.trim()) return;
    if (!existing && password.trim().length < 8) {
      setSaveError('Password must be at least 8 characters.');
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      await onSave({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password: password.trim(),
        phone: phone.trim(),
        designation: designation.trim() || 'School Owner',
        schoolId,
        status,
      });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save School Owner account.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminModalShell
      badge="School Owner Access Control"
      icon={KeyRound}
      title={existing ? 'Edit School Owner Access' : 'Grant School Owner Portal Access'}
      subtitle="Provisioned credentials immediately work on the DevNixEdu Login portal."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelClass}>Assigned School *</label>
          <select
            required
            value={schoolId}
            onChange={(e) => setSchoolId(e.target.value)}
            className={inputClass}
          >
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.city} ({s.plan})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Owner Full Name *</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Tariq Mahmood"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Designation</label>
            <input
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="School Owner / Principal"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Login Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@school.edu.pk"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Phone Number</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+92 300 0000000"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Portal Password *</label>
            <div className="flex items-center gap-2">
              <input
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputClass} font-mono`}
              />
              <button
                type="button"
                onClick={() => setPassword(generateSecurePassword('OWN'))}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D8E0EC] text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                title="Generate password"
              >
                <KeyRound className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div>
            <label className={labelClass}>Access Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'Active' | 'Suspended')}
              className={inputClass}
            >
              <option value="Active">Active (Can Sign In)</option>
              <option value="Suspended">Suspended (Access Blocked)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] px-4 py-3 text-xs">
          <span className="text-[#475569]">
            Share credentials securely with the School Owner after saving.
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 font-semibold text-[#0077F5] hover:underline cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Credentials'}</span>
          </button>
        </div>

        {saveError && (
          <p role="alert" className="text-xs font-medium text-rose-700">
            {saveError}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] transition-colors cursor-pointer disabled:opacity-50"
          >
            {saving
              ? 'Saving & Sending Email…'
              : existing
              ? 'Save Owner Access'
              : 'Grant School Owner Access'}
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 4. CLIENT VIDEO REVIEW CMS MODAL (LIVE WEBSITE SYNC) */
interface ClientReviewModalProps {
  existing?: ClientVideoReview | null;
  onClose: () => void;
  onSave: (review: Omit<ClientVideoReview, 'id'>) => void;
}

export const ClientReviewCmsModal: React.FC<ClientReviewModalProps> = ({
  existing,
  onClose,
  onSave,
}) => {
  const [schoolName, setSchoolName] = useState(existing?.schoolName ?? '');
  const [location, setLocation] = useState(existing?.location ?? 'Lahore, Pakistan');
  const [clientName, setClientName] = useState(existing?.clientName ?? '');
  const [clientRole, setClientRole] = useState(existing?.clientRole ?? 'Principal');
  const [studentsMeta, setStudentsMeta] = useState(
    existing?.studentsMeta ?? '350 Students · Full ERP'
  );
  const [duration, setDuration] = useState(existing?.duration ?? '1:45');
  const [rating, setRating] = useState(existing?.rating ?? 5);
  const [thumbnail, setThumbnail] = useState(
    existing?.thumbnail ?? REVIEW_THUMBNAIL_PRESETS[0].src
  );
  const [videoUrl, setVideoUrl] = useState(existing?.videoUrl ?? '');
  const [review, setReview] = useState(existing?.review ?? '');
  const [caption1, setCaption1] = useState(existing?.videoCaptions?.[0]?.text ?? '');
  const [caption2, setCaption2] = useState(existing?.videoCaptions?.[1]?.text ?? '');
  const [published, setPublished] = useState(existing?.published ?? true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolName.trim() || !clientName.trim() || !review.trim()) return;
    const captions = [
      {
        startPct: 0,
        text: caption1.trim() || `“${review.trim()}”`,
      },
      {
        startPct: 50,
        text:
          caption2.trim() ||
          `“With DevNixEdu at ${schoolName.trim()}, our daily admissions, attendance, and fee records stay organized in one dashboard.”`,
      },
    ];
    onSave({
      schoolName: schoolName.trim(),
      location: location.trim(),
      clientName: clientName.trim(),
      clientRole: clientRole.trim() || 'Principal',
      studentsMeta: studentsMeta.trim() || 'Verified School Client',
      duration: duration.trim() || '1:45',
      durationSeconds: 18,
      thumbnail: thumbnail.trim() || REVIEW_THUMBNAIL_PRESETS[0].src,
      thumbnailAlt: `Video review by ${clientName.trim()} from ${schoolName.trim()} in ${location.trim()}`,
      review: review.trim(),
      videoUrl: videoUrl.trim() || undefined,
      rating,
      published,
      videoCaptions: captions,
    });
  };

  return (
    <AdminModalShell
      badge="Live Website Video CMS"
      icon={Video}
      title={existing ? 'Edit Client Video Review' : 'Add New Client Review Video'}
      subtitle="Published videos sync immediately to the live scrolling Client Reviews carousel on Home, About, and Pricing."
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>School Name *</label>
            <input
              required
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="e.g., Apex Scholars Campus"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Location *</label>
            <input
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Islamabad, Pakistan"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Client Full Name *</label>
            <input
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g., Dr. Farhan Qadir"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Designation / Role *</label>
            <input
              required
              value={clientRole}
              onChange={(e) => setClientRole(e.target.value)}
              placeholder="Principal / Managing Director"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>School Size / Highlight</label>
            <input
              value={studentsMeta}
              onChange={(e) => setStudentsMeta(e.target.value)}
              placeholder="480 Students · Attendance & Fees"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Duration</label>
              <input
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="1:45"
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClass}>Star Rating</label>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className={inputClass}
              >
                <option value={5}>5 / 5 Stars</option>
                <option value={4}>4 / 5 Stars</option>
              </select>
            </div>
          </div>
        </div>

        {/* Video Thumbnail Selector */}
        <div>
          <label className={labelClass}>Video Cover Thumbnail (Select Preset or Paste URL)</label>
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
            {REVIEW_THUMBNAIL_PRESETS.map((preset) => {
              const active = thumbnail === preset.src;
              return (
                <button
                  key={preset.src}
                  type="button"
                  onClick={() => setThumbnail(preset.src)}
                  className={`relative aspect-video overflow-hidden rounded-lg border-2 transition-all cursor-pointer ${
                    active ? 'border-[#0077F5] ring-2 ring-[#0077F5]/30' : 'border-transparent'
                  }`}
                  title={preset.label}
                >
                  <ResilientImage
                    src={preset.src}
                    alt={preset.label}
                    className="h-full w-full object-cover"
                    fallbackTitle="Video"
                  />
                </button>
              );
            })}
          </div>
          <input
            value={thumbnail}
            onChange={(e) => setThumbnail(e.target.value)}
            placeholder="Or paste custom thumbnail image URL"
            className={`${inputClass} mt-2 text-xs`}
          />
        </div>

        <div>
          <label className={labelClass}>Optional Video URL (YouTube Embed / MP4)</label>
          <input
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="Leave blank to use interactive DevNixEdu Cinema Player with captions"
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>Client Written Review Quote *</label>
          <textarea
            required
            rows={3}
            value={review}
            onChange={(e) => setReview(e.target.value)}
            placeholder="Write the school leader's testimonial that appears on the review card..."
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Video Caption — Opening Highlight</label>
            <input
              value={caption1}
              onChange={(e) => setCaption1(e.target.value)}
              placeholder="First spoken highlight in the video modal..."
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Video Caption — Outcome Highlight</label>
            <input
              value={caption2}
              onChange={(e) => setCaption2(e.target.value)}
              placeholder="Closing result highlight in the video modal..."
              className={inputClass}
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm font-medium text-[#12151C] cursor-pointer">
          <input
            type="checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
            className="h-4 w-4 accent-[#0077F5]"
          />
          <span>Publish live on website Client Video Reviews carousel immediately</span>
        </label>

        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] transition-colors cursor-pointer"
          >
            {existing ? 'Save Review Changes' : 'Publish Client Review Video'}
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 5. BLOG ARTICLE CMS MODAL (LIVE WEBSITE SYNC) */
interface BlogArticleModalProps {
  existing?: BlogPost | null;
  onClose: () => void;
  onSave: (post: Omit<BlogPost, 'id' | 'number'>) => void;
}

export const BlogArticleCmsModal: React.FC<BlogArticleModalProps> = ({
  existing,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState(existing?.title ?? '');
  const [subtitle, setSubtitle] = useState(existing?.subtitle ?? '');
  const [category, setCategory] = useState<BlogPost['category']>(
    existing?.category ?? 'School Administration'
  );
  const [author, setAuthor] = useState(existing?.author ?? 'DevNix Pro Editorial Team');
  const [authorRole, setAuthorRole] = useState(existing?.authorRole ?? 'Education Systems Desk');
  const [readTime, setReadTime] = useState(existing?.readTime ?? '5 min read');
  const [coverImage, setCoverImage] = useState(
    existing?.coverImage ?? BLOG_COVER_PRESETS[0].src
  );
  const [excerpt, setExcerpt] = useState(existing?.excerpt ?? '');
  const [takeawaysText, setTakeawaysText] = useState(
    existing?.keyTakeaways?.join('\n') ??
      'Centralize academic records across classes and sections.\nEliminate manual paperwork bottlenecks for staff.\nProvide real-time operational clarity to school owners.'
  );
  const [sections, setSections] = useState<
    { heading: string; body: string }[]
  >(
    existing?.sections?.map((s) => ({
      heading: s.heading,
      body: s.paragraphs.join('\n\n'),
    })) ?? [
      {
        heading: 'Why Modern Schools Need Structured Workflows',
        body: 'Schools managing hundreds of students require reliable, transparent systems for daily attendance, fee receipts, and exam reporting.',
      },
      {
        heading: 'Practical Steps to Implement Digital Management',
        body: 'Begin by organizing your class roster and teacher assignments, then activate role-based access for teachers and accounts staff.',
      },
    ]
  );
  const [status, setStatus] = useState<'Published' | 'Draft'>(
    existing?.status ?? 'Published'
  );

  const handleAddSection = () => {
    setSections((prev) => [...prev, { heading: '', body: '' }]);
  };

  const handleRemoveSection = (idx: number) => {
    setSections((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !excerpt.trim()) return;
    const slug =
      existing?.slug ||
      title
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    const today = getTodayISO();
    const formattedDate =
      existing?.publishedDate ||
      new Date().toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    const parsedTakeaways = takeawaysText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const parsedSections: BlogArticleSection[] = sections
      .filter((s) => s.heading.trim() || s.body.trim())
      .map((s) => ({
        heading: s.heading.trim() || 'Key Insight',
        paragraphs: s.body
          .split('\n')
          .map((p) => p.trim())
          .filter(Boolean),
      }));

    onSave({
      slug: slug || `article-${Date.now()}`,
      category,
      title: title.trim(),
      subtitle: subtitle.trim() || excerpt.trim(),
      excerpt: excerpt.trim(),
      readTime: readTime.trim() || '5 min read',
      publishedDate: formattedDate,
      isoDate: existing?.isoDate || today,
      author: author.trim() || 'DevNix Pro Editorial Team',
      authorRole: authorRole.trim() || 'Education Systems Desk',
      coverImage: coverImage.trim() || BLOG_COVER_PRESETS[0].src,
      coverAlt: title.trim(),
      keyTakeaways: parsedTakeaways.length > 0 ? parsedTakeaways : [excerpt.trim()],
      sections:
        parsedSections.length > 0
          ? parsedSections
          : [{ heading: 'Overview', paragraphs: [excerpt.trim()] }],
      status,
    });
  };

  return (
    <AdminModalShell
      badge="Live Website Editorial CMS"
      icon={FileText}
      title={existing ? 'Edit Blog Article' : 'Write New Blog Article'}
      subtitle="Published articles appear live on the DevNixEdu Blog page with full editorial reader layout."
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelClass}>Article Headline *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., 5 Proven Ways to Improve Monthly School Fee Recovery"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Subtitle</label>
            <input
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Concise editorial subheadline shown on the article header"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as BlogPost['category'])}
              className={inputClass}
            >
              <option value="School Administration">School Administration</option>
              <option value="Fee Management">Fee Management</option>
              <option value="Attendance & Academics">Attendance & Academics</option>
              <option value="Multi-School SaaS">Multi-School SaaS</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Read Time</label>
              <input
                value={readTime}
                onChange={(e) => setReadTime(e.target.value)}
                placeholder="5 min read"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'Published' | 'Draft')}
                className={inputClass}
              >
                <option value="Published">Published (Live)</option>
                <option value="Draft">Draft (Hidden)</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Author Name</label>
            <input
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Author Role</label>
            <input
              value={authorRole}
              onChange={(e) => setAuthorRole(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {/* Cover Image Presets */}
        <div>
          <label className={labelClass}>Editorial Cover Image (Preset or Custom URL)</label>
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
            {BLOG_COVER_PRESETS.map((preset) => {
              const active = coverImage === preset.src;
              return (
                <button
                  key={preset.src}
                  type="button"
                  onClick={() => setCoverImage(preset.src)}
                  className={`aspect-video overflow-hidden rounded-lg border-2 transition-all cursor-pointer ${
                    active ? 'border-[#0077F5] ring-2 ring-[#0077F5]/30' : 'border-transparent'
                  }`}
                  title={preset.label}
                >
                  <ResilientImage
                    src={preset.src}
                    alt={preset.label}
                    className="h-full w-full object-cover"
                    fallbackTitle="Cover"
                  />
                </button>
              );
            })}
          </div>
          <input
            value={coverImage}
            onChange={(e) => setCoverImage(e.target.value)}
            placeholder="Or paste custom cover photo URL"
            className={`${inputClass} mt-2 text-xs`}
          />
        </div>

        <div>
          <label className={labelClass}>Card Summary Excerpt *</label>
          <textarea
            required
            rows={2}
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="2-sentence summary shown on the Blog index card..."
            className={inputClass}
          />
        </div>

        {/* Dynamic Article Sections */}
        <div className="space-y-3 border-t border-[#E5EAF2] pt-4">
          <div className="flex items-center justify-between">
            <p className="font-display text-sm font-bold text-[#12151C]">Article Body Sections</p>
            <button
              type="button"
              onClick={handleAddSection}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D8E0EC] px-2.5 py-1 text-xs font-semibold text-[#0077F5] hover:border-[#0077F5] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Section</span>
            </button>
          </div>
          {sections.map((sec, idx) => (
            <div
              key={idx}
              className="space-y-2 rounded-xl border border-[#E5EAF2] bg-[#F6F8FC] p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  value={sec.heading}
                  onChange={(e) =>
                    setSections((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, heading: e.target.value } : s))
                    )
                  }
                  placeholder={`Section ${idx + 1} Heading`}
                  className={inputClass}
                />
                {sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSection(idx)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    aria-label="Remove section"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={sec.body}
                onChange={(e) =>
                  setSections((prev) =>
                    prev.map((s, i) => (i === idx ? { ...s, body: e.target.value } : s))
                  )
                }
                placeholder="Write section paragraphs (press Enter for new paragraphs)..."
                className={inputClass}
              />
            </div>
          ))}
        </div>

        <div>
          <label className={labelClass}>Key Takeaways (One per line)</label>
          <textarea
            rows={3}
            value={takeawaysText}
            onChange={(e) => setTakeawaysText(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] transition-colors cursor-pointer"
          >
            {existing ? 'Save Blog Article' : 'Publish Blog Article'}
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

/* 6. SUBSCRIPTION PLAN FORM MODAL */
interface SubscriptionPlanFormModalProps {
  existing: SubscriptionPlanConfig | null;
  onClose: () => void;
  onSave: (payload: Omit<SubscriptionPlanConfig, 'id'>) => Promise<void>;
}

export const SubscriptionPlanFormModal: React.FC<SubscriptionPlanFormModalProps> = ({
  existing,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(existing?.name || '');
  const [slug, setSlug] = useState(existing?.slug || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [monthlyPricePKR, setMonthlyPricePKR] = useState(
    String(existing?.monthlyPricePKR ?? 12000)
  );
  const [yearlyPricePKR, setYearlyPricePKR] = useState(
    String(existing?.yearlyPricePKR ?? 129600)
  );
  const [monthlyStudentLimit, setMonthlyStudentLimit] = useState(
    String(existing?.monthlyStudentLimit ?? 150)
  );
  const [maxStudents, setMaxStudents] = useState(String(existing?.maxStudents ?? 1000));
  const [maxTeachers, setMaxTeachers] = useState(String(existing?.maxTeachers ?? 50));
  const [maxStaff, setMaxStaff] = useState(String(existing?.maxStaff ?? 30));
  const [maxAdditionalOwners, setMaxAdditionalOwners] = useState(
    String(existing?.maxAdditionalOwners ?? 5)
  );
  const [isActive, setIsActive] = useState(existing?.isActive !== false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Plan name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const normalizedSlug =
        slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-') ||
        name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      await onSave({
        name: name.trim(),
        slug: normalizedSlug,
        description: description.trim(),
        monthlyPricePKR: Math.max(0, Number(monthlyPricePKR) || 0),
        yearlyPricePKR: Math.max(0, Number(yearlyPricePKR) || 0),
        monthlyStudentLimit: Math.max(1, Number(monthlyStudentLimit) || 50),
        maxStudents: Math.max(10, Number(maxStudents) || 500),
        maxTeachers: Math.max(1, Number(maxTeachers) || 15),
        maxStaff: Math.max(1, Number(maxStaff) || 10),
        maxAdditionalOwners: Math.max(0, Number(maxAdditionalOwners) || 5),
        isActive,
        sortOrder: existing?.sortOrder ?? 10,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save subscription plan.');
      setSaving(false);
    }
  };

  return (
    <AdminModalShell
      badge="SaaS Plans & Limits"
      icon={SlidersHorizontal}
      title={existing ? `Edit Plan · ${existing.name}` : 'Create Subscription Plan'}
      subtitle="Configure pricing, monthly student admission quotas, teacher limits, and additional owner seats."
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Plan Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Growth Campus"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Plan Slug</label>
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="e.g. growth-campus"
              className={`${inputClass} font-mono`}
            />
          </div>
        </div>

        <div>
          <label className={labelClass}>Description</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ideal for multi-branch schools..."
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label className={labelClass}>Monthly Price (PKR)</label>
            <input
              type="number"
              min={0}
              value={monthlyPricePKR}
              onChange={(e) => setMonthlyPricePKR(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Yearly Price (PKR)</label>
            <input
              type="number"
              min={0}
              value={yearlyPricePKR}
              onChange={(e) => setYearlyPricePKR(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Students / Month *</label>
            <input
              type="number"
              min={1}
              value={monthlyStudentLimit}
              onChange={(e) => setMonthlyStudentLimit(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Max Total Students</label>
            <input
              type="number"
              min={10}
              value={maxStudents}
              onChange={(e) => setMaxStudents(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Max Teachers</label>
            <input
              type="number"
              min={1}
              value={maxTeachers}
              onChange={(e) => setMaxTeachers(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelClass}>Additional Owners</label>
            <input
              type="number"
              min={0}
              max={50}
              value={maxAdditionalOwners}
              onChange={(e) => setMaxAdditionalOwners(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#334155] cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded accent-[#0077F5]"
          />
          <span>Plan Active (available for new &amp; upgraded schools)</span>
        </label>

        {error && (
          <p role="alert" className="text-xs font-medium text-rose-700">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-[#E5EAF2] pt-4">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-[#D8E0EC] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#0077F5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0065D1] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : existing ? 'Save Plan Changes' : 'Create Plan'}
          </button>
        </div>
      </form>
    </AdminModalShell>
  );
};

