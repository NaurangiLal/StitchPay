import { createBrowserClient } from '@supabase/ssr';

/**
 * Supabase client for use in Client Components (e.g. the login form).
 * @supabase/ssr stores the session in cookies (not localStorage), so a session
 * created here is readable by the server (Proxy, Server Actions).
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
