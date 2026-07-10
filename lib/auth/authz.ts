// Authorization helpers (tenant + role enforcement) for Server Actions.
//
// requireSession() (in session.ts) only proves that *a* Supabase session exists
// — that's authentication. These helpers add AUTHORIZATION: they resolve the
// caller's real app User from the verified session and check that the target
// store / customer / user actually belongs to that user's merchant (and, for
// staff, their assigned stores). This is what stops IDOR — a signed-in user of
// Merchant A cannot read or mutate Merchant B's data by passing arbitrary IDs.
//
// In mock/demo mode (no DATABASE_URL) there is no real tenant to protect, so
// authContext() returns null and callers skip ownership checks.

import { prisma, useDb } from '@/lib/db';
import { getCurrentAppUser } from './session';
import type { User } from '@/types';

type Role = 'OWNER' | 'MANAGER' | 'CASHIER';

/**
 * The caller's app User when tenant enforcement applies (real database), or
 * null in mock/demo mode (skip enforcement). Throws when enforcing but the
 * session is not linked to an app user — the caller should not proceed.
 */
export async function authContext(): Promise<User | null> {
  if (!useDb()) return null;
  const user = await getCurrentAppUser();
  if (!user) {
    throw new Error('Not authorized: your account is not linked to a merchant.');
  }
  return user;
}

/** Throws unless the user holds one of the allowed roles. */
export function assertRole(user: User, roles: Role[]): void {
  if (!roles.includes(user.role as Role)) {
    throw new Error('Not authorized: you do not have permission for this action.');
  }
}

/**
 * Store IDs the user may access. OWNER — or any staff with no explicit store
 * assignment — can access every store in their merchant; otherwise only their
 * assigned stores.
 */
export async function accessibleStoreIds(user: User): Promise<string[]> {
  if (!prisma) return user.assignedStoreIds ?? [];
  if (user.role === 'OWNER' || !user.assignedStoreIds || user.assignedStoreIds.length === 0) {
    const stores = await prisma.store.findMany({
      where: { merchantId: user.merchantId },
      select: { id: true },
    });
    return stores.map((s) => s.id);
  }
  return user.assignedStoreIds;
}

/**
 * In-memory (zero-query) authorization for a store-scoped READ.
 * Returns the merchant scope to fold into the data query.
 * Throws if a staff member with explicit store assignments requests a store
 * outside them — the merchantId constraint alone would NOT catch this, because
 * a sibling store in the same merchant would still satisfy it.
 */
export function storeReadScope(user: User, storeId: string): { merchantId: string } {
  const assigned = user.assignedStoreIds ?? [];
  const restrictedToAssigned = user.role !== 'OWNER' && assigned.length > 0;
  if (restrictedToAssigned && !assigned.includes(storeId)) {
    throw new Error('Not authorized for this store.');
  }
  return { merchantId: user.merchantId };
}

/** Throws unless `storeId` is one the user may access. */
export async function assertStoreAccess(user: User, storeId: string): Promise<void> {
  const ids = await accessibleStoreIds(user);
  if (!ids.includes(storeId)) {
    throw new Error('Not authorized for this store.');
  }
}

/** Throws unless the customer belongs to a store the user may access. */
export async function assertCustomerAccess(user: User, customerId: string): Promise<void> {
  if (!prisma) return;
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { storeId: true },
  });
  if (!customer) throw new Error('Customer not found.');
  await assertStoreAccess(user, customer.storeId);
}

/** Throws unless the target user is in the caller's merchant. */
export async function assertUserInMerchant(user: User, targetUserId: string): Promise<void> {
  if (!prisma) return;
  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { merchantId: true },
  });
  if (!target || target.merchantId !== user.merchantId) {
    throw new Error('Not authorized for this user.');
  }
}
