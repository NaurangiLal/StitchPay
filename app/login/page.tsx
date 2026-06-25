'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { CreditCard, Eye, EyeOff, ShieldCheck, User } from 'lucide-react';
import { cn } from '@/lib/utils';

// Hardcoded demo accounts
const DEMO_ACCOUNTS = [
  {
    id: 'u1-owner',
    email: 'admin@stitchpay.com',
    password: 'admin123',
    name: 'Shivansh Shaurya',
    role: 'OWNER' as const,
    label: 'Admin',
    description: 'Full access — can add/remove stores, manage staff, configure integrations.',
  },
  {
    id: 'u3-cashier',
    email: 'user@stitchpay.com',
    password: 'user123',
    name: 'Priya Patel',
    role: 'CASHIER' as const,
    label: 'Staff User',
    description: 'Standard access — record payments, view dashboard, manage customers.',
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAppStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    await new Promise((r) => setTimeout(r, 400)); // brief UX delay

    const account = DEMO_ACCOUNTS.find(
      (a) => a.email === email.trim().toLowerCase() && a.password === password
    );

    if (!account) {
      setError('Invalid email or password. Try the demo credentials below.');
      setIsLoading(false);
      return;
    }

    login(account.id, account.role, account.name);
    router.replace('/dashboard');
  };

  const handleQuickLogin = (account: typeof DEMO_ACCOUNTS[0]) => {
    setEmail(account.email);
    setPassword(account.password);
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
                placeholder="e.g. admin@stitchpay.com"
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
                key={account.id}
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
                  <p className="text-[10px] font-mono text-on-surface-variant">{account.password}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
