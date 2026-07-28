import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ensureAppUser } from '@/lib/auth/provision';

/**
 * Exchanges an emailed auth `code` for a session cookie, then redirects.
 * Used by the password-recovery flow (and, later, OAuth sign-in). The `next`
 * param controls where to land after the session is established.
 *
 * This route is public (no session yet during the exchange) — see PUBLIC_ROUTES
 * in lib/supabase/proxy-session.ts.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/dashboard';

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      // Provision/link the app-side Merchant + User for first-time OAuth users
      // (no-op for already-linked accounts, e.g. the password-reset flow).
      try {
        await ensureAppUser(data.user);
      } catch (e) {
        console.error('ensureAppUser failed in /auth/callback:', e);
        return NextResponse.redirect(`${origin}/login?reason=link-invalid`);
      }
      // Only allow relative in-app destinations (avoid open redirect).
      const dest = next.startsWith('/') ? next : '/dashboard';
      return NextResponse.redirect(`${origin}${dest}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?reason=link-invalid`);
}
