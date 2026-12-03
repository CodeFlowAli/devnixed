import { env } from '../config/env.ts';
import { logger } from '../utils/logger.ts';

export interface WhatsAppAlertPayload {
  to: string;
  body: string;
  metadata?: Record<string, unknown>;
}

export interface WhatsAppDeliveryResult {
  delivered: boolean;
  skipped?: boolean;
  messageId?: string;
  error?: string;
}

const testWhatsAppOutbox: Array<WhatsAppAlertPayload & { sentAt: string }> = [];

export function getTestWhatsAppOutbox() {
  return [...testWhatsAppOutbox];
}

export function clearTestWhatsAppOutbox() {
  testWhatsAppOutbox.length = 0;
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(env.WHATSAPP_API_TOKEN.trim() && env.WHATSAPP_PHONE_NUMBER_ID.trim());
}

function normalizeWhatsAppRecipient(raw: string): string {
  return raw.replace(/[^\d]/g, '').trim();
}

export async function sendWhatsAppMessage(
  payload: WhatsAppAlertPayload
): Promise<WhatsAppDeliveryResult> {
  const recipient = normalizeWhatsAppRecipient(payload.to);
  if (!recipient) {
    return { delivered: false, skipped: true, error: 'WhatsApp recipient phone not configured.' };
  }

  if (env.NODE_ENV === 'test') {
    testWhatsAppOutbox.push({
      to: recipient,
      body: payload.body,
      metadata: payload.metadata,
      sentAt: new Date().toISOString(),
    });
    return { delivered: true, messageId: `test-wa-${Date.now()}` };
  }

  if (!isWhatsAppConfigured()) {
    logger.info('WhatsApp alert skipped (WHATSAPP_API_TOKEN / WHATSAPP_PHONE_NUMBER_ID not configured)', {
      recipientSuffix: recipient.slice(-4),
    });
    return {
      delivered: false,
      skipped: true,
      error: 'WhatsApp API credentials are not configured in server environment.',
    };
  }

  const version = env.WHATSAPP_API_VERSION.trim() || 'v20.0';
  const endpoint = `https://graph.facebook.com/${encodeURIComponent(version)}/${encodeURIComponent(
    env.WHATSAPP_PHONE_NUMBER_ID.trim()
  )}/messages`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_API_TOKEN.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'text',
        text: {
          preview_url: false,
          body: payload.body.slice(0, 4096),
        },
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!response.ok) {
      const msg = data?.error?.message || `WhatsApp API returned HTTP ${response.status}`;
      logger.warn('WhatsApp alert delivery failed', {
        status: response.status,
        reason: msg,
      });
      return { delivered: false, error: msg };
    }

    return {
      delivered: true,
      messageId: data?.messages?.[0]?.id,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'WhatsApp network error';
    logger.warn('WhatsApp alert request failed', { reason: message });
    return { delivered: false, error: message };
  }
}

export async function sendSuperAdminNewSchoolWhatsAppAlert(params: {
  schoolName: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone?: string;
  city: string;
  plan: string;
  registeredAt: string;
}): Promise<WhatsAppDeliveryResult> {
  const target = env.SUPER_ADMIN_WHATSAPP_TO.trim() || env.SUPER_ADMIN_PHONE.trim();
  if (!target) {
    return { delivered: false, skipped: true, error: 'Super Admin WhatsApp number not configured.' };
  }

  const body = [
    'New School Registration — DevNixEdu',
    `School: ${params.schoolName}`,
    `Owner: ${params.ownerName}`,
    `Email: ${params.ownerEmail}`,
    `Phone: ${params.ownerPhone || 'Not provided'}`,
    `City: ${params.city}`,
    `Requested Plan: ${params.plan}`,
    'Status: PENDING SUPER ADMIN APPROVAL',
    `Registered: ${params.registeredAt}`,
  ].join('\n');

  return sendWhatsAppMessage({
    to: target,
    body,
    metadata: {
      event: 'school_registration',
      schoolName: params.schoolName,
      ownerEmail: params.ownerEmail,
    },
  });
}
