import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Database,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Film,
  Globe,
  GraduationCap,
  Inbox,
  KeyRound,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatPKR,
  generateSecurePassword,
  getDaysRemaining,
  usePlatformStore,
} from '../../context/PlatformStoreContext';
import { ALL_SCHOOL_PERMISSIONS } from '../../data/dashboardMockData';
import {
  BlogPost,
  ClientVideoReview,
  PageId,
  PortalAccount,
  SchoolTenant,
  SubscriptionAdminAction,
  SubscriptionStatus,
  SuperAdminModuleId,
} from '../../types';
import { ResilientImage } from '../ui/BrandMark';
import {
  DashboardWelcomeBanner,
  DonutOverviewCard,
  KpiStatCard,
  ProgressSummaryCard,
  QuickActionsPanel,
  RecentActivityPanel,
  UpcomingEventsPanel,
} from './DashboardOverviewWidgets';
import {
  BlogArticleCmsModal,
  ClientReviewCmsModal,
  ManageSubscriptionModal,
  OwnerAccessModal,
  SchoolFormModal,
  SubscriptionPlanFormModal,
} from './SuperAdminModals';
import { SecurityAuditBackupView } from './SchoolAdvancedModules';
import type { SubscriptionPlanConfig } from '../../types';

interface SuperAdminDashboardProps {
  activeModule: SuperAdminModuleId;
  onSelectModule: (mod: SuperAdminModuleId) => void;
  onPreviewSchoolAccount: (account: PortalAccount) => void;
  onReturnToWebsite: (page?: PageId) => void;
  onToast: (msg: string) => void;
}

