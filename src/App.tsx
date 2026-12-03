import { useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { DemoModal } from './components/modals/DemoModal';
import { VideoModal } from './components/modals/VideoModal';
import { DashboardShell } from './components/dashboard/DashboardShell';
import { PREMIUM_EASE } from './components/ui/MotionPrimitives';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PlatformStoreProvider } from './context/PlatformStoreContext';
import { AboutPage } from './pages/AboutPage';
import { BlogPage } from './pages/BlogPage';
import { ContactPage } from './pages/ContactPage';
import { FeaturesPage } from './pages/FeaturesPage';
import { HomePage } from './pages/HomePage';
import { LegalPage } from './pages/LegalPage';
import { LoginPage } from './pages/LoginPage';
import { PricingPage } from './pages/PricingPage';
import { WhatsAppFloat } from './components/ui/WhatsAppFloat';
import { usePageSEO } from './hooks/usePageSEO';
import { useTheme } from './hooks/useTheme';
import { DemoPrefill, LegalPolicyId, NavigateOptions, PageId, UserRole } from './types';

function getPageFromLocation(): PageId {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const authAction = new URLSearchParams(window.location.search).get('authAction');
  if (
    authAction === 'login' ||
    authAction === 'register' ||
    authAction === 'forgot-password' ||
    authAction === 'reset-password' ||
    authAction === 'verify-email'
  ) {
    return 'login';
  }

  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) return 'dashboard';
  if (pathname === '/') return 'home';

  const page = pathname.slice(1).split('/')[0] as PageId;
  return [
    'about',
    'features',
    'pricing',
    'blog',
    'contact',
    'legal',
    'login',
  ].includes(page)
    ? page
    : 'home';
}

function getPageUrl(page: PageId, options?: NavigateOptions): string {
  if (page === 'home') return '/';
  if (page === 'dashboard') return '/dashboard';
  if (page === 'blog' && options?.blogSlug) {
    return `/blog/${encodeURIComponent(options.blogSlug)}`;
  }
  if (page === 'legal' && options?.legalPolicy) {
    return `/legal/${options.legalPolicy}`;
  }
  if (page === 'login' && (options?.authMode || options?.returnTo)) {
    const params = new URLSearchParams();
    if (options.authMode) params.set('authAction', options.authMode);
    if (options.returnTo) params.set('next', options.returnTo);
    return `/login?${params.toString()}`;
  }
  return `/${page}`;
}

function updatePageUrl(page: PageId, options?: NavigateOptions, replace = false): void {
  const url = getPageUrl(page, options);
  if (`${window.location.pathname}${window.location.search}` === url) return;
  if (replace) {
    window.history.replaceState(null, '', url);
  } else {
    window.history.pushState(null, '', url);
  }
}

function getDashboardReturnPath(): string {
  const returnTo = new URLSearchParams(window.location.search).get('next') || '';
  return /^\/dashboard(?:\/[a-z0-9-]+)?\/?$/i.test(returnTo) ? returnTo : '/dashboard';
}

function getLegalPolicyFromLocation(): LegalPolicyId {
  const policy = window.location.pathname.match(/^\/legal\/([^/]+)$/)?.[1] as
    | LegalPolicyId
    | undefined;
  const policies: LegalPolicyId[] = [
    'privacy-policy',
    'terms-conditions',
    'refund-policy',
    'cookie-policy',
    'data-protection',
    'acceptable-use',
  ];
  return policies.find((item) => item === policy) || 'privacy-policy';
}

