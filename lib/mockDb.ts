import {
  Merchant, Store, User, Customer, LoyaltyAccount,
  Transaction, PaymentMethod, RewardRule, Redemption, DailySummary,
  PaymentType, TransactionStatus
} from '../types';

interface MockDbStore {
  merchants: Merchant[];
  stores: Store[];
  users: User[];
  customers: Customer[];
  loyaltyAccounts: LoyaltyAccount[];
  transactions: Transaction[];
  paymentMethods: PaymentMethod[];
  rewardRules: RewardRule[];
  redemptions: Redemption[];
  dailySummaries: DailySummary[];
}

declare global {
  // eslint-disable-next-line no-var
  var mockDbStore: MockDbStore | undefined;
}

export function getMockDb(): MockDbStore {
  if (globalThis.mockDbStore) {
    return globalThis.mockDbStore;
  }

  // ===== Merchant A: "Shivansh Shaurya Finance" (two stores) =====
  const merchantAId = 'm1-merchant-uuid';
  const store1Id = 's1-samosa-hub-uuid';
  const store2Id = 's2-chai-point-uuid';

  // ===== Merchant B: "Verma Retail Co" (two stores) — proves isolation =====
  const merchantBId = 'm2-merchant-uuid';
  const store3Id = 's3-verma-mart-uuid';
  const store4Id = 's4-verma-express-uuid';

  const merchants: Merchant[] = [
    {
      id: merchantAId,
      name: 'Shivansh Shaurya Finance',
      email: 'shivansh@shauryafinance.com',
      createdAt: new Date('2026-01-01'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: merchantBId,
      name: 'Verma Retail Co',
      email: 'neha@vermaretail.com',
      createdAt: new Date('2026-02-01'),
      updatedAt: new Date('2026-06-19'),
    },
  ];

  const stores: Store[] = [
    {
      id: store1Id,
      name: 'Samosa Hub - Sector 62',
      address: 'Plot 45, Sector 62, Noida, UP, 201301',
      phone: '+91 98765 43210',
      merchantId: merchantAId,
      createdAt: new Date('2026-01-10'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: store2Id,
      name: 'Chai Point - Tech Park',
      address: 'Ground Floor, Block B, Tech Park, Noida, UP, 201301',
      phone: '+91 98765 43211',
      merchantId: merchantAId,
      createdAt: new Date('2026-02-15'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: store3Id,
      name: 'Verma Mart - Sector 18',
      address: 'Shop 12, Sector 18 Market, Noida, UP, 201301',
      phone: '+91 91234 56780',
      merchantId: merchantBId,
      createdAt: new Date('2026-02-20'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: store4Id,
      name: 'Verma Express - Mall Road',
      address: '1st Floor, Mall Road, Ghaziabad, UP, 201001',
      phone: '+91 91234 56781',
      merchantId: merchantBId,
      createdAt: new Date('2026-03-05'),
      updatedAt: new Date('2026-06-19'),
    },
  ];

  // Staff. assignedStoreIds = [] means "all stores in the merchant" (owners).
  // Non-owners are restricted to the listed store(s).
  const users: User[] = [
    {
      id: 'u1-owner',
      name: 'Shivansh Shaurya',
      email: 'shivansh@shauryafinance.com',
      role: 'OWNER',
      merchantId: merchantAId,
      assignedStoreIds: [],
      createdAt: new Date('2026-01-01'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: 'u2-manager',
      name: 'Rohan Sharma',
      email: 'rohan@shauryafinance.com',
      role: 'MANAGER',
      merchantId: merchantAId,
      assignedStoreIds: [store1Id, store2Id],
      createdAt: new Date('2026-02-01'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: 'u3-cashier',
      name: 'Priya Patel',
      email: 'priya@shauryafinance.com',
      role: 'CASHIER',
      merchantId: merchantAId,
      assignedStoreIds: [store1Id], // restricted to Samosa Hub only
      createdAt: new Date('2026-03-01'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: 'u4-owner-b',
      name: 'Neha Verma',
      email: 'neha@vermaretail.com',
      role: 'OWNER',
      merchantId: merchantBId,
      assignedStoreIds: [],
      createdAt: new Date('2026-02-01'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: 'u5-cashier-b',
      name: 'Arjun Das',
      email: 'arjun@vermaretail.com',
      role: 'CASHIER',
      merchantId: merchantBId,
      assignedStoreIds: [store3Id], // restricted to Verma Mart only
      createdAt: new Date('2026-03-10'),
      updatedAt: new Date('2026-06-19'),
    },
  ];

  // Customers — c1..c10 belong to Merchant A, c11..c14 to Merchant B.
  const rawCustomers = [
    { id: 'c1', name: 'Aarav Mehta', email: 'aarav.mehta@gmail.com', phone: '9812345670', segment: 'HIGH_SPENDER' as const, storeId: store1Id, tier: 'GOLD' as const, visits: 24, points: 1450, cashback: 125.50 },
    { id: 'c2', name: 'Ananya Iyer', email: 'ananya.iyer@yahoo.com', phone: '9823456781', segment: 'REPEAT' as const, storeId: store1Id, tier: 'SILVER' as const, visits: 12, points: 580, cashback: 45.00 },
    { id: 'c3', name: 'Kabir Singh', email: 'kabir.singh@outlook.com', phone: '9834567892', segment: 'HIGH_SPENDER' as const, storeId: store1Id, tier: 'GOLD' as const, visits: 31, points: 2100, cashback: 340.00 },
    { id: 'c4', name: 'Diya Sharma', email: 'diya.sharma@gmail.com', phone: '9845678903', segment: 'NEW' as const, storeId: store1Id, tier: 'BRONZE' as const, visits: 1, points: 40, cashback: 0.00 },
    { id: 'c5', name: 'Vihaan Gupta', email: 'vihaan.gupta@gmail.com', phone: '9856789014', segment: 'AT_RISK' as const, storeId: store1Id, tier: 'SILVER' as const, visits: 8, points: 320, cashback: 15.00 },
    { id: 'c6', name: 'Ishaan Verma', email: 'ishaan.verma@hotmail.com', phone: '9867890125', segment: 'REPEAT' as const, storeId: store2Id, tier: 'BRONZE' as const, visits: 5, points: 180, cashback: 10.00 },
    { id: 'c7', name: 'Meera Nair', email: 'meera.nair@gmail.com', phone: '9878901236', segment: 'HIGH_SPENDER' as const, storeId: store2Id, tier: 'GOLD' as const, visits: 18, points: 1200, cashback: 180.50 },
    { id: 'c8', name: 'Aditya Rao', email: null, phone: '9889012347', segment: 'NEW' as const, storeId: store2Id, tier: 'BRONZE' as const, visits: 1, points: 25, cashback: 0.00 },
    { id: 'c9', name: 'Riya Sen', email: 'riya.sen@gmail.com', phone: '9890123458', segment: 'AT_RISK' as const, storeId: store2Id, tier: 'BRONZE' as const, visits: 3, points: 90, cashback: 5.00 },
    { id: 'c10', name: 'Sai Karthik', email: 'karthik.sai@gmail.com', phone: '9801234569', segment: 'REPEAT' as const, storeId: store2Id, tier: 'SILVER' as const, visits: 14, points: 720, cashback: 65.00 },
    // Merchant B customers
    { id: 'c11', name: 'Pooja Bhatt', email: 'pooja.bhatt@gmail.com', phone: '9911223344', segment: 'REPEAT' as const, storeId: store3Id, tier: 'SILVER' as const, visits: 9, points: 410, cashback: 22.00 },
    { id: 'c12', name: 'Rahul Malhotra', email: 'rahul.m@gmail.com', phone: '9922334455', segment: 'HIGH_SPENDER' as const, storeId: store3Id, tier: 'GOLD' as const, visits: 16, points: 1300, cashback: 150.00 },
    { id: 'c13', name: 'Sneha Kapoor', email: null, phone: '9933445566', segment: 'NEW' as const, storeId: store4Id, tier: 'BRONZE' as const, visits: 1, points: 30, cashback: 0.00 },
    { id: 'c14', name: 'Vikram Joshi', email: 'vikram.joshi@gmail.com', phone: '9944556677', segment: 'AT_RISK' as const, storeId: store4Id, tier: 'BRONZE' as const, visits: 4, points: 110, cashback: 8.00 },
  ];

  const customers: Customer[] = rawCustomers.map(rc => ({
    id: rc.id,
    name: rc.name,
    email: rc.email,
    phone: rc.phone,
    segment: rc.segment,
    storeId: rc.storeId,
    createdAt: new Date('2026-03-10'),
    updatedAt: new Date('2026-06-19'),
  }));

  const loyaltyAccounts: LoyaltyAccount[] = rawCustomers.map(rc => ({
    id: `l-${rc.id}`,
    customerId: rc.id,
    pointsBalance: rc.points,
    cashbackBalance: rc.cashback,
    visitsCount: rc.visits,
    tier: rc.tier,
    createdAt: new Date('2026-03-10'),
    updatedAt: new Date('2026-06-19'),
  }));

  const rewardRules: RewardRule[] = [
    {
      id: 'rule1-s1',
      storeId: store1Id,
      name: 'Default Loyalty Reward',
      type: 'POINTS',
      ratio: 0.1, // 1 point per 10 INR spent
      minPurchase: 50,
      isActive: true,
      createdAt: new Date('2026-01-10'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: 'rule2-s1',
      storeId: store1Id,
      name: 'Weekend Cashback Special',
      type: 'CASHBACK',
      ratio: 0.05, // 5% cashback
      minPurchase: 200,
      isActive: true,
      createdAt: new Date('2026-03-01'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: 'rule3-s2',
      storeId: store2Id,
      name: 'Chai Lover Visit Bonus',
      type: 'VISIT',
      ratio: 15, // 15 points per visit
      minPurchase: 30,
      isActive: true,
      createdAt: new Date('2026-02-15'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: 'rule4-s3',
      storeId: store3Id,
      name: 'Verma Mart Points',
      type: 'POINTS',
      ratio: 0.1,
      minPurchase: 100,
      isActive: true,
      createdAt: new Date('2026-02-20'),
      updatedAt: new Date('2026-06-19'),
    },
  ];

  // Repeat-customer IDs used to seed the daily-summary repeat count (seed data only).
  const repeatSeedCustomerIds = ['c1', 'c2', 'c3', 'c7', 'c10', 'c11', 'c12'];

  const transactions: Transaction[] = [];
  const paymentMethods: PaymentMethod[] = [];
  const startDay = new Date();
  startDay.setDate(startDay.getDate() - 30);

  // Merchant A transaction blueprint (customer indices point into rawCustomers 0..9)
  const mockTxConfigs = [
    { amount: 120, customerIndex: 0, storeId: store1Id, method: 'UPI' as const },
    { amount: 80, customerIndex: 1, storeId: store1Id, method: 'CASH' as const },
    { amount: 450, customerIndex: 2, storeId: store1Id, method: 'CARD' as const },
    { amount: 35, customerIndex: 3, storeId: store1Id, method: 'CASH' as const },
    { amount: 150, customerIndex: 4, storeId: store1Id, method: 'UPI' as const },
    { amount: 90, customerIndex: 5, storeId: store2Id, method: 'UPI' as const },
    { amount: 350, customerIndex: 6, storeId: store2Id, method: 'CARD' as const },
    { amount: 40, customerIndex: 7, storeId: store2Id, method: 'CASH' as const },
    { amount: 110, customerIndex: 8, storeId: store2Id, method: 'UPI' as const },
    { amount: 220, customerIndex: 9, storeId: store2Id, method: 'CARD' as const },
    { amount: 500, customerIndex: 2, storeId: store1Id, method: 'SPLIT' as const, splitDetails: [{ m: 'UPI' as const, a: 300 }, { m: 'CASH' as const, a: 200 }] },
    { amount: 250, customerIndex: 6, storeId: store2Id, method: 'SPLIT' as const, splitDetails: [{ m: 'CARD' as const, a: 150 }, { m: 'UPI' as const, a: 100 }] },
  ];

  // Merchant B transaction blueprint (customer indices point into rawCustomers 10..13)
  const mockTxConfigsB = [
    { amount: 300, customerIndex: 10, storeId: store3Id, method: 'UPI' as const },
    { amount: 175, customerIndex: 11, storeId: store3Id, method: 'CARD' as const },
    { amount: 60, customerIndex: 12, storeId: store4Id, method: 'CASH' as const },
    { amount: 130, customerIndex: 13, storeId: store4Id, method: 'UPI' as const },
    { amount: 420, customerIndex: 11, storeId: store3Id, method: 'SPLIT' as const, splitDetails: [{ m: 'UPI' as const, a: 220 }, { m: 'CARD' as const, a: 200 }] },
  ];

  const buildTxns = (configs: typeof mockTxConfigs, count: number, idPrefix: string) => {
    for (let i = 0; i < count; i++) {
      const date = new Date(startDay);
      date.setDate(startDay.getDate() + Math.floor(i / 2.5));
      date.setHours(9 + (i % 11), (i * 7) % 60, (i * 13) % 60);

      const config = configs[i % configs.length];
      const txId = `${idPrefix}-${i}`;
      const pointsEarned = Math.floor(config.amount / 10);

      const tx: Transaction = {
        id: txId,
        storeId: config.storeId,
        customerId: rawCustomers[config.customerIndex].id,
        customerName: rawCustomers[config.customerIndex].name,
        amount: config.amount,
        status: i % 18 === 0 ? 'FAILED' : i % 23 === 0 ? 'PENDING' : 'COMPLETED',
        loyaltyPointsEarned: pointsEarned,
        createdAt: date,
        updatedAt: date,
        paymentMethods: [],
      };

      if (config.method === 'SPLIT' && config.splitDetails) {
        config.splitDetails.forEach((sd, idx) => {
          const pm: PaymentMethod = {
            id: `pm-${txId}-${idx}`,
            transactionId: txId,
            method: sd.m,
            amount: sd.a,
            createdAt: date,
          };
          paymentMethods.push(pm);
          tx.paymentMethods.push(pm);
        });
      } else {
        const pm: PaymentMethod = {
          id: `pm-${txId}`,
          transactionId: txId,
          method: config.method as PaymentType,
          amount: config.amount,
          createdAt: date,
        };
        paymentMethods.push(pm);
        tx.paymentMethods.push(pm);
      }

      transactions.push(tx);
    }
  };

  buildTxns(mockTxConfigs, 75, 'tx-uuid');
  buildTxns(mockTxConfigsB as typeof mockTxConfigs, 20, 'txb-uuid');

  // Pre-calculate daily summaries (per store, per day) from completed transactions.
  const dailySummaries: DailySummary[] = [];
  const dateMap: { [key: string]: { [storeId: string]: DailySummary } } = {};

  transactions.forEach(tx => {
    if (tx.status !== 'COMPLETED') return;
    const dateStr = tx.createdAt.toISOString().split('T')[0];
    if (!dateMap[dateStr]) dateMap[dateStr] = {};
    if (!dateMap[dateStr][tx.storeId]) {
      dateMap[dateStr][tx.storeId] = {
        id: `ds-${dateStr}-${tx.storeId}`,
        storeId: tx.storeId,
        date: new Date(dateStr),
        totalRevenue: 0,
        transactionCount: 0,
        upiRevenue: 0,
        cashRevenue: 0,
        cardRevenue: 0,
        repeatCustomerCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }

    const summary = dateMap[dateStr][tx.storeId];
    summary.totalRevenue += tx.amount;
    summary.transactionCount += 1;

    tx.paymentMethods.forEach(pm => {
      if (pm.method === 'UPI') summary.upiRevenue += pm.amount;
      if (pm.method === 'CASH') summary.cashRevenue += pm.amount;
      if (pm.method === 'CARD') summary.cardRevenue += pm.amount;
    });

    if (tx.customerId && repeatSeedCustomerIds.includes(tx.customerId)) {
      summary.repeatCustomerCount += 1;
    }
  });

  Object.keys(dateMap).forEach(dStr => {
    Object.keys(dateMap[dStr]).forEach(sId => {
      dailySummaries.push(dateMap[dStr][sId]);
    });
  });

  const redemptions: Redemption[] = [
    {
      id: 'red-1',
      loyaltyAccountId: 'l-c1',
      pointsRedeemed: 200,
      cashbackRedeemed: 0.00,
      value: 20.00,
      createdAt: new Date('2026-06-10'),
    },
    {
      id: 'red-2',
      loyaltyAccountId: 'l-c3',
      pointsRedeemed: 500,
      cashbackRedeemed: 50.00,
      value: 100.00,
      createdAt: new Date('2026-06-15'),
    },
  ];

  const newStore: MockDbStore = {
    merchants,
    stores,
    users,
    customers,
    loyaltyAccounts,
    transactions,
    paymentMethods,
    rewardRules,
    redemptions,
    dailySummaries,
  };

  globalThis.mockDbStore = newStore;
  return newStore;
}

// ---- Tenancy helpers -------------------------------------------------------

// Which stores can a given user see?
// OWNER (or a user with no explicit assignment) sees every store in their merchant;
// other roles see only their assigned store(s).
function visibleStoresForUser(db: MockDbStore, userId: string): Store[] {
  const user = db.users.find(u => u.id === userId);
  if (!user) return [];
  const merchantStores = db.stores.filter(s => s.merchantId === user.merchantId);
  if (user.role === 'OWNER' || !user.assignedStoreIds || user.assignedStoreIds.length === 0) {
    return merchantStores;
  }
  return merchantStores.filter(s => user.assignedStoreIds!.includes(s.id));
}

// Loyalty earnings for one completed transaction, derived from the store's ACTIVE reward rules.
// Falls back to a default 0.1 points/₹ when a store has no active rules at all.
export function computeLoyaltyEarnings(
  rules: RewardRule[],
  storeId: string,
  amount: number
): { points: number; cashback: number } {
  const active = rules.filter(r => r.storeId === storeId && r.isActive);
  if (active.length === 0) {
    return { points: Math.floor(amount * 0.1), cashback: 0 };
  }
  let points = 0;
  let cashback = 0;
  for (const rule of active) {
    if (amount < rule.minPurchase) continue; // rule gated by minimum purchase
    if (rule.type === 'POINTS') points += Math.floor(amount * rule.ratio);
    else if (rule.type === 'VISIT') points += Math.round(rule.ratio);
    else if (rule.type === 'CASHBACK') cashback += amount * rule.ratio;
  }
  return { points, cashback };
}

// Classify a customer's behavioural segment (spec Req 10.9).
export function classifySegment(
  visitsCount: number,
  pointsBalance: number,
  lastTxDate: Date
): 'NEW' | 'REPEAT' | 'HIGH_SPENDER' | 'AT_RISK' {
  const daysSince = (Date.now() - lastTxDate.getTime()) / (1000 * 60 * 60 * 24);
  // Lapsed customers (any prior visit, no activity in 30+ days) are checked
  // FIRST — they need win-back regardless of prior visit count. Previously the
  // `visits >= 3 → REPEAT` branch ran first, so AT_RISK was effectively
  // unreachable for anyone who had ever been a repeat customer.
  if (visitsCount >= 1 && daysSince > 30) return 'AT_RISK';
  if (visitsCount >= 10 && pointsBalance >= 1000) return 'HIGH_SPENDER';
  if (visitsCount >= 3) return 'REPEAT';
  return 'NEW';
}

export const mockDb = {
  getMerchants() {
    return getMockDb().merchants;
  },

  getMerchant(merchantId?: string) {
    const db = getMockDb();
    if (merchantId) {
      return db.merchants.find(m => m.id === merchantId) ?? db.merchants[0];
    }
    return db.merchants[0];
  },

  getStores(merchantId?: string) {
    const db = getMockDb();
    if (merchantId) {
      return db.stores.filter(s => s.merchantId === merchantId);
    }
    return db.stores;
  },

  getStoresForUser(userId: string) {
    return visibleStoresForUser(getMockDb(), userId);
  },

  updateStoreProfile(storeId: string, data: { name: string; address?: string; phone?: string }) {
    const db = getMockDb();
    const store = db.stores.find(s => s.id === storeId);
    if (store) {
      store.name = data.name;
      if (data.address !== undefined) store.address = data.address;
      if (data.phone !== undefined) store.phone = data.phone;
      store.updatedAt = new Date();
    }
    return store;
  },

  getUsers(merchantId?: string) {
    const db = getMockDb();
    if (merchantId) {
      return db.users.filter(u => u.merchantId === merchantId);
    }
    return db.users;
  },

  addUser(data: { name: string; email: string; role: User['role']; merchantId: string; assignedStoreIds?: string[] }) {
    const db = getMockDb();
    // Email is globally unique (mirrors the Prisma `@unique` constraint).
    if (db.users.some(u => u.email.toLowerCase() === data.email.toLowerCase())) {
      throw new Error('That email is already in use.');
    }
    const newUser: User = {
      id: `u-${Date.now()}`,
      merchantId: data.merchantId,
      name: data.name,
      email: data.email,
      role: data.role,
      assignedStoreIds: data.assignedStoreIds ?? [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.users.push(newUser);
    return newUser;
  },

  deleteUser(userId: string) {
    const db = getMockDb();
    db.users = db.users.filter(u => u.id !== userId);
    return true;
  },

  updateUser(userId: string, data: { name?: string; role?: User['role']; assignedStoreIds?: string[] }) {
    const db = getMockDb();
    const u = db.users.find(x => x.id === userId);
    if (!u) return null;
    if (data.name !== undefined) u.name = data.name;
    if (data.role !== undefined) u.role = data.role;
    if (data.assignedStoreIds !== undefined) u.assignedStoreIds = data.assignedStoreIds;
    u.updatedAt = new Date();
    return u;
  },

  getCustomers(storeId?: string) {
    const db = getMockDb();
    let list = db.customers;
    if (storeId) {
      list = list.filter(c => c.storeId === storeId);
    }
    return list.map(c => {
      const la = db.loyaltyAccounts.find(l => l.customerId === c.id);
      return { ...c, loyaltyAccount: la };
    });
  },

  addCustomer(data: { name: string; email?: string | null; phone: string; storeId: string }) {
    const db = getMockDb();
    const id = `c-${Date.now()}`;
    const newCust: Customer = {
      id,
      name: data.name,
      email: data.email ?? null,
      phone: data.phone,
      segment: 'NEW',
      storeId: data.storeId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.customers.push(newCust);

    const newLoyalty: LoyaltyAccount = {
      id: `l-${id}`,
      customerId: id,
      pointsBalance: 0,
      cashbackBalance: 0,
      visitsCount: 1,
      tier: 'BRONZE',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    db.loyaltyAccounts.push(newLoyalty);

    return { ...newCust, loyaltyAccount: newLoyalty };
  },

  updateCustomer(customerId: string, data: { name?: string; email?: string | null; phone?: string }) {
    const db = getMockDb();
    const c = db.customers.find(x => x.id === customerId);
    if (!c) return null;
    if (data.name !== undefined) c.name = data.name;
    if (data.email !== undefined) c.email = data.email;
    if (data.phone !== undefined) c.phone = data.phone;
    c.updatedAt = new Date();
    const la = db.loyaltyAccounts.find(l => l.customerId === c.id);
    return { ...c, loyaltyAccount: la };
  },

  deleteCustomer(customerId: string): boolean {
    const db = getMockDb();
    const before = db.customers.length;
    db.customers = db.customers.filter(c => c.id !== customerId);
    db.loyaltyAccounts = db.loyaltyAccounts.filter(l => l.customerId !== customerId);
    return db.customers.length < before;
  },

  getTransactions(storeId?: string) {
    const db = getMockDb();
    let txs = db.transactions;
    if (storeId) {
      txs = txs.filter(t => t.storeId === storeId);
    }
    return [...txs].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  },

  addTransaction(data: {
    storeId: string;
    customerId?: string | null;
    customerName?: string | null;
    amount: number;
    paymentMethods: { method: PaymentType; amount: number }[];
    status?: TransactionStatus;
  }) {
    const db = getMockDb();
    const txId = `tx-${Date.now()}`;
    const date = new Date();

    // Points/cashback come from the store's active reward rules, not a fixed formula.
    const { points: earnedPoints, cashback: earnedCashback } =
      computeLoyaltyEarnings(db.rewardRules, data.storeId, data.amount);

    const tx: Transaction = {
      id: txId,
      storeId: data.storeId,
      customerId: data.customerId || null,
      customerName: data.customerName || null,
      amount: data.amount,
      status: data.status || 'COMPLETED',
      loyaltyPointsEarned: earnedPoints,
      createdAt: date,
      updatedAt: date,
      paymentMethods: [],
    };

    data.paymentMethods.forEach((pm, idx) => {
      const newPm: PaymentMethod = {
        id: `pm-${txId}-${idx}`,
        transactionId: txId,
        method: pm.method,
        amount: pm.amount,
        createdAt: date,
      };
      db.paymentMethods.push(newPm);
      tx.paymentMethods.push(newPm);
    });

    db.transactions.push(tx);

    if (tx.status === 'COMPLETED' && tx.customerId) {
      const la = db.loyaltyAccounts.find(l => l.customerId === tx.customerId);
      if (la) {
        la.pointsBalance += earnedPoints;
        la.cashbackBalance += earnedCashback;
        la.visitsCount += 1;
        if (la.pointsBalance >= 1000) la.tier = 'GOLD';
        else if (la.pointsBalance >= 300) la.tier = 'SILVER';
        else la.tier = 'BRONZE';
        la.updatedAt = date;

        const cust = db.customers.find(c => c.id === tx.customerId);
        if (cust) {
          cust.segment = classifySegment(la.visitsCount, la.pointsBalance, date);
          cust.updatedAt = date;
        }
      }
    }

    if (tx.status === 'COMPLETED') {
      const dateStr = date.toISOString().split('T')[0];
      let summary = db.dailySummaries.find(ds =>
        ds.storeId === data.storeId &&
        ds.date.toISOString().split('T')[0] === dateStr
      );

      if (!summary) {
        summary = {
          id: `ds-${dateStr}-${data.storeId}`,
          storeId: data.storeId,
          date: new Date(dateStr),
          totalRevenue: 0,
          transactionCount: 0,
          upiRevenue: 0,
          cashRevenue: 0,
          cardRevenue: 0,
          repeatCustomerCount: 0,
          createdAt: date,
          updatedAt: date,
        };
        db.dailySummaries.push(summary);
      }

      summary.totalRevenue += tx.amount;
      summary.transactionCount += 1;
      tx.paymentMethods.forEach(pm => {
        if (pm.method === 'UPI') summary!.upiRevenue += pm.amount;
        if (pm.method === 'CASH') summary!.cashRevenue += pm.amount;
        if (pm.method === 'CARD') summary!.cardRevenue += pm.amount;
      });

      // Count each returning customer AT MOST ONCE per day: they must have a
      // completed transaction from a previous day AND no earlier completed
      // transaction already counted today. (Previously any prior completed tx
      // incremented the count on every visit, so one customer buying 3× in a
      // day added 3 — a repeat-transaction count, not distinct repeat people.)
      if (tx.customerId) {
        const dayStart = new Date(date);
        dayStart.setHours(0, 0, 0, 0);
        const priorBeforeToday = db.transactions.some(t =>
          t.id !== tx.id &&
          t.customerId === tx.customerId &&
          t.status === 'COMPLETED' &&
          t.createdAt < dayStart
        );
        const earlierToday = db.transactions.some(t =>
          t.id !== tx.id &&
          t.customerId === tx.customerId &&
          t.status === 'COMPLETED' &&
          t.createdAt >= dayStart
        );
        if (priorBeforeToday && !earlierToday) summary.repeatCustomerCount += 1;
      }
      summary.updatedAt = date;
    }

    return tx;
  },

  getRewardRules(storeId?: string) {
    const db = getMockDb();
    if (storeId) {
      return db.rewardRules.filter(r => r.storeId === storeId);
    }
    return db.rewardRules;
  },

  saveRewardRule(data: Omit<RewardRule, 'createdAt' | 'updatedAt'>) {
    const db = getMockDb();
    const idx = db.rewardRules.findIndex(r => r.id === data.id);
    const rule: RewardRule = {
      ...data,
      createdAt: idx >= 0 ? db.rewardRules[idx].createdAt : new Date(),
      updatedAt: new Date(),
    };

    if (idx >= 0) {
      db.rewardRules[idx] = rule;
    } else {
      db.rewardRules.push(rule);
    }
    return rule;
  },

  getDailySummaries(storeId?: string) {
    const db = getMockDb();
    let ds = db.dailySummaries;
    if (storeId) {
      ds = ds.filter(d => d.storeId === storeId);
    }
    return [...ds].sort((a, b) => a.date.getTime() - b.date.getTime());
  },

  createStore(data: { name: string; address?: string | null; phone?: string | null; merchantId: string }): Store {
    const db = getMockDb();
    const now = new Date();
    const newStore: Store = {
      id: `store-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: data.name,
      address: data.address ?? null,
      phone: data.phone ?? null,
      merchantId: data.merchantId,
      createdAt: now,
      updatedAt: now,
    };
    db.stores.push(newStore);
    return newStore;
  },

  deleteStore(storeId: string): boolean {
    const db = getMockDb();
    const before = db.stores.length;
    db.stores = db.stores.filter((s) => s.id !== storeId);
    return db.stores.length < before;
  },

  getUserByEmail(email: string) {
    const db = getMockDb();
    return db.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
  },

  createOwnerAccount(data: { email: string; name: string; businessName: string }) {
    const db = getMockDb();
    const now = new Date();
    const merchant: Merchant = { id: `m-${Date.now()}`, name: data.businessName, email: data.email, createdAt: now, updatedAt: now };
    db.merchants.push(merchant);
    const store: Store = { id: `store-${Date.now()}`, name: `${data.businessName} — Main`, address: null, phone: null, merchantId: merchant.id, createdAt: now, updatedAt: now };
    db.stores.push(store);
    const user: User = { id: `u-${Date.now()}`, email: data.email, name: data.name, role: 'OWNER', merchantId: merchant.id, assignedStoreIds: [], createdAt: now, updatedAt: now };
    db.users.push(user);
    return { user, merchant, store };
  },
};
