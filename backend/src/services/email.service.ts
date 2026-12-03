import nodemailer, { Transporter } from 'nodemailer';
import { env, isSmtpConfigured, resolveFrontendUrl } from '../config/env.ts';
import { logger } from '../utils/logger.ts';
import {
  buildAnnouncementEmail,
  buildEmailChangeVerificationEmail,
  buildExamScheduleAlertEmail,
  buildInvitationEmail,
  buildNewDeviceLoginEmail,
  buildOtpEmail,
  buildPasswordChangedEmail,
  buildPasswordResetConfirmationEmail,
  buildPasswordResetEmail,
  buildSubscriptionActivatedEmail,
  buildSuperAdminActionNoticeEmail,
  buildSuperAdminNewSchoolAlertEmail,
  buildVerificationEmail,
  buildWelcomeEmail,
  OtpEmailPurpose,
} from '../emails/templates.ts';

type OriginRequestLike = {
  headers?: Record<string, string | string[] | undefined>;
  protocol?: string;
};

export interface OutboundEmailRecord {
  to: string;
  subject: string;
  text: string;
  html: string;
  sentAt: string;
  delivered: boolean;
}

let cachedTransporter: Transporter | null = null;
const testOutbox: OutboundEmailRecord[] = [];

export function getTestEmailOutbox(): OutboundEmailRecord[] {
  return testOutbox;
}

export function clearTestEmailOutbox(): void {
  testOutbox.length = 0;
}

function getTransporter(): Transporter | null {
  if (!isSmtpConfigured()) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE || env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASSWORD,
      },
      pool: true,
      maxConnections: 5,
      connectionTimeout: 10000,
    });
  }
  return cachedTransporter;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sendMail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ delivered: boolean; skipped?: boolean; error?: string }> {
  if (env.NODE_ENV === 'test') {
    testOutbox.push({
      ...params,
      sentAt: new Date().toISOString(),
      delivered: true,
    });
    return { delivered: true };
  }

  const transporter = getTransporter();
  if (!transporter) {
    logger.warn('SMTP credentials are not configured; skipping outbound email dispatch.', {
      to: params.to,
      subject: params.subject,
    });
    return { delivered: false, skipped: true };
  }

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await transporter.sendMail({
        from: `"${env.EMAIL_FROM_NAME}" <${env.EMAIL_FROM}>`,
        to: params.to,
        subject: params.subject,
        html: params.html,
        text: params.text,
      });
      logger.info('Email delivered via SMTP', { to: params.to, subject: params.subject });
      return { delivered: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown SMTP error';
      logger.warn(`SMTP send attempt ${attempt}/${maxAttempts} failed`, {
        to: params.to,
        subject: params.subject,
        reason: msg,
      });
      if (attempt < maxAttempts) {
        await sleep(attempt * 500);
      } else {
        return { delivered: false, error: msg };
      }
    }
  }
  return { delivered: false };
}

