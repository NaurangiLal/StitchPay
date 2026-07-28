'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import * as dbService from '@/lib/actions';
import { getCurrentUser } from '@/lib/auth/actions';
import { createClient } from '@/lib/supabase/client';
import { CreditCard, Store, MapPin, Phone, LogOut, Loader2 } from 'lucide-react';

// First-run onboarding. A brand-new merchant has no stores yet, and most of the
// app needs an active store — so this step is mandatory:
//   - the (app) layout redirects any signed-in user with 0 stores here;
//   - this page redirects merchants who already have a store to /dashboard.
export default function OnboardingPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [ownerName, setOwnerName] = useState('');

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const user = await getCurrentUser();
      if (cancelled) return;
      if (!user) {
        router.replace('/login');
        return;
      }
      setOwnerName(user.name);
      const stores = await dbService.getStoresForUser(user.id);
      if (cancelled) return;
      if (stores.length > 0) {
        router.replace('/dashboard');
        return;
      }
      setChecking(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Please give your store a name.');
      return;
    }
    setSaving(true);
    try {
      // merchantId is derived from the session server-side; the value here is ignored.
      await dbService.createStore({
        name: name.trim(),
        address: address.trim() || null,
        phone: phone.trim() || null,
        merchantId: '',
      });
      // Hard navigation (not router.replace): the (app) layout's auth/store
      // check runs once per mount (useEffect with an empty dep array). A soft
      // client-side transition can land back on a previously-visited /dashboard
      // instance without that effect re-running, leaving the loading spinner
      // stuck until a manual refresh. A full navigation guarantees a fresh
      // mount, so the newly-created store is picked up immediately.
      window.location.href = '/dashboard';
    } catch (err) {
      setError((err as Error)?.message || 'Could not create the store. Please try again.');
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await createClient().auth.signOut();
    } catch {
      /* ignore */
    }
    router.replace('/login');
    router.refresh();
  };

  if (checking) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-surface-bg">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-surface-bg font-geist">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 bg-primary rounded-xl mb-1">
            <CreditCard className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-on-surface">
            Welcome{ownerName ? `, ${ownerName.split(' ')[0]}` : ''} 👋
          </h1>
          <p className="text-sm text-on-surface-variant font-sans">
            Let’s set up your first store to get started. You can add more later in Settings.
          </p>
        </div>

        <div className="bg-surface-container-lowest border border-border-light rounded-2xl p-6 sm:p-7 shadow-soft">
          <div className="flex items-center gap-2 mb-5">
            <div className="p-2 bg-primary/10 text-primary rounded-lg">
              <Store className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold text-on-surface">Create your first store</h2>
          </div>

          <form onSubmit={handleCreate} className="space-y-4">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-100 rounded-lg text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">
                Store Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={100}
                placeholder="e.g. Sharma General Store"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 px-3.5 bg-surface-container-low border border-border-light rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none transition-all-custom"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider flex items-center gap-1">
                <MapPin className="w-3 h-3" /> Address <span className="text-on-surface-variant/60 normal-case font-normal">(optional)</span>
              </label>
              <input
                type="text"
                maxLength={255}
                placeholder="Shop no., street, city"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full h-11 px-3.5 bg-surface-container-low border border-border-light rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none transition-all-custom"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider flex items-center gap-1">
                <Phone className="w-3 h-3" /> Phone <span className="text-on-surface-variant/60 normal-case font-normal">(optional)</span>
              </label>
              <input
                type="tel"
                maxLength={20}
                placeholder="10-digit mobile number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-11 px-3.5 bg-surface-container-low border border-border-light rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none transition-all-custom"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full h-11 bg-primary hover:bg-primary-hover disabled:bg-primary/60 text-white text-sm font-semibold rounded-lg shadow-sm transition-all-custom flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating…
                </>
              ) : (
                'Create store & continue'
              )}
            </button>
          </form>
        </div>

        <button
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-1.5 text-xs text-on-surface-variant hover:text-on-surface transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );
}
