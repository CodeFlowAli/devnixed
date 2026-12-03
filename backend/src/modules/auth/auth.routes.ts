import { Response, Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.ts';
import { getSupabaseClient } from '../../config/supabase.ts';
import { authenticate } from '../../middleware/auth.ts';
import {
  authRateLimiter,
  passwordResetRateLimiter,
  validateBody,
  verifyCookieCsrf,
} from '../../middleware/security.ts';
import { AuthRequest } from '../../types/express.ts';
import { AppError, sanitizePostgrestError, sendSuccess } from '../../utils/errors.ts';
import { authService } from './auth.service.ts';

export const REFRESH_COOKIE_NAME = 'devnixedu_rt';

function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  const isHttps =
    env.NODE_ENV === 'production' ||
    env.FRONTEND_URL.startsWith('https://') ||
    env.BACKEND_URL.startsWith('https://');

  if (isHttps) {
    // Emit Partitioned attribute explicitly for iframe compatibility on HTTPS
    const maxAgeSec = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000));
    res.append(
      'Set-Cookie',
      `${REFRESH_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/api/v1/auth; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSec}`
    );
  } else {
    res.cookie(REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/api/v1/auth',
      expires: expiresAt,
    });
  }
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    path: '/api/v1/auth',
  });
}

const passwordPolicy = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128);

const registerSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email().max(180),
  password: passwordPolicy,
  phone: z.string().max(40).optional(),
  schoolName: z.string().min(2).max(160).optional(),
  city: z.string().max(80).optional(),
  plan: z.enum(['Basic', 'Standard', 'Premium']).default('Basic'),
});

const PORTAL_ROLE_VALUES = [
  'School Admin',
  'Teacher',
  'Accountant',
  'Receptionist',
  'Parent',
  'Student',
  'Staff',
] as const;

const loginSchema = z.object({
  email: z.string().email().max(180),
  password: z.string().min(1).max(128),
  schoolId: z.string().uuid().optional(),
  portalRole: z.enum(PORTAL_ROLE_VALUES).optional(),
});

const tokenOnlySchema = z.object({
  token: z.string().min(16).max(256),
});

const emailOnlySchema = z.object({
  email: z.string().email().max(180),
});

const sendOtpSchema = z.object({
  email: z.string().email().max(180),
  purpose: z.enum(['register_verify', 'password_reset']),
});

const verifyOtpSchema = z.object({
  email: z.string().email().max(180),
  code: z.string().regex(/^\d{6}$/, 'Verification code must be 6 digits.'),
  purpose: z.literal('register_verify'),
  schoolId: z.string().uuid().optional(),
});

const resetPasswordSchema = z
  .object({
    email: z.string().email().max(180).optional(),
    otp: z
      .string()
      .regex(/^\d{6}$/, 'Verification code must be 6 digits.')
      .optional(),
    token: z.string().min(16).max(256).optional(),
    newPassword: passwordPolicy,
  })
  .refine((data) => Boolean((data.email && data.otp) || data.token), {
    message: 'Provide either email + 6-digit verification code or a reset token.',
  });

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordPolicy,
});

export const authRouter = Router();

