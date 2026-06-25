'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/layout/sidebar';
import Navbar from '@/components/layout/navbar';
import RecordPaymentModal from '@/components/modals/record-payment-modal';
import { useAppStore } from '@/lib/store';
import { mockDb } from '@/lib/mockDb';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isLoggedIn, setStores, stores } = useAppStore();
  const router = useRouter();

  // Auth guard — redirect to login if not signed in
  useEffect(() => {
    if (!isLoggedIn) {
      router.replace('/login');
    }
  }, [isLoggedIn, router]);

  // Bootstrap stores from MockDb into Zustand once on mount
  useEffect(() => {
    if (stores.length === 0) {
      setStores(mockDb.getStores());
    }
  }, []);

  if (!isLoggedIn) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-surface-bg">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-surface-bg text-on-surface">
      <Sidebar
        isMobileOpen={isMobileMenuOpen}
        onMobileClose={() => setIsMobileMenuOpen(false)}
      />
      <div className="flex flex-col flex-1 min-w-0">
        <Navbar onMobileMenuOpen={() => setIsMobileMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8 md:py-8">
          <div className="max-w-[1440px] mx-auto w-full">
            {children}
          </div>
        </main>
      </div>
      <RecordPaymentModal />
    </div>
  );
}
