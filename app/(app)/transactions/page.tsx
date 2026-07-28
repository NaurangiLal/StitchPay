'use client';

import { useState, useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import * as dbService from '@/lib/actions';
import { getCached, swrFetch } from '@/lib/data-cache';
import { 
  Search, 
  Filter, 
  PlusCircle, 
  Receipt,
  FileSpreadsheet,
  AlertCircle,
  Eye
} from 'lucide-react';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { cn } from '@/lib/utils';

export default function TransactionsPage() {
  const { currentStoreId, setRecordPaymentOpen, dataVersion } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Data State
  const [allTransactions, setAllTransactions] = useState<any[]>([]);
  const [filteredTransactions, setFilteredTransactions] = useState<any[]>([]);

  // Search/Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('ALL'); // ALL, TODAY, WEEK, MONTH
  
  // Selected Tx for Detail Modal
  const [selectedTx, setSelectedTx] = useState<any | null>(null);

  useEffect(() => {
    let cancelled = false;
    const txKey = `transactions:${currentStoreId}`;

    // Serve a warm cache instantly (no spinner), then revalidate in the background.
    const cached = getCached<any[]>(txKey);
    if (cached) {
      setAllTransactions(cached);
      setFilteredTransactions(cached);
      setLoading(false);
      setError(null);
    } else {
      setLoading(true);
      setError(null);
    }

    async function loadTransactions() {
      try {
        const txs = await swrFetch(txKey, () => dbService.getTransactions(currentStoreId));
        if (cancelled) return; // a newer effect run (store switch) owns the UI now
        setAllTransactions(txs);
        setFilteredTransactions(txs);
      } catch (e) {
        if (cancelled) return;
        console.error('Failed to load transactions:', e);
        // Only show the error screen on a cold load — if the warm cache already
        // painted, a failed background revalidate should not replace good data.
        if (!cached) setError('We could not load transactions for this store. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadTransactions();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStoreId, dataVersion]);

  // Apply filters programmatically on state changes
  useEffect(() => {
    let result = [...allTransactions];

    // 1. Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(t => 
        (t.customerName && t.customerName.toLowerCase().includes(q)) ||
        t.id.toLowerCase().includes(q)
      );
    }

    // 2. Method Filter
    if (methodFilter !== 'ALL') {
      if (methodFilter === 'SPLIT') {
        result = result.filter(t => t.paymentMethods.length > 1);
      } else {
        result = result.filter(t => 
          t.paymentMethods.length === 1 && t.paymentMethods[0].method === methodFilter
        );
      }
    }

    // 3. Status Filter
    if (statusFilter !== 'ALL') {
      result = result.filter(t => t.status === statusFilter);
    }

    // 4. Date Filter
    if (dateFilter !== 'ALL') {
      const now = new Date();
      const DAY = 1000 * 60 * 60 * 24;
      result = result.filter(t => {
        const txDate = new Date(t.createdAt);
        const diff = now.getTime() - txDate.getTime();
        if (diff < 0) return false; // exclude future-dated transactions

        if (dateFilter === 'TODAY') {
          return txDate.toDateString() === now.toDateString();
        } else if (dateFilter === 'WEEK') {
          return diff <= 7 * DAY;
        } else if (dateFilter === 'MONTH') {
          return diff <= 30 * DAY;
        }
        return true;
      });
    }

    setFilteredTransactions(result);
  }, [searchQuery, methodFilter, statusFilter, dateFilter, allTransactions]);

  // Escape a CSV cell: quote it when it contains a comma, quote, or newline.
  const esc = (v: any) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const handleExportCSV = () => {
    if (filteredTransactions.length === 0) return;

    // Create CSV content
    const headers = ['Transaction ID', 'Date', 'Customer', 'Amount', 'Payment Modes', 'Status', 'Points Earned'];
    const rows = filteredTransactions.map(t => [
      t.id,
      new Date(t.createdAt).toISOString(),
      t.customerName || 'Anonymous',
      t.amount,
      t.paymentMethods.map((pm: any) => pm.method).join(';'),
      t.status,
      t.loyaltyPointsEarned
    ]);

    const csvContent = "data:text/csv;charset=utf-8,"
      + [headers.map(esc).join(','), ...rows.map(e => e.map(esc).join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `transactions_${currentStoreId}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-on-surface-variant font-medium font-geist">Retrieving store ledger...</p>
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-on-surface">Transactions Ledger</h1>
          <p className="text-xs md:text-sm text-on-surface-variant font-sans mt-0.5">
            Audit store payments, view payment methods splits, and issue point revisions.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExportCSV}
            disabled={filteredTransactions.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 border border-border-light hover:bg-surface-container-low disabled:opacity-50 text-xs font-semibold rounded-md transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-on-surface-variant" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => setRecordPaymentOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-primary text-white hover:bg-primary-hover active:scale-[0.98] rounded-md text-sm font-semibold shadow-sm transition-all-custom cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Record Payment</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-surface-container-lowest border border-border-light rounded-xl p-4 shadow-soft space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search bar */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-3 w-4 h-4 text-on-surface-variant" />
            <input
              type="text"
              placeholder="Search by customer name or transaction ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 pl-9 pr-4 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary focus:ring-1 focus:ring-primary/10 outline-none font-sans"
            />
          </div>
          
          {/* Select inputs */}
          <div className="grid grid-cols-3 gap-2 shrink-0">
            {/* Mode filter */}
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none"
            >
              <option value="ALL">All Modes</option>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="CASH">Cash</option>
              <option value="SPLIT">Split Modes</option>
            </select>

            {/* Status filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none"
            >
              <option value="ALL">All Status</option>
              <option value="COMPLETED">Completed</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
            </select>

            {/* Date filter */}
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none"
            >
              <option value="ALL">All Dates</option>
              <option value="TODAY">Today</option>
              <option value="WEEK">Last 7 Days</option>
              <option value="MONTH">Last 30 Days</option>
            </select>
          </div>
        </div>
      </div>

      {/* Ledger Table Container */}
      <div className="bg-surface-container-lowest border border-border-light rounded-xl overflow-hidden shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-border-light text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">
                <th className="px-5 py-3.5">Transaction ID</th>
                <th className="px-5 py-3.5">Date & Time</th>
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">Amount</th>
                <th className="px-5 py-3.5">Payment Mode</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Loyalty Points</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light text-xs">
              {filteredTransactions.length > 0 ? (
                filteredTransactions.map((tx) => {
                  const isSplit = tx.paymentMethods.length > 1;

                  return (
                    <tr 
                      key={tx.id} 
                      className="hover:bg-surface-container-low/30 transition-colors group cursor-pointer"
                      onClick={() => setSelectedTx(tx)}
                    >
                      <td className="px-5 py-3.5 font-semibold text-on-surface font-numeric max-w-[120px] truncate" title={tx.id}>
                        {tx.id.slice(0, 8)}…
                      </td>
                      <td className="px-5 py-3.5 text-on-surface-variant font-sans">
                        {formatDateTime(tx.createdAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-on-surface">{tx.customerName || 'Anonymous Customer'}</div>
                      </td>
                      <td className="px-5 py-3.5 font-bold text-on-surface font-numeric">
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="px-5 py-3.5">
                        {isSplit ? (
                          <span className="inline-flex gap-1 items-center">
                            <span className="px-1.5 py-0.5 bg-secondary/10 text-secondary rounded text-[10px] font-bold">Split</span>
                            <span className="text-[10px] text-on-surface-variant">
                              ({tx.paymentMethods.map((pm: any) => pm.method).join('+')})
                            </span>
                          </span>
                        ) : (
                          <span className={cn(
                            "px-1.5 py-0.5 rounded text-[10px] font-bold",
                            tx.paymentMethods[0]?.method === 'UPI' && "bg-teal-50 text-teal-700",
                            tx.paymentMethods[0]?.method === 'CARD' && "bg-sky-50 text-sky-700",
                            tx.paymentMethods[0]?.method === 'CASH' && "bg-slate-100 text-slate-700"
                          )}>
                            {tx.paymentMethods[0]?.method || 'UNKNOWN'}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-bold",
                          tx.status === 'COMPLETED' && "bg-emerald-50 text-emerald-700",
                          tx.status === 'PENDING' && "bg-amber-50 text-amber-700",
                          tx.status === 'FAILED' && "bg-rose-50 text-rose-700"
                        )}>
                          {tx.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-numeric text-on-surface-variant">
                        {tx.status === 'COMPLETED' ? (
                          <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full font-bold">
                            +{tx.loyaltyPointsEarned} pts
                          </span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTx(tx);
                          }}
                          className="p-1 hover:bg-surface-container rounded text-on-surface-variant hover:text-primary transition-colors inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-on-surface-variant">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Receipt className="w-8 h-8 text-on-surface-variant/40" />
                      <p className="font-semibold text-xs text-on-surface">No Transactions Found</p>
                      <p className="text-[10px] max-w-[250px]">
                        No payments match the search terms or filters selected. Click "Record Payment" to record a new bill.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Detail Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="fixed inset-0" onClick={() => setSelectedTx(null)} />
          <div className="relative bg-surface-container-lowest border border-border-light rounded-xl shadow-lg w-full max-w-md overflow-hidden z-10 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border-light pb-3">
              <div>
                <h3 className="text-sm font-semibold text-on-surface">Payment Audit Record</h3>
                <p className="text-[10px] text-on-surface-variant mt-0.5">ID: {selectedTx.id}</p>
              </div>
              <button 
                onClick={() => setSelectedTx(null)}
                className="p-1 text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded"
              >
                <XButton />
              </button>
            </div>

            <div className="space-y-3 font-sans">
              <div className="flex justify-between py-1.5 border-b border-border-light text-xs">
                <span className="text-on-surface-variant">Customer</span>
                <span className="font-bold text-on-surface">{selectedTx.customerName || 'Anonymous Customer'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border-light text-xs">
                <span className="text-on-surface-variant">Date Recorded</span>
                <span className="text-on-surface">{formatDateTime(selectedTx.createdAt)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border-light text-xs">
                <span className="text-on-surface-variant">Status</span>
                <span className={cn(
                  "px-2 py-0.5 rounded-full text-[10px] font-bold",
                  selectedTx.status === 'COMPLETED' && "bg-emerald-50 text-emerald-700",
                  selectedTx.status === 'PENDING' && "bg-amber-50 text-amber-700",
                  selectedTx.status === 'FAILED' && "bg-rose-50 text-rose-700"
                )}>
                  {selectedTx.status}
                </span>
              </div>

              {/* Payment Mode breakdown */}
              <div className="py-2.5 space-y-1.5 bg-surface-container-low rounded-lg p-3">
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Payment Breakdown</p>
                {selectedTx.paymentMethods.map((pm: any) => (
                  <div key={pm.id} className="flex justify-between text-xs font-numeric">
                    <span className="text-on-surface">{pm.method} Mode</span>
                    <span className="font-semibold text-on-surface">{formatCurrency(pm.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between text-xs border-t border-border-light pt-1.5 mt-1 font-bold font-numeric">
                  <span className="text-on-surface">Total Amount Paid</span>
                  <span className="text-primary">{formatCurrency(selectedTx.amount)}</span>
                </div>
              </div>

              <div className="flex justify-between py-1.5 border-b border-border-light text-xs">
                <span className="text-on-surface-variant">Loyalty Points Added</span>
                <span className="text-emerald-700 font-bold">+{selectedTx.loyaltyPointsEarned} points</span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedTx(null)}
                className="px-4 py-2 bg-primary text-white text-xs font-semibold rounded-md hover:bg-primary-hover transition-colors cursor-pointer"
              >
                Close Audit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function XButton() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
