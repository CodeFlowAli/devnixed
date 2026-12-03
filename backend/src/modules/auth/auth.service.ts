import crypto from 'crypto';
import { Request } from 'express';
import { env } from '../../config/env.ts';
import { getSupabaseClient } from '../../config/supabase.ts';
import { isAllowedSuperAdminEmail, mapMembershipRow } from '../../middleware/auth.ts';
import { extractClientIp, recordAuditLog } from '../../services/audit.service.ts';
import { emailService } from '../../services/email.service.ts';
import { ensureConfiguredSuperAdmin } from '../../services/super-admin-bootstrap.ts';
import {
  assertSchoolAccess,
  assertUserSubscriptionActive,
  getSchoolSubscription,
  isOwnerOrPartnerRole,
  SchoolAccessMode,
  SUBSCRIPTION_PLANS,
  SubscriptionPlan,
} from '../../services/subscription.service.ts';
import { notifySuperAdmins } from '../../services/notification.service.ts';
import { sendSuperAdminNewSchoolWhatsAppAlert } from '../../services/whatsapp.service.ts';
import {
  buildDeviceFingerprint,
  generateNumericOtp,
  generateSecureToken,
  hashPassword,
  hashToken,
  signAccessToken,
  verifyPassword,
} from '../../utils/crypto.ts';
import { AppError, sanitizePostgrestError } from '../../utils/errors.ts';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const OTP_MAX_ATTEMPTS = 5;

export type OtpPurpose = 'register_verify' | 'password_reset';

export interface SessionIssueResult {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  sessionId: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    designation: string;
    isEmailVerified: boolean;
    isActive: boolean;
    status: string;
  };
  memberships: ReturnType<typeof mapMembershipRow>[];
  activeSchoolId: string | null;
  subscriptionAccessMode?: SchoolAccessMode;
}

async function issueOtpRecord(params: {
  email: string;
  userId: string;
  fullName: string;
  purpose: OtpPurpose;
  req: Request;
}): Promise<{ expiresMinutes: number }> {
  const supabase = getSupabaseClient();
  const emailNormalized = params.email.trim().toLowerCase();
  const expiresMinutes = env.OTP_EXPIRES_MINUTES;
  const otpCode = generateNumericOtp(6);
  const codeHash = hashToken(`${params.purpose}:${emailNormalized}:${otpCode}`);
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000).toISOString();

  // Invalidate any prior unused OTPs for this email + purpose
  await supabase
    .from('auth_otp_codes')
    .update({ consumed_at: nowIso })
    .ilike('email', emailNormalized)
    .eq('purpose', params.purpose)
    .is('consumed_at', null);

  const { error: insertErr } = await supabase.from('auth_otp_codes').insert({
    user_id: params.userId,
    email: emailNormalized,
    purpose: params.purpose,
    code_hash: codeHash,
    attempts: 0,
    max_attempts: OTP_MAX_ATTEMPTS,
    ip_address: extractClientIp(params.req),
    expires_at: expiresAt,
  });

  if (insertErr) throw sanitizePostgrestError(insertErr);

  await emailService.sendOtpEmail({
    to: emailNormalized,
    fullName: params.fullName,
    otpCode,
    purpose: params.purpose,
    expiresMinutes,
  });

  return { expiresMinutes };
}

