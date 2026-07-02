// Seeds the database with the same two-merchant demo dataset used by the mock DB,
// so a fresh Supabase database matches demo mode exactly (one source of truth).
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { getMockDb } from '../lib/mockDb';

const prisma = new PrismaClient();

async function main() {
  const db = getMockDb();

  // Clear existing rows (reverse dependency order) so re-seeding is idempotent.
  await prisma.paymentMethod.deleteMany();
  await prisma.redemption.deleteMany();
  await prisma.dailySummary.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.loyaltyAccount.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.rewardRule.deleteMany();
  await prisma.user.deleteMany();
  await prisma.store.deleteMany();
  await prisma.merchant.deleteMany();

  for (const m of db.merchants) {
    await prisma.merchant.create({
      data: { id: m.id, name: m.name, email: m.email, createdAt: m.createdAt, updatedAt: m.updatedAt },
    });
  }

  for (const s of db.stores) {
    await prisma.store.create({
      data: { id: s.id, name: s.name, address: s.address, phone: s.phone, merchantId: s.merchantId, createdAt: s.createdAt, updatedAt: s.updatedAt },
    });
  }

  for (const u of db.users) {
    await prisma.user.create({
      // `assignedStores` relation exists after `prisma generate`; cast keeps this
      // compiling against the current (not-yet-regenerated) client.
      data: {
        id: u.id, name: u.name, email: u.email, role: u.role as any, merchantId: u.merchantId,
        createdAt: u.createdAt, updatedAt: u.updatedAt,
        assignedStores: u.assignedStoreIds && u.assignedStoreIds.length
          ? { connect: u.assignedStoreIds.map((id) => ({ id })) }
          : undefined,
      } as any,
    });
  }

  for (const r of db.rewardRules) {
    await prisma.rewardRule.create({
      data: { id: r.id, storeId: r.storeId, name: r.name, type: r.type as any, ratio: r.ratio, minPurchase: r.minPurchase, isActive: r.isActive, createdAt: r.createdAt, updatedAt: r.updatedAt },
    });
  }

  for (const c of db.customers) {
    await prisma.customer.create({
      data: { id: c.id, name: c.name, email: c.email, phone: c.phone, segment: c.segment, storeId: c.storeId, createdAt: c.createdAt, updatedAt: c.updatedAt },
    });
  }

  for (const l of db.loyaltyAccounts) {
    await prisma.loyaltyAccount.create({
      data: { id: l.id, customerId: l.customerId, pointsBalance: l.pointsBalance, cashbackBalance: l.cashbackBalance, visitsCount: l.visitsCount, tier: l.tier as any, createdAt: l.createdAt, updatedAt: l.updatedAt },
    });
  }

  for (const t of db.transactions) {
    await prisma.transaction.create({
      data: { id: t.id, storeId: t.storeId, customerId: t.customerId, amount: t.amount, status: t.status as any, loyaltyPointsEarned: t.loyaltyPointsEarned, createdAt: t.createdAt, updatedAt: t.updatedAt },
    });
  }

  for (const p of db.paymentMethods) {
    await prisma.paymentMethod.create({
      data: { id: p.id, transactionId: p.transactionId, method: p.method as any, amount: p.amount, createdAt: p.createdAt },
    });
  }

  for (const rd of db.redemptions) {
    await prisma.redemption.create({
      data: { id: rd.id, loyaltyAccountId: rd.loyaltyAccountId, pointsRedeemed: rd.pointsRedeemed, cashbackRedeemed: rd.cashbackRedeemed, value: rd.value, createdAt: rd.createdAt },
    });
  }

  for (const d of db.dailySummaries) {
    await prisma.dailySummary.create({
      data: { id: d.id, storeId: d.storeId, date: d.date, totalRevenue: d.totalRevenue, transactionCount: d.transactionCount, upiRevenue: d.upiRevenue, cashRevenue: d.cashRevenue, cardRevenue: d.cardRevenue, repeatCustomerCount: d.repeatCustomerCount, createdAt: d.createdAt, updatedAt: d.updatedAt },
    });
  }

  console.log(
    `Seed complete: ${db.merchants.length} merchants, ${db.stores.length} stores, ` +
    `${db.users.length} users, ${db.customers.length} customers, ${db.transactions.length} transactions.`
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
