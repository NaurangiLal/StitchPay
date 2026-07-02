'use client';

import { useState, useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import * as dbService from '@/lib/actions';
import { 
  Settings, 
  Store, 
  CreditCard, 
  Users, 
  Layers, 
  Save, 
  Plus, 
  Trash2, 
  CheckCircle, 
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  PlusCircle,
  Loader2,
  Building2
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default function SettingsPage() {
  const { currentStoreId, currentMerchantId, currentUserRole, addStore, removeStore, setStoreId, stores } = useAppStore();
  const [loading, setLoading] = useState(true);

  // Tab control
  const [activeTab, setActiveTab] = useState<'profile' | 'payments' | 'staff' | 'integrations' | 'stores'>('profile');

  // Store Profile State
  const [storeName, setStoreName] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [storePhone, setStorePhone] = useState('');

  // Payment Preferences State
  const [upiEnabled, setUpiEnabled] = useState(true);
  const [upiId, setUpiId] = useState('merchant@ybl');
  const [cardEnabled, setCardEnabled] = useState(true);
  const [cardMerchantId, setCardMerchantId] = useState('MID_84920402');
  const [cashReceiptsEnabled, setCashReceiptsEnabled] = useState(true);

  // Staff State
  const [staffList, setStaffList] = useState<any[]>([]);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'OWNER' | 'MANAGER' | 'CASHIER'>('CASHIER');

  // Edit Staff modal state
  const [editStaff, setEditStaff] = useState<any | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<'OWNER' | 'MANAGER' | 'CASHIER'>('CASHIER');
  const [editStoreIds, setEditStoreIds] = useState<string[]>([]);

  // Integrations Toggles
  const [integrations, setIntegrations] = useState([
    { id: 'whatsapp', name: 'WhatsApp Promotions', desc: 'Send automated SMS vouchers & loyalty balances on receipt.', connected: true, logo: '💬' },
    { id: 'quickbooks', name: 'QuickBooks Bookkeeping', desc: 'Sync ledger transactions directly with accountant ledger.', connected: false, logo: '📊' },
    { id: 'pinepg', name: 'PineLabs Card POS', desc: 'Sync swipe terminal amounts with payment screen automatically.', connected: true, logo: '💳' },
    { id: 'razorpay', name: 'Razorpay PG Links', desc: 'Text payment gateway links directly to customers for splits.', connected: false, logo: '🔗' },
  ]);

  // UI Toast Feedback
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Create Store State
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreAddress, setNewStoreAddress] = useState('');
  const [newStorePhone, setNewStorePhone] = useState('');
  const [storeNameError, setStoreNameError] = useState<string | null>(null);
  const [isCreatingStore, setIsCreatingStore] = useState(false);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const stores = await dbService.getStores(currentMerchantId);
      const currentStore = stores.find(s => s.id === currentStoreId);
      if (currentStore) {
        setStoreName(currentStore.name);
        setStoreAddress(currentStore.address || '');
        setStorePhone(currentStore.phone || '');
      }

      const users = await dbService.getUsers(currentMerchantId);
      setStaffList(users);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStoreId, currentMerchantId]);

  const showFeedback = (type: 'success' | 'error', msg: string) => {
    setFeedback({ type, msg });
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await dbService.updateStoreProfile(currentStoreId, {
        name: storeName,
        address: storeAddress,
        phone: storePhone
      });
      // Trigger sidebars/navbars to sync store name
      showFeedback('success', 'Store profile details saved.');
    } catch (err) {
      showFeedback('error', 'Failed to save store profile.');
    }
  };

  const handlePaymentsSave = (e: React.FormEvent) => {
    e.preventDefault();
    showFeedback('success', 'Merchant payment preferences compiled.');
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim() || !newStaffEmail.trim()) {
      showFeedback('error', 'Staff name and email are required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newStaffEmail.trim())) {
      showFeedback('error', 'Please enter a valid email address.');
      return;
    }
    if (staffList.some((u) => u.email.toLowerCase() === newStaffEmail.trim().toLowerCase())) {
      showFeedback('error', 'That email is already assigned to a staff member.');
      return;
    }

    try {
      await dbService.addUser({
        name: newStaffName.trim(),
        email: newStaffEmail.trim(),
        role: newStaffRole,
        merchantId: currentMerchantId,
        // New non-owner staff are assigned to the current store by default;
        // owners get merchant-wide access ([]).
        assignedStoreIds: newStaffRole === 'OWNER' ? [] : [currentStoreId],
      });
      setNewStaffName('');
      setNewStaffEmail('');
      setNewStaffRole('CASHIER');
      showFeedback('success', 'New staff member registered.');
      loadSettings(); // refresh list
    } catch (err: any) {
      showFeedback('error', err?.message || 'Failed to register staff.');
    }
  };

  const handleDeleteStaff = async (id: string) => {
    if (staffList.length <= 1) {
      showFeedback('error', 'Must retain at least one merchant administrator.');
      return;
    }

    try {
      await dbService.deleteUser(id);
      showFeedback('success', 'Staff account deactivated.');
      loadSettings();
    } catch (e) {
      showFeedback('error', 'Failed to deactivate account.');
    }
  };

  const openEditStaff = (user: any) => {
    setEditStaff(user);
    setEditName(user.name);
    setEditRole(user.role);
    setEditStoreIds(user.assignedStoreIds ?? []);
  };

  const toggleEditStore = (storeId: string) => {
    setEditStoreIds((prev) =>
      prev.includes(storeId) ? prev.filter((s) => s !== storeId) : [...prev, storeId]
    );
  };

  const handleEditStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      showFeedback('error', 'Staff name is required.');
      return;
    }
    try {
      await dbService.updateUser(editStaff.id, {
        name: editName.trim(),
        role: editRole,
        assignedStoreIds: editRole === 'OWNER' ? [] : editStoreIds,
      });
      setEditStaff(null);
      showFeedback('success', 'Staff member updated.');
      loadSettings();
    } catch (err: any) {
      showFeedback('error', err?.message || 'Failed to update staff.');
    }
  };

  const handleToggleIntegration = (id: string) => {
    setIntegrations(prev => prev.map(item => {
      if (item.id === id) {
        const nextState = !item.connected;
        showFeedback('success', `${item.name} is now ${nextState ? 'connected' : 'disconnected'}.`);
        return { ...item, connected: nextState };
      }
      return item;
    }));
  };

  const handleDeleteStore = async (store: any) => {
    if (stores.length <= 1) {
      showFeedback('error', 'You must keep at least one store branch.');
      return;
    }
    if (!confirm(`Delete "${store.name}"? All of its data will be removed.`)) return;
    try {
      await dbService.deleteStore(store.id);
      removeStore(store.id);
      if (currentStoreId === store.id) {
        const remaining = stores.filter((s) => s.id !== store.id);
        if (remaining[0]) setStoreId(remaining[0].id);
      }
      showFeedback('success', 'Store branch deleted.');
    } catch (err: any) {
      showFeedback('error', err?.message || 'Failed to delete store.');
    }
  };

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setStoreNameError(null);

    const trimmedName = newStoreName.trim();
    if (!trimmedName) {
      setStoreNameError('Store branch name is required.');
      return;
    }
    if (trimmedName.length > 100) {
      setStoreNameError('Store branch name must be 100 characters or fewer.');
      return;
    }
    if (newStorePhone.trim().length > 20) {
      setStoreNameError('Phone number must be 20 characters or fewer.');
      return;
    }

    setIsCreatingStore(true);
    try {
      const newStore = await dbService.createStore({
        name: trimmedName,
        address: newStoreAddress.trim() || null,
        phone: newStorePhone.trim() || null,
        merchantId: currentMerchantId,
      });
      // Add to Zustand so Navbar updates instantly — no reload needed
      addStore(newStore as any);
      setNewStoreName('');
      setNewStoreAddress('');
      setNewStorePhone('');
      showFeedback('success', `"${trimmedName}" created and added to your store list.`);
    } catch (err: any) {
      showFeedback('error', err?.message || 'Failed to create store. Please try again.');
    } finally {
      setIsCreatingStore(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-on-surface-variant font-medium font-geist">Retrieving store profile configurations...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-geist max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-xl md:text-2xl font-bold tracking-tight text-on-surface">Store Settings</h1>
        <p className="text-xs md:text-sm text-on-surface-variant font-sans mt-0.5">
          Configure store addresses, API merchant credentials, staff roles, and WhatsApp/POS integrations.
        </p>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div className={cn(
          "fixed bottom-5 right-5 z-50 p-4 rounded-lg shadow-lg text-xs font-semibold flex items-center gap-2 border animate-fade-in font-geist",
          feedback.type === 'success' 
            ? "bg-emerald-50 text-emerald-800 border-emerald-200" 
            : "bg-rose-50 text-rose-800 border-rose-200"
        )}>
          {feedback.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Edit Staff Modal */}
      {editStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="fixed inset-0" onClick={() => setEditStaff(null)} />
          <form onSubmit={handleEditStaffSubmit} className="relative bg-surface-container-lowest border border-border-light rounded-xl shadow-lg w-full max-w-md overflow-hidden z-10 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border-light pb-3">
              <h3 className="text-sm font-semibold text-on-surface">Edit Staff Member</h3>
              <button type="button" onClick={() => setEditStaff(null)} className="p-1 text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded">
                <span className="text-lg leading-none">×</span>
              </button>
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Full Name</label>
                <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Access Role</label>
                <select value={editRole} onChange={(e) => setEditRole(e.target.value as any)} className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none">
                  <option value="CASHIER">CASHIER</option>
                  <option value="MANAGER">MANAGER</option>
                  <option value="OWNER">OWNER</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Assigned Stores</label>
                {editRole === 'OWNER' ? (
                  <p className="text-[11px] text-on-surface-variant font-sans">Owners have access to all store branches.</p>
                ) : (
                  <div className="space-y-1.5">
                    {stores.map((s) => (
                      <label key={s.id} className="flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                        <input type="checkbox" checked={editStoreIds.includes(s.id)} onChange={() => toggleEditStore(s.id)} />
                        <span>{s.name}</span>
                      </label>
                    ))}
                    {stores.length === 0 && <p className="text-[11px] text-on-surface-variant">No stores available.</p>}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border-light">
              <button type="button" onClick={() => setEditStaff(null)} className="px-4 py-2 border border-border-light hover:bg-surface-container-low text-xs font-semibold rounded-md transition-colors cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-md shadow-sm transition-all-custom cursor-pointer">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      {/* Tabs list */}
      <div className="flex border-b border-border-light text-xs font-semibold overflow-x-auto gap-2">
        {[
          { key: 'profile', label: 'Store Profile', icon: Store },
          { key: 'payments', label: 'Payments Setup', icon: CreditCard },
          { key: 'staff', label: 'Staff Management', icon: Users },
          { key: 'integrations', label: 'App Integrations', icon: Layers },
          { key: 'stores', label: 'Stores', icon: Building2 },
        ].filter(tab => tab.key !== 'stores' || currentUserRole === 'OWNER').map((tab: any) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "flex items-center gap-1.5 pb-2.5 px-3 border-b-2 font-geist transition-colors cursor-pointer",
                activeTab === tab.key 
                  ? "border-primary text-primary font-bold" 
                  : "border-transparent text-on-surface-variant hover:text-on-surface hover:border-border-light"
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab Panel */}
      <div className="bg-surface-container-lowest border border-border-light rounded-xl p-6 shadow-soft">
        
        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <form onSubmit={handleProfileSave} className="space-y-4">
            <h3 className="text-xs font-bold text-on-surface uppercase tracking-wider border-b border-border-light pb-2 mb-4">
              Basic Store Information
            </h3>

            <div className="space-y-3 font-geist">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Store Branch Name</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  placeholder="e.g. Samosa Hub - Noida"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Store Phone Helpline</label>
                  <input
                    type="text"
                    placeholder="e.g. +91 99999 88888"
                    value={storePhone}
                    onChange={(e) => setStorePhone(e.target.value)}
                    className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none font-numeric"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Merchant Address</label>
                  <input
                    type="text"
                    placeholder="e.g. Sector 62, Block C, Plot 10"
                    value={storeAddress}
                    onChange={(e) => setStoreAddress(e.target.value)}
                    className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-border-light">
              <button
                type="submit"
                className="px-4 py-2 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-md shadow-sm transition-all-custom flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Profile Changes</span>
              </button>
            </div>
          </form>
        )}

        {/* PAYMENTS SETUP TAB */}
        {activeTab === 'payments' && (
          <form onSubmit={handlePaymentsSave} className="space-y-4">
            <h3 className="text-xs font-bold text-on-surface uppercase tracking-wider border-b border-border-light pb-2 mb-4">
              Payment Gateway Preferences
            </h3>

            <div className="space-y-4 font-geist">
              {/* UPI toggle */}
              <div className="p-4 border border-border-light rounded-xl space-y-3 bg-surface-container-low/20">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-on-surface">Accept Instant UPI Payments</h4>
                    <p className="text-[11px] text-on-surface-variant font-sans mt-0.5">Allows recording payouts via BharatPe / PhonePe VPA addresses.</p>
                  </div>
                  <button type="button" onClick={() => setUpiEnabled(!upiEnabled)}>
                    {upiEnabled ? <ToggleRight className="w-8 h-8 text-primary" /> : <ToggleLeft className="w-8 h-8 text-gray-400" />}
                  </button>
                </div>
                {upiEnabled && (
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-on-surface-variant uppercase tracking-wider">Merchant VPA Address</label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      className="w-full max-w-sm h-9 px-3 bg-surface-container-lowest border border-border-light rounded text-xs focus:border-primary outline-none font-numeric"
                    />
                  </div>
                )}
              </div>

              {/* Card toggle */}
              <div className="p-4 border border-border-light rounded-xl space-y-3 bg-surface-container-low/20">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-on-surface">Accept Credit & Debit Card Terminal</h4>
                    <p className="text-[11px] text-on-surface-variant font-sans mt-0.5">Sync transactions with Plutus/PineLabs terminal interfaces.</p>
                  </div>
                  <button type="button" onClick={() => setCardEnabled(!cardEnabled)}>
                    {cardEnabled ? <ToggleRight className="w-8 h-8 text-primary" /> : <ToggleLeft className="w-8 h-8 text-gray-400" />}
                  </button>
                </div>
                {cardEnabled && (
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-on-surface-variant uppercase tracking-wider">Terminal ID (TID)</label>
                    <input
                      type="text"
                      value={cardMerchantId}
                      onChange={(e) => setCardMerchantId(e.target.value)}
                      className="w-full max-w-sm h-9 px-3 bg-surface-container-lowest border border-border-light rounded text-xs focus:border-primary outline-none font-numeric"
                    />
                  </div>
                )}
              </div>

              {/* Cash handling toggle */}
              <div className="p-4 border border-border-light rounded-xl flex items-center justify-between bg-surface-container-low/20">
                <div>
                  <h4 className="text-xs font-bold text-on-surface">Record Cash Transactions</h4>
                  <p className="text-[11px] text-on-surface-variant font-sans mt-0.5">Enable register options to checkout bills via paper currency.</p>
                </div>
                <button type="button" onClick={() => setCashReceiptsEnabled(!cashReceiptsEnabled)}>
                  {cashReceiptsEnabled ? <ToggleRight className="w-8 h-8 text-primary" /> : <ToggleLeft className="w-8 h-8 text-gray-400" />}
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-border-light">
              <button
                type="submit"
                className="px-4 py-2 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-md shadow-sm transition-all-custom flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Payment Rules</span>
              </button>
            </div>
          </form>
        )}

        {/* STAFF ACCESS TAB */}
        {activeTab === 'staff' && (
          <div className="space-y-6">
            {/* Add Staff form */}
            <form onSubmit={handleAddStaff} className="p-4 border border-border-light rounded-xl space-y-4 bg-surface-container-low/20">
              <h4 className="text-xs font-bold text-on-surface">Add New Staff Access</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  className="h-9 px-3 bg-surface-container-lowest border border-border-light rounded text-xs outline-none focus:border-primary"
                />
                <input
                  type="email"
                  required
                  placeholder="Staff Email"
                  value={newStaffEmail}
                  onChange={(e) => setNewStaffEmail(e.target.value)}
                  className="h-9 px-3 bg-surface-container-lowest border border-border-light rounded text-xs outline-none focus:border-primary font-sans"
                />
                <select
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value as any)}
                  className="h-9 px-3 bg-surface-container-lowest border border-border-light rounded text-xs outline-none focus:border-primary"
                >
                  <option value="CASHIER">CASHIER (Ledger Write)</option>
                  <option value="MANAGER">MANAGER (Full Store Access)</option>
                  <option value="OWNER">OWNER (Full Billing / Configs)</option>
                </select>
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-primary text-white text-xs font-semibold rounded-md hover:bg-primary-hover flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Member</span>
              </button>
            </form>

            {/* Staff list table */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-on-surface">Active Staff Access Keys</h4>
              <div className="border border-border-light rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-xs font-sans">
                  <thead>
                    <tr className="bg-surface-container-low border-b border-border-light text-[10px] font-bold text-on-surface-variant uppercase tracking-wider font-geist">
                      <th className="px-4 py-2.5">Name</th>
                      <th className="px-4 py-2.5">Email</th>
                      <th className="px-4 py-2.5">Access Role</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-light text-on-surface font-geist">
                    {staffList.map((user) => (
                      <tr key={user.id} className="hover:bg-surface-container-low/20">
                        <td className="px-4 py-2.5 font-bold">{user.name}</td>
                        <td className="px-4 py-2.5 font-sans text-on-surface-variant">{user.email}</td>
                        <td className="px-4 py-2.5">
                          <span className={cn(
                            "px-2 py-0.5 rounded-full text-[9px] font-bold",
                            user.role === 'OWNER' && "bg-amber-100 text-amber-800",
                            user.role === 'MANAGER' && "bg-emerald-100 text-emerald-800",
                            user.role === 'CASHIER' && "bg-sky-100 text-sky-800"
                          )}>
                            {user.role}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => openEditStaff(user)}
                              className="px-2 py-1 text-[10px] font-bold rounded border border-border-light hover:bg-surface-container-low text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteStaff(user.id)}
                              className="p-1 text-on-surface-variant hover:text-rose-600 rounded hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* INTEGRATIONS TAB */}
        {activeTab === 'integrations' && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-on-surface uppercase tracking-wider border-b border-border-light pb-2 mb-4">
              Connected Extensions
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {integrations.map((item) => (
                <div 
                  key={item.id}
                  className="border border-border-light rounded-xl p-4 flex items-start gap-3 bg-surface-container-low/10 transition-shadow hover:shadow-sm"
                >
                  <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-lg shrink-0">
                    {item.logo}
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-on-surface">{item.name}</h4>
                      <button 
                        type="button" 
                        onClick={() => handleToggleIntegration(item.id)}
                        className={cn(
                          "px-2 py-0.5 rounded text-[9px] font-bold uppercase transition-colors cursor-pointer",
                          item.connected 
                            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-100" 
                            : "bg-gray-100 text-on-surface-variant hover:bg-gray-200 border border-gray-200"
                        )}
                      >
                        {item.connected ? 'Connected' : 'Connect'}
                      </button>
                    </div>
                    <p className="text-[11px] text-on-surface-variant font-sans leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STORES TAB */}
        {activeTab === 'stores' && (
          <div className="space-y-6">
            {/* Existing store branches */}
            <div>
              <h3 className="text-xs font-bold text-on-surface uppercase tracking-wider border-b border-border-light pb-2 mb-3">
                Your Store Branches
              </h3>
              <div className="space-y-2">
                {stores.map((s) => (
                  <div key={s.id} className="flex items-center justify-between p-3 border border-border-light rounded-lg">
                    <div>
                      <p className="text-xs font-bold text-on-surface">{s.name}</p>
                      <p className="text-[10px] text-on-surface-variant font-sans">{s.address || 'No address on file'}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteStore(s)}
                      disabled={stores.length <= 1}
                      className="p-1.5 text-on-surface-variant hover:text-rose-600 rounded hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      title={stores.length <= 1 ? 'At least one store is required' : 'Delete store'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold text-on-surface uppercase tracking-wider border-b border-border-light pb-2 mb-1">
                Create New Store Branch
              </h3>
              <p className="text-[11px] text-on-surface-variant font-sans mt-2">
                Add a new physical or virtual branch to your merchant account. It will appear in the Store Switcher immediately after creation.
              </p>
            </div>

            <form onSubmit={handleCreateStore} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">
                  Store Branch Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Samosa Hub - Connaught Place"
                  value={newStoreName}
                  onChange={(e) => { setNewStoreName(e.target.value); if (storeNameError) setStoreNameError(null); }}
                  maxLength={100}
                  className={cn(
                    "w-full h-10 px-3 bg-surface-container-low border rounded-md text-xs outline-none transition-colors",
                    storeNameError ? "border-rose-400 focus:border-rose-500" : "border-border-light focus:border-primary"
                  )}
                />
                {storeNameError && (
                  <p className="text-[10px] text-rose-600 font-medium mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    {storeNameError}
                  </p>
                )}
                <p className="text-[10px] text-on-surface-variant font-sans">{newStoreName.length}/100 characters</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">
                    Store Address <span className="text-on-surface-variant font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Shop 4, Block A, CP New Delhi"
                    value={newStoreAddress}
                    onChange={(e) => setNewStoreAddress(e.target.value)}
                    maxLength={255}
                    className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">
                    Store Phone <span className="text-on-surface-variant font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. +91 98765 43212"
                    value={newStorePhone}
                    onChange={(e) => setNewStorePhone(e.target.value)}
                    maxLength={20}
                    className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none font-numeric"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-border-light">
                <button
                  type="submit"
                  disabled={isCreatingStore}
                  className="flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary-hover disabled:bg-primary/60 text-white text-xs font-semibold rounded-md shadow-sm transition-all-custom cursor-pointer"
                >
                  {isCreatingStore ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /><span>Creating...</span></>
                  ) : (
                    <><PlusCircle className="w-4 h-4" /><span>Create Store</span></>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

      </div>
    </div>
  );
}
