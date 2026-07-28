'use server';

// Server Actions: the single entry point the client uses for all data access.
// Because these run on the SERVER, Prisma (which needs DATABASE_URL) actually
// executes here — in the browser it previously always fell back to the mock.
// Client components import this module as `import * as dbService from '@/lib/actions'`,
// so existing `dbService.method(...)` call sites keep working unchanged.
//
// SECURITY MODEL (see SECURITY-AUDIT-FIXES.md):
//   1. requireSession() — authentication: proves a valid Supabase session exists.
//   2. authContext() + assert* — authorization: resolves the caller's real app
//      User from the session and enforces that the target store/customer/user
//      belongs to that user's merchant. Client-supplied merchantId/userId are
//      NEVER trusted — they are overridden with the session's identity. This is
//      what prevents cross-tenant (IDOR) reads, writes, and deletes.
// In mock/demo mode (no DATABASE_URL) authContext() returns null and ownership
// checks are skipped, preserving the zero-config demo experience.

import { dbService } from './db';
import { requireSession } from './auth/session';
import {
  authContext,
  assertRole,
  assertStoreAccess,
  assertCustomerAccess,
  assertUserInMerchant,
  accessibleStoreIds,
  storeReadScope,
} from './auth/authz';

// ── Input validation ─────────────────────────────────────────────────────────

const MAX_AMOUNT = 999999.99;

/**
 * Server-side transaction validation. The client modal validates too, but
 * Server Actions are directly-callable POST endpoints — a crafted call could
 * otherwise record revenue whose split amounts don't reconcile, or negative
 * amounts that decrement store revenue / customer loyalty.
 */
function validateTransactionInput(data: {
  amount: number;
  paymentMethods: { method: 'UPI' | 'CASH' | 'CARD'; amount: number }[];
}) {
  const allowed = ['UPI', 'CASH', 'CARD'];
  if (typeof data.amount !== 'number' || !Number.isFinite(data.amount)) {
    throw new Error('Transaction amount is invalid.');
  }
  if (data.amount <= 0 || data.amount > MAX_AMOUNT) {
    throw new Error('Transaction amount must be between ₹0.01 and ₹9,99,999.99.');
  }
  if (!Array.isArray(data.paymentMethods) || data.paymentMethods.length === 0) {
    throw new Error('At least one payment method is required.');
  }
  let sum = 0;
  for (const pm of data.paymentMethods) {
    if (!allowed.includes(pm.method)) {
      throw new Error(`Invalid payment method: ${pm.method}`);
    }
    if (typeof pm.amount !== 'number' || !Number.isFinite(pm.amount) || pm.amount <= 0) {
      throw new Error('Each payment amount must be greater than zero.');
    }
    sum += pm.amount;
  }
  // Tolerate float noise (matches the client's ₹0.01 tolerance).
  if (Math.abs(sum - data.amount) > 0.01) {
    throw new Error('Split payment amounts must sum to the total amount.');
  }
}

// ── Merchant / store reads ───────────────────────────────────────────────────

export async function getMerchants() {
  await requireSession();
  const user = await authContext();
  // Scope to the caller's own merchant (previously leaked every merchant).
  if (user) return [await dbService.getMerchant(user.merchantId)];
  return dbService.getMerchants();
}

export async function getMerchant(merchantId?: string) {
  await requireSession();
  const user = await authContext();
  return dbService.getMerchant(user ? user.merchantId : merchantId);
}

export async function getStores(merchantId?: string) {
  await requireSession();
  const user = await authContext();
  // Ignore the client-supplied merchantId — use the session's merchant.
  return dbService.getStores(user ? user.merchantId : merchantId);
}

export async function getStoresForUser(userId: string) {
  await requireSession();
  const user = await authContext();
  // Ignore the client-supplied userId — resolve stores for the session user.
  return dbService.getStoresForUser(user ? user.id : userId);
}

export async function updateStoreProfile(
  storeId: string,
  data: { name: string; address?: string; phone?: string }
) {
  await requireSession();
  const user = await authContext();
  if (user) {
    assertRole(user, ['OWNER', 'MANAGER']);
    await assertStoreAccess(user, storeId);
  }
  return dbService.updateStoreProfile(storeId, data);
}

// ── Users / staff ────────────────────────────────────────────────────────────

export async function getUsers(merchantId?: string) {
  await requireSession();
  const user = await authContext();
  return dbService.getUsers(user ? user.merchantId : merchantId);
}

export async function addUser(data: {
  name: string;
  email: string;
  role: 'OWNER' | 'MANAGER' | 'CASHIER';
  merchantId: string;
  assignedStoreIds?: string[];
}) {
  await requireSession();
  const user = await authContext();
  if (user) {
    assertRole(user, ['OWNER']);
    // Force the new user into the caller's merchant; validate assigned stores.
    data = { ...data, merchantId: user.merchantId };
    if (data.assignedStoreIds?.length) {
      const allowed = new Set(await accessibleStoreIds(user));
      if (!data.assignedStoreIds.every((id) => allowed.has(id))) {
        throw new Error('Not authorized to assign one or more of those stores.');
      }
    }
  }
  return dbService.addUser(data);
}

