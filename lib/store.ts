import { create } from 'zustand';
import { Store } from '@/types';

interface AppState {
  // Auth
  isLoggedIn: boolean;
  currentUserId: string;
  currentUserRole: 'OWNER' | 'MANAGER' | 'CASHIER' | null;
  currentUserName: string;
  login: (userId: string, role: 'OWNER' | 'MANAGER' | 'CASHIER', name: string) => void;
  logout: () => void;

  // Store
  currentStoreId: string;
  stores: Store[];
  setStoreId: (id: string) => void;
  setStores: (stores: Store[]) => void;
  addStore: (store: Store) => void;
  removeStore: (storeId: string) => void;

  // Modal
  isRecordPaymentOpen: boolean;
  setRecordPaymentOpen: (open: boolean) => void;

  // Legacy — kept for compatibility
  setUserId: (id: string) => void;
}

export const useAppStore = create<AppState>((set) => ({
  // Auth defaults
  isLoggedIn: false,
  currentUserId: '',
  currentUserRole: null,
  currentUserName: '',
  login: (userId, role, name) =>
    set({ isLoggedIn: true, currentUserId: userId, currentUserRole: role, currentUserName: name }),
  logout: () =>
    set({ isLoggedIn: false, currentUserId: '', currentUserRole: null, currentUserName: '' }),

  // Store defaults
  currentStoreId: 's1-samosa-hub-uuid',
  stores: [],
  setStoreId: (id) => set({ currentStoreId: id }),
  setStores: (stores) => set({ stores }),
  addStore: (store) => set((state) => ({ stores: [...state.stores, store] })),
  removeStore: (storeId: string) =>
    set((state) => ({ stores: state.stores.filter((s) => s.id !== storeId) })),

  // Modal
  isRecordPaymentOpen: false,
  setRecordPaymentOpen: (open) => set({ isRecordPaymentOpen: open }),

  // Legacy
  setUserId: (id) => set({ currentUserId: id }),
}));
