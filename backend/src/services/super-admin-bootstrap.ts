import { env, isSupabaseConfigured } from '../config/env.ts';
import { getSupabaseClient } from '../config/supabase.ts';
import { hashPassword } from '../utils/crypto.ts';
import { logger } from '../utils/logger.ts';

let bootstrapPromise: Promise<void> | null = null;

/**
 * Safely ensures the configured Super Admin account (from SUPER_ADMIN_EMAIL &
 * SUPER_ADMIN_PASSWORD environment variables) exists in Supabase with exclusive
 * platform Super Admin membership. Never hardcodes credentials.
 */
export async function ensureConfiguredSuperAdmin(): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const email = env.SUPER_ADMIN_EMAIL.trim().toLowerCase();
  const password = env.SUPER_ADMIN_PASSWORD || '';
  if (!email || !email.includes('@') || password.length < 8) {
    return;
  }

  if (bootstrapPromise) {
    return bootstrapPromise;
  }

  bootstrapPromise = (async () => {
    try {
      const supabase = getSupabaseClient();
      const fullName = (env.SUPER_ADMIN_NAME || 'DevNixEdu Super Admin').trim();
      const phone = (env.SUPER_ADMIN_PHONE || '').trim();

      const { data: existingUser } = await supabase
        .from('users')
        .select('id, email, is_active, status, is_email_verified')
        .ilike('email', email)
        .maybeSingle();

      let userId: string;
      if (existingUser) {
        userId = String(existingUser.id);
        if (!existingUser.is_email_verified || !existingUser.is_active || existingUser.status !== 'Active') {
          await supabase
            .from('users')
            .update({
              is_email_verified: true,
              is_active: true,
              status: 'Active',
            })
            .eq('id', userId);
        }
      } else {
        const passwordHash = await hashPassword(password);
        const { data: created, error } = await supabase
          .from('users')
          .insert({
            full_name: fullName,
            email,
            password_hash: passwordHash,
            phone,
            designation: 'Platform Owner & Super Admin',
            is_email_verified: true,
            is_active: true,
            status: 'Active',
          })
          .select('id')
          .single();

        if (error || !created) {
          logger.warn('Failed to auto-bootstrap Super Admin user', { reason: error?.message });
          return;
        }
        userId = String(created.id);
      }

      const { data: roleRow } = await supabase
        .from('roles')
        .select('id')
        .eq('slug', 'super-admin')
        .is('school_id', null)
        .maybeSingle();

      // Ensure exclusive Super Admin platform membership for this user only
      await supabase
        .from('school_memberships')
        .delete()
        .is('school_id', null)
        .eq('role_name', 'Super Admin')
        .neq('user_id', userId);

      const { data: existingMem } = await supabase
        .from('school_memberships')
        .select('id, status')
        .eq('user_id', userId)
        .is('school_id', null)
        .eq('role_name', 'Super Admin')
        .maybeSingle();

      if (!existingMem) {
        await supabase.from('school_memberships').insert({
          user_id: userId,
          school_id: null,
          role_id: roleRow?.id ?? null,
          role_name: 'Super Admin',
          designation: 'Platform Owner & Super Admin',
          permissions: ['platform:manage', 'schools:manage', 'roles:manage'],
          assigned_classes: [],
          linked_student_ids: [],
          status: 'Active',
          is_default: true,
        });
      } else if (existingMem.status !== 'Active') {
        await supabase
          .from('school_memberships')
          .update({ status: 'Active' })
          .eq('id', existingMem.id);
      }
    } catch (err) {
      logger.warn('Super Admin bootstrap check skipped', {
        reason: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      bootstrapPromise = null;
    }
  })();

  return bootstrapPromise;
}
