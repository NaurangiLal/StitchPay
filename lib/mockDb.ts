import { 
  Merchant, Store, User, Customer, LoyaltyAccount, 
  Transaction, PaymentMethod, RewardRule, Redemption, DailySummary,
  PaymentType, TransactionStatus
} from '../types';

interface MockDbStore {
  merchant: Merchant;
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
  var mockDbStore: MockDbStore | undefined;
}

export function getMockDb(): MockDbStore {
  if (globalThis.mockDbStore) {
    return globalThis.mockDbStore;
  }

  // Generate realistic data
  const merchantId = 'm1-merchant-uuid';
  const store1Id = 's1-samosa-hub-uuid';
  const store2Id = 's2-chai-point-uuid';

  const merchant: Merchant = {
    id: merchantId,
    name: 'Shivansh Shaurya Finance',
    email: 'shivansh@shauryafinance.com',
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-06-19'),
  };

  const stores: Store[] = [
    {
      id: store1Id,
      name: 'Samosa Hub - Sector 62',
      address: 'Plot 45, Sector 62, Noida, UP, 201301',
      phone: '+91 98765 43210',
      merchantId,
      createdAt: new Date('2026-01-10'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: store2Id,
      name: 'Chai Point - Tech Park',
      address: 'Ground Floor, Block B, Tech Park, Noida, UP, 201301',
      phone: '+91 98765 43211',
      merchantId,
      createdAt: new Date('2026-02-15'),
      updatedAt: new Date('2026-06-19'),
    }
  ];

  const users: User[] = [
    {
      id: 'u1-owner',
      name: 'Shivansh Shaurya',
      email: 'shivansh@shauryafinance.com',
      role: 'OWNER',
      merchantId,
      createdAt: new Date('2026-01-01'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: 'u2-manager',
      name: 'Rohan Sharma',
      email: 'rohan@shauryafinance.com',
      role: 'MANAGER',
      merchantId,
      createdAt: new Date('2026-02-01'),
      updatedAt: new Date('2026-06-19'),
    },
    {
      id: 'u3-cashier',
      name: 'Priya Patel',
      email: 'priya@shauryafinance.com',
      role: 'CASHIER',
      merchantId,
      createdAt: new Date('2026-03-01'),
      updatedAt: new Date('2026-06-19'),
    }
  ];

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
    }
  ];

  // Generate 60 transactions spread over 30 days
  const transactions: Transaction[] = [];
  const paymentMethods: PaymentMethod[] = [];
  const startDay = new Date();
  startDay.setDate(startDay.getDate() - 30);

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
    // Split payment cases
    { amount: 500, customerIndex: 2, storeId: store1Id, method: 'SPLIT' as const, splitDetails: [{ m: 'UPI' as const, a: 300 }, { m: 'CASH' as const, a: 200 }] },
    { amount: 250, customerIndex: 6, storeId: store2Id, method: 'SPLIT' as const, splitDetails: [{ m: 'CARD' as const, a: 150 }, { m: 'UPI' as const, a: 100 }] },
  ];

  for (let i = 0; i < 75; i++) {
    const date = new Date(startDay);
    date.setDate(startDay.getDate() + Math.floor(i / 2.5));
    date.setHours(9 + (i % 11), (i * 7) % 60, (i * 13) % 60);

    const config = mockTxConfigs[i % mockTxConfigs.length];
    const txId = `tx-uuid-${i}`;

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
      paymentMethods: []
    };

    if (config.method === 'SPLIT' && config.splitDetails) {
      config.splitDetails.forEach((sd, idx) => {
        const pm: PaymentMethod = {
          id: `pm-uuid-${i}-${idx}`,
          transactionId: txId,
          method: sd.m,
          amount: sd.a,
          createdAt: date
        };
        paymentMethods.push(pm);
        tx.paymentMethods.push(pm);
      });
    } else {
      const pm: PaymentMethod = {
        id: `pm-uuid-${i}`,
        transactionId: txId,
        method: config.method as any,
        amount: config.amount,
        createdAt: date
      };
      paymentMethods.push(pm);
      tx.paymentMethods.push(pm);
    }

    transactions.push(tx);
  }

  // Pre-calculate Daily summaries for reports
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

    // Check if repeat (we can mock this by checking customerIndex or just making 40% repeat)
    if (tx.customerId && ['c1', 'c2', 'c3', 'c7', 'c10'].includes(tx.customerId)) {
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
      createdAt: new Date('2026-06-10')
    },
    {
      id: 'red-2',
      loyaltyAccountId: 'l-c3',
      pointsRedeemed: 500,
      cashbackRedeemed: 50.00,
      value: 100.00,
      createdAt: new Date('2026-06-15')
    }
  ];

  const newStore: MockDbStore = {
    merchant,
    stores,
    users,
    customers,
    loyaltyAccounts,
    transactions,
    paymentMethods,
    rewardRules,
    redemptions,
    dailySummaries
  };

  globalThis.mockDbStore = newStore;
  return newStore;
}

