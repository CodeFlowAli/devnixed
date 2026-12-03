import { NextFunction, Response } from 'express';
import { env } from '../config/env.ts';
import { getSupabaseClient } from '../config/supabase.ts';
import { ActiveMembership, AuthRequest } from '../types/express.ts';
import { verifyAccessToken } from '../utils/crypto.ts';
import { AppError, sanitizePostgrestError } from '../utils/errors.ts';
import {
  assertSchoolAccess,
  isOwnerOrPartnerRole,
} from '../services/subscription.service.ts';

const PLATFORM_ROLES = new Set(['Super Admin', 'Platform Admin']);
const SCHOOL_FULL_ACCESS_ROLES = new Set([
  'School Admin',
  'School Owner',
  'School Partner',
  'Principal',
  'Vice Principal',
]);

export function isAllowedSuperAdminEmail(email: string): boolean {
  const configured = env.SUPER_ADMIN_EMAIL.trim().toLowerCase();
  if (!configured) return false;
  return email.trim().toLowerCase() === configured;
}

export function mapMembershipRow(row: Record<string, unknown>): ActiveMembership {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    schoolId: row.school_id ? String(row.school_id) : null,
    roleId: row.role_id ? String(row.role_id) : null,
    roleName: String(row.role_name || 'Staff'),
    designation: String(row.designation || ''),
    permissions: Array.isArray(row.permissions) ? (row.permissions as string[]) : [],
    assignedClasses: Array.isArray(row.assigned_classes) ? (row.assigned_classes as string[]) : [],
    linkedStudentIds: Array.isArray(row.linked_student_ids)
      ? (row.linked_student_ids as string[])
      : [],
    status: (row.status as ActiveMembership['status']) || 'Active',
    isDefault: Boolean(row.is_default),
    isPrimaryOwner: Boolean(row.is_primary_owner),
    ownerAccessLevel: row.owner_access_level ? String(row.owner_access_level) : undefined,
  };
}

/**
 * Determines whether a request path is allowed during Expired Subscription Read-Only Mode
 * (for previously approved & activated School Admin/Owner/Partner users).
 * NEVER allows operational writes (students, teachers, fees, exams, attendance, uploads, etc.)
 * or report downloads/exports.
 */
function isAllowedInExpiredReadOnlyMode(req: AuthRequest): boolean {
  const method = req.method.toUpperCase();
  const fullPath = `${req.baseUrl || ''}${req.path || ''}`.toLowerCase();

  // Always allow auth session inspection, logout, and notification read/dismissal
  if (
    fullPath.includes('/auth/logout') ||
    fullPath.includes('/auth/me') ||
    fullPath.includes('/auth/sessions') ||
    fullPath.includes('/auth/change-password') ||
    fullPath.includes('/auth/notifications/dismissed') ||
    fullPath.includes('/notifications/inbox')
  ) {
    return true;
  }

  // Block report exports / downloads / backups even on GET
  if (
    fullPath.includes('/export') ||
    fullPath.includes('/download') ||
    fullPath.includes('/backups') ||
    fullPath.includes('/signed-url')
  ) {
    return false;
  }

  // Allow safe read-only GET requests so School Admins can inspect their workspace & renew
  return method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
}

/**
 * Verifies Bearer JWT, session revocation, user status, memberships, and
 * CRITICAL SUPER ADMIN APPROVAL & SUBSCRIPTION STATUS on every protected request.
 */
