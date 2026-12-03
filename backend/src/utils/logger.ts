const SENSITIVE_KEYS = new Set([
  'password',
  'newpassword',
  'currentpassword',
  'passwordhash',
  'password_hash',
  'token',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'cookie',
  'smtp_password',
  'supabase_service_role_key',
  'jwt_access_secret',
  'jwt_refresh_secret',
]);

export function redactSensitive(input: unknown): unknown {
  if (input === null || input === undefined) return input;
  if (typeof input !== 'object') return input;
  if (Array.isArray(input)) return input.map(redactSensitive);

  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      output[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      output[key] = redactSensitive(value);
    } else {
      output[key] = value;
    }
  }
  return output;
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV === 'test') return;
    const payload = meta ? ` ${JSON.stringify(redactSensitive(meta))}` : '';
    console.info(`[DevNixEdu API] ${message}${payload}`);
  },
  warn(message: string, meta?: Record<string, unknown>) {
    if (process.env.NODE_ENV === 'test') return;
    const payload = meta ? ` ${JSON.stringify(redactSensitive(meta))}` : '';
    console.warn(`[DevNixEdu API] WARN: ${message}${payload}`);
  },
  error(message: string, meta?: Record<string, unknown>) {
    const payload = meta ? ` ${JSON.stringify(redactSensitive(meta))}` : '';
    console.error(`[DevNixEdu API] ERROR: ${message}${payload}`);
  },
};
