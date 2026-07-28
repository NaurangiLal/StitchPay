import { createClient } from '@supabase/supabase-js';

/**
 * Server-only Supabase ADMIN client (service-role key, full access).
 *
 * NEVER import this into a Client Component — it is only used inside Server
 * Actions / Route Handlers (e.g. instant signup). The service-role key has no
 * NEXT_PUBLIC_ prefix, so it is never exposed to the browser bundle; keeping the
 * import strictly server-side is defence-in-depth on top of that.
 */
export function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error('Supabase admin is not configured (missing SUPABASE_SERVICE_ROLE_KEY).');
  }
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
