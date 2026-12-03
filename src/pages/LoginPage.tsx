import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { ApiClientError, useAuth } from '../context/AuthContext';
import { BrandMark } from '../components/ui/BrandMark';
import { CONTACT_DETAILS } from '../data/siteContent';
import { SubscriptionPlanTier, UserRole } from '../types';

export type AuthViewMode =
  | 'login'
  | 'register'
  | 'verify-otp'
  | 'forgot-password'
  | 'reset-password';

interface LoginPageProps {
  initialMode?: 'login' | 'register' | 'forgot-password';
  onLogin: (role: UserRole, email: string, accountId?: string) => void;
  onBackHome: () => void;
}

const SCHOOL_PORTAL_ROLES: Exclude<UserRole, 'Super Admin'>[] = [
  'School Admin',
  'Teacher',
  'Accountant',
  'Receptionist',
  'Parent',
  'Student',
  'Staff',
];

const PORTAL_ROLE_HINTS: Record<Exclude<UserRole, 'Super Admin'>, string> = {
  'School Admin': 'Principal & school owners managing campus operations, staff, and billing.',
  Teacher: 'Faculty signing in with school-issued credentials to manage classes, attendance & marks.',
  Accountant: 'Accounts team managing student fee vouchers, receipts, income & expenses.',
  Receptionist: 'Front desk handling student inquiries, admissions & daily campus coordination.',
  Parent: 'Parents & guardians checking children’s attendance, exam dates, results & fee status.',
  Student: 'Students & families viewing exam dates, report cards & daily timetables (sign in with family email & password).',
  Staff: 'Campus operations staff viewing attendance, duties & assigned school updates.',
};

