'use client';

import { useState, useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import { dbService } from '@/lib/db';
import { 
  BarChart3, 
  Download, 
  Calendar, 
  TrendingUp, 
  CreditCard, 
  Coins, 
  Users,
  Search,
  Filter
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { cn } from '@/lib/utils';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend
} from 'recharts';

export default function ReportsPage() {
  const { currentStoreId } = useAppStore();
  const [loading, setLoading] = useState(true);
  
  const [dailyData, setDailyData] = useState<any[]>([]);
  const [dateRange, setDateRange] = useState<'7' | '15' | '30'>('15');

  // Aggregated Stats
  const [summaryStats, setSummaryStats] = useState({
    totalSales: 0,
    txCount: 0,
    aov: 0,
    upiSales: 0,
    cashSales: 0,
    cardSales: 0
  });

  useEffect(() => {
    async function loadReports() {
      setLoading(true);
      try {
        const summaries = await dbService.getDailySummaries(currentStoreId);
        
        // Filter daily summaries by date range (last N records)
        const count = parseInt(dateRange);
        const filtered = summaries.slice(-count);

        // Map for charts
        const formatted = filtered.map(s => {
          const dateObj = new Date(s.date);
          return {
            ...s,
            dateFormatted: dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
            aov: s.transactionCount > 0 ? s.totalRevenue / s.transactionCount : 0
          };
        });

        setDailyData(formatted);

        // Aggregations
        const totalSales = filtered.reduce((acc, curr) => acc + curr.totalRevenue, 0);
        const txCount = filtered.reduce((acc, curr) => acc + curr.transactionCount, 0);
        const upiSales = filtered.reduce((acc, curr) => acc + curr.upiRevenue, 0);
        const cashSales = filtered.reduce((acc, curr) => acc + curr.cashRevenue, 0);
        const cardSales = filtered.reduce((acc, curr) => acc + curr.cardRevenue, 0);

        setSummaryStats({
          totalSales,
          txCount,
          aov: txCount > 0 ? totalSales / txCount : 0,
          upiSales,
          cashSales,
          cardSales
        });

      } catch (error) {
        console.error('Failed to load reports:', error);
      } finally {
        setLoading(false);
      }
    }
    loadReports();
  }, [currentStoreId, dateRange]);

  const handleDownloadPDF = () => {
    alert(`Report PDF Generation Triggered!\nDownloading file: Business_Summary_Report_${currentStoreId}_${dateRange}_Days.pdf`);
  };

  const handleDownloadCSV = () => {
    if (dailyData.length === 0) return;
    const headers = ['Date', 'Total Sales', 'Transactions', 'UPI Revenue', 'Cash Revenue', 'Card Revenue', 'Repeat Customers'];
    const rows = dailyData.map(d => [
      new Date(d.date).toISOString().split('T')[0],
      d.totalRevenue,
      d.transactionCount,
      d.upiRevenue,
      d.cashRevenue,
      d.cardRevenue,
      d.repeatCustomerCount
    ]);
    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `store_report_${currentStoreId}_${dateRange}_days.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-on-surface-variant font-medium font-geist">Compiling historical charts...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-geist">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-on-surface">Store Analytics & Reports</h1>
          <p className="text-xs md:text-sm text-on-surface-variant font-sans mt-0.5">
            Audit store performance, compare cash flows by payment modes, and download consolidated tax reports.
          </p>
        </div>

        {/* Date Filter & Export CTAs */}
        <div className="flex items-center gap-2 font-geist">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value as any)}
            className="h-10 px-3 bg-surface-container-lowest border border-border-light rounded-md text-xs font-semibold focus:border-primary outline-none cursor-pointer"
          >
            <option value="7">Last 7 Days</option>
            <option value="15">Last 15 Days</option>
            <option value="30">Last 30 Days</option>
          </select>

          <button
            onClick={handleDownloadCSV}
            className="flex items-center gap-1.5 px-3 h-10 border border-border-light hover:bg-surface-container-low text-xs font-semibold rounded-md transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-on-surface-variant" />
            <span className="hidden sm:inline">CSV</span>
          </button>
          
          <button
            onClick={handleDownloadPDF}
            className="flex items-center gap-1.5 px-3 h-10 bg-primary text-white hover:bg-primary-hover text-xs font-semibold rounded-md shadow-sm transition-all-custom cursor-pointer"
          >
            <BarChart3 className="w-4 h-4 text-white" />
            <span className="hidden sm:inline">PDF Report</span>
          </button>
        </div>
      </div>

      {/* Aggregated Highlights Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 font-geist">
        <div className="bg-surface-container-lowest border border-border-light rounded-xl p-4 shadow-soft">
          <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Total Sales Revenue</span>
          <p className="text-xl font-bold text-primary mt-2 font-numeric">{formatCurrency(summaryStats.totalSales)}</p>
          <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-0.5 mt-1">
            <TrendingUp className="w-3 h-3" />
            <span>+12% vs prev. period</span>
          </span>
        </div>

        <div className="bg-surface-container-lowest border border-border-light rounded-xl p-4 shadow-soft">
          <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Transactions Processed</span>
          <p className="text-xl font-bold text-on-surface mt-2 font-numeric">{summaryStats.txCount}</p>
          <span className="text-[10px] text-on-surface-variant font-sans mt-1 block">Consolidated completed bills</span>
        </div>

        <div className="bg-surface-container-lowest border border-border-light rounded-xl p-4 shadow-soft">
          <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Average Basket Size</span>
          <p className="text-xl font-bold text-on-surface mt-2 font-numeric">{formatCurrency(summaryStats.aov)}</p>
          <span className="text-[10px] text-on-surface-variant font-sans mt-1 block">Average sales ticket value</span>
        </div>

        <div className="bg-surface-container-lowest border border-border-light rounded-xl p-4 shadow-soft">
          <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Payment Mode Share</span>
          <div className="flex gap-2 text-xs font-numeric mt-2 font-bold">
            <span className="text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded">UPI: {((summaryStats.upiSales / (summaryStats.totalSales || 1)) * 100).toFixed(0)}%</span>
            <span className="text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded">Card: {((summaryStats.cardSales / (summaryStats.totalSales || 1)) * 100).toFixed(0)}%</span>
          </div>
          <span className="text-[10px] text-on-surface-variant font-sans mt-1.5 block">UPI remains dominant method</span>
        </div>
      </div>

      {/* Main Reports Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sales vs Transactions Line/Area Chart */}
        <div className="bg-surface-container-lowest border border-border-light rounded-xl p-5 shadow-soft">
          <div className="border-b border-border-light pb-3.5 mb-4">
            <h3 className="text-sm font-bold text-on-surface">Revenue Growth & Ticket Volume</h3>
            <p className="text-xs text-on-surface-variant mt-0.5 font-sans">Correlation between revenue sums and count of transactions</p>
          </div>
          <div className="h-72 w-full text-xs font-sans">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="dateFormatted" stroke="#94a3b8" tickLine={false} />
                <YAxis yAxisId="left" stroke="#94a3b8" tickLine={false} />
                <YAxis yAxisId="right" orientation="right" stroke="#94a3b8" tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                  formatter={(val: any, name: any) => [
                    name === 'totalRevenue' ? formatCurrency(Number(val)) : val,
                    name === 'totalRevenue' ? 'Revenue' : 'Transactions'
                  ]}
                />
                <Legend verticalAlign="top" height={36} iconType="circle" iconSize={7} />
                <Line yAxisId="left" type="monotone" dataKey="totalRevenue" name="totalRevenue" stroke="#0d9488" strokeWidth={2.5} activeDot={{ r: 6 }} />
                <Line yAxisId="right" type="monotone" dataKey="transactionCount" name="transactionCount" stroke="#0284c7" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Stacked Payment Mode Revenue Chart */}
        <div className="bg-surface-container-lowest border border-border-light rounded-xl p-5 shadow-soft">
          <div className="border-b border-border-light pb-3.5 mb-4">
            <h3 className="text-sm font-bold text-on-surface">Payment Flow Breakdown</h3>
            <p className="text-xs text-on-surface-variant mt-0.5 font-sans">Stacked daily view of cash flows divided among payment options</p>
          </div>
          <div className="h-72 w-full text-xs font-sans">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="dateFormatted" stroke="#94a3b8" tickLine={false} />
                <YAxis stroke="#94a3b8" tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                  formatter={(val: any) => [formatCurrency(Number(val)), 'Volume']}
                />
                <Legend verticalAlign="top" height={36} iconType="circle" iconSize={7} />
                <Bar dataKey="upiRevenue" name="UPI" stackId="a" fill="#0d9488" radius={[0, 0, 0, 0]} />
                <Bar dataKey="cardRevenue" name="Card" stackId="a" fill="#0284c7" radius={[0, 0, 0, 0]} />
                <Bar dataKey="cashRevenue" name="Cash" stackId="a" fill="#64748b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Aggregate Report Grid Ledger */}
      <div className="bg-surface-container-lowest border border-border-light rounded-xl overflow-hidden shadow-soft">
        <div className="px-5 py-4 border-b border-border-light bg-surface-container-low">
          <h3 className="text-xs font-bold text-on-surface uppercase tracking-wider">Ledger Summaries</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse font-sans text-xs">
            <thead>
              <tr className="bg-surface-container-low/50 border-b border-border-light text-[10px] font-bold text-on-surface-variant uppercase tracking-wider font-geist">
                <th className="px-5 py-3">Reporting Date</th>
                <th className="px-5 py-3">Total Sales</th>
                <th className="px-5 py-3">Transaction Count</th>
                <th className="px-5 py-3">Avg Order Value</th>
                <th className="px-5 py-3">UPI Share</th>
                <th className="px-5 py-3">Card Share</th>
                <th className="px-5 py-3">Cash Share</th>
                <th className="px-5 py-3">Loyalty Customers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light text-on-surface font-numeric">
              {dailyData.length > 0 ? (
                [...dailyData].reverse().map((day) => (
                  <tr key={day.id} className="hover:bg-surface-container-low/20 transition-colors">
                    <td className="px-5 py-3 font-semibold font-geist">
                      {new Date(day.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-5 py-3 font-bold text-primary">{formatCurrency(day.totalRevenue)}</td>
                    <td className="px-5 py-3">{day.transactionCount} bills</td>
                    <td className="px-5 py-3">{formatCurrency(day.aov)}</td>
                    <td className="px-5 py-3 text-teal-600 font-semibold">{formatCurrency(day.upiRevenue)}</td>
                    <td className="px-5 py-3 text-sky-600">{formatCurrency(day.cardRevenue)}</td>
                    <td className="px-5 py-3 text-slate-500">{formatCurrency(day.cashRevenue)}</td>
                    <td className="px-5 py-3">
                      <span className="font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full font-geist text-[10px]">
                        {day.repeatCustomerCount} active
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="text-center py-6 text-on-surface-variant font-geist">
                    No summaries compiled for the reporting range.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