function AppContent() {
  const auth = useAuth();

  const [activePage, setActivePage] = useState<PageId>(() => getPageFromLocation());

  usePageSEO(activePage);
  const { theme, toggleTheme } = useTheme();
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoPrefill, setDemoPrefill] = useState<DemoPrefill | null>(null);
  const [videoModalOpen, setVideoModalOpen] = useState(false);

  // Contact, Blog & Legal contextual routing state
  const [contactTab, setContactTab] = useState<'message' | 'demo'>('message');
  const [contactEnquiryType, setContactEnquiryType] = useState<string>('General Enquiry');
  const [activeBlogSlug, setActiveBlogSlug] = useState<string | null>(() => {
    const slug = window.location.pathname.match(/^\/blog\/([^/]+)$/)?.[1];
    return slug ? decodeURIComponent(slug) : null;
  });
  const [blogResetTick, setBlogResetTick] = useState<number>(0);
  const [activeLegalPolicy, setActiveLegalPolicy] =
    useState<LegalPolicyId>(() => getLegalPolicyFromLocation());

  useEffect(() => {
    const handlePopState = () => {
      setActivePage(getPageFromLocation());
      const blogSlug = window.location.pathname.match(/^\/blog\/([^/]+)$/)?.[1];
      setActiveBlogSlug(blogSlug ? decodeURIComponent(blogSlug) : null);
      const legalPolicy = window.location.pathname.match(/^\/legal\/([^/]+)$/)?.[1];
      if (
        legalPolicy === 'privacy-policy' ||
        legalPolicy === 'terms-conditions' ||
        legalPolicy === 'refund-policy' ||
        legalPolicy === 'cookie-policy' ||
        legalPolicy === 'data-protection' ||
        legalPolicy === 'acceptable-use'
      ) {
        setActiveLegalPolicy(legalPolicy);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Authenticated session metadata derived from verified backend session
  const [dashboardAccountId, setDashboardAccountId] = useState<string | null>(null);
  const [dashboardRole, setDashboardRole] = useState<UserRole>('School Admin');
  const [dashboardEmail, setDashboardEmail] = useState<string>('');

  // Sync dashboard role/email automatically when authenticated session restores via refresh cookie
  useEffect(() => {
    if (auth.isAuthenticated && auth.user) {
      setDashboardEmail(auth.user.email);
      setDashboardAccountId(auth.user.id);
      if (auth.isSuperAdmin) {
        setDashboardRole('Super Admin');
      } else if (
        auth.preferredPortalRole === 'Student' &&
        auth.activeMembership?.roleName === 'Parent' &&
        (auth.activeMembership.linkedStudentIds?.length || 0) > 0
      ) {
        setDashboardRole('Student');
      } else if (auth.activeMembership?.roleName) {
        setDashboardRole(auth.activeMembership.roleName as UserRole);
      }
    }
  }, [auth.isAuthenticated, auth.user, auth.isSuperAdmin, auth.activeMembership, auth.preferredPortalRole]);

  // Enforce authentication guard: unauthenticated users cannot open dashboard directly
  useEffect(() => {
    if (!auth.isInitializing && activePage === 'dashboard' && !auth.isAuthenticated) {
      setActivePage('login');
      updatePageUrl(
        'login',
        { returnTo: `${window.location.pathname}${window.location.search}` },
        true
      );
    }
  }, [auth.isInitializing, auth.isAuthenticated, activePage]);

  useEffect(() => {
    if (
      !auth.isInitializing &&
      auth.isAuthenticated &&
      (activePage === 'login' || activePage === 'home')
    ) {
      setActivePage('dashboard');
      window.history.replaceState(null, '', getDashboardReturnPath());
    }
  }, [auth.isInitializing, auth.isAuthenticated, activePage]);

  const handleNavigate = (page: PageId, options?: NavigateOptions) => {
    const targetPage =
      auth.isAuthenticated && (page === 'login' || page === 'home') ? 'dashboard' : page;
    if (targetPage === 'dashboard' && !auth.isAuthenticated) {
      setActivePage('login');
      updatePageUrl('login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setActivePage(targetPage);
    updatePageUrl(targetPage, options);

    if (targetPage === 'contact') {
      if (options?.contactTab) setContactTab(options.contactTab);
      if (options?.enquiryType) setContactEnquiryType(options.enquiryType);
    }

    if (targetPage === 'legal' && options?.legalPolicy) {
      setActiveLegalPolicy(options.legalPolicy);
    }

    if (targetPage === 'blog') {
      setActiveBlogSlug(options?.blogSlug ?? null);
      if (!options?.blogSlug) {
        setBlogResetTick((prev) => prev + 1);
      }
    }

    const targetId = options?.sectionId || options?.featureId;
    if (targetId) {
      window.setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 260);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenDemo = (prefill?: DemoPrefill) => {
    setDemoPrefill(prefill || null);
    setDemoModalOpen(true);
  };

  const handleOpenPortal = () => {
    handleNavigate(auth.isAuthenticated ? 'dashboard' : 'login');
  };

  const handleSignOut = async () => {
    await auth.logout();
    setDashboardAccountId(null);
    setDashboardEmail('');
    setDashboardRole('School Admin');
    setActivePage('login');
    updatePageUrl('login');
    window.scrollTo({ top: 0 });
  };

  const showDashboard = activePage === 'dashboard' && auth.isAuthenticated;

  return (
    <MotionConfig reducedMotion="user">
      {auth.isInitializing && (activePage === 'login' || activePage === 'dashboard') ? (
        <div
          className="flex min-h-screen items-center justify-center bg-white text-sm text-slate-500 dark:bg-[#0D1016] dark:text-slate-300"
          role="status"
        >
          Restoring your session...
        </div>
      ) : activePage === 'login' || (activePage === 'dashboard' && !auth.isAuthenticated) ? (
        <LoginPage
          onLogin={(role, email, accountId) => {
            setDashboardAccountId(accountId || null);
            setDashboardRole(role);
            setDashboardEmail(email);
            setActivePage('dashboard');
            window.history.replaceState(null, '', getDashboardReturnPath());
            window.scrollTo({ top: 0 });
          }}
          onBackHome={() => handleNavigate('home')}
        />
      ) : showDashboard ? (
        <DashboardShell
          initialAccountId={dashboardAccountId}
          initialRole={dashboardRole}
          userEmail={dashboardEmail}
          onSignOut={() => void handleSignOut()}
          onReturnToWebsite={(page) => handleNavigate(page || 'home')}
        />
      ) : (
        <div className="flex min-h-screen flex-col bg-white text-[#12151C] dark:bg-[#0D1016] dark:text-white transition-colors duration-200">
          <Navbar
            activePage={activePage}
            onNavigate={handleNavigate}
            onOpenDemo={() => handleOpenDemo()}
            theme={theme}
            onToggleTheme={toggleTheme}
          />

          <main className="flex-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24, ease: PREMIUM_EASE }}
              >
                {activePage === 'home' && (
                  <HomePage
                    onNavigate={handleNavigate}
                    onOpenDemo={() => handleOpenDemo()}
                    onOpenVideo={() => setVideoModalOpen(true)}
                    onOpenPortal={handleOpenPortal}
                  />
                )}

                {activePage === 'about' && <AboutPage onNavigate={handleNavigate} />}

                {activePage === 'features' && (
                  <FeaturesPage
                    onNavigate={handleNavigate}
                    onOpenDemo={() => handleOpenDemo()}
                    onOpenPortal={handleOpenPortal}
                  />
                )}

                {activePage === 'pricing' && (
                  <PricingPage onNavigate={handleNavigate} onOpenDemo={handleOpenDemo} />
                )}

                {activePage === 'blog' && (
                  <BlogPage
                    onNavigate={handleNavigate}
                    onOpenDemo={() => handleOpenDemo()}
                    initialSlug={activeBlogSlug}
                    resetTick={blogResetTick}
                    onClearInitialSlug={() => setActiveBlogSlug(null)}
                  />
                )}

                {activePage === 'contact' && (
                  <ContactPage
                    initialTab={contactTab}
                    initialEnquiryType={contactEnquiryType}
                    onNavigate={handleNavigate}
                  />
                )}

                {activePage === 'legal' && (
                  <LegalPage
                    policyId={activeLegalPolicy}
                    onSelectPolicy={setActiveLegalPolicy}
                    onNavigate={handleNavigate}
                    onOpenDemo={() => handleOpenDemo()}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>

          <Footer onNavigate={handleNavigate} onOpenDemo={() => handleOpenDemo()} />

          <WhatsAppFloat activePage={activePage} />

          <VideoModal
            isOpen={videoModalOpen}
            onClose={() => setVideoModalOpen(false)}
            onRequestDemo={() => handleOpenDemo()}
            onOpenDashboard={handleOpenPortal}
          />

          <DemoModal
            isOpen={demoModalOpen}
            prefill={demoPrefill}
            onClose={() => setDemoModalOpen(false)}
          />
        </div>
      )}
    </MotionConfig>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <PlatformStoreProvider>
        <AppContent />
      </PlatformStoreProvider>
    </AuthProvider>
  );
}
