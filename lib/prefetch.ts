'use client';

// CLIENT-ONLY MODULE — imports the client-side data cache, which must never run
// on the server (see lib/data-cache.ts). The 'use client' directive turns any
// accidental server-side import into a build error.

import { getCached, swrFetch } from '@/lib/data-cache';
import * as dbService from '@/lib/actions';

// Maps each cache-integrated route to the fetchers that route's page uses. Each
// fetcher `name` MUST match the key prefix the page reads/writes — the resulting
// cache key is `${name}:${storeId}`. A mismatch would warm a key nobody reads.
// `/settings` is intentionally omitted (not cache-integrated); its route code is
// still prefetched by the sidebar via router.prefetch.
const ROUTE_FETCHERS: Record<string, { name: string; fn: (storeId: string) => Promise<unknown> }[]> = {
  '/dashboard':    [{ name: 'transactions', fn: (s) => dbService.getTransactions(s) }, { name: 'dailySummaries', fn: (s) => dbService.getDailySummaries(s) }, { name: 'customers', fn: (s) => dbService.getCustomers(s) }],
  '/transactions': [{ name: 'transactions', fn: (s) => dbService.getTransactions(s) }],
  '/customers':    [{ name: 'customers', fn: (s) => dbService.getCustomers(s) }],
  '/loyalty':      [{ name: 'rewardRules', fn: (s) => dbService.getRewardRules(s) }, { name: 'customers', fn: (s) => dbService.getCustomers(s) }],
  '/reports':      [{ name: 'dailySummaries', fn: (s) => dbService.getDailySummaries(s) }, { name: 'transactions', fn: (s) => dbService.getTransactions(s) }],
};

/**
 * Best-effort warm of the data cache for `href` under `storeId`. Fire-and-forget:
 * fresh keys are skipped, in-flight/dedupe is handled by swrFetch, and every
 * fetch swallows its own error so prefetch can never surface a UI error or
 * create an unhandled rejection. No-op for unknown routes or a missing storeId.
 */
export function prefetchRouteData(href: string, storeId: string): void {
  if (!storeId) return;
  const fetchers = ROUTE_FETCHERS[href];
  if (!fetchers) return;

  for (const { name, fn } of fetchers) {
    const key = `${name}:${storeId}`;
    if (getCached(key) !== undefined) continue;
    swrFetch(key, () => fn(storeId)).catch(() => {});
  }
}
