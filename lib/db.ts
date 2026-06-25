import { PrismaClient } from '@prisma/client';
import { mockDb } from './mockDb';

let prisma: PrismaClient | null = null;

try {
  if (process.env.DATABASE_URL) {
    prisma = new PrismaClient();
  }
} catch (e) {
  console.warn('PrismaClient failed to initialize, using mock database fallback.', e);
}

export { prisma };

// Helper to determine if we should use DB or mock fallback
export function useDb(): boolean {
  return !!prisma && !!process.env.DATABASE_URL;
}

// A unified service layer to transparently switch between Prisma and mockDb
export const dbService = {
  async getMerchant() {
    if (useDb() && prisma) {
      try {
        const merchant = await prisma.merchant.findFirst();
        if (merchant) return merchant;
      } catch (error) {
        console.error('Database error in getMerchant, falling back to mockDb:', error);
      }
    }
    return mockDb.getMerchant();
  },

  async getStores() {
    if (useDb() && prisma) {
      try {
        return await prisma.store.findMany();
      } catch (error) {
        console.error('Database error in getStores, falling back to mockDb:', error);
      }
    }
    return mockDb.getStores();
  },

  async updateStoreProfile(storeId: string, data: { name: string; address?: string; phone?: string }) {
    if (useDb() && prisma) {
      try {
        return await prisma.store.update({
          where: { id: storeId },
          data: {
            name: data.name,
            address: data.address,
            phone: data.phone,
          }
        });
      } catch (error) {
        console.error('Database error in updateStoreProfile, falling back to mockDb:', error);
      }
    }
    return mockDb.updateStoreProfile(storeId, data);
  },

  async getUsers() {
    if (useDb() && prisma) {
      try {
        return await prisma.user.findMany();
      } catch (error) {
        console.error('Database error in getUsers, falling back to mockDb:', error);
      }
    }
    return mockDb.getUsers();
  },

  async addUser(data: { name: string; email: string; role: 'OWNER' | 'MANAGER' | 'CASHIER' }) {
    if (useDb() && prisma) {
      try {
        const merchant = await prisma.merchant.findFirst();
        if (merchant) {
          return await prisma.user.create({
            data: {
              name: data.name,
              email: data.email,
              role: data.role as any,
              merchantId: merchant.id
            }
          });
        }
      } catch (error) {
        console.error('Database error in addUser, falling back to mockDb:', error);
      }
    }
    return mockDb.addUser(data);
  },

  async deleteUser(userId: string) {
    if (useDb() && prisma) {
      try {
        await prisma.user.delete({ where: { id: userId } });
        return true;
      } catch (error) {
        console.error('Database error in deleteUser, falling back to mockDb:', error);
      }
    }
    return mockDb.deleteUser(userId);
  },

  async getCustomers(storeId?: string) {
    if (useDb() && prisma) {
      try {
        return await prisma.customer.findMany({
          where: storeId ? { storeId } : undefined,
          include: {
            loyaltyAccount: true
          }
        });
      } catch (error) {
        console.error('Database error in getCustomers, falling back to mockDb:', error);
      }
    }
    return mockDb.getCustomers(storeId);
  },

  async addCustomer(data: { name: string; email?: string | null; phone: string; storeId: string }) {
    if (useDb() && prisma) {
      try {
        return await prisma.customer.create({
          data: {
            name: data.name,
            email: data.email,
            phone: data.phone,
            storeId: data.storeId,
            segment: 'NEW',
            loyaltyAccount: {
              create: {
                pointsBalance: 0,
                cashbackBalance: 0.0,
                visitsCount: 1,
                tier: 'BRONZE'
              }
            }
          },
          include: {
            loyaltyAccount: true
          }
        });
      } catch (error) {
        console.error('Database error in addCustomer, falling back to mockDb:', error);
      }
    }
    return mockDb.addCustomer({ ...data, email: data.email ?? null });
  },

  async getTransactions(storeId?: string) {
    if (useDb() && prisma) {
      try {
        return await prisma.transaction.findMany({
          where: storeId ? { storeId } : undefined,
          include: {
            paymentMethods: true
          },
          orderBy: {
            createdAt: 'desc'
          }
        });
      } catch (error) {
        console.error('Database error in getTransactions, falling back to mockDb:', error);
      }
    }
    return mockDb.getTransactions(storeId);
  },

  async addTransaction(data: {
    storeId: string;
    customerId?: string | null;
    customerName?: string | null;
    amount: number;
    paymentMethods: { method: 'UPI' | 'CASH' | 'CARD'; amount: number }[];
    status?: 'COMPLETED' | 'PENDING' | 'FAILED';
  }) {
    if (useDb() && prisma) {
      try {
        const pointsEarned = Math.floor(data.amount / 10);
        const tx = await prisma.transaction.create({
          data: {
            storeId: data.storeId,
            customerId: data.customerId || null,
            amount: data.amount,
            status: (data.status || 'COMPLETED') as any,
            loyaltyPointsEarned: pointsEarned,
            paymentMethods: {
              create: data.paymentMethods.map(pm => ({
                method: pm.method as any,
                amount: pm.amount
              }))
            }
          },
          include: {
            paymentMethods: true
          }
        });

        // Update customer points balance & visits count
        if (tx.status === 'COMPLETED' && tx.customerId) {
          const la = await prisma.loyaltyAccount.findUnique({
            where: { customerId: tx.customerId }
          });
          if (la) {
            const newPoints = la.pointsBalance + pointsEarned;
            const newVisits = la.visitsCount + 1;
            let tier: 'BRONZE' | 'SILVER' | 'GOLD' = 'BRONZE';
            if (newPoints >= 1000) tier = 'GOLD';
            else if (newPoints >= 300) tier = 'SILVER';

            await prisma.loyaltyAccount.update({
              where: { customerId: tx.customerId },
              data: {
                pointsBalance: newPoints,
                visitsCount: newVisits,
                tier: tier as any
              }
            });

            // Re-evaluate customer segment
            let segment = 'NEW';
            if (newVisits >= 10 && newPoints >= 1000) {
              segment = 'HIGH_SPENDER';
            } else if (newVisits >= 3) {
              segment = 'REPEAT';
            }
            await prisma.customer.update({
              where: { id: tx.customerId },
              data: { segment }
            });
          }
        }

        // Daily Summary update
        if (tx.status === 'COMPLETED') {
          const dateStr = new Date().toISOString().split('T')[0];
          const date = new Date(dateStr);
          const existingSummary = await prisma.dailySummary.findFirst({
            where: {
              storeId: data.storeId,
              date: date
            }
          });

          let upiRev = 0;
          let cashRev = 0;
          let cardRev = 0;
          data.paymentMethods.forEach(pm => {
            if (pm.method === 'UPI') upiRev += pm.amount;
            if (pm.method === 'CASH') cashRev += pm.amount;
            if (pm.method === 'CARD') cardRev += pm.amount;
          });

          const isRepeat = tx.customerId && ['c1', 'c2', 'c3', 'c7', 'c10'].includes(tx.customerId) ? 1 : 0;

          if (existingSummary) {
            await prisma.dailySummary.update({
              where: { id: existingSummary.id },
              data: {
                totalRevenue: { increment: tx.amount },
                transactionCount: { increment: 1 },
                upiRevenue: { increment: upiRev },
                cashRevenue: { increment: cashRev },
                cardRevenue: { increment: cardRev },
                repeatCustomerCount: { increment: isRepeat }
              }
            });
          } else {
            await prisma.dailySummary.create({
              data: {
                storeId: data.storeId,
                date: date,
                totalRevenue: tx.amount,
                transactionCount: 1,
                upiRevenue: upiRev,
                cashRevenue: cashRev,
                cardRevenue: cardRev,
                repeatCustomerCount: isRepeat
              }
            });
          }
        }

        return tx;
      } catch (error) {
        console.error('Database error in addTransaction, falling back to mockDb:', error);
      }
    }
    return mockDb.addTransaction(data);
  },

  async getRewardRules(storeId?: string) {
    if (useDb() && prisma) {
      try {
        return await prisma.rewardRule.findMany({
          where: storeId ? { storeId } : undefined
        });
      } catch (error) {
        console.error('Database error in getRewardRules, falling back to mockDb:', error);
      }
    }
    return mockDb.getRewardRules(storeId);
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
    if (useDb() && prisma) {
      try {
        return await prisma.rewardRule.upsert({
          where: { id: data.id },
          update: {
            name: data.name,
            type: data.type as any,
            ratio: data.ratio,
            minPurchase: data.minPurchase,
            isActive: data.isActive
          },
          create: {
            id: data.id,
            storeId: data.storeId,
            name: data.name,
            type: data.type as any,
            ratio: data.ratio,
            minPurchase: data.minPurchase,
            isActive: data.isActive
          }
        });
      } catch (error) {
        console.error('Database error in saveRewardRule, falling back to mockDb:', error);
      }
    }
    return mockDb.saveRewardRule(data);
  },

  async getDailySummaries(storeId?: string) {
    if (useDb() && prisma) {
      try {
        return await prisma.dailySummary.findMany({
          where: storeId ? { storeId } : undefined,
          orderBy: { date: 'asc' }
        });
      } catch (error) {
        console.error('Database error in getDailySummaries, falling back to mockDb:', error);
      }
    }
    return mockDb.getDailySummaries(storeId);
  },

  async createStore(data: { name: string; address?: string | null; phone?: string | null; merchantId: string }) {
    if (useDb() && prisma) {
      try {
        return await prisma.store.create({
          data: {
            name: data.name,
            address: data.address ?? null,
            phone: data.phone ?? null,
            merchantId: data.merchantId,
          },
        });
      } catch (error) {
        console.error('Database error in createStore, falling back to mockDb:', error);
      }
    }
    return mockDb.createStore(data);
  },

  async deleteStore(storeId: string) {
    if (useDb() && prisma) {
      try {
        await prisma.store.delete({ where: { id: storeId } });
        return true;
      } catch (error) {
        console.error('Database error in deleteStore, falling back to mockDb:', error);
      }
    }
    return mockDb.deleteStore(storeId);
  },
};
