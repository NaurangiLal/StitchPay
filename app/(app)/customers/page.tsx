'use client';

import { useState, useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import * as dbService from '@/lib/actions';
import { getCached, swrFetch, invalidate } from '@/lib/data-cache';
import { 
  Search, 
  UserPlus, 
  Users, 
  Award, 
  Phone, 
  Mail, 
  Calendar,
  Sparkles,
  TrendingUp,
  AlertCircle,
  X
} from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import { cn } from '@/lib/utils';

export default function CustomersPage() {
  const { currentStoreId, dataVersion } = useAppStore();
  const [loading, setLoading] = useState(true);

  const [customers, setCustomers] = useState<any[]>([]);
  const [filteredCustomers, setFilteredCustomers] = useState<any[]>([]);
  
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('ALL');
  const [error, setError] = useState<string | null>(null);

  // Add / Edit Customer Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Refetch after a local write (add/edit/delete): drop this store's cached list
  // first so swrFetch can't dedupe into a request started before the write.
  const loadCustomers = async () => {
    // Capture the store at call time — if the user switches stores while this
    // fetch is in flight, the newer effect run owns the UI and this response
    // must not paint another store's rows.
    const storeId = currentStoreId;
    setLoading(true);
    setError(null);
    invalidate(`customers:${storeId}`);
    try {
      const data = await swrFetch(`customers:${storeId}`, () => dbService.getCustomers(storeId));
      if (useAppStore.getState().currentStoreId !== storeId) return;
      setCustomers(data);
      setFilteredCustomers(data);
    } catch (e) {
      if (useAppStore.getState().currentStoreId !== storeId) return;
      console.error(e);
      setError('We could not load customers for this store. Please try again.');
    } finally {
      if (useAppStore.getState().currentStoreId === storeId) setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const customersKey = `customers:${currentStoreId}`;

    // Serve a warm cache instantly (no spinner), then revalidate in the background.
    const cached = getCached<any[]>(customersKey);
    if (cached) {
      setCustomers(cached);
      setFilteredCustomers(cached);
      setLoading(false);
      setError(null);
    } else {
      setLoading(true);
      setError(null);
    }

    (async () => {
      try {
        const data = await swrFetch(customersKey, () => dbService.getCustomers(currentStoreId));
        if (cancelled) return; // a newer effect run (store switch) owns the UI now
        setCustomers(data);
        setFilteredCustomers(data);
      } catch (e) {
        if (cancelled) return;
        console.error(e);
        // Only show the error screen on a cold load — if the warm cache already
        // painted, a failed background revalidate should not replace good data.
        if (!cached) setError('We could not load customers for this store. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStoreId, dataVersion]);

  // Apply filters
  useEffect(() => {
    let result = [...customers];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(c => 
        c.name.toLowerCase().includes(q) || 
        c.phone.includes(q) ||
        (c.email && c.email.toLowerCase().includes(q))
      );
    }

    if (segmentFilter !== 'ALL') {
      result = result.filter(c => c.segment === segmentFilter);
    }

    setFilteredCustomers(result);
  }, [searchQuery, segmentFilter, customers]);

  const handleAddCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!newName.trim()) {
      setSubmitError('Customer name is required.');
      return;
    }
    if (!/^\d{10}$/.test(newPhone.trim())) {
      setSubmitError('Phone number must be exactly 10 digits.');
      return;
    }
    if (newEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) {
      setSubmitError('Please enter a valid email address, or leave it blank.');
      return;
    }

    try {
      if (editingId) {
        await dbService.updateCustomer(editingId, {
          name: newName.trim(),
          email: newEmail.trim() || null,
          phone: newPhone.trim(),
        });
      } else {
        await dbService.addCustomer({
          name: newName.trim(),
          email: newEmail.trim() || null,
          phone: newPhone.trim(),
          storeId: currentStoreId,
        });
      }

      closeCustomerModal();
      loadCustomers();
    } catch (err: any) {
      setSubmitError(err.message || 'Failed to save customer. Try again.');
    }
  };

  const openAddCustomer = () => {
    setEditingId(null);
    setNewName('');
    setNewPhone('');
    setNewEmail('');
    setSubmitError(null);
    setIsAddModalOpen(true);
  };

  const openEditCustomer = (c: any) => {
    setEditingId(c.id);
    setNewName(c.name);
    setNewPhone(c.phone);
    setNewEmail(c.email || '');
    setSubmitError(null);
    setIsAddModalOpen(true);
  };

  const closeCustomerModal = () => {
    setIsAddModalOpen(false);
    setEditingId(null);
    setNewName('');
    setNewPhone('');
    setNewEmail('');
    setSubmitError(null);
  };

  const handleDeleteCustomer = async (c: any) => {
    if (!confirm(`Remove ${c.name} from this store's registry? This cannot be undone.`)) return;
    try {
      await dbService.deleteCustomer(c.id);
      loadCustomers();
    } catch (e) {
      console.error('Failed to delete customer:', e);
    }
  };

  const getSegmentCount = (segment: string) => {
    if (segment === 'ALL') return customers.length;
    return customers.filter(c => c.segment === segment).length;
  };

  const getTierStyle = (tier: string) => {
    switch (tier) {
      case 'GOLD':
        return 'bg-amber-100 text-amber-900 border-amber-200'; // soft wheat / bronze text
      case 'SILVER':
        return 'bg-slate-100 text-slate-800 border-slate-200';
      case 'BRONZE':
      default:
        return 'bg-amber-50/50 text-amber-700/80 border-amber-100';
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-on-surface-variant font-medium font-geist">Segmenting customer registry...</p>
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
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-on-surface">Customers Registry</h1>
          <p className="text-xs md:text-sm text-on-surface-variant font-sans mt-0.5">
            Identify your repeat customers, reward high spenders, and re-engage members at risk.
          </p>
        </div>
        <button
          onClick={openAddCustomer}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-primary text-white hover:bg-primary-hover active:scale-[0.98] rounded-md text-sm font-semibold shadow-sm transition-all-custom self-start sm:self-auto cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Add Customer</span>
        </button>
      </div>

      {/* Stats Summary Tabs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
        {[
          { key: 'ALL', label: 'All Members', color: 'bg-primary/5 text-primary border-primary/20' },
          { key: 'HIGH_SPENDER', label: 'High Spenders', color: 'bg-amber-50 text-amber-700 border-amber-200' },
          { key: 'REPEAT', label: 'Repeat Visits', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
          { key: 'NEW', label: 'New Members', color: 'bg-sky-50 text-sky-700 border-sky-200' },
          { key: 'AT_RISK', label: 'At Risk', color: 'bg-rose-50 text-rose-700 border-rose-200' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setSegmentFilter(tab.key)}
            className={cn(
              "p-3 rounded-lg border text-left transition-all-custom cursor-pointer",
              segmentFilter === tab.key 
                ? `${tab.color} ring-1 ring-offset-1 ring-primary/20 font-bold`
                : "border-border-light bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
            )}
          >
            <span className="block text-[10px] uppercase font-bold tracking-wider font-geist">{tab.label}</span>
            <span className="block text-lg font-bold mt-1 font-numeric">{getSegmentCount(tab.key)}</span>
          </button>
        ))}
      </div>

      {/* Filter and Search */}
      <div className="bg-surface-container-lowest border border-border-light rounded-xl p-4 shadow-soft">
        <div className="relative">
          <Search className="absolute left-3 top-3 w-4 h-4 text-on-surface-variant" />
          <input
            type="text"
            placeholder="Search customers by name, phone number or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 pl-9 pr-4 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary focus:ring-1 focus:ring-primary/10 outline-none font-sans"
          />
        </div>
      </div>

      {/* Customer Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredCustomers.length > 0 ? (
          filteredCustomers.map((c) => {
            const hasAccount = !!c.loyaltyAccount;

            return (
              <div 
                key={c.id}
                className="bg-surface-container-lowest border border-border-light rounded-xl p-5 shadow-soft transition-all duration-300 hover:shadow-md flex flex-col justify-between"
              >
                {/* Upper: Name & Segment */}
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-geist text-sm font-bold text-on-surface">{c.name}</h3>
                      <span className="text-[10px] text-on-surface-variant font-numeric">ID: {c.id}</span>
                    </div>

                    <span className={cn(
                      "px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider",
                      c.segment === 'HIGH_SPENDER' && "bg-amber-100 text-amber-800",
                      c.segment === 'REPEAT' && "bg-emerald-100 text-emerald-800",
                      c.segment === 'NEW' && "bg-sky-100 text-sky-800",
                      c.segment === 'AT_RISK' && "bg-rose-100 text-rose-800"
                    )}>
                      {c.segment.replace('_', ' ')}
                    </span>
                  </div>

                  {/* Contact details */}
                  <div className="mt-3.5 space-y-1.5 font-sans text-xs text-on-surface-variant">
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="font-numeric">{c.phone}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="truncate">{c.email || 'No email registered'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>Member since {formatDate(c.createdAt)}</span>
                    </div>
                  </div>
                </div>

                {/* Lower: Loyalty Accounts details */}
                <div className="mt-5 pt-4 border-t border-border-light">
                  {hasAccount ? (
                    <div className="flex items-center justify-between">
                      <div className="space-y-1 font-numeric">
                        <p className="text-[10px] text-on-surface-variant font-geist uppercase font-bold tracking-wider">Loyalty Ledger</p>
                        <div className="flex gap-3 text-xs">
                          <span className="font-bold text-primary">{c.loyaltyAccount.pointsBalance} pts</span>
                          <span className="text-gray-300">|</span>
                          <span className="font-bold text-secondary">{formatCurrency(c.loyaltyAccount.cashbackBalance)} cb</span>
                          <span className="text-gray-300">|</span>
                          <span className="text-on-surface-variant font-medium">{c.loyaltyAccount.visitsCount} visits</span>
                        </div>
                      </div>

                      {/* Tier Chip */}
                      <div className={cn(
                        "px-2.5 py-1 border rounded-md text-[10px] font-bold tracking-wide uppercase flex items-center gap-1 font-geist",
                        getTierStyle(c.loyaltyAccount.tier)
                      )}>
                        <Award className="w-3.5 h-3.5 shrink-0" />
                        <span>{c.loyaltyAccount.tier}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-1 text-xs text-on-surface-variant font-sans">
                      No active loyalty account linked.
                    </div>
                  )}
                </div>

                {/* Card actions */}
                <div className="mt-3 flex items-center justify-end gap-2">
                  <button
                    onClick={() => openEditCustomer(c)}
                    className="px-2.5 py-1 text-[10px] font-bold rounded border border-border-light hover:bg-surface-container-low text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteCustomer(c)}
                    className="px-2.5 py-1 text-[10px] font-bold rounded border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-span-full text-center py-12 bg-surface-container-lowest border border-border-light rounded-xl">
            <Users className="w-10 h-10 text-on-surface-variant/45 mx-auto mb-2.5" />
            <p className="font-bold text-xs text-on-surface">No Members Found</p>
            <p className="text-xs text-on-surface-variant mt-1 max-w-xs mx-auto font-sans">
              We couldn't find any customers matching that name or phone number. Record a payment to seed new members automatically.
            </p>
          </div>
        )}
      </div>

      {/* Add Customer Drawer/Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="fixed inset-0" onClick={closeCustomerModal} />
          <form 
            onSubmit={handleAddCustomerSubmit}
            className="relative bg-surface-container-lowest border border-border-light rounded-xl shadow-lg w-full max-w-md overflow-hidden z-10 p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-border-light pb-3">
              <h3 className="text-sm font-semibold text-on-surface">{editingId ? 'Edit Customer' : 'Register New Loyalty Member'}</h3>
              <button 
                type="button"
                onClick={closeCustomerModal}
                className="p-1 text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {submitError && (
              <div className="p-3 bg-rose-50 border border-rose-100 rounded text-rose-800 text-xs">
                {submitError}
              </div>
            )}

            <div className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Customer Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Email Address</label>
                <input
                  type="email"
                  placeholder="e.g. ramesh@gmail.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none font-sans"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border-light">
              <button
                type="button"
                onClick={closeCustomerModal}
                className="px-4 py-2 border border-border-light hover:bg-surface-container-low text-xs font-semibold rounded-md transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-md shadow-sm transition-all-custom cursor-pointer"
              >
                {editingId ? 'Save Changes' : 'Register Member'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
