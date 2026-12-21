type Fetch = typeof globalThis.fetch;
/**
 * Wraps fetch so simultaneous identical GETs share one network request.
 * Mutations, and reads issued after the shared request settles, always reach the network.
 * Cancelling or timing out one caller never fails the others: the shared request is aborted
 * only when every caller waiting for it has given up.
 */
export declare function createDedupedFetch(fetcher?: Fetch): Fetch;
export interface CachedFetchOptions {
    /** How long a successful read is reused. Default: 60 seconds. */
    ttlMs?: number;
    /** Oldest entries are dropped beyond this many. Default: 200. */
    maxEntries?: number;
}
export type CachedFetch = Fetch & {
    /** Forgets every stored read, so the next one reaches the network. */
    clear: () => void;
};
/**
 * Wraps fetch with a short-lived in-memory cache of successful JSON GETs, so returning to a page
 * or typing in a filter does not download the same data again. Any mutation clears it.
 * Compose with `createDedupedFetch` to also share simultaneous requests.
 */
export declare function createCachedFetch(fetcher?: Fetch, options?: CachedFetchOptions): CachedFetch;
export {};
//# sourceMappingURL=fetch.d.ts.map