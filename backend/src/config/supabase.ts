import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from './env.ts';
import { AppError } from '../utils/errors.ts';

let cachedClient: SupabaseClient | null = null;
let testClientOverride: SupabaseClient | null = null;

/**
 * Allows automated Vitest integration tests (NODE_ENV === 'test') to inject
 * a deterministic Supabase-compatible mock client without needing live cloud credentials.
 */
export function setTestSupabaseClient(client: SupabaseClient | null): void {
  if (env.NODE_ENV !== 'test') {
    throw new Error('Test Supabase client override is only permitted in NODE_ENV=test.');
  }
  testClientOverride = client;
}

/**
 * Returns the server-only Supabase PostgreSQL & Storage client using
 * SUPABASE_SERVICE_ROLE_KEY. Because the service role bypasses RLS,
 * every repository method MUST enforce strict school_id tenant filtering.
 */
export function getSupabaseClient(): SupabaseClient {
  if (env.NODE_ENV === 'test' && testClientOverride) {
    return testClientOverride;
  }

  if (!isSupabaseConfigured()) {
    throw new AppError(
      503,
      'SUPABASE_NOT_CONFIGURED',
      'Supabase database and storage are not configured yet. Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your server environment variables and run the SQL migrations in backend/supabase/migrations/.',
      {
        requiredEnv: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'],
        migrationsPath: 'backend/supabase/migrations/',
      }
    );
  }

  if (!cachedClient) {
    cachedClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
      global: {
        headers: {
          'X-Client-Info': 'devnixedu-backend-service-role',
        },
      },
    });
  }

  return cachedClient;
}
