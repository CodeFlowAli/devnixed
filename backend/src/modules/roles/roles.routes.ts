import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseClient } from '../../config/supabase.ts';
import { authenticate, requirePermission, requireTenantContext } from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/security.ts';
import { recordAuditLog } from '../../services/audit.service.ts';
import { AuthRequest } from '../../types/express.ts';
import { AppError, sanitizePostgrestError, sendSuccess } from '../../utils/errors.ts';

const createRoleSchema = z.object({
  name: z.string().min(2).max(60),
  description: z.string().max(240).optional().default(''),
  scope: z.enum(['platform', 'school']).optional().default('school'),
  permissionCodes: z.array(z.string()).default([]),
});

const updateRolePermissionsSchema = z.object({
  permissionCodes: z.array(z.string()),
});

export const rolesRouter = Router();
export const permissionsRouter = Router();

rolesRouter.use(authenticate);
permissionsRouter.use(authenticate);

permissionsRouter.get('/', async (_req, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('permissions')
      .select('*')
      .order('module', { ascending: true });
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

rolesRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('roles')
      .select('*, role_permissions (permission_id, permissions (code, module, action))')
      .order('is_system', { ascending: false })
      .order('name', { ascending: true });

    if (!req.isSuperAdmin) {
      if (req.activeSchoolId) {
        query = query.or(`school_id.is.null,school_id.eq.${req.activeSchoolId}`);
      } else {
        query = query.is('school_id', null);
      }
    }

    const { data, error } = await query;
    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});

rolesRouter.post(
  '/',
  requireTenantContext,
  requirePermission('staff-access', 'roles:manage'),
  validateBody(createRoleSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const b = req.body;
      if (b.scope === 'platform' && !req.isSuperAdmin) {
        throw new AppError(403, 'FORBIDDEN', 'Only Super Admin can create platform-scoped roles.');
      }

      const supabase = getSupabaseClient();
      const slug = b.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      const targetSchoolId = b.scope === 'platform' ? null : req.activeSchoolId!;

      const { data: role, error } = await supabase
        .from('roles')
        .insert({
          school_id: targetSchoolId,
          name: b.name.trim(),
          slug,
          scope: b.scope,
          is_system: false,
          description: b.description,
        })
        .select('*')
        .single();

      if (error || !role) throw sanitizePostgrestError(error);

      if (b.permissionCodes.length > 0) {
        const { data: perms } = await supabase
          .from('permissions')
          .select('id, code')
          .in('code', b.permissionCodes);

        if (perms && perms.length > 0) {
          await supabase.from('role_permissions').insert(
            perms.map((p) => ({ role_id: role.id, permission_id: p.id }))
          );
        }
      }

      await supabase.from('role_permission_history').insert({
        role_id: role.id,
        school_id: targetSchoolId,
        actor_user_id: req.user!.id,
        change_type: 'ROLE_CREATED',
        permissions_snapshot: b.permissionCodes,
      });

      await recordAuditLog({
        schoolId: targetSchoolId,
        actorUserId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: req.activeMembership?.roleName || 'Admin',
        module: 'RBAC',
        action: `Created custom role ${role.name}`,
        targetEntity: 'role',
        targetId: role.id,
        req,
      });

      sendSuccess(res, { ...role, permissions: b.permissionCodes }, 'Custom role created.', 201);
    } catch (err) {
      next(err);
    }
  }
);

rolesRouter.put(
  '/:roleId/permissions',
  requireTenantContext,
  requirePermission('staff-access', 'roles:manage'),
  validateBody(updateRolePermissionsSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const supabase = getSupabaseClient();
      let roleQuery = supabase.from('roles').select('*').eq('id', req.params.roleId);
      if (!req.isSuperAdmin) {
        roleQuery = roleQuery.eq('school_id', req.activeSchoolId!);
      }
      const { data: role, error: findErr } = await roleQuery.maybeSingle();
      if (findErr) throw sanitizePostgrestError(findErr);
      if (!role) throw new AppError(404, 'ROLE_NOT_FOUND', 'Role not found in your scope.');

      await supabase.from('role_permissions').delete().eq('role_id', role.id);

      if (req.body.permissionCodes.length > 0) {
        const { data: perms } = await supabase
          .from('permissions')
          .select('id')
          .in('code', req.body.permissionCodes);

        if (perms && perms.length > 0) {
          await supabase.from('role_permissions').insert(
            perms.map((p) => ({ role_id: role.id, permission_id: p.id }))
          );
        }
      }

      await supabase.from('role_permission_history').insert({
        role_id: role.id,
        school_id: role.school_id,
        actor_user_id: req.user!.id,
        change_type: 'PERMISSIONS_UPDATED',
        permissions_snapshot: req.body.permissionCodes,
      });

      sendSuccess(
        res,
        { roleId: role.id, permissions: req.body.permissionCodes },
        'Role permissions updated.'
      );
    } catch (err) {
      next(err);
    }
  }
);

rolesRouter.get('/history', requireTenantContext, async (req: AuthRequest, res, next) => {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('role_permission_history')
      .select('*')
      .eq('school_id', req.activeSchoolId!)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw sanitizePostgrestError(error);
    sendSuccess(res, data || []);
  } catch (err) {
    next(err);
  }
});
