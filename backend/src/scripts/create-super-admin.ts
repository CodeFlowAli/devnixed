/**
 * Exclusive Server-Only CLI Script to Create or Update the Platform Super Admin.
 * Never exposed via HTTP so no unauthorized or fake user can ever claim Super Admin.
 *
 * Usage:
 *   SUPER_ADMIN_EMAIL="owner@devnixedu.com" \
 *   SUPER_ADMIN_PASSWORD="YourStrongPassword123!" \
 *   SUPER_ADMIN_NAME="Platform Owner" \
 *   npm run create-super-admin
 */
import dotenv from 'dotenv';
import { getSupabaseClient } from '../config/supabase.ts';
import { hashPassword } from '../utils/crypto.ts';

dotenv.config();

async function createSuperAdmin() {
  const email = (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD || '';
  const fullName = (process.env.SUPER_ADMIN_NAME || 'Super Admin').trim();
  const phone = (process.env.SUPER_ADMIN_PHONE || '').trim();

  if (!email || !email.includes('@')) {
    console.error('ERROR: Set SUPER_ADMIN_EMAIL to your private owner email address.');
    process.exit(1);
  }
  if (password.length < 10) {
    console.error(
      'ERROR: Set SUPER_ADMIN_PASSWORD with at least 10 characters for Super Admin security.'
    );
    process.exit(1);
  }

  const supabase = getSupabaseClient();
  const passwordHash = await hashPassword(password);

  const { data: existingUser } = await supabase
    .from('users')
    .select('id, email')
    .ilike('email', email)
    .maybeSingle();

  let userId: string;
  if (existingUser) {
    const { data: updated, error } = await supabase
      .from('users')
      .update({
        full_name: fullName,
        password_hash: passwordHash,
        phone,
        designation: 'Platform Owner & Super Admin',
        is_email_verified: true,
        is_active: true,
        status: 'Active',
        failed_login_attempts: 0,
        locked_until: null,
      })
      .eq('id', existingUser.id)
      .select('id')
      .single();

    if (error || !updated) {
      throw new Error(`Failed to update Super Admin user: ${error?.message}`);
    }
    userId = updated.id;
  } else {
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
      throw new Error(`Failed to create Super Admin user: ${error?.message}`);
    }
    userId = created.id;
  }

  const { data: roleRow } = await supabase
    .from('roles')
    .select('id')
    .eq('slug', 'super-admin')
    .is('school_id', null)
    .maybeSingle();

  // Remove any stale platform Super Admin memberships for OTHER emails so only the owner has access
  await supabase
    .from('school_memberships')
    .delete()
    .is('school_id', null)
    .eq('role_name', 'Super Admin')
    .neq('user_id', userId);

  const { data: existingMem } = await supabase
    .from('school_memberships')
    .select('id')
    .eq('user_id', userId)
    .is('school_id', null)
    .eq('role_name', 'Super Admin')
    .maybeSingle();

  if (!existingMem) {
    const { error: memErr } = await supabase.from('school_memberships').insert({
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
    if (memErr) {
      throw new Error(`Failed to assign Super Admin membership: ${memErr.message}`);
    }
  }

  console.log(`Super Admin provisioned exclusively for ${email}.`);
}

createSuperAdmin().catch((err) => {
  console.error('Failed to provision Super Admin:', err);
  process.exit(1);
});
