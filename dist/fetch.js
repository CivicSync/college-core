function describe(input, init) {
    const request = typeof Request !== 'undefined' && input instanceof Request ? input : undefined;
    return {
        key: request ? request.url : String(input),
        read: (init?.method ?? request?.method ?? 'GET').toUpperCase() === 'GET',
        signal: init?.signal ?? request?.signal,
    };
}
/** Settles with `promise`, or rejects as soon as this caller's own signal aborts. */
function untilAborted(promise, signal) {
    if (!signal)
        return promise;
    return new Promise((resolve, reject) => {
        const abort = () => reject(signal.reason);
        if (signal.aborted)
            abort();
        else
            signal.addEventListener('abort', abort, { once: true });
        promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
    });
}
/**
 * Wraps fetch so simultaneous identical GETs share one network request.
 * Mutations, and reads issued after the shared request settles, always reach the network.
 * Cancelling or timing out one caller never fails the others: the shared request is aborted
 * only when every caller waiting for it has given up.
 */
export function createDedupedFetch(fetcher = globalThis.fetch) {
    const pending = new Map();
    return async (input, init) => {
        const { key, read, signal } = describe(input, init);
        if (!read)
            return fetcher(input, init);
        signal?.throwIfAborted();
        let shared = pending.get(key);
        if (!shared) {
            const controller = new AbortController();
            let callers = 0;
            const response = fetcher(input, { ...init, signal: controller.signal });
            const created = {
                response,
                join: (caller) => {
                    callers += 1;
                    caller?.addEventListener('abort', () => {
                        callers -= 1;
                        if (callers > 0)
                            return;
                        clear();
                        controller.abort(caller.reason);
                    }, { once: true });
                },
            };
            const clear = () => { if (pending.get(key) === created)
                pending.delete(key); };
            pending.set(key, created);
            response.then(clear, clear);
            shared = created;
        }
        shared.join(signal);
        return (await untilAborted(shared.response, signal)).clone();
    };
}
/** Failures, rejections (`access: false`) and message-only answers must stay retryable. */
function isReusable(body) {
    try {
        const payload = JSON.parse(body);
        return payload !== null && typeof payload === 'object' && payload.access !== false
            && Object.keys(payload).some((key) => key !== 'access' && key !== 'message');
    }
    catch {
        return false;
    }
}
/**
 * Wraps fetch with a short-lived in-memory cache of successful JSON GETs, so returning to a page
 * or typing in a filter does not download the same data again. Any mutation clears it.
 * Compose with `createDedupedFetch` to also share simultaneous requests.
 */
export function createCachedFetch(fetcher = globalThis.fetch, options = {}) {
    const ttlMs = options.ttlMs ?? 60_000;
    const maxEntries = options.maxEntries ?? 200;
    const entries = new Map();
    let generation = 0;
    const clear = () => { generation += 1; entries.clear(); };
    const cached = async (input, init) => {
        const { key, read, signal } = describe(input, init);
        if (!read) {
            try {
                return await fetcher(input, init);
            }
            finally {
                clear();
            }
        }
        signal?.throwIfAborted();
        const hit = entries.get(key);
        if (hit && hit.expires > Date.now())
            return new Response(hit.body, hit.init);
        entries.delete(key);
        const started = generation;
        const response = await fetcher(input, init);
        if (!response.ok)
            return response;
        let body;
        try {
            body = await response.clone().text();
        }
        catch {
            return response;
        }
        // A read that began before clear() may already be out of date.
        if (started === generation && isReusable(body)) {
            entries.set(key, {
                body, expires: Date.now() + ttlMs,
                init: { status: response.status, statusText: response.statusText, headers: response.headers },
            });
            if (entries.size > maxEntries)
                entries.delete(entries.keys().next().value);
        }
        return response;
    };
    return Object.assign(cached, { clear });
}
//# sourceMappingURL=fetch.js.map