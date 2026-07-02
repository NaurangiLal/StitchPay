import { type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/proxy-session';

// NOTE: In this version of Next.js the `middleware` convention was renamed to
// `proxy` (file `proxy.ts`, exported function `proxy`). A `middleware.ts` file
// would be silently ignored. Proxy runs on the Node.js runtime by default,
// which is what @supabase/ssr needs.
export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Run on all request paths except:
     * - api routes
     * - _next/static and _next/image (build assets)
     * - favicon and common static image files
     * Server Actions POST to their own route, so keep this broad enough to
     * cover the app pages while still refreshing the session.
     */
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
