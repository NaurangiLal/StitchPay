'use server';

// Server Actions the client uses for auth. Sign-in itself happens client-side
// via the browser Supabase client (which sets the session cookie); these cover
// reading the current identity and clearing the session.

import { createClient } from '@/lib/supabase/server';
import { getCurrentAppUser } from './session';
import type { User } from '@/types';

/** The app User for the current session (role/merchant/store scope), or null. */
export async function getCurrentUser(): Promise<User | null> {
  return getCurrentAppUser();
}

/** Clears the Supabase session cookie on the server. */
export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
}
