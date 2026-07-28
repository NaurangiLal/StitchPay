import { PrismaClient } from '@prisma/client';
import { mockDb, computeLoyaltyEarnings, classifySegment } from './mockDb';
import { Store } from '../types';

// Reuse a single PrismaClient across Hot Module Reloads in dev.
//
// Without this, every dev-mode edit re-evaluates this module, and each
// `new PrismaClient()` opens its OWN connection pool against Supabase's
// pooler — orphaned pools pile up across a long dev session (this project has
// had dozens of edits) and queue every query behind pool contention. That's
// what was producing 2-3s per Server Action call: connections were queueing,
// not the queries themselves being slow. Standard Prisma-recommended fix:
// stash the client on `globalThis` so HMR reuses it instead of recreating it.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

let prisma: PrismaClient | null = null;

try {
  if (process.env.DATABASE_URL) {
    prisma = globalForPrisma.prisma ?? new PrismaClient();
    if (process.env.NODE_ENV !== 'production') {
      globalForPrisma.prisma = prisma;
    }
  }
} catch (e) {
  console.warn('PrismaClient failed to initialize, using mock database fallback.', e);
}

export { prisma };

// Helper to determine if we should use DB or mock fallback
export function useDb(): boolean {
  return !!prisma && !!process.env.DATABASE_URL;
}

/**
 * Runs a database operation with the correct fallback semantics.
 *
 * IMPORTANT (see SECURITY-AUDIT-FIXES.md): the mock is used ONLY when there is
 * no configured database (demo mode). If the app IS connected to a database and
 * a query throws (transient outage, constraint violation, connection drop), the
 * error is PROPAGATED — never silently swallowed into a mock read/write. The old
 * behavior returned fake seeded data (or wrote to volatile memory) on a live DB
 * error while the UI reported success, which could fabricate or lose real
 * financial/tenant data.
 */
async function dbOp<T>(
  op: string,
  run: () => Promise<T>,
  // Mock return shapes differ slightly from Prisma's (e.g. no `supabaseUserId`);
  // the DB path is the source of truth for the return type, so the fallback is
  // intentionally loose. Callers treat these results as `any` at the UI layer.
  fallback: () => any
): Promise<T> {
  if (useDb() && prisma) {
    try {
      return await run();
    } catch (error) {
      console.error(`Database error in ${op}:`, error);
      throw error instanceof Error ? error : new Error(String(error));
    }
  }
  return fallback();
}

// Start-of-day (local) for a given date — used for once-per-day repeat counting.
function startOfDay(d: Date): Date {
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  return s;
}