function getEffectiveSubscriptionStatus(school: SchoolTenant): SubscriptionStatus {
  if (school.status === 'Suspended') return 'suspended';
  if (
    school.subscriptionStatus === 'active' &&
    getDaysRemaining(school.subscriptionEnd) < 0
  ) {
    return 'expired';
  }
  return school.subscriptionStatus;
}

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({
  activeModule,
  onSelectModule,
  onPreviewSchoolAccount,
  onReturnToWebsite,
  onToast,
}) => {
  const store = usePlatformStore();

  // Filters & search
  const [schoolQuery, setSchoolQuery] = useState('');
  const [schoolStatusFilter, setSchoolStatusFilter] = useState<
    'All' | 'Pending' | 'Approved' | 'Active' | 'Inactive' | 'Suspended' | 'Expired' | 'Rejected' | 'Trial'
  >('All');
  const [subFilter, setSubFilter] = useState<'All' | 'Expiring' | 'Overdue' | 'Active'>('All');
  const [ownerQuery, setOwnerQuery] = useState('');
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [blogFilter, setBlogFilter] = useState<'All' | 'Published' | 'Draft'>('All');
  const [enquiryFilter, setEnquiryFilter] = useState<'All' | 'New' | 'Demo Scheduled' | 'Converted'>('All');
  const [runningReminders, setRunningReminders] = useState(false);

  // Modals
  const [schoolModalState, setSchoolModalState] = useState<{
    open: boolean;
    editing: SchoolTenant | null;
  }>({ open: false, editing: null });
  const [subModalSchoolId, setSubModalSchoolId] = useState<string | null>(null);
  const [planModalState, setPlanModalState] = useState<{
    open: boolean;
    editing: SubscriptionPlanConfig | null;
  }>({ open: false, editing: null });
  const [ownerModalState, setOwnerModalState] = useState<{
    open: boolean;
    editing: PortalAccount | null;
  }>({ open: false, editing: null });
  const [reviewModalState, setReviewModalState] = useState<{
    open: boolean;
    editing: ClientVideoReview | null;
  }>({ open: false, editing: null });
  const [blogModalState, setBlogModalState] = useState<{
    open: boolean;
    editing: BlogPost | null;
  }>({ open: false, editing: null });

  // Computed SaaS KPIs
  const metrics = useMemo(() => {
    const activeSchools = store.schools.filter(
      (s) => getEffectiveSubscriptionStatus(s) === 'active' && s.status === 'Active'
    );
    const mrr = activeSchools.reduce((sum, s) => sum + s.monthlyFeePKR, 0);
    const totalStudents = store.schools.reduce((sum, s) => sum + s.studentsCount, 0);
    const totalTeachers = store.schools.reduce((sum, s) => sum + s.teachersCount, 0);
    const expiringSoon = store.schools.filter((s) => {
      const days = getDaysRemaining(s.subscriptionEnd);
      return getEffectiveSubscriptionStatus(s) === 'active' && days >= 0 && days <= 30;
    });
    const expiredOrOverdue = store.schools.filter(
      (s) => getEffectiveSubscriptionStatus(s) === 'expired' || s.paymentStatus === 'Overdue'
    );
    const publishedReviews = store.clientReviews.filter((r) => r.published !== false).length;
    const publishedBlogs = store.blogPosts.filter((b) => (b.status ?? 'Published') === 'Published').length;
    const newEnquiries = store.demoEnquiries.filter((e) => e.status === 'New').length;
    return {
      mrr,
      activeCount: activeSchools.length,
      totalSchools: store.schools.length,
      totalStudents,
      totalTeachers,
      expiringSoon,
      expiredOrOverdue,
      publishedReviews,
      publishedBlogs,
      newEnquiries,
    };
  }, [store.schools, store.clientReviews, store.blogPosts, store.demoEnquiries]);

  const ownerAccounts = useMemo(
    () =>
      store.accounts.filter((a) =>
        ['School Admin', 'School Owner', 'School Partner'].includes(a.role)
      ),
    [store.accounts]
  );

  const filteredSchools = useMemo(() => {
    const q = schoolQuery.trim().toLowerCase();
    return store.schools.filter((s) => {
      const ownerMatch =
        (s.owners || []).some(
          (o) =>
            o.fullName.toLowerCase().includes(q) || o.email.toLowerCase().includes(q)
        );
      const matchQ =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.adminName.toLowerCase().includes(q) ||
        s.ownerEmail.toLowerCase().includes(q) ||
        ownerMatch;
      const currentStatus = getEffectiveSubscriptionStatus(s);
      const matchStatus =
        schoolStatusFilter === 'All' ||
        (schoolStatusFilter === 'Pending' && currentStatus === 'pending_approval') ||
        (schoolStatusFilter === 'Approved' && currentStatus === 'approved') ||
        (schoolStatusFilter === 'Active' && currentStatus === 'active') ||
        (schoolStatusFilter === 'Inactive' && currentStatus === 'inactive') ||
        (schoolStatusFilter === 'Suspended' && currentStatus === 'suspended') ||
        (schoolStatusFilter === 'Expired' && currentStatus === 'expired') ||
        (schoolStatusFilter === 'Rejected' && currentStatus === 'rejected') ||
        (schoolStatusFilter === 'Trial' && s.status === 'Trial');
      return matchQ && matchStatus;
    });
  }, [store.schools, schoolQuery, schoolStatusFilter]);

  const schoolStatusCounts = useMemo(() => {
    const counts = {
      All: store.schools.length,
      Pending: 0,
      Approved: 0,
      Active: 0,
      Inactive: 0,
      Suspended: 0,
      Expired: 0,
      Rejected: 0,
      Trial: 0,
    };
    store.schools.forEach((school) => {
      const status = getEffectiveSubscriptionStatus(school);
      if (status === 'pending_approval') counts.Pending += 1;
      if (status === 'approved') counts.Approved += 1;
      if (status === 'active') counts.Active += 1;
      if (status === 'inactive') counts.Inactive += 1;
      if (status === 'suspended') counts.Suspended += 1;
      if (status === 'expired') counts.Expired += 1;
      if (status === 'rejected') counts.Rejected += 1;
      if (school.status === 'Trial') counts.Trial += 1;
    });
    return counts;
  }, [store.schools]);

  const filteredSubscriptions = useMemo(() => {
    return store.schools.filter((s) => {
      const days = getDaysRemaining(s.subscriptionEnd);
      const status = getEffectiveSubscriptionStatus(s);
      if (subFilter === 'Expiring') return status === 'active' && days >= 0 && days <= 30;
      if (subFilter === 'Overdue') return status === 'expired' || s.paymentStatus === 'Overdue';
      if (subFilter === 'Active') return status === 'active' && s.status === 'Active';
      return true;
    });
  }, [store.schools, subFilter]);

  const filteredOwners = useMemo(() => {
    const q = ownerQuery.trim().toLowerCase();
    return ownerAccounts.filter((acc) => {
      const school = store.schools.find((s) => s.id === acc.schoolId);
      return (
        !q ||
        acc.fullName.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        (school?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [ownerAccounts, store.schools, ownerQuery]);

  const filteredBlogs = useMemo(() => {
    return store.blogPosts.filter((b) => {
      const st = b.status ?? 'Published';
      return blogFilter === 'All' || st === blogFilter;
    });
  }, [store.blogPosts, blogFilter]);

  const filteredEnquiries = useMemo(() => {
    return store.demoEnquiries.filter(
      (e) => enquiryFilter === 'All' || e.status === enquiryFilter
    );
  }, [store.demoEnquiries, enquiryFilter]);

  const activeSubSchool = subModalSchoolId
    ? store.schools.find((s) => s.id === subModalSchoolId) || null
    : null;

  const handleOpenSchoolAsOwner = async (schoolId: string) => {
    const owner = store.accounts.find(
      (a) => a.schoolId === schoolId && a.role === 'School Admin'
    );
    if (owner) {
      onPreviewSchoolAccount(owner);
      return;
    }
    const school = store.schools.find((s) => s.id === schoolId);
    if (school) {
      try {
        const res = await store.addAccount({
          fullName: school.adminName,
          email: school.ownerEmail,
          password: generateSecurePassword('SCH'),
          phone: school.ownerPhone,
          role: 'School Admin',
          designation: 'School Owner & Principal',
          schoolId: school.id,
          status: 'Active',
          permissions: [...ALL_SCHOOL_PERMISSIONS],
          assignedClasses: [],
        });
        onPreviewSchoolAccount(res.account);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Unable to open school ERP preview.');
      }
    }
  };

  const handleCopyCredentials = (acc: PortalAccount) => {
    navigator.clipboard?.writeText(
      `DevNixEdu Portal Login (${acc.role})\nEmail: ${acc.email}\nPassword: ${acc.password}`
    );
    setCopiedId(acc.id);
    onToast(`Copied login credentials for ${acc.fullName}`);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const renderExpiryIndicator = (endIso: string) => {
    const days = getDaysRemaining(endIso);
    if (days < 0) {
      return (
        <span className="font-semibold text-[#DC2626] tabular-nums">
          Expired {Math.abs(days)}d ago
        </span>
      );
    }
    if (days <= 15) {
      return (
        <span className="font-semibold text-[#DC2626] tabular-nums">
          Expires in {days} days
        </span>
      );
    }
    if (days <= 30) {
      return (
        <span className="font-semibold text-[#D97706] tabular-nums">
          {days} days left
        </span>
      );
    }
    return (
      <span className="font-semibold text-[#16A34A] tabular-nums">
        {days} days left
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* ============================================================
          MODULE 1: PLATFORM OVERVIEW (12-Column Executive Layout)
         ============================================================ */}
      {activeModule === 'sa-overview' && (() => {
        const planDistribution = (['Basic', 'Standard', 'Premium', 'Custom'] as const).map(
          (plan) => ({
            plan,
            count: store.schools.filter((s) => s.plan === plan).length,
          })
        );
        const healthyCount = Math.max(0, metrics.activeCount - metrics.expiringSoon.length);
        const healthyPct =
          metrics.totalSchools > 0 ? Math.round((healthyCount / metrics.totalSchools) * 100) : 100;

        const renewalEvents = store.schools
          .slice()
          .sort((a, b) => getDaysRemaining(a.subscriptionEnd) - getDaysRemaining(b.subscriptionEnd))
          .slice(0, 4)
          .map((sch) => {
            const dt = new Date(sch.subscriptionEnd);
            const day = Number.isNaN(dt.getTime())
              ? '--'
              : String(dt.getDate()).padStart(2, '0');
            const month = Number.isNaN(dt.getTime())
              ? 'DUE'
              : dt.toLocaleDateString('en-US', { month: 'short' });
            const days = getDaysRemaining(sch.subscriptionEnd);
            return {
              id: sch.id,
              day,
              month,
              title: sch.name,
              meta: `${sch.plan} · ${formatPKR(sch.monthlyFeePKR)}/mo`,
              category: days < 0 ? 'Overdue' : days <= 30 ? `${days}d left` : 'Active',
            };
          });

        const capacityRows = store.schools.slice(0, 5).map((sch) => {
          const pct =
            sch.maxStudents > 0 ? Math.round((sch.studentsCount / sch.maxStudents) * 100) : 0;
          return {
            label: sch.name.length > 22 ? `${sch.name.slice(0, 22)}…` : sch.name,
            amountLabel: `${sch.studentsCount}/${sch.maxStudents}`,
            pct,
            pendingLabel: `${Math.max(0, sch.maxStudents - sch.studentsCount)} free`,
          };
        });
        const totalCap = store.schools.reduce((sum, s) => sum + s.maxStudents, 0);
        const totalCapPct = totalCap > 0 ? Math.round((metrics.totalStudents / totalCap) * 100) : 0;

        return (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Main Executive Column (9 Cols) */}
            <div className="space-y-5 xl:col-span-9 min-w-0">
              <DashboardWelcomeBanner
                userName="Super Admin"
                subtitle="Monitor multi-school tenants, recurring revenue, subscription renewals, and live website content."
                brandTitle="DevNixEdu SaaS"
                brandTagline="Multi-School Cloud Platform"
                brandLogoText="DNX"
                roleLabel="Platform Super Admin"
              />

              {schoolStatusCounts.Pending > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-amber-950">
                  <div>
                    <p className="text-sm font-bold">
                      {schoolStatusCounts.Pending} School Subscription Request
                      {schoolStatusCounts.Pending > 1 ? 's' : ''} Waiting for Activation
                    </p>
                    <p className="text-xs text-amber-800">
                      New schools stay locked after email verification until you confirm payment
                      and click 1-Click Activate.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSchoolStatusFilter('Pending');
                      onSelectModule('sa-schools');
                    }}
                    className="rounded-xl bg-[#12151C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E2432] cursor-pointer whitespace-nowrap"
                  >
                    Review Pending Requests
                  </button>
                </div>
              )}

              {/* Row 1 + Row 2: 8 Executive KPI Stat Cards */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <KpiStatCard
                  label="Registered Schools"
                  value={metrics.totalSchools}
                  trendText="+14%"
                  subtext="active tenants"
                  tone="blue"
                  icon={Building2}
                  onClick={() => onSelectModule('sa-schools')}
                />
                <KpiStatCard
                  label="Total Students"
                  value={metrics.totalStudents.toLocaleString()}
                  trendText="+9%"
                  subtext="across campuses"
                  tone="emerald"
                  icon={GraduationCap}
                  onClick={() => onSelectModule('sa-schools')}
                />
                <KpiStatCard
                  label="Total Teachers"
                  value={metrics.totalTeachers}
                  trendText="+6%"
                  subtext="verified faculty"
                  tone="indigo"
                  icon={Users}
                  onClick={() => onSelectModule('sa-schools')}
                />
                <KpiStatCard
                  label="Monthly MRR"
                  value={formatPKR(metrics.mrr)}
                  trendText="+18%"
                  subtext="recurring revenue"
                  tone="amber"
                  icon={CreditCard}
                  onClick={() => onSelectModule('sa-subscriptions')}
                />

                <KpiStatCard
                  label="Active Subscriptions"
                  value={metrics.activeCount}
                  trendText={`${healthyPct}%`}
                  subtext="healthy billing"
                  tone="emerald"
                  icon={CheckCircle2}
                  onClick={() => onSelectModule('sa-subscriptions')}
                />
                <KpiStatCard
                  label="Renewals Due (<=30d)"
                  value={metrics.expiringSoon.length + metrics.expiredOrOverdue.length}
                  trendText={`${metrics.expiredOrOverdue.length} overdue`}
                  subtext="needs follow-up"
                  tone="rose"
                  icon={CalendarClock}
                  onClick={() => onSelectModule('sa-subscriptions')}
                />
                <KpiStatCard
                  label="Live Website CMS"
                  value={`${metrics.publishedReviews}V · ${metrics.publishedBlogs}B`}
                  trendText="Live Sync"
                  subtext="reviews & blogs"
                  tone="blue"
                  icon={Film}
                  onClick={() => onSelectModule('sa-reviews')}
                />
                <KpiStatCard
                  label="New Demo Enquiries"
                  value={metrics.newEnquiries}
                  trendText="Pipeline"
                  subtext="school leads"
                  tone="navy"
                  icon={Inbox}
                  onClick={() => onSelectModule('sa-enquiries')}
                />
              </div>

              {/* 3-Column Analytics Graphs Row (Line + Bar + Donut) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {/* 1. MRR Growth Line Chart */}
                <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#12151C]">
                        Platform MRR Growth
                      </h3>
                      <p className="text-[11px] text-[#64748B]">Last 6 Months (PKR)</p>
                    </div>
                    <span className="rounded-lg bg-[#0077F5]/10 px-2 py-1 text-[11px] font-bold text-[#0077F5] tabular-nums">
                      {formatPKR(metrics.mrr)}
                    </span>
                  </div>
                  <div className="mt-3 h-40 w-full">
                    {(() => {
                      const liveMrrData = store.schools.slice(0, 6).map((s) => ({
                        month: s.name.split(/\s+/)[0].slice(0, 10),
                        mrr: s.monthlyFeePKR || 0,
                      }));
                      if (liveMrrData.length === 0) {
                        return (
                          <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-[#E2E8F2] text-xs text-[#64748B]">
                            No active school subscriptions yet
                          </div>
                        );
                      }
                      return (
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={liveMrrData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                            <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                            <YAxis hide />
                            <Tooltip
                              formatter={(val) => [formatPKR(Number(val ?? 0)), 'Monthly Plan']}
                              contentStyle={{
                                borderRadius: 10,
                                border: '1px solid #E2E8F2',
                                fontSize: 11,
                              }}
                            />
                            <Line
                              type="monotone"
                              dataKey="mrr"
                              stroke="#0077F5"
                              strokeWidth={2.5}
                              dot={{ r: 3.5, fill: '#0077F5', strokeWidth: 0 }}
                              activeDot={{ r: 5 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      );
                    })()}
                  </div>
                </div>

                {/* 2. Schools by Plan Tier Bar Chart */}
                <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#12151C]">
                        Schools by Plan Tier
                      </h3>
                      <p className="text-[11px] text-[#64748B]">Active SaaS distribution</p>
                    </div>
                    <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                      {metrics.totalSchools} total
                    </span>
                  </div>
                  <div className="mt-3 h-40 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={planDistribution}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F7" vertical={false} />
                        <XAxis dataKey="plan" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} hide />
                        <Tooltip
                          formatter={(val) => [Number(val ?? 0), 'Schools']}
                          contentStyle={{
                            borderRadius: 10,
                            border: '1px solid #E2E8F2',
                            fontSize: 11,
                          }}
                        />
                        <Bar dataKey="count" fill="#0077F5" radius={[6, 6, 0, 0]} maxBarSize={32} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 3. Subscription Health Donut */}
                <DonutOverviewCard
                  title="Subscription Health"
                  subtitle="Live tenant billing status"
                  centerValue={`${healthyPct}%`}
                  centerLabel="Healthy"
                  data={[
                    { name: 'Active', value: healthyCount, color: '#16A34A' },
                    { name: 'Expiring <=30d', value: metrics.expiringSoon.length, color: '#D97706' },
                    { name: 'Overdue', value: metrics.expiredOrOverdue.length, color: '#DC2626' },
                  ]}
                />
              </div>

              {/* Bottom 2-Column Row: Recent Schools Table + Capacity Progress Summary */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#12151C]">
                      Registered Schools Directory
                    </h3>
                    <button
                      type="button"
                      onClick={() => onSelectModule('sa-schools')}
                      className="text-xs font-semibold text-[#0077F5] hover:underline cursor-pointer"
                    >
                      View All
                    </button>
                  </div>
                  <div className="mt-3.5 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E5EAF2] text-[11px] text-[#64748B]">
                        <tr>
                          <th className="pb-2.5 font-semibold">#</th>
                          <th className="pb-2.5 font-semibold">School Name</th>
                          <th className="pb-2.5 font-semibold">Plan</th>
                          <th className="pb-2.5 font-semibold">Status</th>
                          <th className="pb-2.5 text-right font-semibold">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {store.schools.slice(0, 5).map((sch, idx) => (
                          <tr key={sch.id}>
                            <td className="py-2.5 text-[#64748B] tabular-nums">{idx + 1}</td>
                            <td className="py-2.5 font-semibold text-[#12151C] max-w-[155px] truncate">
                              {sch.name}
                            </td>
                            <td className="py-2.5 text-[#475569]">{sch.plan}</td>
                            <td className="py-2.5">
                              <span
                                className={`font-semibold ${
                                  sch.status === 'Active'
                                    ? 'text-[#16A34A]'
                                    : sch.status === 'Trial'
                                    ? 'text-[#D97706]'
                                    : 'text-[#DC2626]'
                                }`}
                              >
                                {sch.status}
                              </span>
                            </td>
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleOpenSchoolAsOwner(sch.id)}
                                className="font-semibold text-[#0077F5] hover:underline cursor-pointer"
                              >
                                Open
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <ProgressSummaryCard
                  title="Campus Capacity Summary"
                  periodLabel="Live Seats"
                  col1Label="School Campus"
                  col2Label="Enrolled"
                  col3Label="Utilization"
                  rows={capacityRows}
                  totalRow={{
                    label: 'Platform Total',
                    amountLabel: `${metrics.totalStudents}/${totalCap}`,
                    pct: totalCapPct,
                    pendingLabel: `${Math.max(0, totalCap - metrics.totalStudents)} free`,
                  }}
                />
              </div>
            </div>

            {/* Right Contextual Rail (3 Cols: Quick Actions + Upcoming Renewals + Activity) */}
            <div className="space-y-5 xl:col-span-3">
              <QuickActionsPanel
                title="Quick Actions"
                onViewAll={() => onSelectModule('sa-schools')}
                actions={[
                  {
                    label: 'Add School',
                    icon: Building2,
                    onClick: () => setSchoolModalState({ open: true, editing: null }),
                  },
                  {
                    label: 'Add Video',
                    icon: Film,
                    onClick: () => setReviewModalState({ open: true, editing: null }),
                  },
                  {
                    label: 'Write Blog',
                    icon: FileText,
                    onClick: () => setBlogModalState({ open: true, editing: null }),
                  },
                  {
                    label: 'Owner Access',
                    icon: KeyRound,
                    onClick: () => setOwnerModalState({ open: true, editing: null }),
                  },
                  {
                    label: 'Renewals',
                    icon: CalendarClock,
                    onClick: () => onSelectModule('sa-subscriptions'),
                  },
                  {
                    label: 'Enquiries',
                    icon: Inbox,
                    onClick: () => onSelectModule('sa-enquiries'),
                  },
                  {
                    label: 'Audit Logs',
                    icon: ShieldAlert,
                    onClick: () => onSelectModule('sa-security'),
                  },
                  {
                    label: 'Backup JSON',
                    icon: Database,
                    onClick: () => onSelectModule('sa-security'),
                  },
                  {
                    label: 'Live Website',
                    icon: Globe,
                    onClick: () => onReturnToWebsite('home'),
                  },
                ]}
              />

              <UpcomingEventsPanel
                title="Upcoming Renewals"
                events={renewalEvents}
                onViewAll={() => onSelectModule('sa-subscriptions')}
              />

              <RecentActivityPanel
                title="Recent Activity"
                logs={store.activityLogs}
                onViewAll={() => onSelectModule('sa-security')}
              />
            </div>
          </div>
        );
      })()}

      {/* ============================================================
          MODULE 2: ALL SCHOOLS DIRECTORY
         ============================================================ */}
      {activeModule === 'sa-schools' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">Multi-School Tenants</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                All Registered Schools ({store.schools.length})
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Onboard schools, track capacity limits, control portal status, or jump into any
                School Owner dashboard directly.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSchoolModalState({ open: true, editing: null })}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Onboard New School</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F2] bg-white p-4">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={schoolQuery}
                onChange={(e) => setSchoolQuery(e.target.value)}
                placeholder="Search by school name, city, or owner..."
                className="w-full rounded-xl border border-[#D8E0EC] py-2 pl-10 pr-3.5 text-sm text-[#12151C] focus:border-[#0077F5] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F6F8FC] p-1">
              {(
                ['All', 'Pending', 'Approved', 'Active', 'Inactive', 'Suspended', 'Expired', 'Rejected', 'Trial'] as const
              ).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSchoolStatusFilter(tab)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    schoolStatusFilter === tab
                      ? 'bg-[#12151C] text-white'
                      : 'text-[#475569] hover:text-[#12151C]'
                  }`}
                >
                  {tab} <span className="ml-1 tabular-nums opacity-70">{schoolStatusCounts[tab]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">School &amp; Registration</th>
                  <th className="px-4 py-3.5 font-semibold">Owners &amp; Partners</th>
                  <th className="px-4 py-3.5 font-semibold">Plan, Pricing &amp; Dates</th>
                  <th className="px-4 py-3.5 font-semibold">Usage / Monthly Quota</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredSchools.map((sch) => {
                  const subscriptionStatus = getEffectiveSubscriptionStatus(sch);
                  const pct = Math.min(
                    100,
                    Math.round((sch.studentsCount / Math.max(1, sch.maxStudents)) * 100)
                  );
                  const ownersList = sch.owners && sch.owners.length > 0 ? sch.owners : [];
                  return (
                    <tr key={sch.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#12151C]">{sch.name}</p>
                        <p className="text-xs text-[#64748B]">
                          {sch.city} · {sch.teachersCount} teachers
                        </p>
                        {sch.createdAt && (
                          <p className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
                            Registered {sch.createdAt.slice(0, 10)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-sm font-medium text-[#12151C]">{sch.adminName}</p>
                        <p className="text-xs text-[#64748B]">{sch.ownerEmail}</p>
                        <p className="text-xs text-[#64748B]">{sch.ownerPhone || 'No phone provided'}</p>
                        {ownersList.length > 1 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {ownersList.slice(0, 4).map((o) => (
                              <span
                                key={o.userId}
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                  o.isPrimaryOwner
                                    ? 'bg-[#0077F5]/10 text-[#0077F5]'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                                title={`${o.fullName} (${o.email}) — ${o.role}`}
                              >
                                {o.fullName.split(' ')[0]} · {o.isPrimaryOwner ? 'Primary' : o.role}
                              </span>
                            ))}
                            {ownersList.length > 4 && (
                              <span className="text-[10px] text-[#64748B]">
                                +{ownersList.length - 4} more
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-sm font-semibold text-[#12151C] tabular-nums">
                          {sch.plan} · {formatPKR(sch.monthlyFeePKR)}/mo
                        </p>
                        <p className="text-xs text-[#64748B] tabular-nums">
                          {sch.billingCycle} · Starts {sch.subscriptionStart}
                        </p>
                        <p className="text-xs text-[#64748B] tabular-nums">
                          Expires {sch.subscriptionEnd} · {renderExpiryIndicator(sch.subscriptionEnd)}
                        </p>
                        <p className={`mt-1 text-xs font-semibold ${
                          sch.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-amber-700'
                        }`}>
                          Payment: {sch.paymentStatus}
                        </p>
                      </td>
                      <td className="px-4 py-4 min-w-[195px]">
                        <div className="flex items-center justify-between text-xs tabular-nums text-[#475569]">
                          <span>
                            {sch.studentsCount} / {sch.maxStudents}
                          </span>
                          <span>students · {pct}%</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E5EAF2]">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 90 ? 'bg-[#D97706]' : 'bg-[#0077F5]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] tabular-nums text-[#475569]">
                          This month: <strong>{sch.monthlyStudentsAdded ?? 0}</strong>/{sch.monthlyStudentLimit ?? 150} admissions
                        </p>
                        <p className="text-[11px] tabular-nums text-[#64748B]">
                          Teachers {sch.teachersCount}/{sch.maxTeachers} · Owners {ownersList.length || 1}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs font-semibold">
                        <span
                          className={`rounded-full px-2.5 py-1 ${
                            subscriptionStatus === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : subscriptionStatus === 'approved'
                              ? 'bg-blue-50 text-blue-700'
                              : subscriptionStatus === 'pending_approval'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {subscriptionStatus.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenSchoolAsOwner(sch.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0077F5] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0065D1] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <span>Open ERP</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSchoolModalState({ open: true, editing: sch })}
                            className="rounded-lg border border-[#D8E0EC] p-1.5 text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                            title="Edit school"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSubModalSchoolId(sch.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#D8E0EC] px-2.5 py-1.5 text-xs font-semibold text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer whitespace-nowrap"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Manage
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredSchools.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-[#64748B]">
                      No schools match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ============================================================
          MODULE 3: ACTIVE SUBSCRIPTIONS & EXPIRATION TRACKING
         ============================================================ */}
      {activeModule === 'sa-subscriptions' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">Billing & Renewal Lifecycle</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                Active Subscriptions & Expiration Tracker
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Track every school’s plan tier, start date, exact expiry countdown, renewals, and
                billing invoices.
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1">
              {(['All', 'Expiring', 'Overdue', 'Active'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSubFilter(tab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    subFilter === tab
                      ? 'bg-[#0077F5] text-white'
                      : 'text-[#475569] hover:text-[#12151C]'
                  }`}
                >
                  {tab === 'Expiring' ? 'Expiring <= 30d' : tab}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
              <p className="text-xs font-semibold text-[#64748B]">Active Monthly Run Rate</p>
              <p className="mt-2 font-display text-2xl font-bold text-[#12151C] tabular-nums">
                {formatPKR(metrics.mrr)}
              </p>
              <p className="mt-1 text-xs text-[#475569] tabular-nums">
                Projected Annual: {formatPKR(metrics.mrr * 12)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
              <p className="text-xs font-semibold text-[#D97706]">Expiring Within 30 Days</p>
              <p className="mt-2 font-display text-2xl font-bold text-[#12151C] tabular-nums">
                {metrics.expiringSoon.length} Schools
              </p>
              <p className="mt-1 text-xs text-[#475569]">Send renewal reminder or extend validity</p>
            </div>
            <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
              <p className="text-xs font-semibold text-[#DC2626]">Expired / Overdue</p>
              <p className="mt-2 font-display text-2xl font-bold text-[#12151C] tabular-nums">
                {metrics.expiredOrOverdue.length} Schools
              </p>
              <p className="mt-1 text-xs text-[#475569]">Renew to reactivate school portal access</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">School</th>
                  <th className="px-4 py-3.5 font-semibold">Plan & Cycle</th>
                  <th className="px-4 py-3.5 font-semibold">Start Date</th>
                  <th className="px-4 py-3.5 font-semibold">Expiry Date</th>
                  <th className="px-4 py-3.5 font-semibold">Countdown</th>
                  <th className="px-4 py-3.5 font-semibold text-right">Monthly Fee</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Renewal Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredSubscriptions.map((sch) => (
                  <tr key={sch.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-[#12151C]">{sch.name}</p>
                      <p className="text-xs text-[#64748B]">
                        {sch.city} ·{' '}
                        {getEffectiveSubscriptionStatus(sch)
                          .replace('_', ' ')
                          .replace(/^\w/, (letter) => letter.toUpperCase())}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-[#12151C]">{sch.plan}</p>
                      <p className="text-xs text-[#64748B]">{sch.billingCycle} Billing</p>
                    </td>
                    <td className="px-4 py-4 text-xs tabular-nums text-[#475569]">
                      {sch.subscriptionStart}
                    </td>
                    <td className="px-4 py-4 text-xs font-semibold tabular-nums text-[#12151C]">
                      {sch.subscriptionEnd}
                    </td>
                    <td className="px-4 py-4 text-xs">
                      {renderExpiryIndicator(sch.subscriptionEnd)}
                    </td>
                    <td className="px-4 py-4 text-right font-semibold tabular-nums text-[#12151C]">
                      {formatPKR(sch.monthlyFeePKR)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSubModalSchoolId(sch.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8E0EC] px-3 py-2 text-xs font-semibold text-[#475569] transition-colors hover:border-[#0077F5] hover:text-[#0077F5]"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Manage Subscription
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Dynamic Subscription Plans Catalog */}
          <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#12151C]">
                  Configurable Subscription Plans ({store.subscriptionPlans.length})
                </h2>
                <p className="text-xs text-[#64748B]">
                  Manage plan pricing, monthly student admission quotas, teacher caps, and additional owner seat limits.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={runningReminders}
                  onClick={async () => {
                    setRunningReminders(true);
                    try {
                      const res = await store.runExpiryReminders();
                      onToast(
                        `Checked ${res.checkedSchools} schools · Dispatched ${res.remindersSent} expiry reminder(s)`
                      );
                    } catch (err) {
                      onToast(
                        err instanceof Error ? err.message : 'Unable to run expiry reminders.'
                      );
                    } finally {
                      setRunningReminders(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E0EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] disabled:opacity-50 cursor-pointer"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  <span>{runningReminders ? 'Checking…' : 'Run 5/3/1d Reminders'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPlanModalState({ open: true, editing: null })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create Plan</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {store.subscriptionPlans.map((plan) => (
                <div
                  key={plan.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E2E8F2] bg-[#F8FAFD] p-4 space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-[#12151C]">{plan.name}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          plan.isActive
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {plan.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="mt-1 font-display text-lg font-bold text-[#0077F5] tabular-nums">
                      {formatPKR(plan.monthlyPricePKR)}
                      <span className="text-xs font-normal text-[#64748B]">/mo</span>
                    </p>
                    <p className="mt-2 text-[11px] text-[#475569] space-y-0.5">
                      <span className="block">• {plan.monthlyStudentLimit} students / month</span>
                      <span className="block">• Up to {plan.maxStudents.toLocaleString()} total students</span>
                      <span className="block">• Up to {plan.maxTeachers} teachers</span>
                      <span className="block">• Up to {plan.maxAdditionalOwners} additional owners</span>
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F2] pt-2.5">
                    <button
                      type="button"
                      onClick={() => setPlanModalState({ open: true, editing: plan })}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#D8E0EC] bg-white px-2.5 py-1 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await store.updateSubscriptionPlan(plan.id, { isActive: !plan.isActive });
                        onToast(`${plan.name} plan ${plan.isActive ? 'deactivated' : 'activated'}`);
                      }}
                      className="rounded-lg border border-[#D8E0EC] bg-white px-2.5 py-1 text-xs font-semibold text-[#475569] hover:border-[#12151C] hover:text-[#12151C] cursor-pointer"
                    >
                      {plan.isActive ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                </div>
              ))}
              {store.subscriptionPlans.length === 0 && (
                <div className="col-span-full rounded-xl border border-dashed border-[#D8E0EC] p-6 text-center text-xs text-[#64748B]">
                  No custom database plans loaded yet. Click &ldquo;Create Plan&rdquo; to add a configurable plan tier.
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ============================================================
          MODULE 4: SCHOOL OWNER ACCESS PROVISIONING
         ============================================================ */}
      {activeModule === 'sa-owners' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">Identity & Access Provisioning</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                School Owner Access Control ({ownerAccounts.length})
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Grant dedicated portal logins to School Owners so they can manage their school ERP
                and create Teacher & Administration staff accounts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOwnerModalState({ open: true, editing: null })}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] transition-colors cursor-pointer"
            >
              <KeyRound className="h-4 w-4" />
              <span>Grant School Owner Access</span>
            </button>
          </div>

          <div className="rounded-2xl border border-[#E2E8F2] bg-white p-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={ownerQuery}
                onChange={(e) => setOwnerQuery(e.target.value)}
                placeholder="Search by owner name, email, or school..."
                className="w-full rounded-xl border border-[#D8E0EC] py-2 pl-10 pr-3.5 text-sm text-[#12151C] focus:border-[#0077F5] focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F2] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5EAF2] bg-[#F6F8FC] text-xs text-[#475569]">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">School Owner</th>
                  <th className="px-4 py-3.5 font-semibold">Assigned School</th>
                  <th className="px-4 py-3.5 font-semibold">Portal Credentials</th>
                  <th className="px-4 py-3.5 font-semibold">Access Status</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredOwners.map((acc) => {
                  const school = store.schools.find((s) => s.id === acc.schoolId);
                  const staffCount = store.accounts.filter(
                    (u) => u.schoolId === acc.schoolId && u.role !== 'School Admin'
                  ).length;
                  const revealed = !!revealedPasswords[acc.id];
                  return (
                    <tr key={acc.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-[#12151C]">{acc.fullName}</p>
                        <p className="text-xs text-[#64748B]">
                          {acc.designation} · {acc.phone}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-semibold text-[#12151C]">
                          {school?.name || 'Unassigned'}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {school?.city || '—'} · {staffCount} staff logins created
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-mono text-xs font-semibold text-[#12151C]">
                          {acc.email}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-xs text-[#64748B]">
                          <span className="font-mono">
                            {revealed ? acc.password : '••••••••'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedPasswords((prev) => ({
                                ...prev,
                                [acc.id]: !prev[acc.id],
                              }))
                            }
                            className="text-[#475569] hover:text-[#0077F5] cursor-pointer"
                            aria-label="Toggle password visibility"
                          >
                            {revealed ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyCredentials(acc)}
                            className="inline-flex items-center gap-1 font-semibold text-[#0077F5] hover:underline cursor-pointer"
                          >
                            {copiedId === acc.id ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>{copiedId === acc.id ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-xs">
                        <p
                          className={`font-semibold ${
                            acc.status === 'Active' ? 'text-[#16A34A]' : 'text-[#DC2626]'
                          }`}
                        >
                          {acc.status}
                        </p>
                        <p className="mt-0.5 text-[#64748B]">Last login: {acc.lastLogin}</p>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onPreviewSchoolAccount(acc)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0077F5] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer whitespace-nowrap"
                          >
                            <span>Preview Portal</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setOwnerModalState({ open: true, editing: acc })}
                            className="rounded-lg border border-[#D8E0EC] p-1.5 text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                            title="Edit owner credentials"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              store.toggleAccountStatus(acc.id);
                              onToast(
                                `${acc.fullName} access ${
                                  acc.status === 'Active' ? 'suspended' : 'activated'
                                }`
                              );
                            }}
                            className="rounded-lg border border-[#D8E0EC] px-2.5 py-1.5 text-xs font-semibold text-[#475569] hover:border-[#12151C] hover:text-[#12151C] cursor-pointer"
                          >
                            {acc.status === 'Active' ? 'Revoke' : 'Restore'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ============================================================
          MODULE 5: CLIENT VIDEO REVIEWS CMS (LIVE WEBSITE SYNC)
         ============================================================ */}
      {activeModule === 'sa-reviews' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">Live Website Content Manager</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                Client Video Reviews ({store.clientReviews.length})
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Add, edit, reorder, or publish client testimonial videos. Published items sync live
                to the scrolling carousel on Home, About, and Pricing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onReturnToWebsite('home')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E0EC] bg-white px-4 py-2.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
              >
                <span>Preview Live Carousel</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setReviewModalState({ open: true, editing: null })}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Client Review Video</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {store.clientReviews.map((item, index) => {
              const isPublished = item.published !== false;
              return (
                <div
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F2] bg-white"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-[#12151C]">
                    <ResilientImage
                      src={item.thumbnail}
                      alt={item.thumbnailAlt}
                      className="h-full w-full object-cover"
                      fallbackTitle={item.schoolName}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#12151C]/80 via-transparent to-transparent" />
                    <div className="absolute inset-x-3.5 bottom-2.5 flex items-center justify-between text-xs font-semibold text-white">
                      <span className={isPublished ? 'text-emerald-300' : 'text-amber-300'}>
                        {isPublished ? 'Published Live' : 'Draft · Hidden'}
                      </span>
                      <span className="tabular-nums">{item.duration}</span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-base font-bold text-[#12151C]">
                            {item.schoolName}
                          </h3>
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-[#64748B]">
                            <MapPin className="h-3.5 w-3.5 text-[#0077F5]" />
                            <span>{item.location}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-0.5 text-[#0077F5]">
                          {Array.from({ length: item.rating ?? 5 }).map((_, i) => (
                            <Star key={i} className="h-3 w-3 fill-current" />
                          ))}
                        </div>
                      </div>
                      <p className="mt-3 text-xs leading-relaxed text-[#475569] line-clamp-3">
                        &ldquo;{item.review}&rdquo;
                      </p>
                      <p className="mt-2.5 text-xs font-semibold text-[#12151C]">
                        {item.clientName} ·{' '}
                        <span className="font-normal text-[#64748B]">{item.clientRole}</span>
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3.5">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => store.moveClientReview(item.id, 'up')}
                          className="rounded-lg border border-[#D8E0EC] p-1.5 text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] disabled:opacity-35 cursor-pointer"
                          title="Move earlier in carousel"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={index === store.clientReviews.length - 1}
                          onClick={() => store.moveClientReview(item.id, 'down')}
                          className="rounded-lg border border-[#D8E0EC] p-1.5 text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] disabled:opacity-35 cursor-pointer"
                          title="Move later in carousel"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            store.toggleClientReviewPublished(item.id);
                            onToast(
                              `${item.schoolName} video ${
                                isPublished ? 'moved to Draft' : 'published live on website'
                              }`
                            );
                          }}
                          className="rounded-lg border border-[#D8E0EC] px-2.5 py-1.5 text-xs font-semibold text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                        >
                          {isPublished ? 'Unpublish' : 'Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setReviewModalState({ open: true, editing: item })}
                          className="rounded-lg border border-[#D8E0EC] p-1.5 text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                          title="Edit review video"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            store.deleteClientReview(item.id);
                            onToast(`Removed review from ${item.schoolName}`);
                          }}
                          className="rounded-lg border border-[#D8E0EC] p-1.5 text-slate-400 hover:border-rose-300 hover:text-rose-600 cursor-pointer"
                          title="Delete review video"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* ============================================================
          MODULE 6: BLOG ARTICLES CMS (LIVE WEBSITE SYNC)
         ============================================================ */}
      {activeModule === 'sa-blogs' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">Editorial Publishing Studio</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                Blog Articles Manager ({store.blogPosts.length})
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Publish educational articles directly to the public DevNixEdu Blog page.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onReturnToWebsite('blog')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8E0EC] bg-white px-4 py-2.5 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
              >
                <span>Open Public Blog</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setBlogModalState({ open: true, editing: null })}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0077F5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Write New Article</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[#E2E8F2] bg-white p-3.5">
            <div className="flex items-center gap-1 rounded-xl bg-[#F6F8FC] p-1">
              {(['All', 'Published', 'Draft'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setBlogFilter(tab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    blogFilter === tab
                      ? 'bg-[#12151C] text-white'
                      : 'text-[#475569] hover:text-[#12151C]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <p className="text-xs text-[#64748B] tabular-nums">
              {metrics.publishedBlogs} published live on DevNixEdu Blog
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {filteredBlogs.map((post) => {
              const isPublished = (post.status ?? 'Published') === 'Published';
              return (
                <div
                  key={post.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F2] bg-white sm:flex-row"
                >
                  <div className="relative h-44 w-full shrink-0 bg-[#12151C] sm:h-auto sm:w-44">
                    <ResilientImage
                      src={post.coverImage}
                      alt={post.coverAlt}
                      className="h-full w-full object-cover"
                      fallbackTitle={post.title}
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
                        <span className="font-semibold text-[#0077F5]">{post.category}</span>
                        <span>·</span>
                        <span>{post.publishedDate}</span>
                        <span>·</span>
                        <span
                          className={`font-semibold ${
                            isPublished ? 'text-[#16A34A]' : 'text-[#D97706]'
                          }`}
                        >
                          {isPublished ? 'Published' : 'Draft'}
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-base font-bold leading-snug text-[#12151C]">
                        {post.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#475569] line-clamp-2">
                        {post.excerpt}
                      </p>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3">
                      <span className="text-xs text-[#64748B]">
                        {post.author} · {post.readTime}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            store.toggleBlogStatus(post.id);
                            onToast(
                              `Article "${post.title}" ${
                                isPublished ? 'saved as Draft' : 'published live to Blog page'
                              }`
                            );
                          }}
                          className="rounded-lg border border-[#D8E0EC] px-2.5 py-1 text-xs font-semibold text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                        >
                          {isPublished ? 'Unpublish' : 'Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setBlogModalState({ open: true, editing: post })}
                          className="rounded-lg border border-[#D8E0EC] p-1.5 text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                          title="Edit article"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            store.deleteBlogPost(post.id);
                            onToast('Deleted blog article');
                          }}
                          className="rounded-lg border border-[#D8E0EC] p-1.5 text-slate-400 hover:border-rose-300 hover:text-rose-600 cursor-pointer"
                          title="Delete article"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* ============================================================
          MODULE 7: DEMO ENQUIRIES INBOX
         ============================================================ */}
      {activeModule === 'sa-enquiries' && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0077F5]">Website Demo Requests</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-[#12151C]">
                Demo & Sales Enquiries ({store.demoEnquiries.length})
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Every demo form submitted on the public website appears here and can be converted
                directly into a registered school tenant.
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-[#E2E8F2] bg-white p-1">
              {(['All', 'New', 'Demo Scheduled', 'Converted'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setEnquiryFilter(tab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    enquiryFilter === tab
                      ? 'bg-[#12151C] text-white'
                      : 'text-[#475569] hover:text-[#12151C]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {filteredEnquiries.map((enq) => (
              <div
                key={enq.id}
                className="rounded-2xl border border-[#E2E8F2] bg-white p-5 flex flex-col justify-between gap-4 lg:flex-row lg:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
                    <span
                      className={`font-semibold ${
                        enq.status === 'New'
                          ? 'text-[#0077F5]'
                          : enq.status === 'Converted'
                          ? 'text-[#16A34A]'
                          : 'text-[#D97706]'
                      }`}
                    >
                      {enq.status}
                    </span>
                    <span>·</span>
                    <span>{enq.city}</span>
                    <span>·</span>
                    <span>{enq.studentsRange}</span>
                    <span>·</span>
                    <span className="tabular-nums">Submitted {enq.createdAt}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#12151C]">
                    {enq.schoolName}{' '}
                    <span className="font-normal text-[#64748B]">— {enq.fullName}</span>
                  </h3>
                  <p className="text-xs text-[#475569]">
                    {enq.email} · {enq.phone}
                    {enq.preferredDate ? ` · Preferred Demo: ${enq.preferredDate}` : ''}
                  </p>
                  {enq.notes && (
                    <p className="text-xs text-[#475569] italic">&ldquo;{enq.notes}&rdquo;</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {enq.status !== 'Converted' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          store.updateDemoEnquiryStatus(enq.id, 'Demo Scheduled');
                          onToast(`Marked ${enq.schoolName} as Demo Scheduled`);
                        }}
                        className="rounded-xl border border-[#D8E0EC] px-3.5 py-2 text-xs font-semibold text-[#475569] hover:border-[#0077F5] hover:text-[#0077F5] cursor-pointer"
                      >
                        Schedule Demo
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const res = store.convertEnquiryToSchool(enq.id, 'Standard', 'Yearly');
                          if (res) {
                            onToast(
                              `Onboarded ${res.school.name} & created Owner login (${res.ownerAccount.email} / ${res.ownerAccount.password})`
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Convert to School & Owner</span>
                      </button>
                    </>
                  )}
                  {enq.status === 'Converted' && (
                    <span className="text-xs font-semibold text-[#16A34A]">
                      Onboarded to Schools Directory
                    </span>
                  )}
                </div>
              </div>
            ))}
            {filteredEnquiries.length === 0 && (
              <div className="rounded-2xl border border-[#E2E8F2] bg-white p-10 text-center text-sm text-[#64748B]">
                No demo enquiries in this category yet.
              </div>
            )}
          </div>
        </>
      )}

      {/* ============================================================
          MODULE 8: PLATFORM SECURITY, AUDIT LOGS & BACKUP
         ============================================================ */}
      {activeModule === 'sa-security' && (
        <SecurityAuditBackupView schoolId={null} onToast={onToast} />
      )}

      {/* ============================================================
          SUPER ADMIN MODALS
         ============================================================ */}
      {schoolModalState.open && (
        <SchoolFormModal
          existing={schoolModalState.editing}
          onClose={() => setSchoolModalState({ open: false, editing: null })}
          onSave={async (data, ownerPassword) => {
            if (schoolModalState.editing) {
              await store.updateSchool(schoolModalState.editing.id, data);
              onToast(`Updated ${data.name}`);
            } else {
              const res = store.addSchool(data, ownerPassword);
              onToast(
                `Onboarded ${res.school.name} · Owner Login: ${res.ownerAccount.email} / ${res.ownerAccount.password}`
              );
            }
            setSchoolModalState({ open: false, editing: null });
          }}
        />
      )}

      {activeSubSchool && (
        <ManageSubscriptionModal
          school={activeSubSchool}
          invoices={store.invoices.filter((i) => i.schoolId === activeSubSchool.id)}
          fetchHistory={store.fetchSubscriptionHistory}
          onClose={() => setSubModalSchoolId(null)}
          onRenew={async (months, cycle) => {
            await store.renewSchoolSubscription(activeSubSchool.id, months, cycle);
            onToast(`Renewed ${activeSubSchool.name} (+${months} mo) & logged paid invoice`);
          }}
          onDelete={async () => {
            await store.deleteSchool(activeSubSchool.id);
            onToast(`${activeSubSchool.name} and its records were deleted`);
            setSubModalSchoolId(null);
          }}
          onSubscriptionAction={async (action: SubscriptionAdminAction, options) => {
            await store.manageSchoolSubscription(activeSubSchool.id, action, options);
            const actionLabel: Record<SubscriptionAdminAction, string> = {
              approve: 'approved',
              reject: 'rejected',
              verify_payment: 'payment verified for',
              toggle_payment: 'payment status updated for',
              activate: 'approved & activated',
              reactivate: 'reactivated',
              deactivate: 'deactivated',
              suspend: 'suspended',
              set_duration: 'duration updated for',
              increase_days: 'days increased for',
              decrease_days: 'days decreased for',
              set_expiry_date: 'expiry date updated for',
            };
            onToast(
              action === 'verify_payment'
                ? `Payment verified for ${activeSubSchool.name}`
                : action === 'toggle_payment'
                ? `Updated payment status for ${activeSubSchool.name}`
                : action === 'set_duration'
                ? options?.durationDays === 0
                  ? `${activeSubSchool.name} set to 0 days (expired immediately)`
                  : `Updated ${activeSubSchool.name} to ${options?.durationDays} active days`
                : action === 'set_expiry_date'
                ? `Set ${activeSubSchool.name} expiry date to ${options?.expiryDate}`
                : `${activeSubSchool.name} ${actionLabel[action]}`
            );
          }}
          onChangePlan={async (plan, cycle, customOverrides) => {
            await store.changeSchoolPlan(activeSubSchool.id, plan, cycle, customOverrides);
            onToast(
              customOverrides?.maxStudents
                ? `Updated ${activeSubSchool.name} (${plan} · ${customOverrides.maxStudents.toLocaleString()} seats · ${formatPKR(customOverrides.monthlyFeePKR ?? 0)}/mo)`
                : `Updated ${activeSubSchool.name} to ${plan} (${cycle})`
            );
          }}
        />
      )}

      {planModalState.open && (
        <SubscriptionPlanFormModal
          existing={planModalState.editing}
          onClose={() => setPlanModalState({ open: false, editing: null })}
          onSave={async (payload) => {
            if (planModalState.editing) {
              await store.updateSubscriptionPlan(planModalState.editing.id, payload);
              onToast(`Updated subscription plan "${payload.name}"`);
            } else {
              await store.createSubscriptionPlan(payload);
              onToast(`Created subscription plan "${payload.name}"`);
            }
            setPlanModalState({ open: false, editing: null });
          }}
        />
      )}

      {ownerModalState.open && (
        <OwnerAccessModal
          schools={store.schools}
          existing={ownerModalState.editing}
          onClose={() => setOwnerModalState({ open: false, editing: null })}
          onSave={async (data) => {
            if (ownerModalState.editing) {
              const res = await store.updateAccount(ownerModalState.editing.id, {
                ...data,
                sendCredentialsEmail: Boolean(data.password && data.password.length >= 8),
              });
              onToast(
                res.emailDelivered
                  ? `Updated School Owner access for ${data.fullName} and emailed login details via Gmail`
                  : `Updated School Owner access for ${data.fullName}`
              );
            } else {
              const res = await store.addAccount({
                ...data,
                role: 'School Admin',
                permissions: [...ALL_SCHOOL_PERMISSIONS],
                assignedClasses: [],
              });
              onToast(
                res.emailDelivered
                  ? `Granted School Owner access to ${data.fullName} & emailed credentials via Gmail`
                  : `Granted School Owner access to ${data.fullName} (${data.email})`
              );
            }
            setOwnerModalState({ open: false, editing: null });
          }}
        />
      )}

      {reviewModalState.open && (
        <ClientReviewCmsModal
          existing={reviewModalState.editing}
          onClose={() => setReviewModalState({ open: false, editing: null })}
          onSave={(review) => {
            if (reviewModalState.editing) {
              store.updateClientReview(reviewModalState.editing.id, review);
              onToast(`Updated client video review for ${review.schoolName}`);
            } else {
              store.addClientReview(review);
              onToast(`Added ${review.schoolName} video review — synced live to website!`);
            }
            setReviewModalState({ open: false, editing: null });
          }}
        />
      )}

      {blogModalState.open && (
        <BlogArticleCmsModal
          existing={blogModalState.editing}
          onClose={() => setBlogModalState({ open: false, editing: null })}
          onSave={(post) => {
            if (blogModalState.editing) {
              store.updateBlogPost(blogModalState.editing.id, post);
              onToast(`Updated blog article "${post.title}"`);
            } else {
              store.addBlogPost(post);
              onToast(`Published "${post.title}" — live on the Blog page!`);
            }
            setBlogModalState({ open: false, editing: null });
          }}
        />
      )}
    </div>
  );
};

// Export Super Admin navigation metadata for DashboardShell sidebar
export const SUPER_ADMIN_NAV_ITEMS: {
  id: SuperAdminModuleId;
  label: string;
  group: 'Platform Operations' | 'Website CMS';
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'sa-overview', label: 'Platform Overview', group: 'Platform Operations', icon: ShieldCheck },
  { id: 'sa-schools', label: 'All Schools', group: 'Platform Operations', icon: Building2 },
  { id: 'sa-subscriptions', label: 'Subscriptions & Expiry', group: 'Platform Operations', icon: CalendarClock },
  { id: 'sa-owners', label: 'School Owner Access', group: 'Platform Operations', icon: UserCheck },
  { id: 'sa-enquiries', label: 'Demo Enquiries', group: 'Platform Operations', icon: Inbox },
  { id: 'sa-security', label: 'Audit Logs & Backup', group: 'Platform Operations', icon: ShieldAlert },
  { id: 'sa-reviews', label: 'Client Video Reviews', group: 'Website CMS', icon: Film },
  { id: 'sa-blogs', label: 'Blog Articles CMS', group: 'Website CMS', icon: FileText },
];