export const mockDb = {
  getMerchant() {
    return getMockDb().merchant;
  },

  getStores() {
    return getMockDb().stores;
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

  getUsers() {
    return getMockDb().users;
  },

  addUser(data: Omit<User, 'id' | 'createdAt' | 'updatedAt' | 'merchantId'>) {
    const db = getMockDb();
    const newUser: User = {
      id: `u-${Date.now()}`,
      merchantId: db.merchant.id,
      name: data.name,
      email: data.email,
      role: data.role,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    db.users.push(newUser);
    return newUser;
  },

  deleteUser(userId: string) {
    const db = getMockDb();
    db.users = db.users.filter(u => u.id !== userId);
    return true;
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

  addCustomer(data: Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'segment'>) {
    const db = getMockDb();
    const id = `c-${Date.now()}`;
    const newCust: Customer = {
      id,
      name: data.name,
      email: data.email,
      phone: data.phone,
      segment: 'NEW',
      storeId: data.storeId,
      createdAt: new Date(),
      updatedAt: new Date()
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
      updatedAt: new Date()
    };
    db.loyaltyAccounts.push(newLoyalty);

    return { ...newCust, loyaltyAccount: newLoyalty };
  },

  getTransactions(storeId?: string) {
    const db = getMockDb();
    let txs = db.transactions;
    if (storeId) {
      txs = txs.filter(t => t.storeId === storeId);
    }
    // Sort transactions by date descending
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

    const pointsEarned = Math.floor(data.amount / 10);

    const tx: Transaction = {
      id: txId,
      storeId: data.storeId,
      customerId: data.customerId || null,
      customerName: data.customerName || null,
      amount: data.amount,
      status: data.status || 'COMPLETED',
      loyaltyPointsEarned: pointsEarned,
      createdAt: date,
      updatedAt: date,
      paymentMethods: []
    };

    data.paymentMethods.forEach((pm, idx) => {
      const newPm: PaymentMethod = {
        id: `pm-${txId}-${idx}`,
        transactionId: txId,
        method: pm.method,
        amount: pm.amount,
        createdAt: date
      };
      db.paymentMethods.push(newPm);
      tx.paymentMethods.push(newPm);
    });

    db.transactions.push(tx);

    // If completed and has customer, update loyalty account and visits
    if (tx.status === 'COMPLETED' && tx.customerId) {
      const la = db.loyaltyAccounts.find(l => l.customerId === tx.customerId);
      if (la) {
        la.pointsBalance += pointsEarned;
        la.visitsCount += 1;
        // recalculate tier
        if (la.pointsBalance >= 1000) la.tier = 'GOLD';
        else if (la.pointsBalance >= 300) la.tier = 'SILVER';
        else la.tier = 'BRONZE';
        la.updatedAt = date;
      }

      // Re-evaluate customer segment
      const cust = db.customers.find(c => c.id === tx.customerId);
      if (cust && la) {
        if (la.visitsCount >= 10 && la.pointsBalance >= 1000) {
          cust.segment = 'HIGH_SPENDER';
        } else if (la.visitsCount >= 3) {
          cust.segment = 'REPEAT';
        } else {
          cust.segment = 'NEW';
        }
        cust.updatedAt = date;
      }
    }

    // Update daily summary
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
          updatedAt: date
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

      if (tx.customerId && ['c1', 'c2', 'c3', 'c7', 'c10'].includes(tx.customerId)) {
        summary.repeatCustomerCount += 1;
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
      updatedAt: new Date()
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
};