export const emailService = {
  async sendVerificationEmail(to: string, fullName: string, token: string, req?: OriginRequestLike) {
    const baseUrl = resolveFrontendUrl(req);
    const verifyUrl = `${baseUrl}/?authAction=verify-email&token=${encodeURIComponent(token)}`;
    const content = buildVerificationEmail({ fullName, verifyUrl, token, expiresHours: 24 });
    return sendMail({ to, ...content });
  },

  async sendWelcomeEmail(
    to: string,
    fullName: string,
    roleName: string,
    schoolName?: string,
    req?: OriginRequestLike
  ) {
    const baseUrl = resolveFrontendUrl(req);
    const loginUrl = `${baseUrl}/?authAction=login`;
    const content = buildWelcomeEmail({ fullName, roleName, schoolName, loginUrl });
    return sendMail({ to, ...content });
  },

  async sendPasswordResetEmail(
    to: string,
    fullName: string,
    token: string,
    req?: OriginRequestLike
  ) {
    const baseUrl = resolveFrontendUrl(req);
    const resetUrl = `${baseUrl}/?authAction=reset-password&token=${encodeURIComponent(token)}`;
    const content = buildPasswordResetEmail({ fullName, resetUrl, token, expiresMinutes: 60 });
    return sendMail({ to, ...content });
  },

  async sendPasswordResetConfirmation(to: string, fullName: string, req?: OriginRequestLike) {
    const baseUrl = resolveFrontendUrl(req);
    const loginUrl = `${baseUrl}/?authAction=login`;
    const content = buildPasswordResetConfirmationEmail({ fullName, loginUrl });
    return sendMail({ to, ...content });
  },

  async sendPasswordChangedNotification(to: string, fullName: string) {
    const content = buildPasswordChangedEmail({ fullName, timestamp: new Date().toUTCString() });
    return sendMail({ to, ...content });
  },

  async sendRoleInvitationEmail(params: {
    to: string;
    fullName: string;
    roleName: string;
    schoolName: string;
    invitedBy: string;
    temporaryPassword?: string;
    req?: OriginRequestLike;
  }) {
    const baseUrl = resolveFrontendUrl(params.req);
    const loginUrl = `${baseUrl}/?authAction=login`;
    const content = buildInvitationEmail({
      fullName: params.fullName,
      roleName: params.roleName,
      schoolName: params.schoolName,
      invitedBy: params.invitedBy,
      loginUrl,
      loginEmail: params.to,
      temporaryPassword: params.temporaryPassword,
    });
    return sendMail({ to: params.to, ...content });
  },

  async sendSubscriptionActivatedEmail(params: {
    to: string;
    fullName: string;
    schoolName: string;
    planName: string;
    durationDays: number;
    subscriptionEnd: string;
    req?: OriginRequestLike;
  }) {
    const baseUrl = resolveFrontendUrl(params.req);
    const loginUrl = `${baseUrl}/?authAction=login`;
    const content = buildSubscriptionActivatedEmail({
      fullName: params.fullName,
      schoolName: params.schoolName,
      planName: params.planName,
      durationDays: params.durationDays,
      subscriptionEnd: params.subscriptionEnd,
      loginUrl,
    });
    return sendMail({ to: params.to, ...content });
  },

  async sendNewDeviceLoginAlert(params: {
    to: string;
    fullName: string;
    ipAddress: string;
    userAgent: string;
  }) {
    if (!env.LOGIN_SECURITY_ALERTS_ENABLED) return { delivered: false, skipped: true };
    const content = buildNewDeviceLoginEmail({
      fullName: params.fullName,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      timestamp: new Date().toUTCString(),
    });
    return sendMail({ to: params.to, ...content });
  },

  async sendOtpEmail(params: {
    to: string;
    fullName: string;
    otpCode: string;
    purpose: OtpEmailPurpose;
    expiresMinutes?: number;
  }) {
    const content = buildOtpEmail({
      fullName: params.fullName,
      otpCode: params.otpCode,
      purpose: params.purpose,
      expiresMinutes: params.expiresMinutes ?? env.OTP_EXPIRES_MINUTES,
    });
    return sendMail({ to: params.to, ...content });
  },

  async sendExamScheduleAlert(params: {
    to: string;
    recipientName: string;
    schoolName: string;
    examTitle: string;
    examType: string;
    className: string;
    startDate: string;
    endDate: string;
    totalMarks: number;
    passingMarks: number;
    req?: OriginRequestLike;
  }) {
    const baseUrl = resolveFrontendUrl(params.req);
    const loginUrl = `${baseUrl}/?authAction=login`;
    const content = buildExamScheduleAlertEmail({
      recipientName: params.recipientName,
      schoolName: params.schoolName,
      examTitle: params.examTitle,
      examType: params.examType,
      className: params.className,
      startDate: params.startDate,
      endDate: params.endDate,
      totalMarks: params.totalMarks,
      passingMarks: params.passingMarks,
      loginUrl,
    });
    return sendMail({ to: params.to, ...content });
  },

  async sendAnnouncementNotification(params: {
    to: string;
    recipientName: string;
    schoolName: string;
    title: string;
    message: string;
    priority: string;
    audience: string;
    authorName: string;
    req?: OriginRequestLike;
  }) {
    const baseUrl = resolveFrontendUrl(params.req);
    const loginUrl = `${baseUrl}/?authAction=login`;
    const content = buildAnnouncementEmail({
      recipientName: params.recipientName,
      schoolName: params.schoolName,
      title: params.title,
      message: params.message,
      priority: params.priority,
      audience: params.audience,
      authorName: params.authorName,
      loginUrl,
    });
    return sendMail({ to: params.to, ...content });
  },

  async sendSuperAdminNewSchoolAlert(params: {
    to: string;
    schoolName: string;
    ownerName: string;
    ownerEmail: string;
    ownerPhone?: string;
    city: string;
    plan: string;
    registeredAt: string;
    req?: OriginRequestLike;
  }) {
    const baseUrl = resolveFrontendUrl(params.req);
    const dashboardUrl = `${baseUrl}/?authAction=login`;
    const content = buildSuperAdminNewSchoolAlertEmail({
      schoolName: params.schoolName,
      ownerName: params.ownerName,
      ownerEmail: params.ownerEmail,
      ownerPhone: params.ownerPhone,
      city: params.city,
      plan: params.plan,
      registeredAt: params.registeredAt,
      dashboardUrl,
    });
    return sendMail({ to: params.to, ...content });
  },

  async sendSuperAdminActionNotice(params: {
    to: string;
    recipientName: string;
    schoolName: string;
    actionTitle: string;
    summary: string;
    details: string[];
    req?: OriginRequestLike;
  }) {
    const baseUrl = resolveFrontendUrl(params.req);
    const loginUrl = `${baseUrl}/?authAction=login`;
    const content = buildSuperAdminActionNoticeEmail({
      recipientName: params.recipientName,
      schoolName: params.schoolName,
      actionTitle: params.actionTitle,
      summary: params.summary,
      details: params.details,
      loginUrl,
    });
    return sendMail({ to: params.to, ...content });
  },

  async sendEmailChangeVerification(params: {
    to: string;
    fullName: string;
    newEmail: string;
    otpCode: string;
    expiresMinutes?: number;
  }) {
    const content = buildEmailChangeVerificationEmail({
      fullName: params.fullName,
      newEmail: params.newEmail,
      otpCode: params.otpCode,
      expiresMinutes: params.expiresMinutes ?? env.OTP_EXPIRES_MINUTES,
    });
    return sendMail({ to: params.to, ...content });
  },
};

export const sendEmail = sendMail;

