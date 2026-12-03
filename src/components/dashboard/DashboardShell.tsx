import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Globe,
  GraduationCap,
  Headphones,
  KeyRound,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  RefreshCw,
  Search,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import principalAvatarImg from '../../assets/images/avatar_principal_1795618303265.jpg';
import { useAuth } from '../../context/AuthContext';
import { getDaysRemaining, usePlatformStore } from '../../context/PlatformStoreContext';
import { ALL_SCHOOL_PERMISSIONS } from '../../data/dashboardMockData';
import { buildCallHref, buildWhatsAppUrl, CONTACT_DETAILS } from '../../data/siteContent';
import {
  PageId,
  PortalAccount,
  SchoolModuleId,
  SuperAdminModuleId,
  UserRole,
} from '../../types';
import { BrandMark } from '../ui/BrandMark';
import { DevNixCompanyHub } from './DevNixCompanyHub';
import { ParentPortalView, StaffPortalView, StudentPortalView } from './RolePortals';
import {
  getAllowedSchoolModules,
  SCHOOL_NAV_ITEMS,
  SchoolOwnerDashboard,
} from './SchoolOwnerDashboard';
import {
  SUPER_ADMIN_NAV_ITEMS,
  SuperAdminDashboard,
} from './SuperAdminDashboard';

interface DashboardShellProps {
  initialAccountId?: string | null;
  initialRole: UserRole;
  userEmail: string;
  onSignOut: () => void;
  onReturnToWebsite: (page?: PageId) => void;
}