export async function authenticate(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is missing.');
    }

    const token = authHeader.slice(7).trim();
    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError(401, 'TOKEN_INVALID', 'Access token is invalid or expired.');
    }

    const supabase = getSupabaseClient();

    const { data: session, error: sessionErr } = await supabase
      .from('user_sessions')
      .select('id, user_id, active_school_id, is_revoked, expires_at')
      .eq('id', payload.sid)
      .eq('user_id', payload.sub)
      .maybeSingle();

    if (sessionErr) throw sanitizePostgrestError(sessionErr);
    if (!session || session.is_revoked || new Date(session.expires_at).getTime() <= Date.now()) {
      throw new AppError(401, 'SESSION_REVOKED', 'Session has expired or been revoked. Please sign in again.');
    }

    const { data: user, error: userErr } = await supabase
      .from('users')
      .select('*')
      .eq('id', payload.sub)
      .maybeSingle();

    if (userErr) throw sanitizePostgrestError(userErr);
    if (!user || !user.is_active || user.status !== 'Active') {
      throw new AppError(403, 'ACCOUNT_INACTIVE', 'Your account is deactivated or suspended.');
    }

    const { data: membershipRows, error: memErr } = await supabase
      .from('school_memberships')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', 'Active');

    if (memErr) throw sanitizePostgrestError(memErr);

    const memberships = (membershipRows || []).map((r) =>
      mapMembershipRow(r as Record<string, unknown>)
    );

    const hasPlatformMembership = memberships.some(
      (m) => m.schoolId === null && PLATFORM_ROLES.has(m.roleName)
    );

    // Exclusive Owner Lock: if SUPER_ADMIN_EMAIL is configured, ONLY that email can hold Super Admin
    const isVerifiedSuperAdmin =
      hasPlatformMembership && isAllowedSuperAdminEmail(String(user.email));

    req.user = {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      phone: user.phone || '',
      designation: user.designation || '',
      isEmailVerified: Boolean(user.is_email_verified),
      isActive: Boolean(user.is_active),
      mustChangePassword: Boolean(user.must_change_password),
      status: user.status,
      sessionId: session.id,
    };
    req.memberships = isVerifiedSuperAdmin
      ? memberships
      : memberships.filter((m) => !(m.schoolId === null && PLATFORM_ROLES.has(m.roleName)));
    req.isSuperAdmin = isVerifiedSuperAdmin;

    // Resolve default active membership for request convenience
    const requestedSchoolId =
      (req.headers['x-school-id'] as string | undefined)?.trim() ||
      (req.params.schoolId as string | undefined)?.trim() ||
      (session.active_school_id ? String(session.active_school_id) : null) ||
      null;

    if (requestedSchoolId) {
      const exactMatch = req.memberships.find((m) => m.schoolId === requestedSchoolId);
      if (exactMatch) {
        req.activeMembership = exactMatch;
        req.activeSchoolId = exactMatch.schoolId;
      } else if (req.isSuperAdmin) {
        req.activeMembership = memberships.find((m) => m.schoolId === null && PLATFORM_ROLES.has(m.roleName));
        req.activeSchoolId = requestedSchoolId;
      } else {
        // Explicit attempt to access a school where user has NO membership!
        throw new AppError(
          403,
          'CROSS_TENANT_ACCESS_DENIED',
          'Access denied: you do not belong to the requested school.'
        );
      }
    } else {
      const defaultMem =
        req.memberships.find((m) => m.isDefault) ||
        req.memberships.find((m) => m.schoolId === null && PLATFORM_ROLES.has(m.roleName)) ||
        req.memberships[0];
      req.activeMembership = defaultMem;
      req.activeSchoolId = defaultMem?.schoolId ?? null;
    }

    if (!req.isSuperAdmin) {
      if (req.memberships.length === 0 || !req.activeSchoolId) {
        throw new AppError(
          403,
          'SCHOOL_MEMBERSHIP_REQUIRED',
          'No active school membership is assigned to this account.'
        );
      }

      // CRITICAL: Check Super Admin approval & activation status on EVERY request!
      // Previously-approved expired schools get read-only access ONLY for School Admin/Owner/Partner
      // on safe GET routes; all writes & exports are blocked server-side.
      const allowExpiredReadOnly =
        isOwnerOrPartnerRole(req.activeMembership?.roleName) &&
        isAllowedInExpiredReadOnlyMode(req);

      const { accessMode } = await assertSchoolAccess(req.activeSchoolId, {
        allowExpiredReadOnly,
        roleName: req.activeMembership?.roleName,
      });

      req.subscriptionAccessMode = accessMode;
    } else {
      req.subscriptionAccessMode = 'active';
    }

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Explicit guard for write/export endpoints when expired read-only mode must be blocked.
 */
export function requireActiveWriteSubscription(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): void {
  if (req.isSuperAdmin) return next();
  if (req.subscriptionAccessMode === 'read_only_expired') {
    return next(
      new AppError(
        403,
        'SUBSCRIPTION_EXPIRED_READ_ONLY',
        'Your school subscription has expired. Renew your subscription to add, edit, delete, or export records.'
      )
    );
  }
  next();
}

/**
 * Restricts route exclusively to Platform-level roles (Super Admin / Platform Admin).
 */
export function requirePlatformAdmin(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
  }
  if (!req.isSuperAdmin) {
    return next(
      new AppError(403, 'FORBIDDEN_PLATFORM_ONLY', 'Platform Super Admin privileges are required.')
    );
  }
  next();
}

/**
 * Restricts owner-management actions to the Primary School Owner (or Super Admin).
 */