async function consumeValidOtp(params: {
  email: string;
  purpose: OtpPurpose;
  code: string;
}): Promise<{ id: string; userId: string }> {
  const supabase = getSupabaseClient();
  const emailNormalized = params.email.trim().toLowerCase();
  const cleanCode = params.code.trim();

  const { data: latestOtp, error } = await supabase
    .from('auth_otp_codes')
    .select('*')
    .ilike('email', emailNormalized)
    .eq('purpose', params.purpose)
    .is('consumed_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw sanitizePostgrestError(error);
  if (!latestOtp) {
    throw new AppError(400, 'OTP_INVALID', 'Invalid or expired 6-digit verification code. Please request a new code.');
  }

  if (new Date(latestOtp.expires_at).getTime() <= Date.now()) {
    await supabase
      .from('auth_otp_codes')
      .update({ consumed_at: new Date().toISOString() })
      .eq('id', latestOtp.id);
    throw new AppError(400, 'OTP_EXPIRED', 'This verification code has expired. Please request a new one.');
  }

  if (Number(latestOtp.attempts || 0) >= Number(latestOtp.max_attempts || OTP_MAX_ATTEMPTS)) {
    await supabase
      .from('auth_otp_codes')
      .update({ consumed_at: new Date().toISOString() })
      .eq('id', latestOtp.id);
    throw new AppError(
      429,
      'OTP_TOO_MANY_ATTEMPTS',
      'Too many invalid code attempts. Please request a fresh 6-digit verification code.'
    );
  }

  const expectedHash = hashToken(`${params.purpose}:${emailNormalized}:${cleanCode}`);
  const actualBuf = Buffer.from(String(latestOtp.code_hash), 'utf8');
  const expectedBuf = Buffer.from(expectedHash, 'utf8');
  const matched =
    actualBuf.length === expectedBuf.length && crypto.timingSafeEqual(actualBuf, expectedBuf);

  if (!matched) {
    const nextAttempts = Number(latestOtp.attempts || 0) + 1;
    await supabase
      .from('auth_otp_codes')
      .update({
        attempts: nextAttempts,
        consumed_at:
          nextAttempts >= Number(latestOtp.max_attempts || OTP_MAX_ATTEMPTS)
            ? new Date().toISOString()
            : null,
      })
      .eq('id', latestOtp.id);
    throw new AppError(400, 'OTP_INVALID', 'Incorrect 6-digit verification code. Please check your email and try again.');
  }

  await supabase
    .from('auth_otp_codes')
    .update({ consumed_at: new Date().toISOString() })
    .eq('id', latestOtp.id);

  return { id: String(latestOtp.id), userId: String(latestOtp.user_id) };
}

async function issueSessionAndTokens(params: {
  userRow: Record<string, unknown>;
  req: Request;
  preferredSchoolId?: string | null;
}): Promise<SessionIssueResult> {
  const supabase = getSupabaseClient();
  const userId = String(params.userRow.id);
  const email = String(params.userRow.email);

  const { data: membershipRows, error: memErr } = await supabase
    .from('school_memberships')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'Active');

  if (memErr) throw sanitizePostgrestError(memErr);
  const rawMemberships = (membershipRows || []).map((r) =>
    mapMembershipRow(r as Record<string, unknown>)
  );

  // Enforce exclusive owner lock on Super Admin memberships
  const ownerAllowed = isAllowedSuperAdminEmail(email);
  const memberships = ownerAllowed
    ? rawMemberships
    : rawMemberships.filter(
        (m) => !(m.schoolId === null && (m.roleName === 'Super Admin' || m.roleName === 'Platform Admin'))
      );

  const activeMem =
    (params.preferredSchoolId
      ? memberships.find((m) => m.schoolId === params.preferredSchoolId)
      : undefined) ||
    memberships.find((m) => m.isDefault) ||
    memberships[0];

  const activeSchoolId = activeMem?.schoolId ?? null;
  const userAgent = String(params.req.headers['user-agent'] || 'Web Browser').slice(0, 250);
  const ipAddress = extractClientIp(params.req);
  const fingerprint = buildDeviceFingerprint(userAgent, ipAddress);

  const refreshExpiresAt = new Date(
    Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000
  );

  const { data: sessionRow, error: sessErr } = await supabase
    .from('user_sessions')
    .insert({
      user_id: userId,
      active_school_id: activeSchoolId,
      device_label: userAgent.slice(0, 90),
      device_fingerprint: fingerprint,
      ip_address: ipAddress,
      user_agent: userAgent,
      is_revoked: false,
      expires_at: refreshExpiresAt.toISOString(),
    })
    .select('*')
    .single();

  if (sessErr || !sessionRow) throw sanitizePostgrestError(sessErr);

  const rawRefreshToken = generateSecureToken(48);
  const refreshHash = hashToken(rawRefreshToken);
  const familyId = crypto.randomUUID();

  const { error: rtErr } = await supabase.from('refresh_tokens').insert({
    session_id: sessionRow.id,
    user_id: userId,
    token_hash: refreshHash,
    family_id: familyId,
    expires_at: refreshExpiresAt.toISOString(),
  });
  if (rtErr) throw sanitizePostgrestError(rtErr);

  const accessToken = signAccessToken({
    sub: userId,
    email,
    sid: sessionRow.id,
    schoolId: activeSchoolId,
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    refreshExpiresAt,
    sessionId: sessionRow.id,
    user: {
      id: userId,
      fullName: String(params.userRow.full_name),
      email,
      phone: String(params.userRow.phone || ''),
      designation: String(params.userRow.designation || ''),
      isEmailVerified: Boolean(params.userRow.is_email_verified),
      isActive: Boolean(params.userRow.is_active),
      status: String(params.userRow.status || 'Active'),
    },
    memberships,
    activeSchoolId,
  };
}

export const authService = {
  async register(
    input: {
      fullName: string;
      email: string;
      password: string;
      phone?: string;
      schoolName?: string;
      city?: string;
      plan?: SubscriptionPlan;
    },
    req: Request
  ) {
    const supabase = getSupabaseClient();
    const emailNormalized = input.email.trim().toLowerCase();

    const { data: existing } = await supabase
      .from('users')
      .select('id')
      .ilike('email', emailNormalized)
      .maybeSingle();

    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email address already exists.');
    }

    const passwordHash = await hashPassword(input.password);
    const { data: userRow, error: userErr } = await supabase
      .from('users')
      .insert({
        full_name: input.fullName.trim(),
        email: emailNormalized,
        password_hash: passwordHash,
        phone: (input.phone || '').trim(),
        designation: input.schoolName ? 'School Administrator' : 'Portal Member',
        is_email_verified: false,
        is_active: true,
        status: 'Active',
      })
      .select('*')
      .single();

    if (userErr || !userRow) throw sanitizePostgrestError(userErr);

    let createdSchool: Record<string, unknown> | null = null;
    if (input.schoolName?.trim()) {
      const startDate = new Date().toISOString().slice(0, 10);
      const plan = input.plan || 'Basic';
      const limits = SUBSCRIPTION_PLANS[plan];
      const schoolInsertPayload: Record<string, unknown> = {
        name: input.schoolName.trim(),
        city: (input.city || 'Lahore').trim(),
        plan,
        billing_cycle: 'Monthly',
        max_students: limits.maxStudents,
        monthly_student_limit: limits.monthlyStudentLimit,
        max_teachers: limits.maxTeachers,
        max_staff: limits.maxStaff,
        max_users: limits.maxUsers,
        max_additional_owners: limits.maxAdditionalOwners,
        status: 'Onboarding',
        subscription_status: 'pending_approval',
        admin_name: input.fullName.trim(),
        owner_email: emailNormalized,
        owner_phone: (input.phone || '').trim(),
        monthly_fee_pkr: limits.monthlyFeePKR,
        subscription_start: startDate,
        subscription_end: startDate,
        payment_status: 'Pending',
      };

      let { data: schoolRow, error: schoolErr } = await supabase
        .from('schools')
        .insert(schoolInsertPayload)
        .select('*')
        .single();

      if (schoolErr && (schoolErr.code === '42703' || schoolErr.code === 'PGRST204')) {
        // Fallback before migration 008 is applied
        delete schoolInsertPayload.monthly_student_limit;
        delete schoolInsertPayload.max_additional_owners;
        const retry = await supabase.from('schools').insert(schoolInsertPayload).select('*').single();
        schoolRow = retry.data;
        schoolErr = retry.error;
      }

      if (schoolErr || !schoolRow) throw sanitizePostgrestError(schoolErr);
      createdSchool = schoolRow;

      const invoiceNo = `REQ-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
      const { error: invoiceErr } = await supabase.from('subscription_invoices').insert({
        school_id: schoolRow.id,
        school_name: schoolRow.name,
        invoice_no: invoiceNo,
        plan,
        billing_cycle: 'Monthly',
        amount_pkr: limits.monthlyFeePKR,
        billing_date: startDate,
        period_end: startDate,
        status: 'Pending',
      });
      if (invoiceErr) throw sanitizePostgrestError(invoiceErr);

      await supabase.from('school_brandings').insert({
        school_id: schoolRow.id,
        school_name: schoolRow.name,
        logo_text: schoolRow.name
          .split(/\s+/)
          .slice(0, 3)
          .map((w: string) => w[0] || '')
          .join('')
          .toUpperCase(),
        email: emailNormalized,
        phone: (input.phone || '').trim(),
        principal_name: input.fullName.trim(),
        principal_signature: input.fullName.trim(),
        stamp_label: `${schoolRow.name.toUpperCase()} OFFICIAL STAMP`,
      });

      const { data: roleRow } = await supabase
        .from('roles')
        .select('id')
        .eq('slug', 'school-admin')
        .is('school_id', null)
        .maybeSingle();

      const membershipInsert: Record<string, unknown> = {
        user_id: userRow.id,
        school_id: schoolRow.id,
        role_id: roleRow?.id ?? null,
        role_name: 'School Admin',
        designation: 'School Owner & Principal',
        permissions: [
          'branding',
          'academics',
          'students',
          'teachers',
          'attendance',
          'exams',
          'timetable',
          'fees',
          'expenses',
          'documents',
          'announcements',
          'reports',
          'staff-access',
        ],
        status: 'Active',
        is_default: true,
        is_primary_owner: true,
        owner_access_level: 'primary_owner',
      };

      const memRes = await supabase.from('school_memberships').insert(membershipInsert);
      if (memRes.error && (memRes.error.code === '42703' || memRes.error.code === 'PGRST204')) {
        delete membershipInsert.is_primary_owner;
        delete membershipInsert.owner_access_level;
        await supabase.from('school_memberships').insert(membershipInsert);
      }

      // Trigger Super Admin Email + WhatsApp + In-App System Alerts on new school registration
      const registeredAt = new Date().toISOString();
      const superAdminEmail =
        env.SUPER_ADMIN_ALERT_EMAIL.trim() || env.SUPER_ADMIN_EMAIL.trim();

      if (superAdminEmail) {
        await emailService.sendSuperAdminNewSchoolAlert({
          to: superAdminEmail,
          schoolName: String(schoolRow.name),
          ownerName: input.fullName.trim(),
          ownerEmail: emailNormalized,
          ownerPhone: (input.phone || '').trim(),
          city: String(schoolRow.city || 'Pakistan'),
          plan,
          registeredAt,
          req,
        });
      }

      await sendSuperAdminNewSchoolWhatsAppAlert({
        schoolName: String(schoolRow.name),
        ownerName: input.fullName.trim(),
        ownerEmail: emailNormalized,
        ownerPhone: (input.phone || '').trim(),
        city: String(schoolRow.city || 'Pakistan'),
        plan,
        registeredAt,
      });

      await notifySuperAdmins({
        category: 'school_registration',
        title: `New School Pending Approval: ${String(schoolRow.name)}`,
        message: `${input.fullName.trim()} (${emailNormalized}) registered ${String(schoolRow.name)} (${String(schoolRow.city)}) requesting the ${plan} plan.`,
        metadata: {
          schoolId: schoolRow.id,
          schoolName: schoolRow.name,
          ownerName: input.fullName.trim(),
          ownerEmail: emailNormalized,
          plan,
          registeredAt,
        },
        dedupeKeyPrefix: `new_school:${String(schoolRow.id)}`,
      });
    }

    const { expiresMinutes } = await issueOtpRecord({
      email: userRow.email,
      userId: userRow.id,
      fullName: userRow.full_name,
      purpose: 'register_verify',
      req,
    });

    await recordAuditLog({
      schoolId: createdSchool ? String(createdSchool.id) : null,
      actorUserId: userRow.id,
      actorName: userRow.full_name,
      actorRole: createdSchool ? 'School Admin' : 'Portal Member',
      module: 'Account',
      action: `Registered account ${userRow.email} (status: pending_approval; 6-digit email OTP dispatched)`,
      targetEntity: 'user',
      targetId: userRow.id,
      req,
    });

    return {
      user: {
        id: userRow.id,
        fullName: userRow.full_name,
        email: userRow.email,
        isEmailVerified: false,
      },
      school: createdSchool
        ? {
            id: createdSchool.id,
            name: createdSchool.name,
            subscriptionStatus: 'pending_approval',
          }
        : null,
      verificationEmailDispatched: true,
      otpDispatched: true,
      expiresMinutes,
    };
  },

  async sendOtp(email: string, purpose: OtpPurpose, req: Request) {
    const supabase = getSupabaseClient();
    const emailNormalized = email.trim().toLowerCase();

    const { data: userRow } = await supabase
      .from('users')
      .select('id, email, full_name, is_active, status, is_email_verified')
      .ilike('email', emailNormalized)
      .maybeSingle();

    // Return neutral response so unregistered emails are not enumerated
    if (!userRow || !userRow.is_active || userRow.status !== 'Active') {
      return { dispatched: true, expiresMinutes: env.OTP_EXPIRES_MINUTES };
    }

    if (purpose === 'register_verify' && userRow.is_email_verified) {
      return { dispatched: true, expiresMinutes: env.OTP_EXPIRES_MINUTES };
    }

    const { expiresMinutes } = await issueOtpRecord({
      email: userRow.email,
      userId: userRow.id,
      fullName: userRow.full_name,
      purpose,
      req,
    });

    return { dispatched: true, expiresMinutes };
  },

  async verifyOtp(
    input: {
      email: string;
      code: string;
      purpose: 'register_verify';
      schoolId?: string;
    },
    req: Request
  ) {
    const supabase = getSupabaseClient();
    const emailNormalized = input.email.trim().toLowerCase();

    const consumed = await consumeValidOtp({
      email: emailNormalized,
      purpose: input.purpose,
      code: input.code,
    });

    const { data: existingUser, error: userFetchErr } = await supabase
      .from('users')
      .select('*')
      .eq('id', consumed.userId)
      .maybeSingle();

    if (userFetchErr || !existingUser) throw sanitizePostgrestError(userFetchErr);
    if (!existingUser.is_active || existingUser.status !== 'Active') {
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended or inactive.');
    }

    const updateFields: Record<string, unknown> = {
      failed_login_attempts: 0,
      locked_until: null,
    };
    if (input.purpose === 'register_verify' || !existingUser.is_email_verified) {
      updateFields.is_email_verified = true;
    }

    const { data: userRow, error: updErr } = await supabase
      .from('users')
      .update(updateFields)
      .eq('id', existingUser.id)
      .select('*')
      .single();

    if (updErr || !userRow) throw sanitizePostgrestError(updErr);

    const { data: memRows } = await supabase
      .from('school_memberships')
      .select('school_id, role_name, is_default')
      .eq('user_id', userRow.id)
      .eq('status', 'Active');

    const schoolMems = (memRows || []).filter((m) => Boolean(m.school_id));
    const targetMem =
      (input.schoolId ? schoolMems.find((m) => m.school_id === input.schoolId) : undefined) ||
      schoolMems.find((m) => m.is_default) ||
      schoolMems[0];

    let schoolName: string | null = null;
    let subscriptionStatus = 'pending_approval';
    const primarySchoolId = targetMem?.school_id ? String(targetMem.school_id) : null;

    if (primarySchoolId) {
      try {
        const sub = await getSchoolSubscription(primarySchoolId);
        schoolName = sub.name;
        subscriptionStatus = sub.subscription_status;
      } catch {
        schoolName = null;
      }
    }

    const isActive = subscriptionStatus === 'active';
    const primaryRole = targetMem?.role_name ? String(targetMem.role_name) : 'School Admin';

    if (input.purpose === 'register_verify') {
      await emailService.sendWelcomeEmail(
        userRow.email,
        userRow.full_name,
        primaryRole,
        schoolName || undefined,
        req
      );
    }

    await recordAuditLog({
      schoolId: primarySchoolId,
      actorUserId: userRow.id,
      actorName: userRow.full_name,
      actorRole: primaryRole,
      module: 'Account',
      action: isActive
        ? 'Email verified via 6-digit verification code; ready for sign in'
        : 'Email verified via 6-digit verification code; awaiting Super Admin subscription activation',
      targetEntity: 'user',
      targetId: userRow.id,
      req,
    });

    return {
      verified: true as const,
      pendingActivation: !isActive,
      email: String(userRow.email),
      schoolId: primarySchoolId,
      schoolName,
      subscriptionStatus,
      message: isActive
        ? 'Email verified! You can now sign in using your email and password.'
        : 'Email verified! Your school subscription is pending Super Admin activation. Once activated, sign in below.',
    };
  },

  async verifyEmail(rawToken: string, req: Request) {
    const supabase = getSupabaseClient();
    const tokenHash = hashToken(rawToken.trim());

    const { data: tokenRow, error } = await supabase
      .from('email_verification_tokens')
      .select('*')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (error) throw sanitizePostgrestError(error);
    if (
      !tokenRow ||
      tokenRow.used_at ||
      new Date(tokenRow.expires_at).getTime() <= Date.now()
    ) {
      throw new AppError(400, 'INVALID_VERIFICATION_TOKEN', 'Verification link is invalid or has expired.');
    }

    await supabase
      .from('email_verification_tokens')
      .update({ used_at: new Date().toISOString() })
      .eq('id', tokenRow.id);

    const { data: userRow, error: userErr } = await supabase
      .from('users')
      .update({ is_email_verified: true })
      .eq('id', tokenRow.user_id)
      .select('*')
      .single();

    if (userErr || !userRow) throw sanitizePostgrestError(userErr);

    await emailService.sendWelcomeEmail(
      userRow.email,
      userRow.full_name,
      userRow.designation || 'Member'
    );

    await recordAuditLog({
      actorUserId: userRow.id,
      actorName: userRow.full_name,
      actorRole: userRow.designation || 'Member',
      module: 'Authentication',
      action: 'Email address verified',
      targetEntity: 'user',
      targetId: userRow.id,
      req,
    });

    return { verified: true, email: userRow.email };
  },

  async resendVerification(email: string, req: Request) {
    return this.sendOtp(email, 'register_verify', req);
  },

  async login(
    input: { email: string; password: string; schoolId?: string; portalRole?: string },
    req: Request
  ): Promise<SessionIssueResult> {
    const supabase = getSupabaseClient();
    const emailNormalized = input.email.trim().toLowerCase();
    const ipAddress = extractClientIp(req);
    const userAgent = String(req.headers['user-agent'] || '').slice(0, 250);
    const fingerprint = buildDeviceFingerprint(userAgent, ipAddress);

    if (env.SUPER_ADMIN_EMAIL.trim() && emailNormalized === env.SUPER_ADMIN_EMAIL.trim().toLowerCase()) {
      await ensureConfiguredSuperAdmin();
    }

    const { data: userRow, error } = await supabase
      .from('users')
      .select('*')
      .ilike('email', emailNormalized)
      .maybeSingle();

    if (error) throw sanitizePostgrestError(error);

    if (!userRow) {
      await supabase.from('login_history').insert({
        email: emailNormalized,
        full_name: 'Unknown',
        role_name: 'Unknown',
        ip_address: ipAddress,
        user_agent: userAgent,
        device_fingerprint: fingerprint,
        status: 'Failed',
        failure_reason: 'Invalid credentials',
      });
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    // Brute-force lockout check
    if (userRow.locked_until && new Date(userRow.locked_until).getTime() > Date.now()) {
      await supabase.from('login_history').insert({
        user_id: userRow.id,
        email: userRow.email,
        full_name: userRow.full_name,
        role_name: userRow.designation || 'User',
        ip_address: ipAddress,
        user_agent: userAgent,
        device_fingerprint: fingerprint,
        status: 'Blocked',
        failure_reason: 'Account temporarily locked due to failed login attempts',
      });
      throw new AppError(
        429,
        'ACCOUNT_LOCKED',
        'Account temporarily locked after repeated failed attempts. Try again in 15 minutes.'
      );
    }

    if (!userRow.is_active || userRow.status !== 'Active') {
      await supabase.from('login_history').insert({
        user_id: userRow.id,
        email: userRow.email,
        full_name: userRow.full_name,
        role_name: userRow.designation || 'User',
        ip_address: ipAddress,
        user_agent: userAgent,
        device_fingerprint: fingerprint,
        status: 'Blocked',
        failure_reason: 'Account suspended or inactive',
      });
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended or inactive.');
    }

    const passwordValid = await verifyPassword(userRow.password_hash, input.password);
    if (!passwordValid) {
      const nextAttempts = Number(userRow.failed_login_attempts || 0) + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
      await supabase
        .from('users')
        .update({
          failed_login_attempts: nextAttempts,
          locked_until: shouldLock
            ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString()
            : null,
        })
        .eq('id', userRow.id);

      await supabase.from('login_history').insert({
        user_id: userRow.id,
        email: userRow.email,
        full_name: userRow.full_name,
        role_name: userRow.designation || 'User',
        ip_address: ipAddress,
        user_agent: userAgent,
        device_fingerprint: fingerprint,
        status: 'Failed',
        failure_reason: 'Incorrect password',
      });

      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    // If unverified self-registered user, dispatch email verification code and require verification
    if (!userRow.is_email_verified) {
      const { expiresMinutes } = await issueOtpRecord({
        email: userRow.email,
        userId: userRow.id,
        fullName: userRow.full_name,
        purpose: 'register_verify',
        req,
      });
      throw new AppError(
        403,
        'EMAIL_NOT_VERIFIED',
        `Please verify your email address. A fresh 6-digit verification code has been sent (valid for ${expiresMinutes} minutes).`
      );
    }

    const { data: rawMemRows, error: memFetchErr } = await supabase
      .from('school_memberships')
      .select('*')
      .eq('user_id', userRow.id)
      .eq('status', 'Active');
    if (memFetchErr) throw sanitizePostgrestError(memFetchErr);

    const allMemberships = (rawMemRows || []).map((r) =>
      mapMembershipRow(r as Record<string, unknown>)
    );
    const ownerAllowed = isAllowedSuperAdminEmail(String(userRow.email));
    const isVerifiedSuperAdmin =
      ownerAllowed &&
      allMemberships.some(
        (m) => m.schoolId === null && (m.roleName === 'Super Admin' || m.roleName === 'Platform Admin')
      );

    let preferredSchoolId: string | null = input.schoolId || null;
    let subscriptionAccessMode: SchoolAccessMode = 'active';

    if (!isVerifiedSuperAdmin) {
      const schoolMems = allMemberships.filter((m): m is typeof m & { schoolId: string } =>
        Boolean(m.schoolId)
      );

      if (schoolMems.length === 0) {
        throw new AppError(
          403,
          'SCHOOL_MEMBERSHIP_REQUIRED',
          'Your account is not linked to any active school. Contact your School Admin or DevNixEdu support.'
        );
      }

      const schoolIds = Array.from(new Set(schoolMems.map((m) => m.schoolId)));
      const { data: existingSchools } = await supabase
        .from('schools')
        .select('id')
        .in('id', schoolIds);
      const validSchoolIdSet = new Set((existingSchools || []).map((s) => String(s.id)));
      const validMemberships = schoolMems.filter((m) => validSchoolIdSet.has(m.schoolId));

      if (validMemberships.length === 0) {
        throw new AppError(
          403,
          'SCHOOL_MEMBERSHIP_REQUIRED',
          'The school linked to your account is no longer active. Contact DevNixEdu support.'
        );
      }

      let candidateMemberships = validMemberships;
      if (input.portalRole) {
        const normalizedRequested = input.portalRole.trim().toLowerCase();
        const matchesMembership = (m: (typeof validMemberships)[number]) => {
          const norm = m.roleName.trim().toLowerCase();
          if (norm === normalizedRequested) return true;
          if (
            normalizedRequested === 'school admin' &&
            (norm === 'principal' ||
              norm === 'vice principal' ||
              norm === 'school owner' ||
              norm === 'school partner')
          ) {
            return true;
          }
          // Backwards compatibility for legacy family accounts without a dedicated student email
          if (normalizedRequested === 'student' && norm === 'parent' && m.linkedStudentIds.length > 0) {
            return true;
          }
          return false;
        };

        const roleMatched = validMemberships.filter((m) => matchesMembership(m));
        if (roleMatched.length === 0) {
          const assignedRoles = Array.from(new Set(validMemberships.map((m) => m.roleName)));
          throw new AppError(
            403,
            'ROLE_PORTAL_MISMATCH',
            `This account is assigned to the ${assignedRoles.join(' / ')} portal, not the ${input.portalRole} portal. Please select "${assignedRoles[0]}" above and try again.`
          );
        }
        candidateMemberships = roleMatched;
      }

      const chosenMembership =
        (input.schoolId
          ? candidateMemberships.find((m) => m.schoolId === input.schoolId)
          : undefined) ||
        candidateMemberships.find((m) => m.isDefault) ||
        candidateMemberships[0];

      if (!chosenMembership) {
        throw new AppError(
          403,
          'SCHOOL_MEMBERSHIP_REQUIRED',
          'You do not have an active membership for the selected school.'
        );
      }

      // CRITICAL APPROVAL CHECK + EXPIRED READ-ONLY POLICY:
      // Unapproved/pending/rejected/inactive/suspended schools are ALWAYS blocked.
      // Previously-approved expired schools allow School Admin/Owner/Partner read-only login.
      const accessCheck = await assertSchoolAccess(chosenMembership.schoolId, {
        allowExpiredReadOnly: isOwnerOrPartnerRole(chosenMembership.roleName),
        roleName: chosenMembership.roleName,
      });
      subscriptionAccessMode = accessCheck.accessMode;
      preferredSchoolId = chosenMembership.schoolId;
    }

    // Check whether this device fingerprint was seen previously for configurable new-device alert
    const { count: priorDeviceCount } = await supabase
      .from('login_history')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userRow.id)
      .eq('status', 'Success')
      .eq('device_fingerprint', fingerprint);

    const { count: totalPriorLogins } = await supabase
      .from('login_history')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userRow.id)
      .eq('status', 'Success');

    await supabase
      .from('users')
      .update({
        failed_login_attempts: 0,
        locked_until: null,
        last_login_at: new Date().toISOString(),
      })
      .eq('id', userRow.id);

    const issued = await issueSessionAndTokens({
      userRow,
      req,
      preferredSchoolId,
    });

    const primaryRole = issued.memberships[0]?.roleName || 'Member';

    await supabase.from('login_history').insert({
      user_id: userRow.id,
      email: userRow.email,
      full_name: userRow.full_name,
      role_name: primaryRole,
      ip_address: ipAddress,
      user_agent: userAgent,
      device_fingerprint: fingerprint,
      status: 'Success',
    });

    // Only send new-device security email when user has logged in before on a DIFFERENT device
    if (
      userRow.login_alert_enabled &&
      (totalPriorLogins || 0) > 0 &&
      (priorDeviceCount || 0) === 0
    ) {
      await emailService.sendNewDeviceLoginAlert({
        to: userRow.email,
        fullName: userRow.full_name,
        ipAddress,
        userAgent,
      });
    }

    await recordAuditLog({
      schoolId: issued.activeSchoolId,
      actorUserId: userRow.id,
      actorName: userRow.full_name,
      actorRole: primaryRole,
      module: 'Authentication',
      action: 'User signed in',
      targetEntity: 'session',
      targetId: issued.sessionId,
      req,
    });

    return {
      ...issued,
      subscriptionAccessMode,
    };
  },

  async refresh(rawRefreshToken: string, req: Request) {
    if (!rawRefreshToken) {
      throw new AppError(401, 'REFRESH_TOKEN_MISSING', 'Refresh token cookie is missing.');
    }

    const supabase = getSupabaseClient();
    const tokenHash = hashToken(rawRefreshToken);

    const { data: tokenRow, error } = await supabase
      .from('refresh_tokens')
      .select('*')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (error) throw sanitizePostgrestError(error);
    if (!tokenRow) {
      throw new AppError(401, 'REFRESH_TOKEN_INVALID', 'Invalid refresh token.');
    }

    // Reuse detection: if an already-revoked or already-rotated refresh token is replayed,
    // revoke the entire token family and session immediately.
    if (tokenRow.revoked_at || tokenRow.replaced_by_token_id) {
      await supabase
        .from('refresh_tokens')
        .update({ revoked_at: new Date().toISOString() })
        .eq('family_id', tokenRow.family_id);
      await supabase
        .from('user_sessions')
        .update({ is_revoked: true })
        .eq('id', tokenRow.session_id);
      throw new AppError(
        401,
        'REFRESH_TOKEN_REUSE_DETECTED',
        'Session terminated for security due to reused refresh token. Please sign in again.'
      );
    }

    if (new Date(tokenRow.expires_at).getTime() <= Date.now()) {
      throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh token has expired.');
    }

    const { data: sessionRow } = await supabase
      .from('user_sessions')
      .select('*')
      .eq('id', tokenRow.session_id)
      .maybeSingle();

    if (!sessionRow || sessionRow.is_revoked) {
      throw new AppError(401, 'SESSION_REVOKED', 'Session has been revoked.');
    }

    const { data: userRow } = await supabase
      .from('users')
      .select('*')
      .eq('id', tokenRow.user_id)
      .maybeSingle();

    if (!userRow || !userRow.is_active || userRow.status !== 'Active') {
      throw new AppError(403, 'ACCOUNT_INACTIVE', 'Account is inactive.');
    }

    const subCheck = await assertUserSubscriptionActive(
      userRow.id,
      userRow.email,
      sessionRow.active_school_id ? String(sessionRow.active_school_id) : null,
      { allowExpiredReadOnly: true }
    );

    // Rotate refresh token securely
    const nextRawRefresh = generateSecureToken(48);
    const nextRefreshHash = hashToken(nextRawRefresh);
    const nextExpiresAt = new Date(
      Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000
    );

    const { data: insertedNext, error: insErr } = await supabase
      .from('refresh_tokens')
      .insert({
        session_id: sessionRow.id,
        user_id: userRow.id,
        token_hash: nextRefreshHash,
        family_id: tokenRow.family_id,
        expires_at: nextExpiresAt.toISOString(),
      })
      .select('id')
      .single();

    if (insErr || !insertedNext) throw sanitizePostgrestError(insErr);

    await supabase
      .from('refresh_tokens')
      .update({
        revoked_at: new Date().toISOString(),
        replaced_by_token_id: insertedNext.id,
      })
      .eq('id', tokenRow.id);

    await supabase
      .from('user_sessions')
      .update({
        last_active_at: new Date().toISOString(),
        expires_at: nextExpiresAt.toISOString(),
      })
      .eq('id', sessionRow.id);

    const { data: memRows } = await supabase
      .from('school_memberships')
      .select('*')
      .eq('user_id', userRow.id)
      .eq('status', 'Active');

    const rawMemberships = (memRows || []).map((r) =>
      mapMembershipRow(r as Record<string, unknown>)
    );

    // Enforce exclusive owner lock on Super Admin memberships during token refresh too
    const ownerAllowed = isAllowedSuperAdminEmail(String(userRow.email));
    const isVerifiedSuperAdmin =
      ownerAllowed &&
      rawMemberships.some(
        (m) => m.schoolId === null && (m.roleName === 'Super Admin' || m.roleName === 'Platform Admin')
      );
    const memberships = isVerifiedSuperAdmin
      ? rawMemberships
      : rawMemberships.filter(
          (m) => !(m.schoolId === null && (m.roleName === 'Super Admin' || m.roleName === 'Platform Admin'))
        );

    const resolvedActiveSchoolId = isVerifiedSuperAdmin
      ? sessionRow.active_school_id || null
      : sessionRow.active_school_id &&
        memberships.some((m) => m.schoolId === sessionRow.active_school_id)
      ? String(sessionRow.active_school_id)
      : memberships.find((m) => Boolean(m.schoolId))?.schoolId || null;

    if (!isVerifiedSuperAdmin && !resolvedActiveSchoolId) {
      throw new AppError(
        403,
        'SCHOOL_MEMBERSHIP_REQUIRED',
        'No active school membership is assigned to this account.'
      );
    }

    const accessToken = signAccessToken({
      sub: userRow.id,
      email: userRow.email,
      sid: sessionRow.id,
      schoolId: resolvedActiveSchoolId,
    });

    return {
      accessToken,
      refreshToken: nextRawRefresh,
      refreshExpiresAt: nextExpiresAt,
      sessionId: sessionRow.id,
      user: {
        id: userRow.id,
        fullName: userRow.full_name,
        email: userRow.email,
        phone: userRow.phone || '',
        designation: userRow.designation || '',
        isEmailVerified: Boolean(userRow.is_email_verified),
        isActive: Boolean(userRow.is_active),
        status: userRow.status,
      },
      memberships,
      activeSchoolId: resolvedActiveSchoolId,
      subscriptionAccessMode: subCheck.accessMode,
    };
  },

  async logout(params: { sessionId?: string; rawRefreshToken?: string; userId?: string; actorName?: string; req: Request }) {
    const supabase = getSupabaseClient();
    const nowIso = new Date().toISOString();

    if (params.sessionId) {
      await supabase
        .from('user_sessions')
        .update({ is_revoked: true })
        .eq('id', params.sessionId);
      await supabase
        .from('refresh_tokens')
        .update({ revoked_at: nowIso })
        .eq('session_id', params.sessionId);
    } else if (params.rawRefreshToken) {
      const tokenHash = hashToken(params.rawRefreshToken);
      const { data: rt } = await supabase
        .from('refresh_tokens')
        .select('session_id')
        .eq('token_hash', tokenHash)
        .maybeSingle();
      if (rt?.session_id) {
        await supabase
          .from('user_sessions')
          .update({ is_revoked: true })
          .eq('id', rt.session_id);
        await supabase
          .from('refresh_tokens')
          .update({ revoked_at: nowIso })
          .eq('session_id', rt.session_id);
      }
    }

    if (params.userId) {
      await recordAuditLog({
        actorUserId: params.userId,
        actorName: params.actorName || 'User',
        actorRole: 'Authenticated User',
        module: 'Authentication',
        action: 'Signed out of active session',
        targetEntity: 'session',
        targetId: params.sessionId,
        req: params.req,
      });
    }
  },

  async logoutAllDevices(userId: string, actorName: string, req: Request) {
    const supabase = getSupabaseClient();
    const nowIso = new Date().toISOString();
    await supabase.from('user_sessions').update({ is_revoked: true }).eq('user_id', userId);
    await supabase
      .from('refresh_tokens')
      .update({ revoked_at: nowIso })
      .eq('user_id', userId)
      .is('revoked_at', null);

    await recordAuditLog({
      actorUserId: userId,
      actorName,
      actorRole: 'Authenticated User',
      module: 'Authentication',
      action: 'Logged out from all devices',
      targetEntity: 'user',
      targetId: userId,
      req,
    });
  },

  async forgotPassword(email: string, req: Request) {
    return this.sendOtp(email, 'password_reset', req);
  },

  async resetPassword(
    input: { email?: string; otp?: string; token?: string; newPassword: string },
    req: Request
  ) {
    const supabase = getSupabaseClient();
    const nowIso = new Date().toISOString();
    let targetUserId: string;

    if (input.email && input.otp) {
      const consumed = await consumeValidOtp({
        email: input.email,
        purpose: 'password_reset',
        code: input.otp,
      });
      targetUserId = consumed.userId;
    } else if (input.token) {
      const tokenHash = hashToken(input.token.trim());
      const { data: tokenRow, error } = await supabase
        .from('password_reset_tokens')
        .select('*')
        .eq('token_hash', tokenHash)
        .maybeSingle();

      if (error) throw sanitizePostgrestError(error);
      if (
        !tokenRow ||
        tokenRow.used_at ||
        new Date(tokenRow.expires_at).getTime() <= Date.now()
      ) {
        throw new AppError(400, 'INVALID_RESET_TOKEN', 'Password reset token is invalid or expired.');
      }

      await supabase
        .from('password_reset_tokens')
        .update({ used_at: nowIso })
        .eq('id', tokenRow.id);
      targetUserId = String(tokenRow.user_id);
    } else {
      throw new AppError(
        400,
        'RESET_PROOF_REQUIRED',
        'Please provide your email and 6-digit verification code to reset your password.'
      );
    }

    const passwordHash = await hashPassword(input.newPassword);

    const { data: userRow, error: userErr } = await supabase
      .from('users')
      .update({
        password_hash: passwordHash,
        is_email_verified: true,
        failed_login_attempts: 0,
        locked_until: null,
      })
      .eq('id', targetUserId)
      .select('*')
      .single();

    if (userErr || !userRow) throw sanitizePostgrestError(userErr);

    // Revoke all active sessions after password reset
    await supabase.from('user_sessions').update({ is_revoked: true }).eq('user_id', userRow.id);
    await supabase
      .from('refresh_tokens')
      .update({ revoked_at: nowIso })
      .eq('user_id', userRow.id)
      .is('revoked_at', null);

    await emailService.sendPasswordResetConfirmation(userRow.email, userRow.full_name);

    await recordAuditLog({
      actorUserId: userRow.id,
      actorName: userRow.full_name,
      actorRole: userRow.designation || 'User',
      module: 'Account',
      action: 'Password reset completed via verification code; all prior sessions revoked',
      targetEntity: 'user',
      targetId: userRow.id,
      req,
    });

    return { reset: true };
  },

  async changePassword(
    userId: string,
    currentSessionId: string,
    currentPassword: string,
    newPassword: string,
    req: Request
  ) {
    const supabase = getSupabaseClient();
    const { data: userRow, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !userRow) throw sanitizePostgrestError(error);

    const valid = await verifyPassword(userRow.password_hash, currentPassword);
    if (!valid) {
      throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect.');
    }

    const newHash = await hashPassword(newPassword);
    await supabase.from('users').update({ password_hash: newHash }).eq('id', userId);

    // Revoke all OTHER sessions so hijacked devices are evicted
    await supabase
      .from('user_sessions')
      .update({ is_revoked: true })
      .eq('user_id', userId)
      .neq('id', currentSessionId);

    await emailService.sendPasswordChangedNotification(userRow.email, userRow.full_name);

    await recordAuditLog({
      actorUserId: userRow.id,
      actorName: userRow.full_name,
      actorRole: userRow.designation || 'User',
      module: 'Account',
      action: 'Password changed by user',
      targetEntity: 'user',
      targetId: userRow.id,
      req,
    });

    return { updated: true };
  },

  async getDismissedNotifications(userId: string): Promise<string[]> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('users')
      .select('dismissed_notifications')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      // Safe fallback when migration 007 column has not been applied yet
      return [];
    }
    const raw = data?.dismissed_notifications;
    return Array.isArray(raw) ? raw.map((item) => String(item)) : [];
  },

  async setDismissedNotifications(userId: string, ids: string[]): Promise<string[]> {
    const clean = Array.from(new Set(ids.map((id) => String(id).trim()).filter(Boolean))).slice(0, 500);
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from('users')
      .update({ dismissed_notifications: clean })
      .eq('id', userId);

    if (error) {
      // Do not fail user UI if migration 007 column is pending in DB
      return clean;
    }
    return clean;
  },
};
