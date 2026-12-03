import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.ts';
import { getSupabaseClient } from '../../config/supabase.ts';
import { authenticate, requirePlatformAdmin } from '../../middleware/auth.ts';
import { authRateLimiter, validateBody } from '../../middleware/security.ts';
import { recordAuditLog } from '../../services/audit.service.ts';
import { emailService } from '../../services/email.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { generateNumericOtp, hashToken, verifyPassword } from '../../utils/crypto.ts';
import { AppError, parsePagination, sanitizePostgrestError, sendPaginated, sendSuccess } from '../../utils/errors.ts';

const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().max(40).optional(),
  designation: z.string().max(120).optional(),
  loginAlertEnabled: z.boolean().optional(),
});

const requestEmailChangeSchema = z.object({
  newEmail: z.string().email().max(180),
  currentPassword: z.string().min(1).max(128),
});

const confirmEmailChangeSchema = z.object({
  newEmail: z.string().email().max(180),
  otpCode: z.string().regex(/^\d{6}$/, 'Verification code must be 6 digits.'),
});

export const usersRouter = Router();

usersRouter.use(authenticate);

usersRouter.get('/profile', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('users')
      .select('id, full_name, email, phone, designation, is_email_verified, is_active, status, login_alert_enabled, last_login_at, created_at')
      .eq('id', req.user!.id)
      .single();

    if (error || !data) throw sanitizePostgrestError(error);
    sendSuccess(res, {
      ...data,
      fullName: data.full_name,
      isEmailVerified: Boolean(data.is_email_verified),
      isActive: Boolean(data.is_active),
      loginAlertEnabled: Boolean(data.login_alert_enabled),
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/profile', validateBody(updateProfileSchema), async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data: current } = await supabase
      .from('users')
      .select('id, full_name, email, phone, designation, login_alert_enabled')
      .eq('id', req.user!.id)
      .single();

    const updates: Record<string, unknown> = {};
    if (req.body.fullName !== undefined && req.body.fullName.trim()) {
      updates.full_name = req.body.fullName.trim();
    }
    if (req.body.phone !== undefined) {
      updates.phone = req.body.phone.trim();
    }
    if (req.body.designation !== undefined) {
      updates.designation = req.body.designation.trim();
    }
    if (req.body.loginAlertEnabled !== undefined) {
      updates.login_alert_enabled = req.body.loginAlertEnabled;
    }

    if (Object.keys(updates).length === 0) {
      throw new AppError(400, 'NO_CHANGES', 'No profile fields provided to update.');
    }

    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', req.user!.id)
      .select('id, full_name, email, phone, designation, is_email_verified, is_active, status, login_alert_enabled')
      .single();

    if (error || !data) throw sanitizePostgrestError(error);

    // Sync primary school owner's display name/phone onto schools row so Super Admin & school branding stay accurate
    if (req.activeSchoolId && req.activeMembership?.isPrimaryOwner) {
      const schoolSync: Record<string, unknown> = {};
      if (updates.full_name) schoolSync.admin_name = updates.full_name;
      if (updates.phone !== undefined) schoolSync.owner_phone = updates.phone;
      if (Object.keys(schoolSync).length > 0) {
        await supabase.from('schools').update(schoolSync).eq('id', req.activeSchoolId);
      }
    }

    await recordAuditLog({
      schoolId: req.activeSchoolId ?? null,
      actorUserId: req.user!.id,
      actorName: String(data.full_name || req.user!.fullName),
      actorRole: req.activeMembership?.roleName || (req.isSuperAdmin ? 'Super Admin' : 'User'),
      module: 'Account',
      action: 'Updated account profile settings',
      targetEntity: 'user',
      targetId: req.user!.id,
      oldValue: current ? { fullName: current.full_name, phone: current.phone, designation: current.designation } : null,
      newValue: { fullName: data.full_name, phone: data.phone, designation: data.designation },
      req,
    });

    sendSuccess(
      res,
      {
        ...data,
        fullName: data.full_name,
        isEmailVerified: Boolean(data.is_email_verified),
        isActive: Boolean(data.is_active),
        loginAlertEnabled: Boolean(data.login_alert_enabled),
      },
      'Profile updated successfully.'
    );
  } catch (err) {
    next(err);
  }
});

usersRouter.post(
  '/profile/email-change/request',
  authRateLimiter,
  validateBody(requestEmailChangeSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const newEmail = req.body.newEmail.trim().toLowerCase();

      const { data: userRow, error: userErr } = await supabase
        .from('users')
        .select('id, email, full_name, password_hash')
        .eq('id', req.user!.id)
        .single();

      if (userErr || !userRow) throw sanitizePostgrestError(userErr);

      const passwordValid = await verifyPassword(userRow.password_hash, req.body.currentPassword);
      if (!passwordValid) {
        throw new AppError(400, 'INVALID_PASSWORD', 'Current password is incorrect.');
      }

      if (newEmail === String(userRow.email).toLowerCase()) {
        throw new AppError(400, 'EMAIL_UNCHANGED', 'New email matches your current email address.');
      }

      const { data: existingEmail } = await supabase
        .from('users')
        .select('id')
        .ilike('email', newEmail)
        .maybeSingle();

      if (existingEmail && existingEmail.id !== userRow.id) {
        throw new AppError(409, 'EMAIL_EXISTS', 'That email address is already registered to another account.');
      }

      const otpCode = generateNumericOtp(6);
      const tokenHash = hashToken(`email_change:${userRow.id}:${newEmail}:${otpCode}`);
      const expiresMinutes = env.OTP_EXPIRES_MINUTES;
      const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000).toISOString();

      const upd = await supabase
        .from('users')
        .update({
          pending_email: newEmail,
          pending_email_token_hash: tokenHash,
          pending_email_expires_at: expiresAt,
        })
        .eq('id', userRow.id);

      if (upd.error) throw sanitizePostgrestError(upd.error);

      await emailService.sendEmailChangeVerification({
        to: newEmail,
        fullName: userRow.full_name,
        newEmail,
        otpCode,
        expiresMinutes,
      });

      sendSuccess(
        res,
        { pendingEmail: newEmail, expiresMinutes },
        `A 6-digit verification code was sent to ${newEmail}.`
      );
    } catch (err) {
      next(err);
    }
  }
);

