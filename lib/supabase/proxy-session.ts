import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// PUBLIC routes — everything else that the Proxy matcher runs on is protected by
// DEFAULT. This allowlist approach means a newly added route is protected unless
// it is explicitly made public here (safer than maintaining a list of protected
// prefixes, where forgetting to add a new route silently leaves it open).
const PUBLIC_ROUTES = ['/', '/login', '/auth/callback'];

/**
 * Refreshes the Supabase auth session cookie on every matched request and
 * performs an optimistic route guard:
 *   - unauthenticated users hitting any non-public route → redirected to /login
 *   - authenticated users hitting /login → redirected to /dashboard
 *
 * Note: we set refreshed cookies directly on a single `NextResponse.next()`
 * (rather than re-cloning with `{ request }`) — in this version of Next the
 * cloning form interferes with route resolution.
 */
export async function updateSession(request: NextRequest) {
  const response = NextResponse.next();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // IMPORTANT: do not run code between createServerClient and getUser().
  // getUser() revalidates the token and refreshes the session cookie.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_ROUTES.includes(path);

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  if (user && path === '/login') {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  return response;
}
