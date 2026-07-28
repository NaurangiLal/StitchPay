'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/layout/sidebar';
import Navbar from '@/components/layout/navbar';
import RecordPaymentModal from '@/components/modals/record-payment-modal';
import { useAppStore } from '@/lib/store';
import * as dbService from '@/lib/actions';
import { getCurrentUser } from '@/lib/auth/actions';
import { createClient } from '@/lib/supabase/client';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isLoggedIn, setStores, setStoreId, setActiveUser, login, logout } = useAppStore();
  const router = useRouter();

  // Verify the real Supabase session on the server, then hydrate client identity.
  // localStorage is NOT trusted for auth — the server session is the source of truth.
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    // Sign out any (possibly orphan) session and return to login.
    // Called when there's no linked app user — this also breaks a potential
    // redirect loop: a valid Supabase session that isn't linked to an app User
    // would otherwise bounce between Proxy (/login→/dashboard) and this layout
    // (/dashboard→/login) forever, showing a permanent spinner.
    const bailToLogin = async (reason?: string) => {
      try {
        await createClient().auth.signOut();
      } catch {
        /* ignore */
      }
      logout();
      if (!cancelled) router.replace(reason ? `/login?reason=${reason}` : '/login');
    };

    // Safety net: never let the spinner hang indefinitely.
    const timeout = setTimeout(() => {
      if (!cancelled && useAppStore.getState().isLoggedIn === false) {
        void bailToLogin('timeout');
      }
    }, 10000);

    (async () => {
      try {
        // getStoresForUser resolves the acting user from the session server-side
        // (it ignores the id argument), so this doesn't need to wait on
        // getCurrentUser() first — running both in parallel shaves a full
        // round-trip off every page's initial load. allSettled (not all): an
        // unlinked session makes getStoresForUser reject too, and that's the
        // same case the `!user` branch below already handles specifically —
        // a plain Promise.all would let that rejection skip past it.
        const [userResult, storesResult] = await Promise.allSettled([
          getCurrentUser(),
          dbService.getStoresForUser(''),
        ]);
        if (cancelled) return;

        const user = userResult.status === 'fulfilled' ? userResult.value : null;
        if (!user) {
          // Not signed in, OR signed in as a Supabase account with no matching
          // app user (e.g. a leftover/unlinked auth user).
          await bailToLogin('unlinked');
          return;
        }

        // A linked user but a genuinely failed stores fetch (e.g. a transient
        // DB error) is a real error, not "no stores yet" — surface it via the
        // outer catch rather than misclassifying as a brand-new merchant.
        if (storesResult.status === 'rejected') {
          throw storesResult.reason;
        }
        const visible = storesResult.value;

        setActiveUser(user);
        login(user.id, user.role, user.name);

        // A brand-new merchant has no stores yet — onboarding is mandatory before
        // the app is usable, so route them there (they can't reach the dashboard
        // until they've created a store).
        if (visible.length === 0) {
          if (!cancelled) router.replace('/onboarding');
          return;
        }

        setStores(visible);
        const activeStoreId = useAppStore.getState().currentStoreId;
        if (!visible.some((s) => s.id === activeStoreId)) {
          setStoreId(visible[0].id);
        }
        setChecking(false);
      } catch {
        await bailToLogin();
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (checking || !isLoggedIn) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-surface-bg">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-surface-bg text-on-surface">
      <Sidebar
        isMobileOpen={isMobileMenuOpen}
        onMobileClose={() => setIsMobileMenuOpen(false)}
      />
      <div className="flex flex-col flex-1 min-w-0">
        <Navbar onMobileMenuOpen={() => setIsMobileMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8 md:py-8">
          <div className="max-w-[1440px] mx-auto w-full">
            {children}
          </div>
        </main>
      </div>
      <RecordPaymentModal />
    </div>
  );
}