function getDashboardRouteSegment(): string {
  return window.location.pathname.match(/^\/dashboard(?:\/([^/]+))?\/?$/)?.[1] || '';
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  initialAccountId,
  initialRole,
  userEmail,
  onSignOut,
  onReturnToWebsite,
}) => {
  const auth = useAuth();
  const store = usePlatformStore();

  const [familyViewOverride, setFamilyViewOverride] = useState<'Parent' | 'Student' | null>(null);

  const canToggleFamilyPortal =
    !auth.isSuperAdmin &&
    auth.activeMembership?.roleName === 'Parent' &&
    (auth.activeMembership.linkedStudentIds?.length || 0) > 0;

  // Derive the authenticated user's real PortalAccount strictly from verified AuthContext
  const authenticatedAccount = useMemo<PortalAccount>(() => {
    const email = auth.user?.email || userEmail || '';
    const fullName = auth.user?.fullName || email.split('@')[0] || 'User';
    const membershipRole = (auth.activeMembership?.roleName as UserRole) || initialRole || 'School Admin';
    const resolvedFamilyRole: UserRole =
      canToggleFamilyPortal && (familyViewOverride || auth.preferredPortalRole) === 'Student'
        ? 'Student'
        : canToggleFamilyPortal && familyViewOverride === 'Parent'
        ? 'Parent'
        : membershipRole;
    const role: UserRole = auth.isSuperAdmin ? 'Super Admin' : resolvedFamilyRole;

    const matched = store.accounts.find(
      (a) =>
        (initialAccountId && a.id === initialAccountId) ||
        (email && a.email.toLowerCase() === email.toLowerCase() &&
          (!auth.activeMembership?.schoolId || a.schoolId === auth.activeMembership.schoolId))
    );
    if (matched) {
      return {
        ...matched,
        role: auth.isSuperAdmin
          ? 'Super Admin'
          : canToggleFamilyPortal
          ? resolvedFamilyRole
          : matched.role,
        linkedStudentIds:
          matched.linkedStudentIds && matched.linkedStudentIds.length > 0
            ? matched.linkedStudentIds
            : auth.activeMembership?.linkedStudentIds || [],
      };
    }

    const derivedPerms =
      role === 'Super Admin' ||
      role === 'School Admin' ||
      role === 'School Owner' ||
      role === 'School Partner'
        ? [...ALL_SCHOOL_PERMISSIONS]
        : (auth.activeMembership?.permissions as PortalAccount['permissions']) || [];

    return {
      id: auth.activeMembership?.id || auth.user?.id || 'auth-user',
      userId: auth.user?.id,
      fullName,
      email,
      password: '',
      phone: auth.user?.phone || '',
      role,
      designation:
        auth.user?.designation ||
        auth.activeMembership?.designation ||
        (role === 'Super Admin' ? 'Platform Owner' : role),
      schoolId: role === 'Super Admin' ? null : auth.activeMembership?.schoolId || null,
      status: 'Active',
      isPrimaryOwner: auth.activeMembership?.isPrimaryOwner,
      ownerAccessLevel: auth.activeMembership?.ownerAccessLevel,
      permissions: derivedPerms,
      assignedClasses: auth.activeMembership?.assignedClasses || [],
      linkedStudentIds: auth.activeMembership?.linkedStudentIds || [],
      createdAt: new Date().toISOString().slice(0, 10),
      lastLogin: 'Just now',
    };
  }, [
    auth.user,
    auth.isSuperAdmin,
    auth.activeMembership,
    auth.preferredPortalRole,
    canToggleFamilyPortal,
    familyViewOverride,
    initialAccountId,
    initialRole,
    userEmail,
    store.accounts,
  ]);

  const [impersonatedAccount, setImpersonatedAccount] = useState<PortalAccount | null>(null);
  const [returnStack, setReturnStack] = useState<PortalAccount[]>([]);
  const [superAdminModule, setSuperAdminModule] = useState<SuperAdminModuleId>(() => {
    const segment = getDashboardRouteSegment();
    return SUPER_ADMIN_NAV_ITEMS.find((item) => item.id === segment)?.id || 'sa-overview';
  });
  const [schoolModule, setSchoolModule] = useState<SchoolModuleId>(() => {
    const segment = getDashboardRouteSegment();
    return SCHOOL_NAV_ITEMS.find((item) => item.id === segment)?.id || 'overview';
  });
  const [showCompanyHub, setShowCompanyHub] = useState(
    () => getDashboardRouteSegment() === 'company'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [profileFullName, setProfileFullName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileDesignation, setProfileDesignation] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [emailChangeNewEmail, setEmailChangeNewEmail] = useState('');
  const [emailChangePassword, setEmailChangePassword] = useState('');
  const [emailChangeOtp, setEmailChangeOtp] = useState('');
  const [emailChangeStep, setEmailChangeStep] = useState<'idle' | 'otp'>('idle');
  const [emailChangeSaving, setEmailChangeSaving] = useState(false);
  const [emailChangeError, setEmailChangeError] = useState<string | null>(null);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  const switcherRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  const activeAccount = useMemo<PortalAccount>(() => {
    if (!impersonatedAccount) {
      return {
        ...authenticatedAccount,
        fullName: auth.user?.fullName || authenticatedAccount.fullName,
        email: auth.user?.email || authenticatedAccount.email,
        phone: auth.user?.phone ?? authenticatedAccount.phone,
        designation: auth.user?.designation || authenticatedAccount.designation,
      };
    }
    return (
      store.accounts.find((a) => a.id === impersonatedAccount.id) || impersonatedAccount
    );
  }, [impersonatedAccount, authenticatedAccount, store.accounts, auth.user]);

  const isExpiredReadOnly =
    !auth.isSuperAdmin &&
    !impersonatedAccount &&
    (auth.subscriptionAccessMode === 'read_only_expired' ||
      store.subscriptionAccessMode === 'read_only_expired');

  const isSuperAdmin = activeAccount.role === 'Super Admin';
  const isPersonalPortal =
    activeAccount.role === 'Parent' ||
    activeAccount.role === 'Student' ||
    activeAccount.role === 'Staff';

  const activeSchool = activeAccount?.schoolId
    ? store.schools.find((s) => s.id === activeAccount.schoolId) || null
    : null;

  const allowedSchoolModules = useMemo(
    () =>
      activeAccount
        ? getAllowedSchoolModules(activeAccount)
        : (['overview'] as SchoolModuleId[]),
    [activeAccount]
  );

  useEffect(() => {
    if (!isSuperAdmin && !isPersonalPortal && !allowedSchoolModules.includes(schoolModule)) {
      setSchoolModule('overview');
    }
  }, [isSuperAdmin, isPersonalPortal, allowedSchoolModules, schoolModule]);

  useEffect(() => {
    const syncDashboardRoute = () => {
      const path = window.location.pathname.replace(/\/+$/, '') || '/';
      if (path !== '/dashboard' && !path.startsWith('/dashboard/')) return;

      const segment = getDashboardRouteSegment();
      setShowCompanyHub(segment === 'company');
      if (!segment) {
        setSuperAdminModule('sa-overview');
        setSchoolModule('overview');
        return;
      }

      const superAdminItem = SUPER_ADMIN_NAV_ITEMS.find((item) => item.id === segment);
      if (superAdminItem) setSuperAdminModule(superAdminItem.id);
      const schoolItem = SCHOOL_NAV_ITEMS.find((item) => item.id === segment);
      if (schoolItem) setSchoolModule(schoolItem.id);
    };

    window.addEventListener('popstate', syncDashboardRoute);
    return () => window.removeEventListener('popstate', syncDashboardRoute);
  }, []);

  useEffect(() => {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    if (path !== '/dashboard' && !path.startsWith('/dashboard/')) return;

    const segment = showCompanyHub
      ? 'company'
      : isSuperAdmin
      ? superAdminModule
      : isPersonalPortal
      ? 'overview'
      : schoolModule;
    if (getDashboardRouteSegment() !== segment) {
      window.history.pushState(null, '', `/dashboard/${segment}`);
    }
  }, [isSuperAdmin, isPersonalPortal, schoolModule, showCompanyHub, superAdminModule]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const handleSwitchAccount = (target: PortalAccount, pushReturn = false) => {
    if (pushReturn && activeAccount) {
      setReturnStack((prev) => [...prev, activeAccount]);
    } else if (!pushReturn) {
      setReturnStack([]);
    }
    setImpersonatedAccount(target);
    setShowCompanyHub(false);
    if (target.role === 'Super Admin') {
      setSuperAdminModule('sa-overview');
    } else {
      setSchoolModule('overview');
      if (target.schoolId) {
        void store.refreshWorkspace(target.schoolId);
      }
    }
    setSwitcherOpen(false);
    setNotifOpen(false);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0 });
  };

  const handlePopReturnStack = () => {
    if (returnStack.length === 0) return;
    const prevAccount = returnStack[returnStack.length - 1];
    const nextStack = returnStack.slice(0, -1);
    setReturnStack(nextStack);
    setImpersonatedAccount(nextStack.length === 0 ? null : prevAccount);
    setShowCompanyHub(false);
    if (prevAccount.role === 'Super Admin') {
      setSuperAdminModule('sa-overview');
      void store.refreshWorkspace();
    } else {
      setSchoolModule('overview');
      if (prevAccount.schoolId) {
        void store.refreshWorkspace(prevAccount.schoolId);
      }
    }
  };

  // Server-backed, strictly tenant-scoped Notifications for Bell Popover
  // Super Admin receives ONLY platform-level alerts (new school signups, demo enquiries, system notices).
  // School users receive ONLY notifications scoped to their own school (expiry reminders, Super Admin notices, school announcements/exams).
  const notifications = useMemo(() => {
    const items: {
      id: string;
      inboxId?: string;
      title: string;
      meta: string;
      isRead?: boolean;
      priority?: string;
      onOpen: () => void;
    }[] = [];

    const serverItems = store.inboxNotifications || [];
    serverItems.slice(0, 20).forEach((n) => {
      items.push({
        id: `inbox-${n.id}`,
        inboxId: n.id,
        title: n.title,
        meta: `${n.message.slice(0, 72)}${n.message.length > 72 ? '…' : ''} · ${n.createdAt.slice(0, 10)}`,
        isRead: n.isRead,
        priority: n.priority,
        onOpen: () => {
          void store.markInboxNotificationRead(n.id);
          setShowCompanyHub(false);
          if (isSuperAdmin) {
            if (n.type.includes('school')) setSuperAdminModule('sa-schools');
            else if (n.type.includes('enquiry')) setSuperAdminModule('sa-enquiries');
            else setSuperAdminModule('sa-subscriptions');
          } else if (!isPersonalPortal) {
            if (n.type.includes('exam') && allowedSchoolModules.includes('exams')) {
              setSchoolModule('exams');
            } else if (n.type.includes('announcement') && allowedSchoolModules.includes('announcements')) {
              setSchoolModule('announcements');
            } else {
              setSchoolModule('overview');
            }
          }
          setNotifOpen(false);
        },
      });
    });

    // If no server inbox items yet, keep minimal role-isolated contextual items for immediate feedback
    if (items.length === 0) {
      const dismissedSet = new Set(store.dismissedNotifications || []);
      if (isSuperAdmin) {
        store.schools
          .filter((s) => s.subscriptionStatus === 'pending_approval')
          .slice(0, 3)
          .forEach((s) => {
            if (dismissedSet.has(`pending-school-${s.id}`)) return;
            items.push({
              id: `pending-school-${s.id}`,
              title: `New school pending approval: ${s.name}`,
              meta: `${s.adminName} · ${s.city}`,
              isRead: false,
              onOpen: () => {
                setShowCompanyHub(false);
                setSuperAdminModule('sa-schools');
                setNotifOpen(false);
              },
            });
          });
      }
    }
    return items;
  }, [
    isSuperAdmin,
    isPersonalPortal,
    allowedSchoolModules,
    store.inboxNotifications,
    store.schools,
    store.dismissedNotifications,
    store.markInboxNotificationRead,
  ]);

  const unreadBellCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  // Global Instant Search Results (Students, Teachers, Schools, Fee Receipts)
  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: { label: string; meta: string; onSelect: () => void }[] = [];

    if (isSuperAdmin) {
      store.schools
        .filter((s) => s.name.toLowerCase().includes(q) || s.city.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((s) =>
          results.push({
            label: s.name,
            meta: `School · ${s.city} (${s.plan})`,
            onSelect: () => {
              setShowCompanyHub(false);
              setSuperAdminModule('sa-schools');
              setSearchOpen(false);
              setGlobalSearch('');
            },
          })
        );
    } else if (!isPersonalPortal) {
      const sid = activeAccount.schoolId || '';
      if (allowedSchoolModules.includes('students')) {
        store.students
          .filter(
            (s) =>
              s.schoolId === sid &&
              (activeAccount.role !== 'Teacher' ||
                (activeAccount.assignedClasses || []).includes(s.className)) &&
              (s.name.toLowerCase().includes(q) || s.admissionNo.toLowerCase().includes(q))
          )
          .slice(0, 4)
          .forEach((s) =>
            results.push({
              label: s.name,
              meta: `Student · ${s.admissionNo} · ${s.className}-${s.section}`,
              onSelect: () => {
                setShowCompanyHub(false);
                setSchoolModule('students');
                setSearchOpen(false);
                setGlobalSearch('');
              },
            })
          );
      }
      if (allowedSchoolModules.includes('teachers')) {
        store.teachers
          .filter(
            (t) =>
              t.schoolId === sid &&
              (t.name.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q))
          )
          .slice(0, 3)
          .forEach((t) =>
            results.push({
              label: t.name,
              meta: `Teacher · ${t.subject}`,
              onSelect: () => {
                setShowCompanyHub(false);
                setSchoolModule('teachers');
                setSearchOpen(false);
                setGlobalSearch('');
              },
            })
          );
      }
      if (allowedSchoolModules.includes('fees')) {
        store.fees
          .filter(
            (f) =>
              f.schoolId === sid &&
              (f.receiptNo.toLowerCase().includes(q) || f.studentName.toLowerCase().includes(q))
          )
          .slice(0, 3)
          .forEach((f) =>
            results.push({
              label: `${f.receiptNo} · ${f.studentName}`,
              meta: `Fee Receipt · ${f.status}`,
              onSelect: () => {
                setShowCompanyHub(false);
                setSchoolModule('fees');
                setSearchOpen(false);
                setGlobalSearch('');
              },
            })
          );
      }
    }
    return results;
  }, [
    globalSearch,
    isSuperAdmin,
    isPersonalPortal,
    activeAccount.schoolId,
    allowedSchoolModules,
    store.schools,
    store.students,
    store.teachers,
    store.fees,
  ]);

  const activeBreadcrumbLabel = useMemo(() => {
    if (showCompanyHub) {
      return `${store.companyProfile.companyName || 'DevNix Pro'} · Company & Services`;
    }
    if (isSuperAdmin) {
      return (
        SUPER_ADMIN_NAV_ITEMS.find((n) => n.id === superAdminModule)?.label ||
        'Platform Overview'
      );
    }
    if (isPersonalPortal) {
      return `${activeAccount.role} Portal`;
    }
    return SCHOOL_NAV_ITEMS.find((n) => n.id === schoolModule)?.label || 'School Overview';
  }, [
    showCompanyHub,
    store.companyProfile.companyName,
    isSuperAdmin,
    isPersonalPortal,
    activeAccount.role,
    superAdminModule,
    schoolModule,
  ]);

  const roleBadgeLabel = (role: UserRole) => {
    if (role === 'School Admin') return 'School Admin';
    return role;
  };

  const userInitials = useMemo(() => {
    const parts = (activeAccount?.fullName || 'DN').trim().split(/\s+/);
    return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase();
  }, [activeAccount?.fullName]);

  const sidebarGroups = useMemo(() => {
    const companyGroup = {
      title: 'Company',
      items: [
        {
          id: '__devnix_pro_hub__',
          label: store.companyProfile.companyName || 'DevNix Pro',
          icon: Building2,
        },
      ],
    };

    if (isSuperAdmin) {
      return [
        {
          title: 'Platform Operations',
          items: SUPER_ADMIN_NAV_ITEMS.filter((i) => i.group === 'Platform Operations'),
        },
        {
          title: 'Website CMS (Live)',
          items: SUPER_ADMIN_NAV_ITEMS.filter((i) => i.group === 'Website CMS'),
        },
        companyGroup,
      ];
    }
    if (isPersonalPortal) {
      return [
        {
          title: 'Personal Workspace',
          items: [
            {
              id: 'overview' as SchoolModuleId,
              label: `${activeAccount.role} Dashboard`,
              icon: UserCheck,
            },
          ],
        },
        companyGroup,
      ];
    }
    const permitted = SCHOOL_NAV_ITEMS.filter((i) => allowedSchoolModules.includes(i.id));
    return [
      ...[
        {
          title: 'Academic Operations',
          items: permitted.filter((i) => i.group === 'Academic Operations'),
        },
        {
          title: 'Finance & Documents',
          items: permitted.filter((i) => i.group === 'Finance & Scheduling'),
        },
        {
          title: 'Governance & Settings',
          items: permitted.filter((i) => i.group === 'Governance'),
        },
      ].filter((g) => g.items.length > 0),
      companyGroup,
    ];
  }, [
    isSuperAdmin,
    isPersonalPortal,
    activeAccount.role,
    allowedSchoolModules,
    store.companyProfile.companyName,
  ]);

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#12151C] text-white border-r border-white/10">
      {/* Brand Header Strip aligned with h-16 top bar */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
        <button
          type="button"
          onClick={() => onReturnToWebsite('home')}
          className="text-left cursor-pointer"
        >
          <BrandMark variant="light" />
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Groups with Reference-Style Chevrons */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {sidebarGroups.map((group) => (
          <div key={group.title}>
            <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isCompanyItem = item.id === '__devnix_pro_hub__';
                const active = isCompanyItem
                  ? showCompanyHub
                  : !showCompanyHub &&
                    (isSuperAdmin
                      ? superAdminModule === item.id
                      : isPersonalPortal
                      ? true
                      : schoolModule === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (isCompanyItem) {
                        setShowCompanyHub(true);
                      } else {
                        setShowCompanyHub(false);
                        if (isSuperAdmin) {
                          setSuperAdminModule(item.id as SuperAdminModuleId);
                        } else if (!isPersonalPortal) {
                          setSchoolModule(item.id as SchoolModuleId);
                        }
                      }
                      setMobileMenuOpen(false);
                      window.scrollTo({ top: 0 });
                    }}
                    className={`group flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0077F5] text-white shadow-sm'
                        : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-white' : 'text-slate-400 group-hover:text-white'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <ChevronRight
                      className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                        active
                          ? 'text-white/90 translate-x-0.5'
                          : 'text-slate-600 group-hover:text-slate-300'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Need Help Support Card + Utility Actions (Reference Mockup Footer) */}
      <div className="border-t border-white/10 p-3.5 space-y-3">
        <div className="rounded-xl border border-white/10 bg-[#1B2231] p-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0077F5]/15 text-[#60A5FA]">
              <Headphones className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white leading-tight">Need Help?</p>
              <p className="text-[11px] text-slate-400 truncate">Support team is here 24/7</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onReturnToWebsite('contact')}
            className="mt-3 w-full rounded-lg bg-[#0077F5] py-2 text-xs font-semibold text-white hover:bg-[#0065D1] transition-colors cursor-pointer"
          >
            Contact Support
          </button>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <a
              href={buildWhatsAppUrl(
                `Admin Dashboard (${activeAccount.role})`,
                'I need technical assistance inside the DevNixEdu Dashboard.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center rounded-lg bg-[#16A34A]/20 border border-[#16A34A]/35 py-1.5 text-[10px] font-semibold text-emerald-300 hover:bg-[#16A34A]/30 transition-colors"
            >
              WhatsApp
            </a>
            <a
              href={buildCallHref()}
              className="flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] py-1.5 text-[10px] font-semibold text-slate-200 hover:bg-white/[0.1] transition-colors tabular-nums"
            >
              {CONTACT_DETAILS.phoneDisplay}
            </a>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              void store.refreshWorkspace(activeAccount.schoolId || undefined);
              showToast('Synced latest records from cloud');
            }}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-[11px] font-medium text-slate-300 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${store.isLoadingData ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5 text-slate-400" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  // Strict Downward-Only Role Hierarchy Groups:
  // - Super Admin: can preview/inspect all School Admins & lower roles across all schools.
  // - School Admin: can preview/inspect ONLY lower roles inside their OWN school (never Super Admin, never other schools).
  // - All other roles (Accountant, Teacher, Receptionist, Parent, Student, Staff): NO role switching — own profile + Sign Out only.
  const isSchoolAdmin =
    activeAccount?.role === 'School Admin' ||
    activeAccount?.role === 'School Owner' ||
    activeAccount?.role === 'School Partner';
  const canSwitchDownward = isSuperAdmin || isSchoolAdmin;

  const downwardSwitcherGroups = useMemo(() => {
    if (isSuperAdmin) {
      const owners = store.accounts.filter(
        (a) => a.role === 'School Admin' && a.status === 'Active'
      );
      const erpStaff = store.accounts.filter(
        (a) =>
          (a.role === 'Accountant' || a.role === 'Teacher' || a.role === 'Receptionist') &&
          a.status === 'Active'
      );
      const community = store.accounts.filter(
        (a) =>
          (a.role === 'Parent' || a.role === 'Student' || a.role === 'Staff') &&
          a.status === 'Active'
      );
      return [
        { title: `School Admins / Owners (${owners.length})`, list: owners },
        { title: `School Operations Staff (${erpStaff.length})`, list: erpStaff },
        { title: `Parents, Students & Campus Staff (${community.length})`, list: community },
      ].filter((g) => g.list.length > 0);
    }

    if (isSchoolAdmin && activeAccount?.schoolId) {
      const sid = activeAccount.schoolId;
      const ownSchoolOps = store.accounts.filter(
        (a) =>
          a.schoolId === sid &&
          a.status === 'Active' &&
          (a.role === 'Accountant' || a.role === 'Teacher' || a.role === 'Receptionist')
      );
      const ownSchoolCommunity = store.accounts.filter(
        (a) =>
          a.schoolId === sid &&
          a.status === 'Active' &&
          (a.role === 'Parent' || a.role === 'Student' || a.role === 'Staff')
      );
      return [
        { title: `School Operations Staff (${ownSchoolOps.length})`, list: ownSchoolOps },
        {
          title: `Parents, Students & Campus Staff (${ownSchoolCommunity.length})`,
          list: ownSchoolCommunity,
        },
      ].filter((g) => g.list.length > 0);
    }

    return [];
  }, [isSuperAdmin, isSchoolAdmin, activeAccount?.schoolId, store.accounts]);

  return (
    <div className="flex min-h-screen bg-[#F6F8FC] text-[#12151C]">
      {/* Fixed Desktop Navy Sidebar */}
      <aside className="hidden w-[256px] shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="fixed inset-0 bg-[#12151C]/75 backdrop-blur-xs" />
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 h-full w-[268px] max-w-[85vw]"
          >
            {renderSidebarContent()}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Deep Navy Top Command Bar (Matching Reference Mockup) */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/10 bg-[#12151C] px-4 text-white sm:px-6 lg:px-7">
          {/* Left: Mobile Menu + Breadcrumb */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-white/15 bg-white/5 p-2 text-slate-200 hover:bg-white/10 lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs truncate">
                <span className="hidden sm:inline truncate font-medium text-slate-400">
                  {isSuperAdmin ? 'Super Admin Console' : activeSchool?.name || 'School ERP'}
                </span>
                <span className="hidden sm:inline text-slate-600" aria-hidden="true">
                  /
                </span>
                <span className="truncate font-semibold text-white">{activeBreadcrumbLabel}</span>
              </div>
            </div>
          </div>

          {/* Center: Wide Dark Global Search Bar */}
          {!isPersonalPortal && (
            <div className="relative hidden flex-1 max-w-md md:block" ref={searchRef}>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={globalSearch}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder={
                  isSuperAdmin
                    ? 'Search registered schools, cities, plans...'
                    : 'Search students, teachers, classes, receipts...'
                }
                className="w-full rounded-xl border border-white/10 bg-[#1B2231] py-2 pl-10 pr-4 text-xs text-white placeholder:text-slate-400 focus:border-[#0077F5] focus:bg-[#20293B] focus:outline-none"
              />
              {searchOpen && searchResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 overflow-hidden rounded-xl border border-[#E2E8F2] bg-white text-[#12151C] shadow-2xl">
                  {searchResults.map((r, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={r.onSelect}
                      className="flex w-full flex-col border-b border-[#F1F5F9] px-3.5 py-2.5 text-left last:border-none hover:bg-[#F6F8FC] cursor-pointer"
                    >
                      <span className="text-xs font-bold text-[#12151C]">{r.label}</span>
                      <span className="text-[11px] text-[#64748B]">{r.meta}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Right: Return Stack + Bell + Messages + Avatar/Role Switcher + Live Site */}
          <div className="flex items-center gap-2 shrink-0">
            {returnStack.length > 0 && (
              <button
                type="button"
                onClick={handlePopReturnStack}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0077F5] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to {roleBadgeLabel(returnStack[returnStack.length - 1].role)}</span>
              </button>
            )}

            {/* Notification Bell Popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next) void store.refreshInboxNotifications(activeAccount.schoolId || null);
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#1B2231] text-slate-200 hover:border-[#0077F5] hover:text-white transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadBellCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white tabular-nums">
                    {unreadBellCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-[#E2E8F2] bg-white text-[#12151C] shadow-2xl">
                  <div className="flex items-center justify-between border-b border-[#E5EAF2] bg-[#F6F8FC] px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-[#12151C]">Notifications</p>
                      <span className="text-[11px] font-semibold text-[#0077F5] tabular-nums">
                        ({unreadBellCount} unread)
                      </span>
                    </div>
                    {unreadBellCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void store.markAllInboxNotificationsRead()}
                        className="text-[11px] font-semibold text-[#0077F5] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#F1F5F9]">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`flex items-start justify-between gap-2 px-4 py-3 hover:bg-[#F6F8FC] ${
                          !n.isRead ? 'bg-[#F0F7FF]/55' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={n.onOpen}
                          className="flex flex-1 flex-col text-left cursor-pointer min-w-0"
                        >
                          <div className="flex items-center gap-1.5">
                            {!n.isRead && (
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0077F5]" />
                            )}
                            <span className="text-xs font-semibold text-[#12151C] leading-snug">
                              {n.title}
                            </span>
                          </div>
                          <span className="mt-0.5 text-[11px] text-[#64748B] truncate">{n.meta}</span>
                        </button>
                        {!n.isRead && n.inboxId && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void store.markInboxNotificationRead(n.inboxId!);
                            }}
                            aria-label="Mark read"
                            className="mt-0.5 shrink-0 rounded-md p-1 text-[#94A3B8] hover:bg-[#E2E8F2] hover:text-[#12151C] cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    {notifications.length === 0 && (
                      <p className="px-4 py-6 text-center text-xs text-[#64748B]">
                        You&apos;re all caught up!
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Quick Notices / Enquiries Icon Button */}
            <button
              type="button"
              onClick={() => {
                setShowCompanyHub(false);
                if (isSuperAdmin) {
                  setSuperAdminModule('sa-enquiries');
                } else if (!isPersonalPortal && allowedSchoolModules.includes('announcements')) {
                  setSchoolModule('announcements');
                } else {
                  showToast('Viewing latest notices inside your portal workspace');
                }
              }}
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#1B2231] text-slate-200 hover:border-[#0077F5] hover:text-white transition-colors cursor-pointer"
              aria-label="Notices and enquiries"
            >
              <MessageSquare className="h-4 w-4" />
            </button>

            {/* User Profile + Quick 8-Role Switcher */}
            <div className="relative" ref={switcherRef}>
              <button
                type="button"
                onClick={() => setSwitcherOpen((prev) => !prev)}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#1B2231] py-1.5 pl-1.5 pr-3 text-left hover:border-[#0077F5] transition-colors cursor-pointer shrink-0"
              >
                {activeAccount.role === 'Super Admin' || activeAccount.role === 'School Admin' ? (
                  <img
                    src={principalAvatarImg}
                    alt={activeAccount.fullName}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-lg object-cover border border-white/15 shrink-0"
                  />
                ) : (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0077F5] text-[11px] font-bold text-white">
                    {userInitials}
                  </div>
                )}
                <div className="hidden sm:block leading-tight max-w-[135px]">
                  <p className="truncate text-xs font-bold text-white">{activeAccount.fullName}</p>
                  <p className="truncate text-[10px] font-medium text-[#60A5FA]">
                    {roleBadgeLabel(activeAccount.role)}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              </button>

              {switcherOpen && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-[#E2E8F2] bg-white text-[#12151C] shadow-2xl">
                  {/* Signed-in User Profile Header */}
                  <div className="border-b border-[#E5EAF2] bg-[#12151C] px-4 py-3.5 text-white">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0077F5] text-xs font-bold text-white">
                        {userInitials}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-white">
                          {activeAccount.fullName}
                        </p>
                        <p className="truncate text-[11px] font-medium text-[#60A5FA]">
                          {roleBadgeLabel(activeAccount.role)} · {activeAccount.designation}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 truncate text-[11px] text-slate-300">
                      {activeSchool?.name || 'DevNixEdu Platform HQ'} · {activeAccount.email}
                    </p>
                  </div>

                  {/* Downward-Only Access Preview for Super Admin & School Admin */}
                  {canSwitchDownward ? (
                    <>
                      <div className="border-b border-[#E5EAF2] bg-[#F6F8FC] px-4 py-2">
                        <p className="text-[11px] font-bold text-[#12151C]">
                          {isSuperAdmin
                            ? 'Inspect Any School or Lower Role'
                            : `Preview ${activeSchool?.name || 'School'} Staff & Portals`}
                        </p>
                        <p className="text-[10px] text-[#64748B]">
                          {isSuperAdmin
                            ? 'Super Admin has full downward visibility across all schools.'
                            : 'Scoped strictly to lower accounts inside your own school.'}
                        </p>
                      </div>
                      <div className="max-h-[340px] overflow-y-auto p-2 space-y-3">
                        {downwardSwitcherGroups.map((grp) => (
                          <div key={grp.title}>
                            <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                              {grp.title}
                            </p>
                            {grp.list.map((acc) => {
                              const sch = store.schools.find((s) => s.id === acc.schoolId);
                              return (
                                <button
                                  key={acc.id}
                                  type="button"
                                  onClick={() => handleSwitchAccount(acc, true)}
                                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs text-[#12151C] hover:bg-[#F6F8FC] transition-colors cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold">
                                      {acc.fullName}{' '}
                                      <span className="font-normal text-[#0077F5]">
                                        ({roleBadgeLabel(acc.role)})
                                      </span>
                                    </p>
                                    <p className="truncate text-[11px] text-[#64748B]">
                                      {sch?.name || 'DevNixEdu Platform'} · {acc.email}
                                    </p>
                                  </div>
                                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                                </button>
                              );
                            })}
                          </div>
                        ))}
                        {downwardSwitcherGroups.length === 0 && (
                          <p className="px-3 py-4 text-center text-xs text-[#64748B]">
                            No lower portal accounts provisioned yet.
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="px-4 py-3 text-[11px] text-[#64748B] bg-[#F8FAFC] border-b border-[#E5EAF2]">
                      Role-restricted session. You can only access data assigned to your{' '}
                      <span className="font-semibold text-[#12151C]">
                        {roleBadgeLabel(activeAccount.role)}
                      </span>{' '}
                      account.
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="border-t border-[#E5EAF2] p-2 bg-white space-y-1">
                    {returnStack.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSwitcherOpen(false);
                          handlePopReturnStack();
                        }}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0077F5] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>
                          Return to {roleBadgeLabel(returnStack[returnStack.length - 1].role)}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        setProfileFullName(auth.user?.fullName || activeAccount.fullName || '');
                        setProfilePhone(auth.user?.phone || activeAccount.phone || '');
                        setProfileDesignation(auth.user?.designation || activeAccount.designation || '');
                        setProfileError(null);
                        setEmailChangeStep('idle');
                        setEmailChangeNewEmail('');
                        setEmailChangePassword('');
                        setEmailChangeOtp('');
                        setEmailChangeError(null);
                        setPwdError(null);
                        setCurrentPwd('');
                        setNewPwd('');
                        setConfirmPwd('');
                        setAccountModalOpen(true);
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#D8E0EC] px-3 py-2 text-xs font-semibold text-[#12151C] hover:border-[#0077F5] hover:text-[#0077F5] transition-colors cursor-pointer"
                    >
                      <User className="h-3.5 w-3.5" />
                      <span>My Account &amp; Password</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        onSignOut();
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#D8E0EC] px-3 py-2 text-xs font-semibold text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out to Login</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* View Live Website */}
            <button
              type="button"
              onClick={() => onReturnToWebsite('home')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-[#1B2231] px-3 text-xs font-semibold text-slate-200 hover:border-[#0077F5] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Globe className="h-3.5 w-3.5 text-[#60A5FA]" />
              <span className="hidden xl:inline">Live Site</span>
            </button>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-7">
          {isExpiredReadOnly && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-5 py-3.5 text-rose-950">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div>
                  <p className="text-xs font-bold">
                    Subscription Expired — Read-Only Access Mode Active
                  </p>
                  <p className="mt-0.5 text-[11px] text-rose-800">
                    Your school subscription ended on {activeSchool?.subscriptionEnd || 'record'}. You can view your campus records safely, but creating, editing, deleting, and exporting data are paused until renewal is confirmed.
                  </p>
                </div>
              </div>
              <a
                href={buildWhatsAppUrl(
                  `Subscription Renewal (${activeSchool?.name || 'School'})`,
                  `Hello, I would like to renew the subscription for ${activeSchool?.name || 'our school'}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition-colors whitespace-nowrap"
              >
                Renew Subscription
              </a>
            </div>
          )}
          {store.syncError && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>{store.syncError}</span>
              </div>
              <button
                type="button"
                onClick={() => void store.refreshWorkspace(activeAccount.schoolId || undefined)}
                className="rounded-lg bg-amber-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-amber-700 cursor-pointer shrink-0"
              >
                Retry Sync
              </button>
            </div>
          )}
          {store.isLoadingData && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#D8E0EC] bg-white px-4 py-2.5 text-xs font-medium text-[#475569]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0077F5]" />
              <span>Loading live campus workspace...</span>
            </div>
          )}
          {showCompanyHub ? (
            <DevNixCompanyHub
              activeRole={activeAccount.role}
              activeSchoolName={activeSchool?.name}
              onToast={showToast}
            />
          ) : isSuperAdmin ? (
            <SuperAdminDashboard
              activeModule={superAdminModule}
              onSelectModule={setSuperAdminModule}
              onPreviewSchoolAccount={(ownerAcc) => handleSwitchAccount(ownerAcc, true)}
              onReturnToWebsite={onReturnToWebsite}
              onToast={showToast}
            />
          ) : activeAccount.role === 'Parent' ? (
            <ParentPortalView account={activeAccount} onToast={showToast} />
          ) : activeAccount.role === 'Student' ? (
            <StudentPortalView account={activeAccount} onToast={showToast} />
          ) : activeAccount.role === 'Staff' ? (
            <StaffPortalView account={activeAccount} onToast={showToast} />
          ) : (
            <SchoolOwnerDashboard
              account={activeAccount}
              activeModule={schoolModule}
              onSelectModule={setSchoolModule}
              onPreviewStaffAccount={(staffAcc) => handleSwitchAccount(staffAcc, true)}
              onToast={showToast}
            />
          )}
        </main>

        {/* Clean Executive Navy Footer Strip */}
        <footer className="border-t border-white/10 bg-[#12151C] px-4 py-3 text-xs text-slate-400 sm:px-6 lg:px-7">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-200">
              <GraduationCap className="h-4 w-4 text-[#0077F5]" />
              <span className="font-semibold">
                {!isSuperAdmin && !showCompanyHub && activeSchool?.name
                  ? `${activeSchool.name} · Official Campus Portal`
                  : 'Empowering Schools · Building Better Futures'}
              </span>
            </div>
            {(isSuperAdmin || showCompanyHub) ? (
              <p className="text-[11px] text-slate-400">
                DevNixEdu v2.0 · © {new Date().getFullYear()}{' '}
                <a
                  href="https://devnixpro.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#60A5FA] hover:underline"
                >
                  DevNix Pro
                </a>
                . All rights reserved.
              </p>
            ) : (
              <p className="text-[11px] text-slate-400">
                © {new Date().getFullYear()} {activeSchool?.name || 'School Workspace'}. Official Campus Operations.
              </p>
            )}
          </div>
        </footer>
      </div>

      {/* My Account Profile, Verified Email Change & Password Modal */}
      {accountModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#12151C]/65 p-4 backdrop-blur-xs overflow-y-auto"
          onClick={() => setAccountModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="my-6 max-h-[90vh] w-full max-w-lg overflow-hidden rounded-2xl border border-[#E2E8F2] bg-white text-[#12151C] shadow-2xl flex flex-col"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#E5EAF2] bg-[#12151C] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0077F5] text-xs font-bold text-white">
                  {userInitials}
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold">My Account Settings</h3>
                  <p className="text-[11px] text-slate-300">
                    {activeAccount.role} · {activeSchool?.name || 'Platform HQ'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* 1. Profile Details (Persisted directly to Supabase users + live header sync) */}
              {!impersonatedAccount && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setProfileError(null);
                    if (profileFullName.trim().length < 2) {
                      setProfileError('Full name must be at least 2 characters.');
                      return;
                    }
                    setProfileSaving(true);
                    try {
                      await auth.updateUserProfile({
                        fullName: profileFullName.trim(),
                        phone: profilePhone.trim(),
                        designation: profileDesignation.trim(),
                      });
                      void store.refreshWorkspace(activeAccount.schoolId || undefined);
                      showToast('Profile saved and updated across your workspace');
                    } catch (err) {
                      setProfileError(
                        err instanceof Error ? err.message : 'Unable to save profile.'
                      );
                    } finally {
                      setProfileSaving(false);
                    }
                  }}
                  className="space-y-3 rounded-xl border border-[#E2E8F2] bg-[#F8FAFC] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-[#12151C]">
                      <User className="h-3.5 w-3.5 text-[#0077F5]" />
                      Profile Details
                    </span>
                    <span className="text-[11px] font-semibold text-[#0077F5]">
                      {activeAccount.role}
                    </span>
                  </div>
                  {profileError && (
                    <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                      {profileError}
                    </p>
                  )}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#475569]">
                        Full Name *
                      </label>
                      <input
                        required
                        value={profileFullName}
                        onChange={(e) => setProfileFullName(e.target.value)}
                        className="w-full rounded-xl border border-[#DCE3EF] bg-white px-3 py-2 text-xs focus:border-[#0077F5] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#475569]">
                        Phone Number
                      </label>
                      <input
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                        placeholder="+92 300 0000000"
                        className="w-full rounded-xl border border-[#DCE3EF] bg-white px-3 py-2 text-xs focus:border-[#0077F5] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-[#475569]">
                        Designation / Title
                      </label>
                      <input
                        value={profileDesignation}
                        onChange={(e) => setProfileDesignation(e.target.value)}
                        className="w-full rounded-xl border border-[#DCE3EF] bg-white px-3 py-2 text-xs focus:border-[#0077F5] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="rounded-xl bg-[#0077F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] disabled:opacity-60 cursor-pointer"
                    >
                      {profileSaving ? 'Saving Profile...' : 'Save Profile'}
                    </button>
                  </div>
                </form>
              )}

              {/* 2. Verified Email Change (OTP) */}
              {!impersonatedAccount && (
                <div className="space-y-2.5 rounded-xl border border-[#E2E8F2] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#12151C]">Login Email Address</span>
                    <span className="truncate text-[11px] font-medium text-[#64748B]">
                      {activeAccount.email}
                    </span>
                  </div>
                  {emailChangeError && (
                    <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                      {emailChangeError}
                    </p>
                  )}
                  {emailChangeStep === 'idle' ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="email"
                        value={emailChangeNewEmail}
                        onChange={(e) => setEmailChangeNewEmail(e.target.value)}
                        placeholder="New email address"
                        className="w-full rounded-xl border border-[#DCE3EF] px-3 py-2 text-xs focus:border-[#0077F5] focus:outline-none"
                      />
                      <input
                        type="password"
                        value={emailChangePassword}
                        onChange={(e) => setEmailChangePassword(e.target.value)}
                        placeholder="Confirm current password"
                        className="w-full rounded-xl border border-[#DCE3EF] px-3 py-2 text-xs focus:border-[#0077F5] focus:outline-none"
                      />
                      <div className="sm:col-span-2 flex justify-end">
                        <button
                          type="button"
                          disabled={emailChangeSaving || !emailChangeNewEmail.trim() || !emailChangePassword}
                          onClick={async () => {
                            setEmailChangeError(null);
                            setEmailChangeSaving(true);
                            try {
                              await auth.requestEmailChange(emailChangeNewEmail.trim(), emailChangePassword);
                              setEmailChangeStep('otp');
                              showToast('Verification OTP sent to your new email address');
                            } catch (err) {
                              setEmailChangeError(
                                err instanceof Error ? err.message : 'Unable to request email change.'
                              );
                            } finally {
                              setEmailChangeSaving(false);
                            }
                          }}
                          className="rounded-xl border border-[#0077F5] px-3.5 py-1.5 text-xs font-semibold text-[#0077F5] hover:bg-[#0077F5]/5 disabled:opacity-50 cursor-pointer"
                        >
                          {emailChangeSaving ? 'Sending OTP...' : 'Send Email Verification OTP'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={emailChangeOtp}
                        onChange={(e) => setEmailChangeOtp(e.target.value)}
                        placeholder="Enter 6-digit OTP"
                        className="flex-1 rounded-xl border border-[#DCE3EF] px-3 py-2 font-mono text-xs focus:border-[#0077F5] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={emailChangeSaving || emailChangeOtp.trim().length < 6}
                        onClick={async () => {
                          setEmailChangeError(null);
                          setEmailChangeSaving(true);
                          try {
                            await auth.confirmEmailChange(emailChangeOtp.trim());
                            setEmailChangeStep('idle');
                            setEmailChangeNewEmail('');
                            setEmailChangePassword('');
                            setEmailChangeOtp('');
                            showToast('Login email verified and updated');
                          } catch (err) {
                            setEmailChangeError(
                              err instanceof Error ? err.message : 'Invalid or expired OTP.'
                            );
                          } finally {
                            setEmailChangeSaving(false);
                          }
                        }}
                        className="rounded-xl bg-[#0077F5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] disabled:opacity-50 cursor-pointer"
                      >
                        Confirm Email
                      </button>
                    </div>
                  )}
                </div>
              )}

              {canToggleFamilyPortal && !impersonatedAccount && (
                <div className="rounded-xl border border-[#E2E8F2] bg-white p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Family Portal View
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {(['Parent', 'Student'] as const).map((modeRole) => (
                      <button
                        key={modeRole}
                        type="button"
                        onClick={() => {
                          setFamilyViewOverride(modeRole);
                          setAccountModalOpen(false);
                          showToast(`Switched to ${modeRole} Portal`);
                        }}
                        className={`rounded-lg border py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          activeAccount.role === modeRole
                            ? 'border-[#0077F5] bg-[#0077F5] text-white'
                            : 'border-[#DCE3EF] text-[#334155] hover:border-[#0077F5]'
                        }`}
                      >
                        {modeRole} Portal
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setPwdError(null);
                  if (newPwd.length < 8) {
                    setPwdError('New password must be at least 8 characters long.');
                    return;
                  }
                  if (newPwd !== confirmPwd) {
                    setPwdError('New password and confirmation do not match.');
                    return;
                  }
                  setPwdSaving(true);
                  try {
                    await auth.changePassword(currentPwd, newPwd);
                    setCurrentPwd('');
                    setNewPwd('');
                    setConfirmPwd('');
                    setAccountModalOpen(false);
                    showToast('Password updated successfully');
                  } catch (err) {
                    setPwdError(
                      err instanceof Error ? err.message : 'Unable to update password.'
                    );
                  } finally {
                    setPwdSaving(false);
                  }
                }}
                className="space-y-3 border-t border-[#E5EAF2] pt-4"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#12151C]">
                  <KeyRound className="h-3.5 w-3.5 text-[#0077F5]" />
                  <span>Change Password</span>
                </div>
                {pwdError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {pwdError}
                  </p>
                )}
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#475569]">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPwd}
                    onChange={(e) => setCurrentPwd(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full rounded-xl border border-[#DCE3EF] px-3 py-2 text-xs focus:border-[#0077F5] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#475569]">
                      New Password (min 8)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPwd}
                      onChange={(e) => setNewPwd(e.target.value)}
                      placeholder="Min 8 characters"
                      className="w-full rounded-xl border border-[#DCE3EF] px-3 py-2 text-xs focus:border-[#0077F5] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#475569]">
                      Confirm New
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPwd}
                      onChange={(e) => setConfirmPwd(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-xl border border-[#DCE3EF] px-3 py-2 text-xs focus:border-[#0077F5] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setAccountModalOpen(false)}
                    className="rounded-xl border border-[#DCE3EF] px-3.5 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F6F8FC] cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={pwdSaving}
                    className="rounded-xl bg-[#0077F5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0065D1] disabled:opacity-60 cursor-pointer"
                  >
                    {pwdSaving ? 'Saving...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Live Toast */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 flex max-w-md items-center gap-2.5 rounded-xl border border-white/15 bg-[#12151C] px-4 py-3 text-xs font-medium text-white shadow-2xl">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0077F5]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
};