export async function deleteUser(userId: string) {
  await requireSession();
  const user = await authContext();
  if (user) {
    assertRole(user, ['OWNER']);
    await assertUserInMerchant(user, userId);
    if (userId === user.id) throw new Error('You cannot delete your own account.');
  }
  return dbService.deleteUser(userId);
}

export async function updateUser(
  userId: string,
  data: { name?: string; role?: 'OWNER' | 'MANAGER' | 'CASHIER'; assignedStoreIds?: string[] }
) {
  await requireSession();
  const user = await authContext();
  if (user) {
    assertRole(user, ['OWNER']);
    await assertUserInMerchant(user, userId);
    if (data.assignedStoreIds?.length) {
      const allowed = new Set(await accessibleStoreIds(user));
      if (!data.assignedStoreIds.every((id) => allowed.has(id))) {
        throw new Error('Not authorized to assign one or more of those stores.');
      }
    }
  }
  return dbService.updateUser(userId, data);
}

// ── Customers ────────────────────────────────────────────────────────────────

export async function getCustomers(storeId?: string) {
  await requireSession();
  const user = await authContext();
  if (user) {
    if (!storeId) throw new Error('A store must be selected.');
    const scope = storeReadScope(user, storeId);   // zero-query; throws for out-of-assignment staff
    return dbService.getCustomers(storeId, scope);
  }
  return dbService.getCustomers(storeId);           // mock/demo mode
}

export async function addCustomer(data: {
  name: string;
  email?: string | null;
  phone: string;
  storeId: string;
}) {
  await requireSession();
  const user = await authContext();
  if (user) await assertStoreAccess(user, data.storeId);
  return dbService.addCustomer(data);
}

export async function updateCustomer(
  customerId: string,
  data: { name?: string; email?: string | null; phone?: string }
) {
  await requireSession();
  const user = await authContext();
  if (user) await assertCustomerAccess(user, customerId);
  return dbService.updateCustomer(customerId, data);
}

export async function deleteCustomer(customerId: string) {
  await requireSession();
  const user = await authContext();
  if (user) await assertCustomerAccess(user, customerId);
  return dbService.deleteCustomer(customerId);
}

// ── Transactions ─────────────────────────────────────────────────────────────

export async function getTransactions(storeId?: string) {
  await requireSession();
  const user = await authContext();
  if (user) {
    if (!storeId) throw new Error('A store must be selected.');
    const scope = storeReadScope(user, storeId);   // zero-query; throws for out-of-assignment staff
    return dbService.getTransactions(storeId, scope);
  }
  return dbService.getTransactions(storeId);        // mock/demo mode
}

export async function addTransaction(data: {
  storeId: string;
  customerId?: string | null;
  customerName?: string | null;
  amount: number;
  paymentMethods: { method: 'UPI' | 'CASH' | 'CARD'; amount: number }[];
  status?: 'COMPLETED' | 'PENDING' | 'FAILED';
}) {
  await requireSession();
  const user = await authContext();
  if (user) {
    await assertStoreAccess(user, data.storeId);
    if (data.customerId) await assertCustomerAccess(user, data.customerId);
  }
  validateTransactionInput(data);
  return dbService.addTransaction(data);
}

// ── Reward rules ─────────────────────────────────────────────────────────────

export async function getRewardRules(storeId?: string) {
  await requireSession();
  const user = await authContext();
  if (user) {
    if (!storeId) throw new Error('A store must be selected.');
    const scope = storeReadScope(user, storeId);   // zero-query; throws for out-of-assignment staff
    return dbService.getRewardRules(storeId, scope);
  }
  return dbService.getRewardRules(storeId);         // mock/demo mode
}

export async function saveRewardRule(data: {
  id: string;
  storeId: string;
  name: string;
  type: 'POINTS' | 'CASHBACK' | 'VISIT';
  ratio: number;
  minPurchase: number;
  isActive: boolean;
}) {
  await requireSession();
  const user = await authContext();
  if (user) {
    assertRole(user, ['OWNER', 'MANAGER']);
    await assertStoreAccess(user, data.storeId);
  }
  return dbService.saveRewardRule(data);
}

// ── Reports ──────────────────────────────────────────────────────────────────

export async function getDailySummaries(storeId?: string) {
  await requireSession();
  const user = await authContext();
  if (user) {
    if (!storeId) throw new Error('A store must be selected.');
    const scope = storeReadScope(user, storeId);   // zero-query; throws for out-of-assignment staff
    return dbService.getDailySummaries(storeId, scope);
  }
  return dbService.getDailySummaries(storeId);      // mock/demo mode
}

// ── Stores (create / delete) ─────────────────────────────────────────────────

export async function createStore(data: {
  name: string;
  address?: string | null;
  phone?: string | null;
  merchantId: string;
}) {
  await requireSession();
  const user = await authContext();
  if (user) {
    assertRole(user, ['OWNER']);
    // Force into the caller's merchant regardless of client input.
    data = { ...data, merchantId: user.merchantId };
  }
  return dbService.createStore(data);
}

export async function deleteStore(storeId: string) {
  await requireSession();
  const user = await authContext();
  if (user) {
    assertRole(user, ['OWNER']);
    await assertStoreAccess(user, storeId);
  }
  return dbService.deleteStore(storeId);
}