// A unified service layer to transparently switch between Prisma and mockDb
export const dbService = {
  // Dev-only: list every merchant (used by the temporary merchant switcher).
  async getMerchants() {
    return dbOp('getMerchants', () => prisma!.merchant.findMany(), () => mockDb.getMerchants());
  },

  async getMerchant(merchantId?: string) {
    return dbOp(
      'getMerchant',
      async () => {
        const merchant = merchantId
          ? await prisma!.merchant.findUnique({ where: { id: merchantId } })
          : await prisma!.merchant.findFirst();
        return merchant ?? mockDb.getMerchant(merchantId);
      },
      () => mockDb.getMerchant(merchantId)
    );
  },

  // All stores for a merchant (owner view).
  async getStores(merchantId?: string) {
    return dbOp(
      'getStores',
      () => prisma!.store.findMany({ where: merchantId ? { merchantId } : undefined }),
      () => mockDb.getStores(merchantId)
    );
  },

  // Stores a specific user may access (OWNER = all merchant stores; staff = assigned only).
  async getStoresForUser(userId: string): Promise<Store[]> {
    return dbOp(
      'getStoresForUser',
      async () => {
        const user: any = await (prisma!.user.findUnique as any)({
          where: { id: userId },
          include: { assignedStores: true },
        });
        if (user) {
          if (user.role === 'OWNER' || !user.assignedStores || user.assignedStores.length === 0) {
            return (await prisma!.store.findMany({
              where: { merchantId: user.merchantId },
            })) as unknown as Store[];
          }
          return user.assignedStores as Store[];
        }
        return mockDb.getStoresForUser(userId);
      },
      () => mockDb.getStoresForUser(userId)
    );
  },

  async updateStoreProfile(storeId: string, data: { name: string; address?: string; phone?: string }) {
    return dbOp(
      'updateStoreProfile',
      () =>
        prisma!.store.update({
          where: { id: storeId },
          data: { name: data.name, address: data.address, phone: data.phone },
        }),
      () => mockDb.updateStoreProfile(storeId, data)
    );
  },

  async getUsers(merchantId?: string) {
    return dbOp(
      'getUsers',
      () => prisma!.user.findMany({ where: merchantId ? { merchantId } : undefined }),
      () => mockDb.getUsers(merchantId)
    );
  },

  async addUser(data: {
    name: string;
    email: string;
    role: 'OWNER' | 'MANAGER' | 'CASHIER';
    merchantId: string;
    assignedStoreIds?: string[];
  }) {
    return dbOp(
      'addUser',
      () =>
        prisma!.user.create({
          data: {
            name: data.name,
            email: data.email,
            role: data.role as any,
            merchantId: data.merchantId,
            assignedStores:
              data.assignedStoreIds && data.assignedStoreIds.length > 0
                ? { connect: data.assignedStoreIds.map((id) => ({ id })) }
                : undefined,
          } as any,
        }),
      () => mockDb.addUser(data)
    );
  },

  async deleteUser(userId: string) {
    return dbOp(
      'deleteUser',
      async () => {
        await prisma!.user.delete({ where: { id: userId } });
        return true;
      },
      () => mockDb.deleteUser(userId)
    );
  },

  async updateUser(
    userId: string,
    data: { name?: string; role?: 'OWNER' | 'MANAGER' | 'CASHIER'; assignedStoreIds?: string[] }
  ) {
    return dbOp(
      'updateUser',
      () =>
        prisma!.user.update({
          where: { id: userId },
          data: {
            name: data.name,
            role: data.role as any,
            ...(data.assignedStoreIds
              ? { assignedStores: { set: data.assignedStoreIds.map((id) => ({ id })) } }
              : {}),
          } as any,
        }),
      () => mockDb.updateUser(userId, data)
    );
  },

  async getCustomers(storeId?: string, scope?: { merchantId: string }) {
    return dbOp(
      'getCustomers',
      async () => {
        // Fold the merchant-ownership check into the data query (see storeReadScope).
        const where = storeId
          ? scope
            ? { storeId, store: { merchantId: scope.merchantId } }
            : { storeId }
          : scope
            ? { store: { merchantId: scope.merchantId } }
            : undefined;
        const customers = await prisma!.customer.findMany({
          where,
          include: {
            loyaltyAccount: true,
            // Latest completed transaction — used to recompute the segment at
            // read time so AT_RISK (lapsed) customers actually surface. The
            // stored `segment` is only accurate as of the last transaction.
            transactions: {
              where: { status: 'COMPLETED' },
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { createdAt: true },
            },
          },
        });
        return customers.map(({ transactions, ...c }) => {
          const la = c.loyaltyAccount;
          if (!la) return c;
          const lastTx = transactions[0]?.createdAt ?? c.createdAt;
          return { ...c, segment: classifySegment(la.visitsCount, la.pointsBalance, lastTx) };
        });
      },
      () => mockDb.getCustomers(storeId)
    );
  },

  async addCustomer(data: { name: string; email?: string | null; phone: string; storeId: string }) {
    return dbOp(
      'addCustomer',
      () =>
        prisma!.customer.create({
          data: {
            name: data.name,
            email: data.email,
            phone: data.phone,
            storeId: data.storeId,
            segment: 'NEW',
            loyaltyAccount: {
              create: { pointsBalance: 0, cashbackBalance: 0.0, visitsCount: 1, tier: 'BRONZE' },
            },
          },
          include: { loyaltyAccount: true },
        }),
      () => mockDb.addCustomer({ ...data, email: data.email ?? null })
    );
  },

  async updateCustomer(customerId: string, data: { name?: string; email?: string | null; phone?: string }) {
    return dbOp(
      'updateCustomer',
      () =>
        prisma!.customer.update({
          where: { id: customerId },
          data,
          include: { loyaltyAccount: true },
        }),
      () => mockDb.updateCustomer(customerId, data)
    );
  },

  async deleteCustomer(customerId: string) {
    return dbOp(
      'deleteCustomer',
      async () => {
        await prisma!.customer.delete({ where: { id: customerId } });
        return true;
      },
      () => mockDb.deleteCustomer(customerId)
    );
  },

  async getTransactions(storeId?: string, scope?: { merchantId: string }) {
    return dbOp(
      'getTransactions',
      async () => {
        // Fold the merchant-ownership check into the data query (see storeReadScope).
        const where = storeId
          ? scope
            ? { storeId, store: { merchantId: scope.merchantId } }
            : { storeId }
          : scope
            ? { store: { merchantId: scope.merchantId } }
            : undefined;
        const txs = await prisma!.transaction.findMany({
          where,
          include: {
            paymentMethods: true,
            customer: { select: { name: true } },
          },
          orderBy: { createdAt: 'desc' },
        });
        // The UI reads `tx.customerName`, but that's only a column on the mock.
        // Flatten the joined customer name onto each row so the DB path matches
        // the denormalized shape the mock returns.
        return txs.map(({ customer, ...tx }) => ({
          ...tx,
          customerName: customer?.name ?? null,
        }));
      },
      () => mockDb.getTransactions(storeId)
    );
  },

  async addTransaction(data: {
    storeId: string;
    customerId?: string | null;
    customerName?: string | null;
    amount: number;
    paymentMethods: { method: 'UPI' | 'CASH' | 'CARD'; amount: number }[];
    status?: 'COMPLETED' | 'PENDING' | 'FAILED';
  }) {
    return dbOp(
      'addTransaction',
      async () => {
        const status = data.status || 'COMPLETED';
        // Points/cashback from the store's active reward rules (not a fixed formula).
        const activeRules = await prisma!.rewardRule.findMany({
          where: { storeId: data.storeId, isActive: true },
        });
        const { points: earnedPoints, cashback: earnedCashback } = computeLoyaltyEarnings(
          activeRules as any,
          data.storeId,
          data.amount
        );

        let upiRev = 0,
          cashRev = 0,
          cardRev = 0;
        data.paymentMethods.forEach((pm) => {
          if (pm.method === 'UPI') upiRev += pm.amount;
          if (pm.method === 'CASH') cashRev += pm.amount;
          if (pm.method === 'CARD') cardRev += pm.amount;
        });

        // All writes run in a single DB transaction so nothing can half-save.
        const prismaClient = prisma!;
        const result = await prismaClient.$transaction(async (txc) => {
          const tx = await txc.transaction.create({
            data: {
              storeId: data.storeId,
              customerId: data.customerId || null,
              amount: data.amount,
              status: status as any,
              loyaltyPointsEarned: earnedPoints,
              paymentMethods: {
                create: data.paymentMethods.map((pm) => ({ method: pm.method as any, amount: pm.amount })),
              },
            },
            include: { paymentMethods: true },
          });

          if (status === 'COMPLETED' && tx.customerId) {
            const la = await txc.loyaltyAccount.findUnique({ where: { customerId: tx.customerId } });
            if (la) {
              const newPoints = la.pointsBalance + earnedPoints;
              const newVisits = la.visitsCount + 1;
              const tier = newPoints >= 1000 ? 'GOLD' : newPoints >= 300 ? 'SILVER' : 'BRONZE';
              await txc.loyaltyAccount.update({
                where: { customerId: tx.customerId },
                data: {
                  pointsBalance: newPoints,
                  cashbackBalance: la.cashbackBalance + earnedCashback,
                  visitsCount: newVisits,
                  tier: tier as any,
                },
              });
              const segment = classifySegment(newVisits, newPoints, new Date());
              await txc.customer.update({ where: { id: tx.customerId }, data: { segment } });
            }
          }

          if (status === 'COMPLETED') {
            const dayStart = startOfDay(new Date());
            const dayEnd = new Date(dayStart);
            dayEnd.setDate(dayEnd.getDate() + 1);

            // Count each returning customer AT MOST ONCE per day: they must have a
            // completed transaction from a previous day AND no earlier completed
            // transaction already counted today. (Previously this incremented on
            // every repeat transaction, so one customer buying 3× in a day added
            // 3 to the count — a "repeat transaction" count, not distinct people.)
            let isRepeat = 0;
            if (tx.customerId) {
              const priorBeforeToday = await txc.transaction.count({
                where: {
                  customerId: tx.customerId,
                  status: 'COMPLETED',
                  id: { not: tx.id },
                  createdAt: { lt: dayStart },
                },
              });
              const earlierToday = await txc.transaction.count({
                where: {
                  customerId: tx.customerId,
                  status: 'COMPLETED',
                  id: { not: tx.id },
                  createdAt: { gte: dayStart, lt: dayEnd },
                },
              });
              isRepeat = priorBeforeToday > 0 && earlierToday === 0 ? 1 : 0;
            }

            const summaryDate = new Date(new Date().toISOString().split('T')[0]);
            const existingSummary = await txc.dailySummary.findFirst({
              where: { storeId: data.storeId, date: summaryDate },
            });
            if (existingSummary) {
              await txc.dailySummary.update({
                where: { id: existingSummary.id },
                data: {
                  totalRevenue: { increment: tx.amount },
                  transactionCount: { increment: 1 },
                  upiRevenue: { increment: upiRev },
                  cashRevenue: { increment: cashRev },
                  cardRevenue: { increment: cardRev },
                  repeatCustomerCount: { increment: isRepeat },
                },
              });
            } else {
              await txc.dailySummary.create({
                data: {
                  storeId: data.storeId,
                  date: summaryDate,
                  totalRevenue: tx.amount,
                  transactionCount: 1,
                  upiRevenue: upiRev,
                  cashRevenue: cashRev,
                  cardRevenue: cardRev,
                  repeatCustomerCount: isRepeat,
                },
              });
            }
          }

          return tx;
        });

        return result;
      },
      () => mockDb.addTransaction(data)
    );
  },

  async getRewardRules(storeId?: string, scope?: { merchantId: string }) {
    // Fold the merchant-ownership check into the data query (see storeReadScope).
    const where = storeId
      ? scope
        ? { storeId, store: { merchantId: scope.merchantId } }
        : { storeId }
      : scope
        ? { store: { merchantId: scope.merchantId } }
        : undefined;
    return dbOp(
      'getRewardRules',
      () => prisma!.rewardRule.findMany({ where }),
      () => mockDb.getRewardRules(storeId)
    );
  },

  async saveRewardRule(data: {
    id: string;
    storeId: string;
    name: string;
    type: 'POINTS' | 'CASHBACK' | 'VISIT';
    ratio: number;
    minPurchase: number;
    isActive: boolean;
  }) {
    return dbOp(
      'saveRewardRule',
      () =>
        prisma!.rewardRule.upsert({
          where: { id: data.id },
          update: {
            name: data.name,
            type: data.type as any,
            ratio: data.ratio,
            minPurchase: data.minPurchase,
            isActive: data.isActive,
          },
          create: {
            id: data.id,
            storeId: data.storeId,
            name: data.name,
            type: data.type as any,
            ratio: data.ratio,
            minPurchase: data.minPurchase,
            isActive: data.isActive,
          },
        }),
      () => mockDb.saveRewardRule(data)
    );
  },

  async getDailySummaries(storeId?: string, scope?: { merchantId: string }) {
    // Fold the merchant-ownership check into the data query (see storeReadScope).
    const where = storeId
      ? scope
        ? { storeId, store: { merchantId: scope.merchantId } }
        : { storeId }
      : scope
        ? { store: { merchantId: scope.merchantId } }
        : undefined;
    return dbOp(
      'getDailySummaries',
      () =>
        prisma!.dailySummary.findMany({
          where,
          orderBy: { date: 'asc' },
        }),
      () => mockDb.getDailySummaries(storeId)
    );
  },

  async createStore(data: { name: string; address?: string | null; phone?: string | null; merchantId: string }) {
    return dbOp(
      'createStore',
      () =>
        prisma!.store.create({
          data: {
            name: data.name,
            address: data.address ?? null,
            phone: data.phone ?? null,
            merchantId: data.merchantId,
          },
        }),
      () => mockDb.createStore(data)
    );
  },

  async deleteStore(storeId: string) {
    return dbOp(
      'deleteStore',
      async () => {
        await prisma!.store.delete({ where: { id: storeId } });
        return true;
      },
      () => mockDb.deleteStore(storeId)
    );
  },
};
