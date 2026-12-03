import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  apiClient,
  ApiClientError,
  apiRequest,
  setActiveApiSchoolId,
  setAuthAccessToken,
  setOnUnauthorizedHandler,
} from '../services/apiClient';
import { SchoolAccessMode, SubscriptionPlanTier, UserRole } from '../types';

export interface BackendSetupStatus {
  supabaseConfigured: boolean;
  smtpConfigured: boolean;
  jwtSecretsConfigured: boolean;
  storageBucket: string;
  missingRequiredEnv: string[];
  missingOptionalEnv: string[];
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  designation: string;
  isEmailVerified: boolean;
  isActive: boolean;
  status: string;
}

export interface AuthMembership {
  id: string;
  userId: string;
  schoolId: string | null;
  roleId: string | null;
  roleName: string;
  designation: string;
  isPrimaryOwner?: boolean;
  ownerAccessLevel?: string;
  permissions: string[];
  assignedClasses: string[];
  linkedStudentIds: string[];
  status: 'Active' | 'Suspended' | 'Invited';
  isDefault: boolean;
}

export interface AuthSessionRecord {
  id: string;
  active_school_id: string | null;
  device_label: string;
  ip_address: string;
  is_revoked: boolean;
  last_active_at: string;
  expires_at: string;
  created_at: string;
  isCurrent: boolean;
}

export interface AuthSessionResponse {
  accessToken: string;
  sessionId: string;
  user: AuthUser;
  memberships: AuthMembership[];
  activeSchoolId: string | null;
  subscriptionAccessMode?: SchoolAccessMode;
}

export interface VerifyOtpResponse {
  verified: boolean;
  pendingActivation: boolean;
  email: string;
  schoolId: string | null;
  schoolName: string | null;
  subscriptionStatus: string;
  message: string;
  accessToken?: string;
  sessionId?: string;
  user?: AuthUser;
  memberships?: AuthMembership[];
  activeSchoolId?: string | null;
}

export type OtpPurpose = 'register_verify' | 'password_reset';

