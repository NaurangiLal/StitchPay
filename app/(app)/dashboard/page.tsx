'use client';

import { useState, useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import * as dbService from '@/lib/actions';
import { getCached, swrFetch } from '@/lib/data-cache';
import { warmAdjacentRoutes } from '@/lib/prefetch';
import StatCard from '@/components/ui/stat-card';
import { 
  IndianRupee, 
  Receipt, 
  Percent, 
  Users, 
  CreditCard,
  TrendingUp,
  ArrowRight,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import Link from 'next/link';

// Import Recharts components dynamically or directly
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  BarChart,
  Bar
} from 'recharts';

export default function DashboardPage() {
  const { currentStoreId, dataVersion } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<any>({
    totalSales: 0,
    salesTrend: { value: 0, isPositive: true },
    txCount: 0,
    txTrend: { value: 0, isPositive: true },
    aov: 0,
    aovTrend: { value: 0, isPositive: true },
    repeatRate: 0,
    repeatTrend: { value: 0, isPositive: true }
  });

  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);
  const [revenueData, setRevenueData] = useState<any[]>([]);
  const [paymentSplitData, setPaymentSplitData] = useState<any[]>([]);
  // Retention tips derived from the active store's own customers (no cross-tenant data).
  const [highSpender, setHighSpender] = useState<any>(null);
  const [atRiskCust, setAtRiskCust] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    let cancelWarmUp: (() => void) | null = null;
    const txKey = `transactions:${currentStoreId}`;
    const summariesKey = `dailySummaries:${currentStoreId}`;
    const customersKey = `customers:${currentStoreId}`;

    // Derive every dashboard stat from the three raw datasets (cached or fresh).
    function applyData(txs: any[], summaries: any[], customers: any[]) {
        setHighSpender(customers.find((c: any) => c.segment === 'HIGH_SPENDER') || null);
        setAtRiskCust(customers.find((c: any) => c.segment === 'AT_RISK') || null);

        // 1. Calculate KPI values — windowed to the LAST 30 DAYS so the headline
        //    numbers match their "vs last 30 days" label and the 15-vs-15 trend
        //    beneath them (previously the headline was a lifetime total, which
        //    could contradict its own trend).
        const completedTxs = txs.filter(t => t.status === 'COMPLETED');
        const NOW = Date.now();
        const DAY_MS = 86400000;
        const last30 = completedTxs.filter(
          t => NOW - new Date(t.createdAt).getTime() < 30 * DAY_MS
        );
        const totalSales = last30.reduce((sum, t) => sum + t.amount, 0);
        const txCount = last30.length;
        const aov = txCount > 0 ? totalSales / txCount : 0;

        // Group transactions by customer to calculate repeat customers (last 30d)
        const customerTxCounts: { [key: string]: number } = {};
        last30.forEach(t => {
          if (t.customerId) {
            customerTxCounts[t.customerId] = (customerTxCounts[t.customerId] || 0) + 1;
          }
        });
        const totalCustomers = Object.keys(customerTxCounts).length;
        const repeatCustomers = Object.values(customerTxCounts).filter(c => c > 1).length;
        const repeatRate = totalCustomers > 0 ? (repeatCustomers / totalCustomers) * 100 : 0;

        // 2. Real trends: last 15 days vs the 15 days before that.
        const now = Date.now();
        const DAY = 86400000;
        const inWindow = (t: any, fromDays: number, toDays: number) => {
          const d = new Date(t.createdAt).getTime();
          return d >= now - toDays * DAY && d < now - fromDays * DAY;
        };
        const recent = completedTxs.filter(t => inWindow(t, 0, 15));
        const prior = completedTxs.filter(t => inWindow(t, 15, 30));
        const sum = (arr: any[]) => arr.reduce((s, t) => s + t.amount, 0);
        const aovOf = (arr: any[]) => (arr.length ? sum(arr) / arr.length : 0);
        const repeatOf = (arr: any[]) => {
          const m: { [k: string]: number } = {};
          arr.forEach(t => { if (t.customerId) m[t.customerId] = (m[t.customerId] || 0) + 1; });
          const tot = Object.keys(m).length;
          const rep = Object.values(m).filter(c => c > 1).length;
          return tot ? (rep / tot) * 100 : 0;
        };
        const trend = (cur: number, prev: number) => {
          if (prev === 0) return { value: cur > 0 ? 100 : 0, isPositive: cur >= 0 };
          const pct = ((cur - prev) / prev) * 100;
          return { value: Math.round(Math.abs(pct) * 10) / 10, isPositive: pct >= 0 };
        };

        setStats({
          totalSales,
          salesTrend: trend(sum(recent), sum(prior)),
          txCount,
          txTrend: trend(recent.length, prior.length),
          aov,
          aovTrend: trend(aovOf(recent), aovOf(prior)),
          repeatRate,
          repeatTrend: trend(repeatOf(recent), repeatOf(prior))
        });

        // 3. Format Recent Transactions (top 5)
        setRecentTransactions(completedTxs.slice(0, 5));

        // 4. Format revenue trend data (last 15 summaries)
        const trendData = summaries.slice(-15).map(s => ({
          date: new Date(s.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
          Revenue: s.totalRevenue,
          Transactions: s.transactionCount
        }));
        setRevenueData(trendData);

        // 5. Format payment method split
        let upiTotal = 0;
        let cashTotal = 0;
        let cardTotal = 0;

        completedTxs.forEach(t => {
          t.paymentMethods.forEach((pm: any) => {
            if (pm.method === 'UPI') upiTotal += pm.amount;
            if (pm.method === 'CASH') cashTotal += pm.amount;
            if (pm.method === 'CARD') cardTotal += pm.amount;
          });
        });

        const totalSplit = upiTotal + cashTotal + cardTotal;

        setPaymentSplitData([
          { name: 'UPI', value: upiTotal, percent: totalSplit > 0 ? (upiTotal / totalSplit) * 100 : 0, color: '#0d9488' },
          { name: 'Card', value: cardTotal, percent: totalSplit > 0 ? (cardTotal / totalSplit) * 100 : 0, color: '#0284c7' },
          { name: 'Cash', value: cashTotal, percent: totalSplit > 0 ? (cashTotal / totalSplit) * 100 : 0, color: '#64748b' }
        ]);
    }

    // Serve a warm cache instantly (no spinner), then revalidate in the background.
    const cachedTxs = getCached<any[]>(txKey);
    const cachedSummaries = getCached<any[]>(summariesKey);
    const cachedCustomers = getCached<any[]>(customersKey);
    if (cachedTxs && cachedSummaries && cachedCustomers) {
      applyData(cachedTxs, cachedSummaries, cachedCustomers);
      setLoading(false);
      setError(null);
    } else {
      setLoading(true);
      setError(null);
    }

    async function loadData() {
      try {
        const [txs, summaries, customers] = await Promise.all([
          swrFetch(txKey, () => dbService.getTransactions(currentStoreId)),
          swrFetch(summariesKey, () => dbService.getDailySummaries(currentStoreId)),
          swrFetch(customersKey, () => dbService.getCustomers(currentStoreId)),
        ]);
        if (cancelled) return; // a newer effect run (store switch) owns the UI now
        applyData(txs, summaries, customers);
        // Data has landed — quietly warm the pages the user is most likely to
        // visit next, at idle-time/low priority so it never competes with
        // this render or the user's interactions.
        cancelWarmUp = warmAdjacentRoutes(currentStoreId);
      } catch (e) {
        if (cancelled) return;
        console.error('Failed to load dashboard data:', e);
        // Only show the error screen on a cold load — if the warm cache already
        // painted, a failed background revalidate should not replace good data.
        const servedFromCache = cachedTxs && cachedSummaries && cachedCustomers;
        if (!servedFromCache) setError('We could not load dashboard data for this store. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadData();
    return () => { cancelled = true; cancelWarmUp?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStoreId, dataVersion]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-on-surface-variant font-medium font-geist">Analyzing store performance...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 text-center">
        <AlertCircle className="w-10 h-10 text-rose-500" />
        <p className="text-sm font-semibold text-on-surface font-geist">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-geist">
      {/* Welcome Header */}
      <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-on-surface">Store Dashboard</h1>
          <p className="text-xs md:text-sm text-on-surface-variant font-sans mt-0.5">
            Real-time financial analytics and customer loyalty summaries.
          </p>
        </div>
        <div className="flex items-center gap-2 mt-2 md:mt-0 bg-primary/5 text-primary px-3 py-1.5 rounded-lg border border-primary/10 text-xs font-semibold self-start md:self-auto">
          <Sparkles className="w-4 h-4 text-primary shrink-0" />
          <span>AI Insight: Weekend sales are projected to spike by 15%.</span>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Sales"
          value={formatCurrency(stats.totalSales)}
          trend={stats.salesTrend}
          description="vs last 30 days"
          icon={<IndianRupee className="w-4 h-4" />}
        />
        <StatCard
          title="Transactions"
          value={stats.txCount}
          trend={stats.txTrend}
          description="completed · last 30 days"
          icon={<Receipt className="w-4 h-4" />}
        />
        <StatCard
          title="Avg Order Value"
          value={formatCurrency(stats.aov)}
          trend={stats.aovTrend}
          description="avg ticket · last 30 days"
          icon={<Percent className="w-4 h-4" />}
        />
        <StatCard
          title="Repeat Customers"
          value={`${stats.repeatRate.toFixed(1)}%`}
          trend={stats.repeatTrend}
          description="repeat rate · last 30 days"
          icon={<Users className="w-4 h-4" />}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Trend Area Chart */}
        <div className="lg:col-span-2 bg-surface-container-lowest border border-border-light rounded-xl p-5 shadow-soft">
          <div className="flex items-center justify-between border-b border-border-light pb-4 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-on-surface">Revenue Trend</h3>
              <p className="text-xs text-on-surface-variant mt-0.5 font-sans">Daily sales performance over past 15 days</p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-bold">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Upward Trend</span>
            </div>
          </div>
          <div className="h-72 w-full text-xs font-sans">
            {revenueData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueData} margin={{ top: 10, right: 5, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0d9488" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#0d9488" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={10} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0', fontFamily: 'Inter' }}
                    formatter={(val: any) => [formatCurrency(Number(val)), 'Revenue']}
                  />
                  <Area type="monotone" dataKey="Revenue" stroke="#0d9488" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-on-surface-variant">No data available</div>
            )}
          </div>
        </div>

        {/* Payment Split Pie Chart */}
        <div className="bg-surface-container-lowest border border-border-light rounded-xl p-5 shadow-soft">
          <div className="border-b border-border-light pb-4 mb-4">
            <h3 className="text-sm font-semibold text-on-surface">Payment Mode Split</h3>
            <p className="text-xs text-on-surface-variant mt-0.5 font-sans">Distribution of sales volume by method</p>
          </div>
          <div className="h-60 w-full flex items-center justify-center text-xs font-sans">
            {paymentSplitData.some(d => d.value > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentSplitData}
                    cx="50%"
                    cy="45%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {paymentSplitData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                    formatter={(val: any) => [formatCurrency(Number(val)), 'Volume']}
                  />
                  <Legend 
                    verticalAlign="bottom" 
                    iconType="circle" 
                    iconSize={8}
                    formatter={(value, entry: any) => (
                      <span className="text-xs text-on-surface font-medium">
                        {value} ({entry.payload.percent.toFixed(0)}%)
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-on-surface-variant">No transaction data recorded</div>
            )}
          </div>
        </div>
      </div>

      {/* Footer Grid: Recent Transactions & Loyalty Snippet */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Transactions List */}
        <div className="lg:col-span-2 bg-surface-container-lowest border border-border-light rounded-xl p-5 shadow-soft">
          <div className="flex items-center justify-between border-b border-border-light pb-4 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-on-surface">Recent Store Activity</h3>
              <p className="text-xs text-on-surface-variant mt-0.5 font-sans">Latest completed transactions</p>
            </div>
            <Link 
              href="/transactions" 
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>View Log</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-border-light">
            {recentTransactions.length > 0 ? (
              recentTransactions.map((tx) => (
                <div key={tx.id} className="py-3 flex items-center justify-between hover:bg-surface-container-low/30 px-2 rounded-md transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold font-geist">
                      {tx.customerName ? tx.customerName.charAt(0) : 'A'}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-on-surface">{tx.customerName || 'Anonymous Customer'}</p>
                      <p className="text-[10px] text-on-surface-variant font-sans mt-0.5">
                        {new Date(tx.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })} • {tx.paymentMethods.map((pm: any) => pm.method).join(' + ')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-on-surface font-numeric">{formatCurrency(tx.amount)}</p>
                    <span className="inline-block text-[9px] px-1.5 py-0.5 bg-emerald-50 text-emerald-700 rounded-full font-semibold mt-0.5 font-geist">
                      +{tx.loyaltyPointsEarned} pts
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-on-surface-variant">No recent transactions recorded.</div>
            )}
          </div>
        </div>

        {/* AI Recommendations Panel */}
        <div className="bg-surface-container-lowest border border-border-light rounded-xl p-5 shadow-soft flex flex-col justify-between">
          <div>
            <div className="border-b border-border-light pb-4 mb-4">
              <h3 className="text-sm font-semibold text-on-surface">Loyalty & Retention Tips</h3>
              <p className="text-xs text-on-surface-variant mt-0.5 font-sans">Automated AI customer suggestions</p>
            </div>
            <div className="space-y-3.5">
              <div className="p-3 bg-primary/5 rounded-lg border border-primary/10 text-xs">
                <p className="font-bold text-primary">Reward High Spenders</p>
                <p className="text-on-surface-variant font-sans mt-1">
                  {highSpender
                    ? `${highSpender.name} has earned ${highSpender.loyaltyAccount?.pointsBalance ?? 0} points — offer a loyalty voucher to secure their next visit.`
                    : 'No high-spending customers yet — keep rewarding repeat visits to grow them.'}
                </p>
              </div>
              <div className="p-3 bg-amber-50 rounded-lg border border-amber-100 text-xs">
                <p className="font-bold text-amber-800">At-Risk Alert</p>
                <p className="text-on-surface-variant font-sans mt-1">
                  {atRiskCust
                    ? `${atRiskCust.name} hasn't visited recently. Trigger a cashback booster campaign to win them back.`
                    : 'No at-risk customers right now — retention looks healthy.'}
                </p>
              </div>
            </div>
          </div>

          <Link
            href="/loyalty"
            className="w-full text-center mt-5 py-2 border border-primary text-primary hover:bg-primary/5 text-xs font-bold rounded-md transition-all-custom flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Manage Recommendations</span>
            <Sparkles className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
