import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Clear existing data in reverse order of dependencies
  await prisma.redemption.deleteMany({});
  await prisma.rewardRule.deleteMany({});
  await prisma.dailySummary.deleteMany({});
  await prisma.paymentMethod.deleteMany({});
  await prisma.transaction.deleteMany({});
  await prisma.loyaltyAccount.deleteMany({});
  await prisma.customer.deleteMany({});
  await prisma.user.deleteMany({});
  await prisma.store.deleteMany({});
  await prisma.merchant.deleteMany({});

  // 1. Seed Merchant
  const merchant = await prisma.merchant.create({
    data: {
      id: 'm1-merchant-uuid',
      name: 'Shivansh Shaurya Finance',
      email: 'shivansh@shauryafinance.com',
    }
  });

  // 2. Seed Stores
  const store1 = await prisma.store.create({
    data: {
      id: 's1-samosa-hub-uuid',
      name: 'Samosa Hub - Sector 62',
      address: 'Plot 45, Sector 62, Noida, UP, 201301',
      phone: '+91 98765 43210',
      merchantId: merchant.id,
    }
  });

  const store2 = await prisma.store.create({
    data: {
      id: 's2-chai-point-uuid',
      name: 'Chai Point - Tech Park',
      address: 'Ground Floor, Block B, Tech Park, Noida, UP, 201301',
      phone: '+91 98765 43211',
      merchantId: merchant.id,
    }
  });

  // 3. Seed Users
  await prisma.user.createMany({
    data: [
      {
        id: 'u1-owner',
        name: 'Shivansh Shaurya',
        email: 'shivansh@shauryafinance.com',
        role: 'OWNER',
        merchantId: merchant.id,
      },
      {
        id: 'u2-manager',
        name: 'Rohan Sharma',
        email: 'rohan@shauryafinance.com',
        role: 'MANAGER',
        merchantId: merchant.id,
      },
      {
        id: 'u3-cashier',
        name: 'Priya Patel',
        email: 'priya@shauryafinance.com',
        role: 'CASHIER',
        merchantId: merchant.id,
      }
    ]
  });

  // 4. Seed Customers
  const rawCustomers = [
    { id: 'c1', name: 'Aarav Mehta', email: 'aarav.mehta@gmail.com', phone: '9812345670', segment: 'HIGH_SPENDER', storeId: store1.id, tier: 'GOLD' as const, visits: 24, points: 1450, cashback: 125.50 },
    { id: 'c2', name: 'Ananya Iyer', email: 'ananya.iyer@yahoo.com', phone: '9823456781', segment: 'REPEAT', storeId: store1.id, tier: 'SILVER' as const, visits: 12, points: 580, cashback: 45.00 },
    { id: 'c3', name: 'Kabir Singh', email: 'kabir.singh@outlook.com', phone: '9834567892', segment: 'HIGH_SPENDER', storeId: store1.id, tier: 'GOLD' as const, visits: 31, points: 2100, cashback: 340.00 },
    { id: 'c4', name: 'Diya Sharma', email: 'diya.sharma@gmail.com', phone: '9845678903', segment: 'NEW', storeId: store1.id, tier: 'BRONZE' as const, visits: 1, points: 40, cashback: 0.00 },
    { id: 'c5', name: 'Vihaan Gupta', email: 'vihaan.gupta@gmail.com', phone: '9856789014', segment: 'AT_RISK', storeId: store1.id, tier: 'SILVER' as const, visits: 8, points: 320, cashback: 15.00 },
    { id: 'c6', name: 'Ishaan Verma', email: 'ishaan.verma@hotmail.com', phone: '9867890125', segment: 'REPEAT', storeId: store2.id, tier: 'BRONZE' as const, visits: 5, points: 180, cashback: 10.00 },
    { id: 'c7', name: 'Meera Nair', email: 'meera.nair@gmail.com', phone: '9878901236', segment: 'HIGH_SPENDER', storeId: store2.id, tier: 'GOLD' as const, visits: 18, points: 1200, cashback: 180.50 },
    { id: 'c8', name: 'Aditya Rao', email: null, phone: '9889012347', segment: 'NEW', storeId: store2.id, tier: 'BRONZE' as const, visits: 1, points: 25, cashback: 0.00 },
    { id: 'c9', name: 'Riya Sen', email: 'riya.sen@gmail.com', phone: '9890123458', segment: 'AT_RISK', storeId: store2.id, tier: 'BRONZE' as const, visits: 3, points: 90, cashback: 5.00 },
    { id: 'c10', name: 'Sai Karthik', email: 'karthik.sai@gmail.com', phone: '9801234569', segment: 'REPEAT', storeId: store2.id, tier: 'SILVER' as const, visits: 14, points: 720, cashback: 65.00 },
  ];

  for (const rc of rawCustomers) {
    const customer = await prisma.customer.create({
      data: {
        id: rc.id,
        name: rc.name,
        email: rc.email,
        phone: rc.phone,
        segment: rc.segment,
        storeId: rc.storeId,
      }
    });

    await prisma.loyaltyAccount.create({
      data: {
        id: `l-${rc.id}`,
        customerId: customer.id,
        pointsBalance: rc.points,
        cashbackBalance: rc.cashback,
        visitsCount: rc.visits,
        tier: rc.tier,
      }
    });
  }

  // 5. Seed Reward Rules
  await prisma.rewardRule.createMany({
    data: [
      {
        id: 'rule1-s1',
        storeId: store1.id,
        name: 'Default Loyalty Reward',
        type: 'POINTS',
        ratio: 0.1,
        minPurchase: 50,
        isActive: true,
      },
      {
        id: 'rule2-s1',
        storeId: store1.id,
        name: 'Weekend Cashback Special',
        type: 'CASHBACK',
        ratio: 0.05,
        minPurchase: 200,
        isActive: true,
      },
      {
        id: 'rule3-s2',
        storeId: store2.id,
        name: 'Chai Lover Visit Bonus',
        type: 'VISIT',
        ratio: 15,
        minPurchase: 30,
        isActive: true,
      }
    ]
  });

  // 6. Seed Transactions
  const startDay = new Date();
  startDay.setDate(startDay.getDate() - 30);

  const mockTxConfigs = [
    { amount: 120, customerIndex: 0, storeId: store1.id, method: 'UPI' as const },
    { amount: 80, customerIndex: 1, storeId: store1.id, method: 'CASH' as const },
    { amount: 450, customerIndex: 2, storeId: store1.id, method: 'CARD' as const },
    { amount: 35, customerIndex: 3, storeId: store1.id, method: 'CASH' as const },
    { amount: 150, customerIndex: 4, storeId: store1.id, method: 'UPI' as const },
    { amount: 90, customerIndex: 5, storeId: store2.id, method: 'UPI' as const },
    { amount: 350, customerIndex: 6, storeId: store2.id, method: 'CARD' as const },
    { amount: 40, customerIndex: 7, storeId: store2.id, method: 'CASH' as const },
    { amount: 110, customerIndex: 8, storeId: store2.id, method: 'UPI' as const },
    { amount: 220, customerIndex: 9, storeId: store2.id, method: 'CARD' as const },
    // Split
    { amount: 500, customerIndex: 2, storeId: store1.id, method: 'SPLIT' as const, splitDetails: [{ m: 'UPI' as const, a: 300 }, { m: 'CASH' as const, a: 200 }] },
    { amount: 250, customerIndex: 6, storeId: store2.id, method: 'SPLIT' as const, splitDetails: [{ m: 'CARD' as const, a: 150 }, { m: 'UPI' as const, a: 100 }] },
  ];

  const transactionsData = [];
  const pmsData = [];

  for (let i = 0; i < 75; i++) {
    const date = new Date(startDay);
    date.setDate(startDay.getDate() + Math.floor(i / 2.5));
    date.setHours(9 + (i % 11), (i * 7) % 60, (i * 13) % 60);

    const config = mockTxConfigs[i % mockTxConfigs.length];
    const txId = `tx-uuid-${i}`;
    const pointsEarned = Math.floor(config.amount / 10);
    const status = i % 18 === 0 ? 'FAILED' : i % 23 === 0 ? 'PENDING' : 'COMPLETED';

    const tx = await prisma.transaction.create({
      data: {
        id: txId,
        storeId: config.storeId,
        customerId: rawCustomers[config.customerIndex].id,
        amount: config.amount,
        status: status as any,
        loyaltyPointsEarned: pointsEarned,
        createdAt: date,
        updatedAt: date,
      }
    });

    if (config.method === 'SPLIT' && config.splitDetails) {
      for (let idx = 0; idx < config.splitDetails.length; idx++) {
        const sd = config.splitDetails[idx];
        await prisma.paymentMethod.create({
          data: {
            id: `pm-uuid-${i}-${idx}`,
            transactionId: tx.id,
            method: sd.m as any,
            amount: sd.a,
            createdAt: date
          }
        });
      }
    } else {
      await prisma.paymentMethod.create({
        data: {
          id: `pm-uuid-${i}`,
          transactionId: tx.id,
          method: config.method as any,
          amount: config.amount,
          createdAt: date
        }
      });
    }
  }

  // 7. Seed Daily Summary (based on transactions completed)
  const allTxs = await prisma.transaction.findMany({
    where: { status: 'COMPLETED' },
    include: { paymentMethods: true }
  });

  const summaryMap: { [key: string]: any } = {};

  for (const tx of allTxs) {
    const dateStr = tx.createdAt.toISOString().split('T')[0];
    const key = `${dateStr}-${tx.storeId}`;

    if (!summaryMap[key]) {
      summaryMap[key] = {
        storeId: tx.storeId,
        date: new Date(dateStr),
        totalRevenue: 0,
        transactionCount: 0,
        upiRevenue: 0,
        cashRevenue: 0,
        cardRevenue: 0,
        repeatCustomerCount: 0,
      };
    }

    summaryMap[key].totalRevenue += tx.amount;
    summaryMap[key].transactionCount += 1;

    tx.paymentMethods.forEach((pm: any) => {
      if (pm.method === 'UPI') summaryMap[key].upiRevenue += pm.amount;
      if (pm.method === 'CASH') summaryMap[key].cashRevenue += pm.amount;
      if (pm.method === 'CARD') summaryMap[key].cardRevenue += pm.amount;
    });

    if (tx.customerId && ['c1', 'c2', 'c3', 'c7', 'c10'].includes(tx.customerId)) {
      summaryMap[key].repeatCustomerCount += 1;
    }
  }

  for (const key of Object.keys(summaryMap)) {
    const item = summaryMap[key];
    await prisma.dailySummary.create({
      data: {
        storeId: item.storeId,
        date: item.date,
        totalRevenue: item.totalRevenue,
        transactionCount: item.transactionCount,
        upiRevenue: item.upiRevenue,
        cashRevenue: item.cashRevenue,
        cardRevenue: item.cardRevenue,
        repeatCustomerCount: item.repeatCustomerCount,
      }
    });
  }

  // 8. Seed Redemptions
  await prisma.redemption.createMany({
    data: [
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
    ]
  });

  console.log('Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