interface AuthContextValue {
  user: AuthUser | null;
  memberships: AuthMembership[];
  activeMembership: AuthMembership | null;
  activeSchoolId: string | null;
  subscriptionAccessMode: SchoolAccessMode;
  isSuperAdmin: boolean;
  isAuthenticated: boolean;
  isInitializing: boolean;
  preferredPortalRole: UserRole | null;
  setupStatus: BackendSetupStatus | null;
  refreshHealthStatus: () => Promise<void>;
  login: (
    email: string,
    password: string,
    schoolId?: string,
    portalRole?: UserRole
  ) => Promise<AuthSessionResponse>;
  sendOtp: (email: string, purpose: OtpPurpose) => Promise<{ dispatched: boolean; expiresMinutes: number }>;
  verifyOtp: (payload: {
    email: string;
    code: string;
    purpose: 'register_verify';
    schoolId?: string;
  }) => Promise<VerifyOtpResponse>;
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    schoolName?: string;
    city?: string;
    plan?: Exclude<SubscriptionPlanTier, 'Custom'>;
  }) => Promise<{ verificationEmailDispatched: boolean; otpDispatched?: boolean; expiresMinutes?: number }>;
  verifyEmail: (token: string) => Promise<{ verified: boolean; email: string }>;
  resendVerification: (email: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<{ dispatched: boolean; expiresMinutes?: number }>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  resetPasswordWithOtp: (email: string, otp: string, newPassword: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updateUserProfile: (payload: {
    fullName?: string;
    phone?: string;
    designation?: string;
  }) => Promise<AuthUser>;
  requestEmailChange: (
    newEmail: string,
    currentPassword: string
  ) => Promise<{ dispatched: boolean; pendingEmail: string; expiresMinutes: number }>;
  confirmEmailChange: (otp: string) => Promise<AuthUser>;
  switchSchool: (schoolId: string | null) => Promise<void>;
  logout: () => Promise<void>;
  logoutAllDevices: () => Promise<void>;
  fetchSessions: () => Promise<AuthSessionRecord[]>;
  revokeSession: (sessionId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [memberships, setMemberships] = useState<AuthMembership[]>([]);
  const [activeSchoolId, setActiveSchoolId] = useState<string | null>(null);
  const [subscriptionAccessMode, setSubscriptionAccessMode] = useState<SchoolAccessMode>('active');
  const [preferredPortalRole, setPreferredPortalRole] = useState<UserRole | null>(() => {
    try {
      const saved = sessionStorage.getItem('devnix_preferred_portal_role');
      return (saved as UserRole) || null;
    } catch {
      return null;
    }
  });
  const [isInitializing, setIsInitializing] = useState(true);
  const [setupStatus, setSetupStatus] = useState<BackendSetupStatus | null>(null);

  const clearSessionState = useCallback(() => {
    setAuthAccessToken(null);
    setActiveApiSchoolId(null);
    setUser(null);
    setMemberships([]);
    setActiveSchoolId(null);
    setSubscriptionAccessMode('active');
    setPreferredPortalRole(null);
    try {
      sessionStorage.removeItem('devnix_preferred_portal_role');
    } catch {
      // Ignore storage error
    }
  }, []);

  const applySessionPayload = useCallback((payload: AuthSessionResponse) => {
    setAuthAccessToken(payload.accessToken);
    setActiveApiSchoolId(payload.activeSchoolId);
    setUser(payload.user);
    setMemberships(payload.memberships || []);
    setActiveSchoolId(payload.activeSchoolId);
    setSubscriptionAccessMode(payload.subscriptionAccessMode || 'active');
  }, []);

  const refreshHealthStatus = useCallback(async () => {
    try {
      const health = await apiRequest<{ setup: BackendSetupStatus }>('/health', {
        skipAuthRefresh: true,
      });
      setSetupStatus(health.data.setup);
    } catch {
      // Backend unreachable or restarting
    }
  }, []);

  useEffect(() => {
    setOnUnauthorizedHandler(() => {
      clearSessionState();
    });
    return () => setOnUnauthorizedHandler(null);
  }, [clearSessionState]);

  // Boot sequence: inspect backend setup readiness & restore HttpOnly cookie session silently
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await refreshHealthStatus();
        const refreshed = await apiRequest<AuthSessionResponse>('/auth/refresh', {
          method: 'POST',
          skipAuthRefresh: true,
        });
        if (active && refreshed.data?.accessToken) {
          applySessionPayload(refreshed.data);
        }
      } catch {
        // No active refresh cookie — user starts unauthenticated
      } finally {
        if (active) setIsInitializing(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshHealthStatus, applySessionPayload]);

  const isSuperAdmin = useMemo(
    () =>
      memberships.some(
        (m) =>
          m.schoolId === null &&
          (m.roleName === 'Super Admin' || m.roleName === 'Platform Admin')
      ),
    [memberships]
  );

  const activeMembership = useMemo(() => {
    if (activeSchoolId) {
      const match = memberships.find((m) => m.schoolId === activeSchoolId);
      if (match) return match;
    }
    return (
      memberships.find((m) => m.isDefault) ||
      memberships.find((m) => m.schoolId === null) ||
      memberships[0] ||
      null
    );
  }, [memberships, activeSchoolId]);

  const login = useCallback(
    async (
      email: string,
      password: string,
      schoolId?: string,
      portalRole?: UserRole
    ): Promise<AuthSessionResponse> => {
      const res = await apiRequest<AuthSessionResponse>('/auth/login', {
        method: 'POST',
        body: {
          email,
          password,
          ...(schoolId ? { schoolId } : {}),
          ...(portalRole ? { portalRole } : {}),
        },
        skipAuthRefresh: true,
      });
      if (portalRole) {
        setPreferredPortalRole(portalRole);
        try {
          sessionStorage.setItem('devnix_preferred_portal_role', portalRole);
        } catch {
          // Ignore storage error
        }
      } else {
        setPreferredPortalRole(null);
      }
      applySessionPayload(res.data);
      return res.data;
    },
    [applySessionPayload]
  );

  const sendOtp = useCallback(async (email: string, purpose: OtpPurpose) => {
    const res = await apiRequest<{ dispatched: boolean; expiresMinutes: number }>('/auth/send-otp', {
      method: 'POST',
      body: { email, purpose },
      skipAuthRefresh: true,
    });
    return res.data;
  }, []);

  const verifyOtp = useCallback(
    async (payload: {
      email: string;
      code: string;
      purpose: 'register_verify';
      schoolId?: string;
    }): Promise<VerifyOtpResponse> => {
      const res = await apiRequest<VerifyOtpResponse>('/auth/verify-otp', {
        method: 'POST',
        body: payload,
        skipAuthRefresh: true,
      });
      if (res.data?.accessToken && res.data.user) {
        applySessionPayload({
          accessToken: res.data.accessToken,
          sessionId: res.data.sessionId || '',
          user: res.data.user,
          memberships: res.data.memberships || [],
          activeSchoolId: res.data.activeSchoolId ?? null,
        });
      }
      return res.data;
    },
    [applySessionPayload]
  );

  const register = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      password: string;
      phone?: string;
      schoolName?: string;
      city?: string;
      plan?: Exclude<SubscriptionPlanTier, 'Custom'>;
    }) => {
      const res = await apiRequest<{
        verificationEmailDispatched: boolean;
        otpDispatched?: boolean;
        expiresMinutes?: number;
      }>('/auth/register', {
        method: 'POST',
        body: payload,
        skipAuthRefresh: true,
      });
      return res.data;
    },
    []
  );

  const verifyEmail = useCallback(async (token: string) => {
    const res = await apiRequest<{ verified: boolean; email: string }>('/auth/verify-email', {
      method: 'POST',
      body: { token },
      skipAuthRefresh: true,
    });
    return res.data;
  }, []);

  const resendVerification = useCallback(async (email: string) => {
    await apiRequest('/auth/resend-verification', {
      method: 'POST',
      body: { email },
      skipAuthRefresh: true,
    });
  }, []);

  const forgotPassword = useCallback(async (email: string) => {
    const res = await apiRequest<{ dispatched: boolean; expiresMinutes?: number }>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
      skipAuthRefresh: true,
    });
    return res.data;
  }, []);

  const resetPassword = useCallback(async (token: string, newPassword: string) => {
    await apiRequest('/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword },
      skipAuthRefresh: true,
    });
  }, []);

  const resetPasswordWithOtp = useCallback(async (email: string, otp: string, newPassword: string) => {
    await apiRequest('/auth/reset-password', {
      method: 'POST',
      body: { email, otp, newPassword },
      skipAuthRefresh: true,
    });
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await apiClient.post('/auth/change-password', { currentPassword, newPassword });
  }, []);

  const updateUserProfile = useCallback(
    async (payload: { fullName?: string; phone?: string; designation?: string }): Promise<AuthUser> => {
      const res = await apiClient.patch<{
        id: string;
        fullName?: string;
        full_name?: string;
        email: string;
        phone?: string;
        designation?: string;
        isEmailVerified?: boolean;
        isActive?: boolean;
        status?: string;
      }>('/users/profile', payload);
      const d = res.data;
      const updatedUser: AuthUser = {
        id: d.id || user?.id || '',
        fullName: d.fullName || d.full_name || payload.fullName || user?.fullName || '',
        email: d.email || user?.email || '',
        phone: d.phone ?? payload.phone ?? user?.phone ?? '',
        designation: d.designation ?? payload.designation ?? user?.designation ?? '',
        isEmailVerified: d.isEmailVerified ?? user?.isEmailVerified ?? true,
        isActive: d.isActive ?? user?.isActive ?? true,
        status: d.status ?? user?.status ?? 'active',
      };
      setUser(updatedUser);
      if (payload.designation !== undefined) {
        setMemberships((prev) =>
          prev.map((m) =>
            m.schoolId === activeSchoolId ? { ...m, designation: updatedUser.designation } : m
          )
        );
      }
      return updatedUser;
    },
    [user, activeSchoolId]
  );

  const requestEmailChange = useCallback(async (newEmail: string, currentPassword: string) => {
    const res = await apiClient.post<{
      dispatched: boolean;
      pendingEmail: string;
      expiresMinutes: number;
    }>('/users/profile/email-change/request', { newEmail, currentPassword });
    return res.data;
  }, []);

  const confirmEmailChange = useCallback(
    async (otp: string): Promise<AuthUser> => {
      const res = await apiClient.post<{ email: string; fullName?: string }>('/users/profile/email-change/confirm', {
        otp,
      });
      const updatedUser: AuthUser = {
        ...(user || {
          id: '',
          fullName: '',
          email: '',
          phone: '',
          designation: '',
          isEmailVerified: true,
          isActive: true,
          status: 'active',
        }),
        email: res.data.email || user?.email || '',
        isEmailVerified: true,
      };
      setUser(updatedUser);
      return updatedUser;
    },
    [user]
  );

  const switchSchool = useCallback(async (schoolId: string | null) => {
    const res = await apiClient.post<{
      activeSchoolId: string | null;
      accessToken: string;
      subscriptionAccessMode?: SchoolAccessMode;
    }>('/memberships/switch', { schoolId });
    setAuthAccessToken(res.data.accessToken);
    setActiveApiSchoolId(res.data.activeSchoolId);
    setActiveSchoolId(res.data.activeSchoolId);
    setSubscriptionAccessMode(res.data.subscriptionAccessMode || 'active');
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', skipAuthRefresh: true });
    } catch {
      // Clear local state regardless of network failure
    } finally {
      clearSessionState();
    }
  }, [clearSessionState]);

  const logoutAllDevices = useCallback(async () => {
    try {
      await apiClient.post('/auth/logout-all');
    } finally {
      clearSessionState();
    }
  }, [clearSessionState]);

  const fetchSessions = useCallback(async () => {
    const res = await apiClient.get<AuthSessionRecord[]>('/auth/sessions');
    return res.data || [];
  }, []);

  const revokeSession = useCallback(async (sessionId: string) => {
    await apiClient.delete(`/auth/sessions/${sessionId}`);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      memberships,
      activeMembership,
      activeSchoolId,
      subscriptionAccessMode,
      isSuperAdmin,
      isAuthenticated: Boolean(user),
      isInitializing,
      preferredPortalRole,
      setupStatus,
      refreshHealthStatus,
      login,
      sendOtp,
      verifyOtp,
      register,
      verifyEmail,
      resendVerification,
      forgotPassword,
      resetPassword,
      resetPasswordWithOtp,
      changePassword,
      updateUserProfile,
      requestEmailChange,
      confirmEmailChange,
      switchSchool,
      logout,
      logoutAllDevices,
      fetchSessions,
      revokeSession,
    }),
    [
      user,
      memberships,
      activeMembership,
      activeSchoolId,
      subscriptionAccessMode,
      isSuperAdmin,
      isInitializing,
      preferredPortalRole,
      setupStatus,
      refreshHealthStatus,
      login,
      sendOtp,
      verifyOtp,
      register,
      verifyEmail,
      resendVerification,
      forgotPassword,
      resetPassword,
      resetPasswordWithOtp,
      changePassword,
      updateUserProfile,
      requestEmailChange,
      confirmEmailChange,
      switchSchool,
      logout,
      logoutAllDevices,
      fetchSessions,
      revokeSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export { ApiClientError };
