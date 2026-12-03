import argon2 from 'argon2';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.ts';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  sid: string;
  schoolId?: string | null;
  type: 'access';
}

/**
 * Hash user password using Argon2id (OWASP recommended parameters).
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, {
    type: argon2.argon2id,
    memoryCost: 19456, // 19 MiB
    timeCost: 2,
    parallelism: 1,
  });
}

/**
 * Constant-time Argon2id password verification.
 */
export async function verifyPassword(hash: string, plainPassword: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plainPassword);
  } catch {
    return false;
  }
}

/**
 * Generates a cryptographically strong opaque token (for refresh, email verify, password reset).
 */
export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Generates a cryptographically secure numeric OTP code (default 6 digits).
 */
export function generateNumericOtp(digits = 6): string {
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits);
  return String(crypto.randomInt(min, max));
}

/**
 * Computes a deterministic SHA-256 hex digest for storing tokens safely in PostgreSQL.
 */
export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Signs a short-lived JWT access token (never stored in localStorage by frontend).
 */
export function signAccessToken(payload: Omit<AccessTokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'access' }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    issuer: 'devnixedu-api',
    audience: 'devnixedu-client',
  });
}

/**
 * Verifies a JWT access token and returns its decoded payload.
 */
export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'devnixedu-api',
    audience: 'devnixedu-client',
  }) as AccessTokenPayload;

  if (!decoded || decoded.type !== 'access' || !decoded.sub || !decoded.sid) {
    throw new Error('Invalid access token payload');
  }
  return decoded;
}

/**
 * Creates a non-PII device fingerprint hash for new-device security alerts.
 */
export function buildDeviceFingerprint(userAgent: string, ipAddress: string): string {
  const normalizedIp = ipAddress.split('.').slice(0, 3).join('.'); // coarse subnet
  return crypto
    .createHash('sha256')
    .update(`${userAgent.toLowerCase().slice(0, 180)}::${normalizedIp}`)
    .digest('hex')
    .slice(0, 24);
}

/**
 * Sanitizes an uploaded filename to prevent path traversal or invalid storage paths.
 */
export function sanitizeStorageFilename(originalName: string): string {
  const base = originalName.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_{2,}/g, '_');
  const trimmed = base.replace(/^\.+/, '').slice(-80) || 'file';
  return `${crypto.randomUUID()}-${trimmed}`;
}
