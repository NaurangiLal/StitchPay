'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { createClient } from '@/lib/supabase/client';
import { CreditCard, Eye, EyeOff, ShieldCheck, User } from 'lucide-react';
import { cn } from '@/lib/utils';

// Demo accounts map to the seeded app users, each backed by a real Supabase Auth
// account. Two merchants are included so data isolation is visible from login.
// All share the same demo password (set during provisioning).
const DEMO_PASSWORD = 'stitchpay123';
const DEMO_ACCOUNTS = [
  {
    email: 'shivansh@shauryafinance.com',
    role: 'OWNER' as const,
    label: 'Owner · Shaurya',
    description: 'Merchant A owner — sees all Shaurya Finance stores, staff, and settings.',
  },
  {
    email: 'priya@shauryafinance.com',
    role: 'CASHIER' as const,
    label: 'Cashier · Shaurya',
    description: 'Merchant A cashier — restricted to assigned store only.',
  },
  {
    email: 'neha@vermaretail.com',
    role: 'OWNER' as const,
    label: 'Owner · Verma',
    description: 'Merchant B owner — sees only Verma Retail stores and data.',
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { logout } = useAppStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Surface why the app bounced back to login (e.g. a Supabase session that
  // isn't linked to a StitchPay merchant account, which otherwise loops).
  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get('reason');
    if (reason === 'unlinked') {
      setError('That account isn’t linked to a StitchPay merchant. Sign in with one of the demo accounts below.');
    } else if (reason === 'timeout') {
      setError('Your session could not be verified. Please sign in again.');
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    // Clear any stale client identity before establishing a real session.
    logout();

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (signInError) {
      setError(
        signInError.message === 'Invalid login credentials'
          ? 'Invalid email or password. Try the demo credentials below.'
          : signInError.message
      );
      setIsLoading(false);
      return;
    }

    // Session cookie is now set. The app layout hydrates identity from the
    // server session; refresh so the Proxy/server sees the new cookie.
    router.replace('/dashboard');
    router.refresh();
  };

  const handleQuickLogin = (account: (typeof DEMO_ACCOUNTS)[0]) => {
    setEmail(account.email);
    setPassword(DEMO_PASSWORD);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-surface-bg flex items-center justify-center p-4 font-geist">
      <div className="w-full max-w-md space-y-6">

        {/* Brand */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 bg-primary rounded-xl mb-2">
            <CreditCard className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-on-surface">
            Stitch<span className="text-primary">Pay</span>
          </h1>
          <p className="text-sm text-on-surface-variant font-sans">Sign in to your merchant console</p>
        </div>

        {/* Login Form */}
        <div className="bg-surface-container-lowest border border-border-light rounded-xl p-6 shadow-soft space-y-4">
          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-100 rounded-lg text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Email Address</label>
              <input
                type="email"
                required
                placeholder="e.g. shivansh@shauryafinance.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-sm focus:border-primary focus:ring-1 focus:ring-primary/10 outline-none font-sans"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-10 px-3 pr-10 bg-surface-container-low border border-border-light rounded-md text-sm focus:border-primary focus:ring-1 focus:ring-primary/10 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-on-surface-variant hover:text-on-surface"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-10 bg-primary hover:bg-primary-hover disabled:bg-primary/60 text-white text-sm font-semibold rounded-md shadow-sm transition-all-custom flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                'Sign In'
              )}
            </button>
          </form>
        </div>

        {/* Quick Login Cards */}
        <div className="space-y-2">
          <p className="text-[10px] text-center text-on-surface-variant uppercase tracking-wider font-bold">Demo Accounts</p>
          <div className="grid grid-cols-2 gap-3">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => handleQuickLogin(account)}
                className={cn(
                  "p-3 border rounded-xl text-left transition-all-custom hover:shadow-sm cursor-pointer",
                  account.role === 'OWNER'
                    ? "border-amber-200 bg-amber-50 hover:border-amber-300"
                    : "border-sky-200 bg-sky-50 hover:border-sky-300"
                )}
              >
                <div className="flex items-center gap-1.5 mb-1">
                  {account.role === 'OWNER'
                    ? <ShieldCheck className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    : <User className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                  }
                  <span className={cn(
                    "text-[10px] font-bold uppercase tracking-wider",
                    account.role === 'OWNER' ? "text-amber-700" : "text-sky-700"
                  )}>
                    {account.label}
                  </span>
                </div>
                <p className="text-[10px] text-on-surface-variant font-sans leading-relaxed">{account.description}</p>
                <div className="mt-2 space-y-0.5">
                  <p className="text-[10px] font-mono text-on-surface">{account.email}</p>
                  <p className="text-[10px] font-mono text-on-surface-variant">{DEMO_PASSWORD}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
