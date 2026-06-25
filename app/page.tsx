'use client';

import Link from 'next/link';
import { 
  ArrowRight, 
  CreditCard, 
  Sparkles, 
  Users, 
  Gift, 
  Zap, 
  ShieldCheck, 
  Check, 
  ChevronRight,
  TrendingUp,
  Receipt,
  Percent,
  IndianRupee
} from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="bg-surface-bg text-on-surface min-h-screen flex flex-col font-geist antialiased">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-surface-container-lowest/80 backdrop-blur-md border-b border-border-light h-16 flex items-center px-4 md:px-8 justify-between">
        <div className="flex items-center gap-2">
          <div className="bg-primary text-white p-1.5 rounded-md flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </div>
          <span className="font-semibold text-lg tracking-tight">
            Stitch<span className="text-primary font-bold">Pay</span>
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-on-surface-variant">
          <a href="#features" className="hover:text-primary transition-colors">Features</a>
          <a href="#pricing" className="hover:text-primary transition-colors">Pricing</a>
          <a href="#metrics" className="hover:text-primary transition-colors">Why Stitch</a>
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary-hover text-white rounded-md text-sm font-semibold shadow-sm transition-all-custom cursor-pointer"
          >
            <span>Merchant Console</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative py-20 md:py-28 px-4 md:px-8 flex flex-col items-center text-center overflow-hidden border-b border-border-light bg-radial-[circle_at_center,var(--color-surface-container-low)_0%,transparent_100%]">
        <div className="max-w-3xl mx-auto space-y-6">
          {/* Badge */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary/10 text-primary border border-primary/20 rounded-full text-xs font-bold uppercase tracking-wider animate-pulse">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Next-Generation Merchant Platform</span>
          </div>

          {/* Heading */}
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-on-surface leading-[1.1] max-w-2xl mx-auto">
            A Complete Finance & <span className="text-primary">Loyalty Engine</span> for Small Business
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg text-on-surface-variant font-sans max-w-xl mx-auto leading-relaxed">
            Unify UPI, card, and split checkouts. Automate cash flows, identify high spenders, and re-engage churned customers with AI retention tools.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-3">
            <Link
              href="/dashboard"
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-primary hover:bg-primary-hover text-white rounded-md text-sm font-bold shadow-md transition-all-custom hover:translate-y-[-1px] cursor-pointer"
            >
              <span>Launch Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#features"
              className="w-full sm:w-auto flex items-center justify-center px-6 py-3 border border-border-light hover:bg-surface-container-low text-on-surface rounded-md text-sm font-semibold transition-all-custom cursor-pointer"
            >
              Explore Features
            </a>
          </div>
        </div>

        {/* Hero Interactive Mockup Showcase */}
        <div className="max-w-4xl w-full mt-14 border border-border-light bg-surface-container-lowest rounded-xl shadow-soft p-4 md:p-6 text-left relative overflow-hidden font-geist">
          <div className="flex items-center justify-between border-b border-border-light pb-4 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-400" />
              <div className="w-3 h-3 rounded-full bg-yellow-400" />
              <div className="w-3 h-3 rounded-full bg-green-400" />
              <span className="text-[10px] text-on-surface-variant ml-2 font-mono">stitchpay-console://ledger-mockup</span>
            </div>
            <span className="text-[10px] bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded font-bold uppercase tracking-wider">Demo Sandbox</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Mock Stat 1 */}
            <div className="p-4 border border-border-light rounded-lg bg-surface-container-low/20">
              <div className="flex items-center justify-between">
                <span className="text-[9px] uppercase font-bold tracking-wider text-on-surface-variant">Daily Revenue</span>
                <IndianRupee className="w-4 h-4 text-primary" />
              </div>
              <p className="text-xl font-bold text-on-surface mt-1.5 font-numeric">₹14,850</p>
              <span className="text-[9px] text-emerald-600 font-semibold flex items-center gap-0.5 mt-1 font-geist">
                <TrendingUp className="w-3 h-3" />
                <span>+18.5% today</span>
              </span>
            </div>

            {/* Mock Stat 2 */}
            <div className="p-4 border border-border-light rounded-lg bg-surface-container-low/20">
              <div className="flex items-center justify-between">
                <span className="text-[9px] uppercase font-bold tracking-wider text-on-surface-variant">Loyalty Signups</span>
                <Users className="w-4 h-4 text-secondary" />
              </div>
              <p className="text-xl font-bold text-on-surface mt-1.5 font-numeric">412</p>
              <span className="text-[9px] text-emerald-600 font-semibold flex items-center gap-0.5 mt-1 font-geist">
                <TrendingUp className="w-3 h-3" />
                <span>+4 repeat members</span>
              </span>
            </div>

            {/* Mock Stat 3 */}
            <div className="p-4 border border-border-light rounded-lg bg-surface-container-low/20">
              <div className="flex items-center justify-between">
                <span className="text-[9px] uppercase font-bold tracking-wider text-on-surface-variant">Active Promos</span>
                <Gift className="w-4 h-4 text-tertiary" />
              </div>
              <p className="text-xl font-bold text-on-surface mt-1.5 font-numeric">3 Rules</p>
              <span className="text-[9px] text-on-surface-variant block mt-1 font-sans">Points, Cashback, Visits</span>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20 px-4 md:px-8 max-w-6xl mx-auto space-y-12 w-full">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Everything you need to scale checkouts</h2>
          <p className="text-xs sm:text-sm text-on-surface-variant font-sans">
            Simple checkout interfaces backed by deep database segments and automated marketing campaigns.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1 */}
          <div className="bg-surface-container-lowest border border-border-light rounded-xl p-6 space-y-4 shadow-soft">
            <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-on-surface">Split-Mode Checkouts</h3>
            <p className="text-xs text-on-surface-variant font-sans leading-relaxed">
              Accept checks divided among Cash, Cards, and UPI QR codes. Validate balances dynamically before clearing bills to prevent cashier mismatch.
            </p>
          </div>

          {/* Card 2 */}
          <div className="bg-surface-container-lowest border border-border-light rounded-xl p-6 space-y-4 shadow-soft">
            <div className="w-10 h-10 rounded-lg bg-secondary/10 text-secondary flex items-center justify-center">
              <Gift className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-on-surface">Multi-Loyalty Programs</h3>
            <p className="text-xs text-on-surface-variant font-sans leading-relaxed">
              Launch cashbacks, point ratios, or visit-based thresholds. Recalculate member tiers automatically and print reward ledger balances directly.
            </p>
          </div>

          {/* Card 3 */}
          <div className="bg-surface-container-lowest border border-border-light rounded-xl p-6 space-y-4 shadow-soft">
            <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-on-surface">AI Retention Promos</h3>
            <p className="text-xs text-on-surface-variant font-sans leading-relaxed">
              Identify "At Risk" and "High Spender" segments. Send WhatsApp discount triggers to re-engage silent members who haven't visited in 30 days.
            </p>
          </div>
        </div>
      </section>

      {/* Metrics Banner */}
      <section id="metrics" className="bg-surface-container-low/40 border-y border-border-light py-12 px-4 text-center font-geist">
        <div className="max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 font-numeric">
          <div>
            <p className="text-2xl md:text-3xl font-extrabold text-primary">₹500Cr+</p>
            <p className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider mt-1 font-geist">Volume Processed</p>
          </div>
          <div>
            <p className="text-2xl md:text-3xl font-extrabold text-on-surface">5,000+</p>
            <p className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider mt-1 font-geist">Active Shops</p>
          </div>
          <div>
            <p className="text-2xl md:text-3xl font-extrabold text-on-surface">99.99%</p>
            <p className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider mt-1 font-geist">Uptime SLA</p>
          </div>
          <div>
            <p className="text-2xl md:text-3xl font-extrabold text-on-surface">₹2,800</p>
            <p className="text-[10px] uppercase font-bold text-on-surface-variant tracking-wider mt-1 font-geist">Average Ticket Size</p>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 px-4 md:px-8 max-w-5xl mx-auto space-y-12 w-full">
        <div className="text-center max-w-xl mx-auto space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Flexible plans for any store</h2>
          <p className="text-xs sm:text-sm text-on-surface-variant font-sans">
            Start free, connect card machines, and activate AI recommendations as you expand.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          {/* Plan 1 */}
          <div className="bg-surface-container-lowest border border-border-light rounded-xl p-5 space-y-5 flex flex-col justify-between shadow-soft">
            <div className="space-y-3">
              <div>
                <p className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Free Sandbox</p>
                <p className="text-2xl font-extrabold text-on-surface mt-1.5 font-numeric">₹0</p>
              </div>
              <p className="text-xs text-on-surface-variant font-sans">Ideal for testing ledger pipelines and basic loyalty counters.</p>
              <ul className="space-y-2 text-xs font-sans text-on-surface-variant pt-2 border-t border-border-light">
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-primary shrink-0" /><span>Up to 100 Transactions/mo</span></li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-primary shrink-0" /><span>Standard UPI & Cash Modes</span></li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-primary shrink-0" /><span>Simple Points Program</span></li>
              </ul>
            </div>
            <Link href="/dashboard" className="w-full text-center py-2 border border-border-light hover:bg-surface-container-low text-xs font-bold rounded-md transition-colors cursor-pointer">
              Launch Free
            </Link>
          </div>

          {/* Plan 2 - Popular */}
          <div className="bg-surface-container-lowest border border-primary rounded-xl p-5 space-y-5 flex flex-col justify-between shadow-md relative">
            <span className="absolute top-[-10px] left-1/2 transform -translate-x-1/2 bg-primary text-white text-[8px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
              Most Popular
            </span>
            <div className="space-y-3">
              <div>
                <p className="text-xs font-bold text-primary uppercase tracking-wider">Growth Terminal</p>
                <p className="text-2xl font-extrabold text-on-surface mt-1.5 font-numeric">₹999<span className="text-xs font-normal text-on-surface-variant">/mo</span></p>
              </div>
              <p className="text-xs text-on-surface-variant font-sans">Perfect for retail branches and high-density cafes.</p>
              <ul className="space-y-2 text-xs font-sans text-on-surface-variant pt-2 border-t border-border-light">
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-primary shrink-0" /><span>Unlimited transactions</span></li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-primary shrink-0" /><span>Split & Card terminal integration</span></li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-primary shrink-0" /><span>AI Retention Recommendations</span></li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-primary shrink-0" /><span>WhatsApp/SMS Promo campaigns</span></li>
              </ul>
            </div>
            <Link href="/dashboard" className="w-full text-center py-2 bg-primary hover:bg-primary-hover text-white text-xs font-bold rounded-md transition-colors cursor-pointer">
              Subscribe Now
            </Link>
          </div>

          {/* Plan 3 */}
          <div className="bg-surface-container-lowest border border-border-light rounded-xl p-5 space-y-5 flex flex-col justify-between shadow-soft">
            <div className="space-y-3">
              <div>
                <p className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Enterprise API</p>
                <p className="text-2xl font-extrabold text-on-surface mt-1.5">Custom</p>
              </div>
              <p className="text-xs text-on-surface-variant font-sans">Custom features for restaurant chains and multi-region franchises.</p>
              <ul className="space-y-2 text-xs font-sans text-on-surface-variant pt-2 border-t border-border-light">
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-primary shrink-0" /><span>Multi-store aggregated console</span></li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-primary shrink-0" /><span>Custom QuickBooks sync templates</span></li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-primary shrink-0" /><span>99.99% uptime SLA & support manager</span></li>
              </ul>
            </div>
            <Link href="/dashboard" className="w-full text-center py-2 border border-border-light hover:bg-surface-container-low text-xs font-bold rounded-md transition-colors cursor-pointer">
              Contact Sales
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-border-light py-8 px-4 md:px-8 bg-surface-container-lowest text-center text-xs text-on-surface-variant">
        <p className="font-sans leading-relaxed">
          &copy; {new Date().getFullYear()} StitchPay B2B SaaS. All rights reserved. Powered by Shivansh Shaurya Finance.
        </p>
      </footer>
    </div>
  );
}
