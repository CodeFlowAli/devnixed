import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import { authenticate, requirePlatformAdmin } from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { recordAuditLog } from '../../services/audit.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { AppError, parsePagination, sanitizePostgrestError, sendPaginated, sendSuccess } from '../../utils/errors.ts';

const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().max(40).optional(),
  designation: z.string().max(120).optional(),
  loginAlertEnabled: z.boolean().optional(),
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
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/profile', validateBody(updateProfileSchema), async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const updates: Record<string, unknown> = {};
    if (req.body.fullName !== undefined) updates.full_name = req.body.fullName;
    if (req.body.phone !== undefined) updates.phone = req.body.phone;
    if (req.body.designation !== undefined) updates.designation = req.body.designation;
    if (req.body.loginAlertEnabled !== undefined) {
      updates.login_alert_enabled = req.body.loginAlertEnabled;
    }

    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', req.user!.id)
      .select('id, full_name, email, phone, designation, is_email_verified, is_active, status, login_alert_enabled')
      .single();

    if (error || !data) throw sanitizePostgrestError(error);
    sendSuccess(res, data, 'Profile updated successfully.');
  } catch (err) {
    next(err);
  }
});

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

    // Immediately revoke all sessions of deactivated user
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
