import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { prisma } from '@/lib/db';
import type { User } from '@/types';

/**
 * The raw Supabase auth user for the current request (or null). `getUser()`
 * revalidates the JWT with Supabase, so this is a trustworthy check — not just
 * a cookie read. Memoized per-request with React `cache`.
 */
export const getAuthUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

/**
 * Guard for Server Actions: throws if there is no authenticated session.
 * Every data action calls this so the Proxy is never the only line of defense
 * (Server Actions are directly-callable POST endpoints).
 */
export async function requireSession() {
  const user = await getAuthUser();
  if (!user) {
    throw new Error('Not authenticated. Please sign in.');
  }
  return user;
}

/**
 * Resolves the Supabase auth user to the app's `User` record (which carries
 * role, merchant, and assigned-store scope) via the `supabaseUserId` link.
 * Returns null if not signed in or not yet linked.
 */
export const getCurrentAppUser = cache(async (): Promise<User | null> => {
  const authUser = await getAuthUser();
  if (!authUser || !prisma) return null;

  const u: any = await (prisma.user.findUnique as any)({
    where: { supabaseUserId: authUser.id },
    include: { assignedStores: true },
  });
  if (!u) return null;

  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    merchantId: u.merchantId,
    assignedStoreIds: (u.assignedStores ?? []).map((s: any) => s.id),
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
});