authRouter.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  async (req, res, next) => {
    try {
      const result = await authService.register(req.body, req);
      sendSuccess(
        res,
        result,
        'Account created! Enter the 6-digit verification code sent to your email address.',
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/send-otp',
  authRateLimiter,
  validateBody(sendOtpSchema),
  async (req, res, next) => {
    try {
      const result = await authService.sendOtp(req.body.email, req.body.purpose, req);
      sendSuccess(
        res,
        result,
        'If an active account matches this email, a 6-digit verification code has been sent.'
      );
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/resend-otp',
  authRateLimiter,
  validateBody(sendOtpSchema),
  async (req, res, next) => {
    try {
      const result = await authService.sendOtp(req.body.email, req.body.purpose, req);
      sendSuccess(
        res,
        result,
        'If an active account matches this email, a fresh 6-digit verification code has been sent.'
      );
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/verify-otp',
  authRateLimiter,
  validateBody(verifyOtpSchema),
  async (req, res, next) => {
    try {
      const result = await authService.verifyOtp(req.body, req);
      sendSuccess(
        res,
        result,
        result.message ||
          'Email verified! Please sign in once the Super Admin activates your school subscription.'
      );
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/verify-email',
  authRateLimiter,
  validateBody(tokenOnlySchema),
  async (req, res, next) => {
    try {
      const result = await authService.verifyEmail(req.body.token, req);
      sendSuccess(res, result, 'Email address verified successfully.');
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/resend-verification',
  authRateLimiter,
  validateBody(emailOnlySchema),
  async (req, res, next) => {
    try {
      const result = await authService.resendVerification(req.body.email, req);
      sendSuccess(
        res,
        result,
        'If an unverified account matches this email, a new 6-digit verification code has been sent.'
      );
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post('/login', authRateLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const result = await authService.login(req.body, req);
    setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    sendSuccess(
      res,
      {
        accessToken: result.accessToken,
        sessionId: result.sessionId,
        user: result.user,
        memberships: result.memberships,
        activeSchoolId: result.activeSchoolId,
        subscriptionAccessMode: result.subscriptionAccessMode || 'active',
      },
      'Signed in successfully.'
    );
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', verifyCookieCsrf, async (req, res, next) => {
  try {
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const issued = await authService.refresh(rawCookie || '', req);
    setRefreshCookie(res, issued.refreshToken, issued.refreshExpiresAt);
    sendSuccess(
      res,
      {
        accessToken: issued.accessToken,
        sessionId: issued.sessionId,
        user: issued.user,
        memberships: issued.memberships,
        activeSchoolId: issued.activeSchoolId,
        subscriptionAccessMode: issued.subscriptionAccessMode || 'active',
      },
      'Access token refreshed.'
    );
  } catch (err) {
    clearRefreshCookie(res);
    next(err);
  }
});

authRouter.post('/logout', verifyCookieCsrf, async (req: AuthRequest, res, next) => {
  try {
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await authService.logout({
      sessionId: req.user?.sessionId,
      rawRefreshToken: rawCookie,
      userId: req.user?.id,
      actorName: req.user?.fullName,
      req,
    });
    clearRefreshCookie(res);
    sendSuccess(res, { loggedOut: true }, 'Signed out successfully.');
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout-all', authenticate, async (req: AuthRequest, res, next) => {
  try {
    await authService.logoutAllDevices(req.user!.id, req.user!.fullName, req);
    clearRefreshCookie(res);
    sendSuccess(res, { loggedOutAll: true }, 'Signed out from all active devices.');
  } catch (err) {
    next(err);
  }
});

authRouter.post(
  '/forgot-password',
  passwordResetRateLimiter,
  validateBody(emailOnlySchema),
  async (req, res, next) => {
    try {
      const result = await authService.forgotPassword(req.body.email, req);
      sendSuccess(
        res,
        result,
        'If an account exists for that email, a 6-digit password reset code has been sent.'
      );
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/reset-password',
  passwordResetRateLimiter,
  validateBody(resetPasswordSchema),
  async (req, res, next) => {
    try {
      const result = await authService.resetPassword(req.body, req);
      clearRefreshCookie(res);
      sendSuccess(res, result, 'Password has been reset. Please sign in with your new password.');
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/change-password',
  authenticate,
  validateBody(changePasswordSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const result = await authService.changePassword(
        req.user!.id,
        req.user!.sessionId,
        req.body.currentPassword,
        req.body.newPassword,
        req
      );
      sendSuccess(res, result, 'Password updated successfully.');
    } catch (err) {
      next(err);
    }
  }
);

authRouter.get('/me', authenticate, async (req: AuthRequest, res) => {
  sendSuccess(res, {
    user: req.user,
    memberships: req.memberships || [],
    activeMembership: req.activeMembership || null,
    activeSchoolId: req.activeSchoolId || null,
    isSuperAdmin: Boolean(req.isSuperAdmin),
    subscriptionAccessMode: req.subscriptionAccessMode || 'active',
  });
});

authRouter.get('/sessions', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('user_sessions')
      .select('id, active_school_id, device_label, ip_address, is_revoked, last_active_at, expires_at, created_at')
      .eq('user_id', req.user!.id)
      .order('last_active_at', { ascending: false })
      .limit(25);

    if (error) throw sanitizePostgrestError(error);
    sendSuccess(
      res,
      (data || []).map((s) => ({
        ...s,
        isCurrent: s.id === req.user!.sessionId,
      }))
    );
  } catch (err) {
    next(err);
  }
});

authRouter.delete('/sessions/:sessionId', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data: session, error: findErr } = await supabase
      .from('user_sessions')
      .select('id')
      .eq('id', req.params.sessionId)
      .eq('user_id', req.user!.id)
      .maybeSingle();

    if (findErr) throw sanitizePostgrestError(findErr);
    if (!session) throw new AppError(404, 'SESSION_NOT_FOUND', 'Session not found.');

    await supabase
      .from('user_sessions')
      .update({ is_revoked: true })
      .eq('id', session.id);
    await supabase
      .from('refresh_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('session_id', session.id);

    sendSuccess(res, { revoked: true, sessionId: session.id }, 'Session revoked.');
  } catch (err) {
    next(err);
  }
});

authRouter.get('/login-history', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('login_history')
      .select('id, user_id, email, full_name, role_name, ip_address, user_agent, status, failure_reason, created_at')
      .order('created_at', { ascending: false })
      .limit(100);

    if (!req.isSuperAdmin) {
      query = query.eq('user_id', req.user!.id);
    }

    const { data, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

const dismissedNotificationsSchema = z.object({
  ids: z.array(z.string().max(160)).max(500).optional(),
  dismissedIds: z.array(z.string().max(160)).max(500).optional(),
});

authRouter.get('/notifications/dismissed', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const ids = await authService.getDismissedNotifications(req.user!.id);
    sendSuccess(res, { ids, dismissedIds: ids });
  } catch (err) {
    next(err);
  }
});

authRouter.put(
  '/notifications/dismissed',
  authenticate,
  validateBody(dismissedNotificationsSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const payloadIds = req.body.ids ?? req.body.dismissedIds ?? [];
      const ids = await authService.setDismissedNotifications(req.user!.id, payloadIds);
      sendSuccess(res, { ids, dismissedIds: ids }, 'Notification preferences saved.');
    } catch (err) {
      next(err);
    }
  }
);
