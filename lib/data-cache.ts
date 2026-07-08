'use client';

// CLIENT-ONLY MODULE — must NOT be imported from server code (Server Components,
// Server Actions, route handlers, or the proxy). On the server, module scope is
// shared across every request/user in the process, so a server-side import would
// leak one tenant's cached data to another. The 'use client' directive above
// turns any accidental server-side import into a build error.
//
// Key convention: `${actionName}:${storeId}` (e.g. `transactions:s1-samosa-hub-uuid`).
// Keys MUST be scoped to a store id so a store switch can never read another
// store's data.

// Entries older than this are treated as cold and evicted on read.
const MAX_AGE_MS = 5 * 60 * 1000;

const cache = new Map<string, { data: unknown; ts: number }>();
// In-flight requests, per key — concurrent callers share one promise.
const inflight = new Map<string, Promise<any>>();

// Monotonic invalidation stamps. When invalidate()/clearDataCache() runs while
// a request is in flight, callers already awaiting that request would otherwise
// receive (and paint) data that predates the write — e.g. a rule toggle
// visually reverting after a successful save. swrFetch captures the key's stamp
// before awaiting and re-fetches if it changed by the time the response lands.
let stamp = 0;
let clearedAt = 0;
const keyStamps = new Map<string, number>();

function genOf(key: string): number {
  return Math.max(keyStamps.get(key) ?? 0, clearedAt);
}

/** Return the cached value for `key` if younger than MAX_AGE_MS; evict and return undefined otherwise. */
export function getCached<T>(key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.ts > MAX_AGE_MS) {
    cache.delete(key);
    return undefined;
  }
  return entry.data as T;
}

/**
 * Fetch `key` via `fetcher`, deduping concurrent calls into one request and
 * caching the successful result with a timestamp. Failures are never cached.
 * If the key is invalidated while the request is in flight, the stale response
 * is discarded and the fetch re-runs, so callers never receive pre-write data.
 */
export async function swrFetch<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const genAtStart = genOf(key);

  let promise = inflight.get(key) as Promise<T> | undefined;
  if (!promise) {
    const p: Promise<T> = fetcher()
      .then((data) => {
        // Only settle into the cache if this request is still the current one
        // for the key — if invalidate()/clearDataCache() ran mid-flight, this
        // response is already stale and must not be cached.
        if (inflight.get(key) === p) {
          inflight.delete(key);
          cache.set(key, { data, ts: Date.now() });
        }
        return data;
      })
      .catch((err) => {
        if (inflight.get(key) === p) inflight.delete(key);
        throw err;
      });
    promise = p;
    inflight.set(key, promise);
  }

  const data = await promise;
  if (genOf(key) !== genAtStart) {
    // Invalidated while in flight — this response predates a write. Re-fetch
    // (bounded: recurses only if ANOTHER invalidation lands during the retry).
    return swrFetch(key, fetcher);
  }
  return data;
}

/** Delete all cache + in-flight entries whose key starts with `prefix`. */
export function invalidate(prefix: string): void {
  stamp++;
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) {
      cache.delete(key);
      keyStamps.set(key, stamp);
    }
  }
  for (const key of inflight.keys()) {
    if (key.startsWith(prefix)) {
      inflight.delete(key);
      keyStamps.set(key, stamp);
    }
  }
}

/** Clear everything — called on login/logout/identity switch and on bumpData. */
export function clearDataCache(): void {
  stamp++;
  clearedAt = stamp;
  cache.clear();
  inflight.clear();
  keyStamps.clear();
}