export function requirePrimaryOwnerOrSuperAdmin(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
  }
  if (req.isSuperAdmin) return next();

  const mem = req.activeMembership;
  if (!mem || !isOwnerOrPartnerRole(mem.roleName)) {
    return next(
      new AppError(403, 'FORBIDDEN', 'Only authorized School Owners can manage owner accounts.')
    );
  }
  const isSubordinatePartner =
    mem.roleName === 'School Partner' ||
    mem.ownerAccessLevel === 'Partner' ||
    mem.ownerAccessLevel === 'partner_owner' ||
    mem.ownerAccessLevel === 'Operations Admin' ||
    mem.ownerAccessLevel === 'Finance Admin';

  if (isSubordinatePartner && !mem.isPrimaryOwner) {
    return next(
      new AppError(
        403,
        'PRIMARY_OWNER_REQUIRED',
        'Only the primary School Owner can add, modify, or revoke additional Owner/Partner accounts.'
      )
    );
  }
  next();
}

/**
 * STRICT MULTI-TENANT GUARD:
 * Resolves and validates the target school_id.
 * - Never trusts a school_id from body, query, or header without checking user memberships.
 * - Blocks cross-school access attempts with 403 CROSS_TENANT_ACCESS_DENIED.
 */
export function requireTenantContext(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
  }

  const headerSchoolId = (req.headers['x-school-id'] as string | undefined)?.trim();
  const querySchoolId =
    typeof req.query.schoolId === 'string' ? req.query.schoolId.trim() : undefined;
  const bodySchoolId =
    req.body &&
    typeof req.body === 'object' &&
    typeof (req.body as Record<string, unknown>).schoolId === 'string'
      ? String((req.body as Record<string, unknown>).schoolId).trim()
      : undefined;

  const requestedSchoolId = headerSchoolId || querySchoolId || bodySchoolId || req.activeSchoolId || null;

  if (!requestedSchoolId) {
    return next(
      new AppError(
        400,
        'SCHOOL_CONTEXT_REQUIRED',
        'A valid school context (X-School-Id header or active school membership) is required.'
      )
    );
  }

  if (req.isSuperAdmin) {
    req.activeSchoolId = requestedSchoolId;
    return next();
  }

  const memberships = req.memberships || [];
  const matchedMembership = memberships.find((m) => m.schoolId === requestedSchoolId);

  if (!matchedMembership) {
    return next(
      new AppError(
        403,
        'CROSS_TENANT_ACCESS_DENIED',
        'Access denied: you do not belong to the requested school.'
      )
    );
  }

  // Also ensure body.schoolId or query.schoolId cannot smuggle a second school ID
  if (
    (querySchoolId && querySchoolId !== matchedMembership.schoolId) ||
    (bodySchoolId && bodySchoolId !== matchedMembership.schoolId)
  ) {
    return next(
      new AppError(
        403,
        'CROSS_TENANT_ACCESS_DENIED',
        'Access denied: payload school identifier does not match your authorized school.'
      )
    );
  }

  req.activeMembership = matchedMembership;
  req.activeSchoolId = matchedMembership.schoolId;
  next();
}

/**
 * Checks granular RBAC permission on the authenticated user's active membership.
 */
export function requirePermission(...requiredPermissions: string[]) {
  return (req: AuthRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
    }

    if (req.isSuperAdmin) {
      return next();
    }

    const mem = req.activeMembership;
    if (!mem) {
      return next(new AppError(403, 'FORBIDDEN', 'No active school role assigned.'));
    }

    if (SCHOOL_FULL_ACCESS_ROLES.has(mem.roleName)) {
      return next();
    }

    const userPerms = new Set(mem.permissions || []);
    const allowed = requiredPermissions.some((p) => userPerms.has(p));

    if (!allowed) {
      return next(
        new AppError(
          403,
          'INSUFFICIENT_PERMISSIONS',
          `Permission denied. Required permission: ${requiredPermissions.join(' or ')}.`
        )
      );
    }

    next();
  };
}

/**
 * Helper to check if a teacher is authorized to access/modify a specific className.
 */
export function assertTeacherClassScope(req: AuthRequest, className: string): void {
  if (req.isSuperAdmin) return;
  const mem = req.activeMembership;
  if (!mem || mem.roleName !== 'Teacher') return;

  const allowedClasses = mem.assignedClasses || [];
  if (allowedClasses.length === 0 || !allowedClasses.includes(className)) {
    throw new AppError(
      403,
      'CLASS_SCOPE_DENIED',
      `Access denied: you are only authorized to manage your assigned classes (${allowedClasses.join(', ') || 'none'}).`
    );
  }
}
