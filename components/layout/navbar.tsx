'use client';

import { useAppStore } from '@/lib/store';
import { createClient } from '@/lib/supabase/client';
import {
  Menu,
  PlusCircle,
  Store,
  ChevronDown,
  Bell,
  LogOut,
} from 'lucide-react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';

interface NavbarProps {
  onMobileMenuOpen: () => void;
}

export default function Navbar({ onMobileMenuOpen }: NavbarProps) {
  const {
    currentStoreId,
    currentUserName,
    currentUserRole,
    stores,
    setStoreId,
    setRecordPaymentOpen,
    logout,
  } = useAppStore();

  const router = useRouter();
  const [isStoreOpen, setIsStoreOpen] = useState(false);
  const [isUserOpen, setIsUserOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const activeStore = stores.find((s) => s.id === currentStoreId) || stores[0];

  const handleLogout = async () => {
    // End the real Supabase session (clears the auth cookie), then reset client state.
    const supabase = createClient();
    await supabase.auth.signOut();
    logout();
    router.replace('/login');
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-4 md:px-6 bg-surface-container-lowest border-b border-border-light shadow-sm">
      {/* Left side: Hamburger, Store switcher */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMobileMenuOpen}
          className="p-2 -ml-2 rounded-md md:hidden hover:bg-surface-container text-on-surface-variant cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Store Switcher — scoped to the stores the signed-in user may access. */}
        <div className="relative">
          <button
            onClick={() => setIsStoreOpen(!isStoreOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-border-light hover:border-primary/50 text-sm font-medium text-on-surface hover:bg-surface-container-low transition-all-custom cursor-pointer"
          >
            <Store className="w-4 h-4 text-primary" />
            <span className="max-w-[120px] md:max-w-[200px] truncate font-geist">
              {activeStore ? activeStore.name : 'Select Store'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-on-surface-variant" />
          </button>

          {isStoreOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsStoreOpen(false)} />
              <div className="absolute left-0 mt-1.5 w-60 rounded-md border border-border-light bg-surface-container-lowest shadow-lg z-50 py-1 font-geist">
                <div className="px-3 py-1 text-xs text-on-surface-variant font-medium border-b border-border-light pb-1.5 mb-1.5">
                  Select Active Store
                </div>
                {stores.length === 0 && (
                  <div className="px-3 py-2 text-xs text-on-surface-variant">No stores available.</div>
                )}
                {stores.map((store) => (
                  <button
                    key={store.id}
                    onClick={() => {
                      setStoreId(store.id);
                      setIsStoreOpen(false);
                    }}
                    className={cn(
                      'w-full text-left px-3 py-2 text-sm hover:bg-surface-container-low transition-colors flex items-center justify-between',
                      store.id === currentStoreId ? 'text-primary font-medium bg-primary/5' : 'text-on-surface'
                    )}
                  >
                    <span>{store.name}</span>
                    {store.id === currentStoreId && <span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right side: CTAs, Notifications, User menu */}
      <div className="flex items-center gap-3">
        {/* Quick CTA: Record Payment */}
        <button
          onClick={() => setRecordPaymentOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-primary text-white hover:bg-primary-hover active:scale-[0.98] rounded-md text-sm font-medium shadow-sm transition-all-custom cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          <span className="hidden sm:inline font-geist">Record Payment</span>
        </button>

        {/* Notifications Mock */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low rounded-full relative cursor-pointer"
          >
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
          </button>

          {showNotifications && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowNotifications(false)} />
              <div className="absolute right-0 mt-2 w-80 rounded-md border border-border-light bg-surface-container-lowest shadow-lg z-50 py-1 font-geist">
                <div className="px-3 py-2 text-xs font-semibold border-b border-border-light text-on-surface">
                  Notifications
                </div>
                <div className="max-h-60 overflow-y-auto">
                  <div className="px-3 py-2.5 hover:bg-surface-container-low border-b border-border-light text-xs text-on-surface">
                    <p className="font-semibold text-primary">Loyalty Recommendation</p>
                    <p className="text-on-surface-variant mt-0.5">A Silver member is at risk. Send a 10% discount promo.</p>
                  </div>
                  <div className="px-3 py-2.5 hover:bg-surface-container-low border-b border-border-light text-xs text-on-surface">
                    <p className="font-semibold text-teal-600">Daily Goal Achieved</p>
                    <p className="text-on-surface-variant mt-0.5">Your store hit its daily sales target!</p>
                  </div>
                </div>
                <div className="px-3 py-1.5 text-center text-xs text-primary font-medium hover:underline cursor-pointer">
                  Mark all as read
                </div>
              </div>
            </>
          )}
        </div>

        {/* User menu — signed-in identity + sign out */}
        <div className="relative">
          <button
            onClick={() => setIsUserOpen(!isUserOpen)}
            className="flex items-center gap-1.5 p-1 rounded-full border border-border-light hover:border-primary/50 text-sm font-medium hover:bg-surface-container-low transition-all-custom cursor-pointer"
          >
            <div className="bg-primary/10 text-primary w-8 h-8 rounded-full flex items-center justify-center font-geist font-semibold">
              {currentUserName ? currentUserName.charAt(0) : 'U'}
            </div>
            <span className="hidden md:inline text-xs text-on-surface-variant pr-1 text-left font-geist">
              <span className="block text-on-surface font-semibold max-w-[80px] truncate">{currentUserName || 'User'}</span>
              <span className="block text-[10px] text-gray-500 leading-none">{currentUserRole || 'Staff'}</span>
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-on-surface-variant hidden md:block" />
          </button>

          {isUserOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsUserOpen(false)} />
              <div className="absolute right-0 mt-1.5 w-56 rounded-md border border-border-light bg-surface-container-lowest shadow-lg z-50 py-1 font-geist">
                <div className="px-3 py-2 border-b border-border-light">
                  <span className="block text-sm font-semibold text-on-surface truncate">{currentUserName || 'User'}</span>
                  <span className="block text-[10px] text-gray-500 uppercase tracking-wider">{currentUserRole || 'Staff'}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 mt-1 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