export const LoginPage: React.FC<LoginPageProps> = ({
  initialMode = 'login',
  onLogin,
  onBackHome,
}) => {
  const {
    login,
    register,
    sendOtp,
    verifyOtp,
    forgotPassword,
    resetPasswordWithOtp,
    setupStatus,
  } = useAuth();

  const [mode, setMode] = useState<AuthViewMode>(initialMode);
  const [selectedPortalRole, setSelectedPortalRole] =
    useState<Exclude<UserRole, 'Super Admin'>>('School Admin');

  // Shared & Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register fields
  const [fullName, setFullName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<Exclude<SubscriptionPlanTier, 'Custom'>>('Basic');

  // Verification & Reset code fields
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // UI feedback
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [subscriptionNotice, setSubscriptionNotice] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const clearFeedback = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubscriptionNotice(null);
  };

  const handleSubscriptionFailure = (err: unknown): boolean => {
    if (
      err instanceof ApiClientError &&
      [
        'SUBSCRIPTION_PENDING',
        'SUBSCRIPTION_AWAITING_PAYMENT',
        'SUBSCRIPTION_INACTIVE',
        'SUBSCRIPTION_SUSPENDED',
        'SUBSCRIPTION_EXPIRED',
      ].includes(err.code)
    ) {
      setSubscriptionNotice(err.message);
      setErrorMsg(null);
      setSuccessMsg(null);
      setMode('login');
      return true;
    }
    return false;
  };

  const subscriptionWhatsAppDetails = [
    fullName.trim() && `Name: ${fullName.trim()}`,
    email.trim() && `Email: ${email.trim()}`,
    phone.trim() && `Phone: ${phone.trim()}`,
    schoolName.trim() && `School: ${schoolName.trim()}`,
    `Plan: ${selectedPlan}`,
  ]
    .filter(Boolean)
    .join('\n');
  const subscriptionWhatsAppUrl = `https://wa.me/${CONTACT_DETAILS.whatsappIntl}?text=${encodeURIComponent(
    `Assalam-o-Alaikum DevNixEdu Team,\n\nI have submitted a school subscription request and would like help with activation.\n${subscriptionWhatsAppDetails}\n\nPlease assist with payment verification and activation.`
  )}`;

  const completeSessionRedirect = (
    memberships: { id: string; schoolId: string | null; roleName: string }[],
    userEmail: string
  ) => {
    const isPlatformOwner = memberships.some(
      (m) =>
        m.schoolId === null &&
        (m.roleName === 'Super Admin' || m.roleName === 'Platform Admin')
    );
    const primary = memberships[0];
    const resolvedRole: UserRole = isPlatformOwner
      ? 'Super Admin'
      : selectedPortalRole === 'Student' && primary?.roleName === 'Parent'
      ? 'Student'
      : ((primary?.roleName as UserRole) || 'School Admin');
    onLogin(resolvedRole, userEmail, primary?.id);
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!email.trim() || !password) {
      setErrorMsg('Please enter your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await login(email.trim(), password, undefined, selectedPortalRole);
      completeSessionRedirect(result.memberships, result.user.email);
    } catch (err) {
      if (handleSubscriptionFailure(err)) {
        return;
      } else if (err instanceof ApiClientError && err.code === 'ROLE_PORTAL_MISMATCH') {
        setErrorMsg(err.message);
      } else if (err instanceof ApiClientError && err.code === 'SCHOOL_MEMBERSHIP_REQUIRED') {
        setErrorMsg(err.message);
      } else if (err instanceof ApiClientError && err.code === 'EMAIL_NOT_VERIFIED') {
        setOtpCode('');
        setResendCooldown(45);
        setMode('verify-otp');
        setSuccessMsg(err.message);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!fullName.trim() || !schoolName.trim() || !email.trim() || password.length < 8) {
      setErrorMsg('Please complete all required fields. Password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        schoolName: schoolName.trim(),
        city: city.trim() || 'Lahore',
        plan: selectedPlan,
      });
      setOtpCode('');
      setResendCooldown(45);
      setMode('verify-otp');
      setSuccessMsg(
        `Subscription request submitted as pending. Enter the 6-digit verification code sent to your email; our team will contact you using the details provided.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const cleanedOtp = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanedOtp.length !== 6) {
      setErrorMsg('Please enter the complete 6-digit verification code.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await verifyOtp({
        email: email.trim(),
        code: cleanedOtp,
        purpose: 'register_verify',
      });
      if (res.accessToken && res.memberships && res.user) {
        completeSessionRedirect(res.memberships, res.user.email);
        return;
      }
      setOtpCode('');
      setPassword('');
      setMode('login');
      if (res.pendingActivation) {
        setSuccessMsg(
          'Email verified successfully! Your school subscription is pending Super Admin activation.'
        );
        setSubscriptionNotice(
          res.message ||
            'Your school request has been verified. Sign in will open your dashboard once the administrator activates your plan.'
        );
      } else {
        setSuccessMsg(res.message || 'Email verified successfully! You can now sign in below.');
      }
    } catch (err) {
      if (handleSubscriptionFailure(err)) return;
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed. Please check the code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    if (!email.trim()) {
      setErrorMsg('Please enter your account email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await forgotPassword(email.trim());
      setOtpCode('');
      setNewPassword('');
      setConfirmPassword('');
      setResendCooldown(45);
      setMode('reset-password');
      setSuccessMsg(
        `If an account matches ${email.trim()}, a 6-digit password reset code has been sent (valid for ${res.expiresMinutes ?? 10} minutes).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send password reset code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const cleanedOtp = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanedOtp.length !== 6) {
      setErrorMsg('Please enter the 6-digit reset code sent to your email.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await resetPasswordWithOtp(email.trim(), cleanedOtp, newPassword);
      setPassword('');
      setOtpCode('');
      setNewPassword('');
      setConfirmPassword('');
      setMode('login');
      setSuccessMsg('Password updated successfully! You can now sign in with your new password.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async (purpose: 'register_verify' | 'password_reset') => {
    if (resendCooldown > 0 || !email.trim()) return;
    clearFeedback();
    setSubmitting(true);
    try {
      await sendOtp(email.trim(), purpose);
      setResendCooldown(45);
      setSuccessMsg(`A fresh 6-digit verification code has been sent to ${email.trim()}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resend verification code right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] dark:bg-[#0D1016] text-[#12151C] dark:text-white flex flex-col lg:flex-row">
      {/* Left Institutional Brand Column */}
      <div className="relative hidden lg:flex lg:w-[44%] xl:w-[46%] flex-col justify-between bg-[#12151C] text-white p-12 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(36, 107, 253, 0.45), transparent 55%), radial-gradient(circle at 80% 85%, rgba(56, 189, 248, 0.25), transparent 50%)',
          }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-sm font-medium text-white/80 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Website
          </button>
          <BrandMark />
        </div>

        <div className="relative z-10 max-w-md space-y-6 my-auto">
          <div className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Secure Multi-School Portal
          </div>

          <h1 className="font-display text-4xl font-bold tracking-tight leading-[1.12]">
            Run your entire school campus from one verified cloud workspace.
          </h1>

          <p className="text-sm leading-relaxed text-slate-300">
            Every student admission, attendance register, fee receipt, examination record, and
            teacher login is stored securely in real time with strict school-level data isolation
            and 6-digit email verification codes.
          </p>

          <div className="pt-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Supported School Roles
            </div>
            <div className="flex flex-wrap gap-2">
              {SCHOOL_PORTAL_ROLES.map((role) => (
                <span
                  key={role}
                  className="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200"
                >
                  {role}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Sign-In Protection
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                Password + Email Verification Code
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Faculty Onboarding
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                Direct Teacher Email Sign-In
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400">
          © {new Date().getFullYear()} DevNixEdu · Engineered by DevNix Pro
        </div>
      </div>

      {/* Right Authentication Form Column */}
      <div className="flex-1 flex flex-col justify-center px-5 py-8 sm:px-10 lg:px-16">
        <div className="w-full max-w-md mx-auto">
          {/* Mobile Header */}
          <div className="flex items-center justify-between mb-8 lg:hidden">
            <BrandMark />
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#555B6E] dark:text-slate-300 hover:text-[#246BFD]"
            >
              <ArrowLeft className="h-4 w-4" />
              Website
            </button>
          </div>

          {/* Primary Mode Switcher (Sign In / Register School) */}
          {(mode === 'login' || mode === 'register') && (
            <div className="grid grid-cols-2 rounded-xl border border-[#E2E8F2] dark:border-slate-800 bg-white dark:bg-[#141923] p-1 mb-6">
              <button
                type="button"
                onClick={() => {
                  clearFeedback();
                  setMode('login');
                }}
                className={`rounded-lg py-2.5 text-sm font-semibold transition-all ${
                  mode === 'login'
                    ? 'bg-[#246BFD] text-white shadow-sm'
                    : 'text-[#555B6E] dark:text-slate-400 hover:text-[#12151C] dark:hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  clearFeedback();
                  setMode('register');
                }}
                className={`rounded-lg py-2.5 text-sm font-semibold transition-all ${
                  mode === 'register'
                    ? 'bg-[#246BFD] text-white shadow-sm'
                    : 'text-[#555B6E] dark:text-slate-400 hover:text-[#12151C] dark:hover:text-white'
                }`}
              >
                Register School
              </button>
            </div>
          )}

          {/* Setup Notice if cloud database env is not yet configured */}
          {setupStatus && !setupStatus.supabaseConfigured && (
            <div className="mb-5 rounded-xl border border-amber-300/70 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Workspace configuration required</p>
                <p className="mt-0.5 opacity-90">
                  Cloud database and mail delivery credentials must be configured on the server to
                  activate sign-in and verification code emails.
                </p>
              </div>
            </div>
          )}

          {/* Feedback Banners */}
          {errorMsg && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-700 dark:text-red-300 flex items-start gap-2.5"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mb-5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {subscriptionNotice && (
            <div
              role="status"
              className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-4 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-100"
            >
              <p className="font-semibold">Subscription access is not active yet</p>
              <p className="mt-1">{subscriptionNotice}</p>
              <p className="mt-1">
                Please contact us on WhatsApp to activate or renew your subscription. Our team
                will also contact you using the details submitted with your request.
              </p>
              <a
                href={subscriptionWhatsAppUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                <MessageCircle className="h-4 w-4" />
                Contact us on WhatsApp
              </a>
            </div>
          )}

          {/* Main Auth Card */}
          <div className="rounded-2xl border border-[#E2E8F2] dark:border-slate-800 bg-white dark:bg-[#141923] p-6 sm:p-8 shadow-sm">
            {/* 1. PASSWORD SIGN IN */}
            {mode === 'login' && (
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#12151C] dark:text-white">
                    Sign in to your portal
                  </h2>
                  <p className="mt-1 text-sm text-[#555B6E] dark:text-slate-400">
                    Select your school portal role below, then sign in with your verified school account.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-2">
                    Select Portal Role (7 Portals)
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5" role="radiogroup" aria-label="School Portal Role">
                    {SCHOOL_PORTAL_ROLES.map((portal) => {
                      const active = selectedPortalRole === portal;
                      return (
                        <button
                          key={portal}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            setSelectedPortalRole(portal);
                            if (errorMsg) setErrorMsg(null);
                          }}
                          className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-all text-center whitespace-nowrap cursor-pointer ${
                            active
                              ? 'border-[#246BFD] bg-[#246BFD] text-white shadow-sm'
                              : 'border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] text-[#334155] dark:text-slate-300 hover:border-[#246BFD]/60 hover:text-[#246BFD]'
                          }`}
                        >
                          {portal}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 rounded-lg bg-[#F4F7FC] dark:bg-[#0F131C] px-3 py-2 text-[11px] leading-relaxed text-[#475569] dark:text-slate-400">
                    <span className="font-semibold text-[#12151C] dark:text-white">
                      {selectedPortalRole}:
                    </span>{' '}
                    {PORTAL_ROLE_HINTS[selectedPortalRole]}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@school.edu.pk or Gmail"
                      className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] pl-10 pr-4 py-2.5 text-sm focus:border-[#246BFD] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        clearFeedback();
                        setMode('forgot-password');
                      }}
                      className="text-xs font-semibold text-[#246BFD] hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] pl-10 pr-11 py-2.5 text-sm focus:border-[#246BFD] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#246BFD] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1A58DA] disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Signing In...' : 'Sign In'}
                  <ArrowRight className="h-4 w-4" />
                </button>

              </form>
            )}

            {/* 3. REGISTER SCHOOL ACCOUNT */}
            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#12151C] dark:text-white">
                    Create your school workspace
                  </h2>
                  <p className="mt-1 text-sm text-[#555B6E] dark:text-slate-400">
                    Sign up as a School Administrator and verify your email with a 6-digit verification code.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1">
                      Full Name *
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Principal / Owner Name"
                        className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] pl-9 pr-3 py-2.5 text-sm focus:border-[#246BFD] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1">
                      Phone / WhatsApp
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+92 300 0000000"
                        className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] pl-9 pr-3 py-2.5 text-sm focus:border-[#246BFD] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1">
                      School Name *
                    </label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder="Your School Name"
                        className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] pl-9 pr-3 py-2.5 text-sm focus:border-[#246BFD] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Lahore, Islamabad..."
                      className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] px-3.5 py-2.5 text-sm focus:border-[#246BFD] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1">
                    Subscription Plan
                  </label>
                  <select
                    value={selectedPlan}
                    onChange={(e) =>
                      setSelectedPlan(e.target.value as Exclude<SubscriptionPlanTier, 'Custom'>)
                    }
                    className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] px-3.5 py-2.5 text-sm focus:border-[#246BFD] focus:outline-none"
                  >
                    <option value="Basic">Basic</option>
                    <option value="Standard">Standard</option>
                    <option value="Premium">Premium</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1">
                    Official Email / Gmail *
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@yourschool.edu.pk"
                      className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] pl-10 pr-4 py-2.5 text-sm focus:border-[#246BFD] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1">
                    Password (min 8 characters) *
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] pl-10 pr-11 py-2.5 text-sm focus:border-[#246BFD] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#246BFD] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1A58DA] disabled:opacity-60 transition-colors"
                >
                  <Sparkles className="h-4 w-4" />
                  {submitting ? 'Creating Account & Sending Code...' : 'Sign Up & Send Verification Code'}
                </button>
              </form>
            )}

            {/* 4. VERIFY REGISTRATION EMAIL */}
            {mode === 'verify-otp' && (
              <form onSubmit={handleVerifyOtpSubmit} className="space-y-5">
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setMode('login');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#555B6E] dark:text-slate-400 hover:text-[#246BFD] mb-3"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Sign In
                  </button>
                  <h2 className="font-display text-2xl font-bold text-[#12151C] dark:text-white">
                    Verify your email
                  </h2>
                  <p className="mt-1 text-sm text-[#555B6E] dark:text-slate-400">
                    Enter the 6-digit security code sent to{' '}
                    <span className="font-semibold text-[#12151C] dark:text-white">{email}</span>.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1.5">
                    6-Digit Verification Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-[0.45em] focus:border-[#246BFD] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || otpCode.length !== 6}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#246BFD] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1A58DA] disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Verifying...' : 'Verify Code & Continue'}
                  <ArrowRight className="h-4 w-4" />
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-[#555B6E] dark:text-slate-400">Didn&apos;t receive the code?</span>
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || submitting}
                    onClick={() => handleResendOtp('register_verify')}
                    className="inline-flex items-center gap-1 font-semibold text-[#246BFD] hover:underline disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                  </button>
                </div>
              </form>
            )}

            {/* 5. FORGOT PASSWORD (SEND RESET CODE) */}
            {mode === 'forgot-password' && (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setMode('login');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#555B6E] dark:text-slate-400 hover:text-[#246BFD] mb-3"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Sign In
                  </button>
                  <h2 className="font-display text-2xl font-bold text-[#12151C] dark:text-white">
                    Forgot your password?
                  </h2>
                  <p className="mt-1 text-sm text-[#555B6E] dark:text-slate-400">
                    Enter your registered email address and we will send a 6-digit password reset
                    code.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1.5">
                    Account Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@school.edu.pk"
                      className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] pl-10 pr-4 py-2.5 text-sm focus:border-[#246BFD] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#246BFD] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1A58DA] disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Sending Reset Code...' : 'Send 6-Digit Reset Code'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {/* 6. RESET PASSWORD WITH 6-DIGIT CODE */}
            {mode === 'reset-password' && (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setMode('login');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#555B6E] dark:text-slate-400 hover:text-[#246BFD] mb-3"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Sign In
                  </button>
                  <h2 className="font-display text-2xl font-bold text-[#12151C] dark:text-white">
                    Reset Password
                  </h2>
                  <p className="mt-1 text-sm text-[#555B6E] dark:text-slate-400">
                    Enter the 6-digit code sent to{' '}
                    <span className="font-semibold text-[#12151C] dark:text-white">{email}</span>{' '}
                    and set a new password.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1">
                    6-Digit Reset Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] px-4 py-3 text-center font-mono text-xl font-bold tracking-[0.4em] focus:border-[#246BFD] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1">
                    New Password (min 8 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] px-4 py-2.5 text-sm focus:border-[#246BFD] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#555B6E] dark:text-slate-400 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full rounded-xl border border-[#DCE3EF] dark:border-slate-700 bg-[#F8FAFD] dark:bg-[#0F131C] px-4 py-2.5 text-sm focus:border-[#246BFD] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#246BFD] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1A58DA] disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Updating Password...' : 'Verify Code & Reset Password'}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-[#555B6E] dark:text-slate-400">Need a new code?</span>
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || submitting}
                    onClick={() => handleResendOtp('password_reset')}
                    className="inline-flex items-center gap-1 font-semibold text-[#246BFD] hover:underline disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Reset Code'}
                  </button>
                </div>
              </form>
            )}
          </div>

          <p className="mt-6 text-center text-xs text-[#64748B] dark:text-slate-400">
            Protected with encrypted password security, single-use 6-digit verification codes, and
            strict per-school data isolation.
          </p>
        </div>
      </div>
    </div>
  );
};
