import { SupabaseClient } from '@supabase/supabase-js';
import { hashPassword } from '../utils/crypto.ts';
import { AppError, sanitizePostgrestError } from '../utils/errors.ts';

export interface SafeMembershipPayload {
  user_id: string;
  school_id: string;
  role_id?: string | null;
  role_name: string;
  designation?: string;
  permissions?: string[];
  assigned_classes?: string[];
  linked_student_ids?: string[];
  status?: 'Active' | 'Suspended' | 'Invited';
  is_default?: boolean;
  is_primary_owner?: boolean;
  owner_access_level?: string;
}

/**
 * Safely creates or updates a (user_id, school_id) school_memberships row WITHOUT relying
 * on PostgreSQL ON CONFLICT matching a partial unique index (which causes 42P10 before migration 008).
 * Also gracefully strips migration-008 optional columns if schema hasn't been updated yet.
 */
export async function upsertSchoolMembershipSafe(
  supabase: SupabaseClient,
  payload: SafeMembershipPayload
): Promise<Record<string, unknown>> {
  const { data: existing, error: findErr } = await supabase
    .from('school_memberships')
    .select('*')
    .eq('user_id', payload.user_id)
    .eq('school_id', payload.school_id)
    .maybeSingle();

  if (findErr) throw sanitizePostgrestError(findErr);

  if (existing) {
    const updatePatch: Record<string, unknown> = {
      role_name: payload.role_name,
      status: payload.status ?? existing.status ?? 'Active',
    };
    if (payload.role_id !== undefined) updatePatch.role_id = payload.role_id;
    if (payload.designation !== undefined) updatePatch.designation = payload.designation;
    if (payload.permissions !== undefined) updatePatch.permissions = payload.permissions;
    if (payload.assigned_classes !== undefined) {
      updatePatch.assigned_classes = payload.assigned_classes;
    }
    if (payload.linked_student_ids !== undefined) {
      updatePatch.linked_student_ids = payload.linked_student_ids;
    }
    if (payload.is_default !== undefined) updatePatch.is_default = payload.is_default;
    if (payload.is_primary_owner !== undefined) {
      updatePatch.is_primary_owner = payload.is_primary_owner;
    }
    if (payload.owner_access_level !== undefined) {
      updatePatch.owner_access_level = payload.owner_access_level;
    }

    let { data: updated, error: updErr } = await supabase
      .from('school_memberships')
      .update(updatePatch)
      .eq('id', existing.id)
      .select('*')
      .single();

    if (updErr && (updErr.code === '42703' || updErr.code === 'PGRST204')) {
      delete updatePatch.is_primary_owner;
      delete updatePatch.owner_access_level;
      const retry = await supabase
        .from('school_memberships')
        .update(updatePatch)
        .eq('id', existing.id)
        .select('*')
        .single();
      updated = retry.data;
      updErr = retry.error;
    }

    if (updErr || !updated) throw sanitizePostgrestError(updErr || { message: 'Membership update failed' });
    return updated as Record<string, unknown>;
  }

  const insertPayload: Record<string, unknown> = {
    user_id: payload.user_id,
    school_id: payload.school_id,
    role_id: payload.role_id ?? null,
    role_name: payload.role_name,
    designation: payload.designation ?? payload.role_name,
    permissions: payload.permissions ?? [],
    assigned_classes: payload.assigned_classes ?? [],
    linked_student_ids: payload.linked_student_ids ?? [],
    status: payload.status ?? 'Active',
    is_default: payload.is_default ?? true,
    ...(payload.is_primary_owner !== undefined ? { is_primary_owner: payload.is_primary_owner } : {}),
    ...(payload.owner_access_level !== undefined
      ? { owner_access_level: payload.owner_access_level }
      : {}),
  };

  let { data: inserted, error: insErr } = await supabase
    .from('school_memberships')
    .insert(insertPayload)
    .select('*')
    .single();

  if (insErr && (insErr.code === '42703' || insErr.code === 'PGRST204')) {
    delete insertPayload.is_primary_owner;
    delete insertPayload.owner_access_level;
    const retry = await supabase
      .from('school_memberships')
      .insert(insertPayload)
      .select('*')
      .single();
    inserted = retry.data;
    insErr = retry.error;
  }

  if (insErr || !inserted) throw sanitizePostgrestError(insErr || { message: 'Membership insert failed' });
  return inserted as Record<string, unknown>;
}

/**
 * Finds or creates a user account in public.users cleanly, with Argon2 hashing and optional password reset.
 * Returns { userId, isNewUser, email }.
 */
export async function findOrCreatePortalUser(
  supabase: SupabaseClient,
  params: {
    email: string;
    fullName: string;
    phone?: string;
    designation: string;
    password?: string;
    mustChangePassword?: boolean;
  }
): Promise<{ userId: string; isNewUser: boolean; email: string }> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanEmail) {
    throw new AppError(400, 'EMAIL_REQUIRED', 'A valid email address is required.');
  }

  const { data: existingUser, error: findErr } = await supabase
    .from('users')
    .select('id, email, full_name, phone, is_active, status')
    .ilike('email', cleanEmail)
    .maybeSingle();

  if (findErr) throw sanitizePostgrestError(findErr);

  if (existingUser) {
    const patch: Record<string, unknown> = {
      is_email_verified: true,
      is_active: true,
      status: 'Active',
    };
    if (params.password && params.password.length >= 8) {
      patch.password_hash = await hashPassword(params.password);
      if (params.mustChangePassword !== undefined) {
        patch.must_change_password = params.mustChangePassword;
      }
    }

    const upd = await supabase.from('users').update(patch).eq('id', existingUser.id);
    if (upd.error && (upd.error.code === '42703' || upd.error.code === 'PGRST204')) {
      delete patch.must_change_password;
      const retry = await supabase.from('users').update(patch).eq('id', existingUser.id);
      if (retry.error) throw sanitizePostgrestError(retry.error);
    } else if (upd.error) {
      throw sanitizePostgrestError(upd.error);
    }

    return { userId: String(existingUser.id), isNewUser: false, email: cleanEmail };
  }

  if (!params.password || params.password.length < 8) {
    throw new AppError(
      400,
      'PASSWORD_REQUIRED',
      'An initial password (at least 8 characters) is required to create a new portal login.'
    );
  }

  const passwordHash = await hashPassword(params.password);
  const insertUser: Record<string, unknown> = {
    full_name: params.fullName.trim(),
    email: cleanEmail,
    password_hash: passwordHash,
    phone: (params.phone || '').trim(),
    designation: params.designation,
    is_email_verified: true,
    is_active: true,
    status: 'Active',
    must_change_password: Boolean(params.mustChangePassword),
  };

  let { data: created, error: createErr } = await supabase
    .from('users')
    .insert(insertUser)
    .select('id')
    .single();

  if (createErr && (createErr.code === '42703' || createErr.code === 'PGRST204')) {
    delete insertUser.must_change_password;
    const retry = await supabase.from('users').insert(insertUser).select('id').single();
    created = retry.data;
    createErr = retry.error;
  }

  if (createErr || !created) {
    throw sanitizePostgrestError(createErr || { message: 'Unable to create user account' });
  }

  return { userId: String(created.id), isNewUser: true, email: cleanEmail };
}
