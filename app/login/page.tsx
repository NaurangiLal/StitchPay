'use client';

import { useState, useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import { createClient } from '@/lib/supabase/client';
import { signUpMerchant } from '@/lib/auth/signup';
import { CreditCard, Eye, EyeOff, ShieldCheck, User, Store, Gift, Wallet, ArrowLeft, MailCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

// Demo accounts map to the seeded app users, each backed by a real Supabase Auth
// account. Two merchants are included so data isolation is visible from login.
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

type Mode = 'signin' | 'signup' | 'forgot';

export default function LoginPage() {
  const { logout } = useAppStore();

  const [mode, setMode] = useState<Mode>('signin');

  // Shared fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Signup-only fields
  const [ownerName, setOwnerName] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get('reason');
    if (reason === 'unlinked') {
      setError('That account isn’t linked to a StitchPay merchant. Sign in with one of the demo accounts below.');
    } else if (reason === 'timeout') {
      setError('Your session could not be verified. Please sign in again.');
    } else if (reason === 'link-invalid') {
      setError('That link is invalid or has expired. Please request a new one.');
    }
  }, []);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setInfo(null);
  };

  // ── Sign in (password) ──
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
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

    // Hard navigation: guarantees the (app) layout mounts fresh and its
    // once-per-mount auth/store check re-runs (a soft router.replace can reuse
    // a stale instance — see the note in onboarding/page.tsx).
    window.location.href = '/dashboard';
  };

  // ── Create account (instant admin-create → sign in → onboarding) ──
  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    logout();

    try {
      await signUpMerchant({ ownerName, email, password });
    } catch (err) {
      setError((err as Error)?.message || 'Could not create your account. Please try again.');
      setIsLoading(false);
      return;
    }

    // Establish the session with the same credentials, then head to onboarding.
    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (signInError) {
      // Account exists but auto sign-in failed — send them to sign in manually.
      setInfo('Account created! Please sign in.');
      switchMode('signin');
      setIsLoading(false);
      return;
    }

    // Hard navigation — see the note above handleLogin's redirect.
    window.location.href = '/onboarding';
  };

  // ── Forgot password (email a reset link) ──
  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setIsLoading(true);

    const supabase = createClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });

    setIsLoading(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setInfo('If an account exists for that email, a password-reset link is on its way. Check your inbox (and spam).');
  };

  const handleQuickLogin = (account: (typeof DEMO_ACCOUNTS)[0]) => {
    setEmail(account.email);
    setPassword(DEMO_PASSWORD);
    setError(null);
  };

  // ── OAuth (Google) — redirects to the provider, then back to /auth/callback ──
  const handleOAuth = async (provider: 'google') => {
    setError(null);
    setInfo(null);
    setIsLoading(true);
    logout();
    const supabase = createClient();
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    // On success the browser navigates away to the provider; only errors return here.
    if (oauthError) {
      setError(
        /provider is not enabled/i.test(oauthError.message)
          ? 'Google sign-in isn’t configured yet. Use email for now.'
          : oauthError.message
      );
      setIsLoading(false);
    }
  };

  const inputCls =
    'w-full h-11 px-3.5 bg-surface-container-low border border-border-light rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary/10 outline-none font-sans transition-all-custom';

  return (
    <div className="min-h-screen flex font-geist bg-surface-bg">
      {/* ── Left: kirana hero panel (desktop only) ─────────────────────────── */}
      <aside className="hidden lg:flex lg:w-[54%] xl:w-[58%] relative overflow-hidden">
        <picture>
          <source srcSet="/kirana-store.webp" type="image/webp" />
          <img
            src="/kirana-store.jpeg"
            alt="A kirana shopkeeper accepting a digital payment from a customer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        </picture>
        <div className="absolute inset-0 bg-gradient-to-tr from-[#04302c]/95 via-primary/45 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#04302c]/85 via-transparent to-transparent" />

        <div className="relative z-10 flex flex-col justify-between w-full p-10 xl:p-14">
          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center justify-center w-10 h-10 bg-white/15 backdrop-blur-sm rounded-xl ring-1 ring-white/25">
              <CreditCard className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-white">
              Stitch<span className="text-teal-200">Pay</span>
            </span>
          </div>

          <div className="max-w-lg space-y-6">
            <div className="space-y-3">
              <h2 className="text-3xl xl:text-4xl font-extrabold leading-tight tracking-tight text-white drop-shadow-sm">
                Run your kirana like a company.
              </h2>
              <p className="text-sm xl:text-base text-teal-50/90 leading-relaxed font-sans max-w-md">
                Payments, loyalty, and daily insights — one simple console built
                for Indian retail. Track every rupee, reward every regular.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {[
                { icon: Wallet, label: 'UPI-ready payments' },
                { icon: Gift, label: 'Loyalty built-in' },
                { icon: Store, label: 'Multi-store' },
              ].map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/12 backdrop-blur-sm ring-1 ring-white/20 text-xs font-semibold text-white"
                >
                  <Icon className="w-3.5 h-3.5 text-teal-200" />
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* ── Right: auth forms ──────────────────────────────────────────────── */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8 overflow-y-auto">
        <div className="w-full max-w-md space-y-6 py-6">
          {/* Brand (mobile) */}
          <div className="text-center space-y-2">
            <div className="inline-flex lg:hidden items-center justify-center w-12 h-12 bg-primary rounded-xl mb-1">
              <CreditCard className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-on-surface">
              {mode === 'signup' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : 'Welcome back'}
            </h1>
            <p className="text-sm text-on-surface-variant font-sans">
              {mode === 'signup'
                ? 'Start managing your store in minutes'
                : mode === 'forgot'
                  ? 'We’ll email you a reset link'
                  : 'Sign in to your merchant console'}
            </p>
          </div>

          <div className="bg-surface-container-lowest border border-border-light rounded-2xl p-6 sm:p-7 shadow-soft space-y-4">
            {/* Tab switcher (hidden in forgot view) */}
            {mode !== 'forgot' && (
              <div className="grid grid-cols-2 gap-1 p-1 bg-surface-container-low rounded-lg">
                {(['signin', 'signup'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => switchMode(m)}
                    className={cn(
                      'h-9 rounded-md text-xs font-bold transition-all-custom cursor-pointer',
                      mode === m
                        ? 'bg-surface-container-lowest text-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    )}
                  >
                    {m === 'signin' ? 'Sign In' : 'Create Account'}
                  </button>
                ))}
              </div>
            )}

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-100 rounded-lg text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}
            {info && (
              <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-lg text-emerald-700 text-xs font-medium flex items-start gap-2">
                <MailCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{info}</span>
              </div>
            )}

            {/* ── Sign In ── */}
            {mode === 'signin' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Email Address</label>
                  <input type="email" required placeholder="e.g. shivansh@shauryafinance.com" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Password</label>
                    <button type="button" onClick={() => switchMode('forgot')} className="text-[11px] font-semibold text-primary hover:underline cursor-pointer">
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input type={showPassword ? 'text' : 'password'} required placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} className={cn(inputCls, 'pr-10')} />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 text-on-surface-variant hover:text-on-surface">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={isLoading} className="w-full h-11 bg-primary hover:bg-primary-hover disabled:bg-primary/60 text-white text-sm font-semibold rounded-lg shadow-sm transition-all-custom flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]">
                  {isLoading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Sign In'}
                </button>
              </form>
            )}

            {/* ── Create Account ── */}
            {mode === 'signup' && (
              <form onSubmit={handleSignup} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Your Name</label>
                  <input type="text" required maxLength={100} placeholder="e.g. Anil Sharma" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className={inputCls} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Email Address</label>
                  <input type="email" required placeholder="you@business.com" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Password</label>
                  <div className="relative">
                    <input type={showPassword ? 'text' : 'password'} required placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} className={cn(inputCls, 'pr-10')} />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 text-on-surface-variant hover:text-on-surface">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={isLoading} className="w-full h-11 bg-primary hover:bg-primary-hover disabled:bg-primary/60 text-white text-sm font-semibold rounded-lg shadow-sm transition-all-custom flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]">
                  {isLoading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Create Account'}
                </button>
                <p className="text-[10px] text-center text-on-surface-variant leading-relaxed">
                  You’ll set up your first store right after signing up.
                </p>
              </form>
            )}

            {/* ── Forgot Password ── */}
            {mode === 'forgot' && (
              <form onSubmit={handleForgot} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Email Address</label>
                  <input type="email" required placeholder="Enter your account email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
                </div>
                <button type="submit" disabled={isLoading} className="w-full h-11 bg-primary hover:bg-primary-hover disabled:bg-primary/60 text-white text-sm font-semibold rounded-lg shadow-sm transition-all-custom flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]">
                  {isLoading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Send reset link'}
                </button>
                <button type="button" onClick={() => switchMode('signin')} className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to sign in
                </button>
              </form>
            )}

            {/* Social sign-in (hidden in the forgot view) */}
            {mode !== 'forgot' && (
              <>
                <div className="flex items-center gap-3 pt-1">
                  <div className="h-px flex-1 bg-border-light" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">or continue with</span>
                  <div className="h-px flex-1 bg-border-light" />
                </div>
                <button
                  type="button"
                  onClick={() => handleOAuth('google')}
                  disabled={isLoading}
                  className="w-full h-11 flex items-center justify-center gap-2.5 border border-border-light rounded-lg text-sm font-semibold text-on-surface hover:bg-surface-container-low transition-all-custom cursor-pointer disabled:opacity-60 active:scale-[0.99]"
                >
                  <GoogleIcon className="w-4 h-4" />
                  Continue with Google
                </button>
              </>
            )}
          </div>

          {/* Demo accounts (sign-in only) */}
          {mode === 'signin' && (
            <div className="space-y-2.5">
              <p className="text-[10px] text-center text-on-surface-variant uppercase tracking-wider font-bold">Demo Accounts</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => handleQuickLogin(account)}
                    className={cn(
                      'p-3 border rounded-xl text-left transition-all-custom hover:shadow-sm cursor-pointer active:scale-[0.99]',
                      account.role === 'OWNER'
                        ? 'border-amber-200 bg-amber-50 hover:border-amber-300'
                        : 'border-sky-200 bg-sky-50 hover:border-sky-300'
                    )}
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      {account.role === 'OWNER' ? <ShieldCheck className="w-3.5 h-3.5 text-amber-700 shrink-0" /> : <User className="w-3.5 h-3.5 text-sky-700 shrink-0" />}
                      <span className={cn('text-[10px] font-bold uppercase tracking-wider', account.role === 'OWNER' ? 'text-amber-700' : 'text-sky-700')}>
                        {account.label}
                      </span>
                    </div>
                    <p className="text-[10px] text-on-surface-variant font-sans leading-relaxed">{account.description}</p>
                    <div className="mt-2 space-y-0.5">
                      <p className="text-[10px] font-mono text-on-surface truncate">{account.email}</p>
                      <p className="text-[10px] font-mono text-on-surface-variant">{DEMO_PASSWORD}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
