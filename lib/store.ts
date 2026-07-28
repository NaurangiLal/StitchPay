import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Store, User } from '@/types';
import { clearDataCache } from '@/lib/data-cache';

interface AppState {
  // Auth / identity
  isLoggedIn: boolean;
  currentMerchantId: string;
  currentUserId: string;
  currentUserRole: 'OWNER' | 'MANAGER' | 'CASHIER' | null;
  currentUserName: string;
  currentUserStoreIds: string[]; // assigned stores; [] = all stores in merchant
  login: (userId: string, role: 'OWNER' | 'MANAGER' | 'CASHIER', name: string) => void;
  logout: () => void;
  /** Switch the acting identity (used by the temporary dev switcher; replaced by real auth later). */
  setActiveUser: (user: User) => void;

  // Merchant
  setMerchantId: (id: string) => void;

  // Store
  currentStoreId: string;
  stores: Store[]; // stores VISIBLE to the current user
  setStoreId: (id: string) => void;
  setStores: (stores: Store[]) => void;
  addStore: (store: Store) => void;
  removeStore: (storeId: string) => void;

  // Data-refresh signal — bumping this makes data pages re-fetch without a full page reload.
  dataVersion: number;
  bumpData: () => void;

  // Modal
  isRecordPaymentOpen: boolean;
  setRecordPaymentOpen: (open: boolean) => void;

  // Legacy — kept for compatibility
  setUserId: (id: string) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      // Auth defaults
      isLoggedIn: false,
      currentMerchantId: 'm1-merchant-uuid',
      currentUserId: '',
      currentUserRole: null,
      currentUserName: '',
      currentUserStoreIds: [],
      login: (userId, role, name) => {
        clearDataCache(); // identity changed — never serve another user's cached data
        set({ isLoggedIn: true, currentUserId: userId, currentUserRole: role, currentUserName: name });
      },
      logout: () => {
        clearDataCache(); // identity changed — never serve another user's cached data
        set({ isLoggedIn: false, currentUserId: '', currentUserRole: null, currentUserName: '' });
      },
      setActiveUser: (user) => {
        clearDataCache(); // identity changed — never serve another user's cached data
        set({
          currentUserId: user.id,
          currentUserRole: user.role,
          currentUserName: user.name,
          currentMerchantId: user.merchantId,
          currentUserStoreIds: user.assignedStoreIds ?? [],
        });
      },

      // Merchant
      setMerchantId: (id) => set({ currentMerchantId: id }),

      // Store defaults
      currentStoreId: 's1-samosa-hub-uuid',
      stores: [],
      setStoreId: (id) => set({ currentStoreId: id }),
      setStores: (stores) => set({ stores }),
      addStore: (store) => set((state) => ({ stores: [...state.stores, store] })),
      removeStore: (storeId: string) =>
        set((state) => ({ stores: state.stores.filter((s) => s.id !== storeId) })),

      // Data-refresh signal
      dataVersion: 0,
      bumpData: () => {
        clearDataCache(); // a write occurred — all cached reads may be stale
        set((state) => ({ dataVersion: state.dataVersion + 1 }));
      },

      // Modal
      isRecordPaymentOpen: false,
      setRecordPaymentOpen: (open) => set({ isRecordPaymentOpen: open }),

      // Legacy
      setUserId: (id) => set({ currentUserId: id }),
    }),
    {
      name: 'stitchpay-session',
      storage: createJSONStorage(() => localStorage),
      // Persist only identity + active store so a refresh doesn't log the user out.
      partialize: (state) => ({
        isLoggedIn: state.isLoggedIn,
        currentMerchantId: state.currentMerchantId,
        currentUserId: state.currentUserId,
        currentUserRole: state.currentUserRole,
        currentUserName: state.currentUserName,
        currentUserStoreIds: state.currentUserStoreIds,
        currentStoreId: state.currentStoreId,
      }),
    }
  )
);