usersRouter.post(
  '/profile/email-change/confirm',
  authRateLimiter,
  validateBody(confirmEmailChangeSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      const newEmail = req.body.newEmail.trim().toLowerCase();

      const { data: userRow, error: fetchErr } = await supabase
        .from('users')
        .select('id, email, full_name, pending_email, pending_email_token_hash, pending_email_expires_at')
        .eq('id', req.user!.id)
        .single();

      if (fetchErr || !userRow) throw sanitizePostgrestError(fetchErr);
      if (!userRow.pending_email || String(userRow.pending_email).toLowerCase() !== newEmail) {
        throw new AppError(400, 'EMAIL_CHANGE_NOT_FOUND', 'No pending email change matches this address.');
      }
      if (!userRow.pending_email_expires_at || new Date(userRow.pending_email_expires_at).getTime() <= Date.now()) {
        throw new AppError(400, 'OTP_EXPIRED', 'Email verification code has expired. Please request a new one.');
      }

      const expectedHash = hashToken(`email_change:${userRow.id}:${newEmail}:${req.body.otpCode.trim()}`);
      if (expectedHash !== userRow.pending_email_token_hash) {
        throw new AppError(400, 'OTP_INVALID', 'Invalid 6-digit verification code.');
      }

      const oldEmail = String(userRow.email);
      const { data: updated, error: updErr } = await supabase
        .from('users')
        .update({
          email: newEmail,
          is_email_verified: true,
          pending_email: null,
          pending_email_token_hash: null,
          pending_email_expires_at: null,
        })
        .eq('id', userRow.id)
        .select('id, full_name, email, phone, designation, is_email_verified, is_active, status')
        .single();

      if (updErr || !updated) throw sanitizePostgrestError(updErr);

      if (req.activeSchoolId && req.activeMembership?.isPrimaryOwner) {
        await supabase
          .from('schools')
          .update({ owner_email: newEmail })
          .eq('id', req.activeSchoolId);
      }

      await recordAuditLog({
        schoolId: req.activeSchoolId ?? null,
        actorUserId: req.user!.id,
        actorName: String(updated.full_name),
        actorRole: req.activeMembership?.roleName || (req.isSuperAdmin ? 'Super Admin' : 'User'),
        module: 'Account',
        action: `Changed account email from ${oldEmail} to ${newEmail}`,
        targetEntity: 'user',
        targetId: userRow.id,
        oldValue: { email: oldEmail },
        newValue: { email: newEmail },
        req,
      });

      sendSuccess(
        res,
        {
          ...updated,
          fullName: updated.full_name,
        },
        'Account email address updated successfully.'
      );
    } catch (err) {
      next(err);
    }
  }
);

usersRouter.get('/', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    const pg = parsePagination(req, ['created_at', 'full_name', 'email']);
    const supabase = getSupabaseClient();

    let query = supabase
      .from('users')
      .select(
        'id, full_name, email, phone, designation, is_email_verified, is_active, status, last_login_at, created_at',
        { count: 'exact' }
      )
      .order(pg.sortBy, { ascending: pg.sortOrder === 'asc' })
      .range(pg.offset, pg.offset + pg.limit - 1);

    if (pg.search) {
      query = query.or(`full_name.ilike.%${pg.search}%,email.ilike.%${pg.search}%`);
    }

    const { data, count, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendPaginated(res, data || [], count || 0, pg);
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/:userId/activate', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('users')
      .update({ is_active: true, status: 'Active' })
      .eq('id', req.params.userId)
      .select('id, full_name, email, is_active, status')
      .maybeSingle();

    if (error) throw sanitizePostgrestError(error);
    if (!data) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

    await recordAuditLog({
      actorUserId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'Super Admin',
      module: 'Users',
      action: `Activated account ${data.email}`,
      targetEntity: 'user',
      targetId: data.id,
      req,
    });

    sendSuccess(res, data, 'User account activated.');
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/:userId/deactivate', requirePlatformAdmin, async (req: AuthRequest, res, next) => {
  try {
    if (req.params.userId === req.user!.id) {
      throw new AppError(400, 'SELF_DEACTIVATION_BLOCKED', 'You cannot deactivate your own active account.');
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('users')
      .update({ is_active: false, status: 'Suspended' })
      .eq('id', req.params.userId)
      .select('id, full_name, email, is_active, status')
      .maybeSingle();

    if (error) throw sanitizePostgrestError(error);
    if (!data) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

    await supabase.from('user_sessions').update({ is_revoked: true }).eq('user_id', data.id);
    await supabase
      .from('refresh_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('user_id', data.id)
      .is('revoked_at', null);

    await recordAuditLog({
      actorUserId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'Super Admin',
      module: 'Users',
      action: `Deactivated account ${data.email}`,
      targetEntity: 'user',
      targetId: data.id,
      req,
    });

    sendSuccess(res, data, 'User account deactivated and active sessions revoked.');
  } catch (err) {
    next(err);
  }
});
