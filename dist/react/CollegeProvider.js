"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createCollegeClient } from "../client.js";
import { DEFAULT_API_BASE_URL, DEFAULT_ASSET_BASE_URL } from "../config.js";
import { createCachedFetch, createDedupedFetch } from "../fetch.js";
import { resolveTenant } from "../tenant.js";
const CollegeContext = createContext(null);
/** Shared GET de-duplication across every client created by this module. */
const sharedFetch = typeof globalThis.fetch === "function" ? createDedupedFetch((input, init) => globalThis.fetch(input, init)) : undefined;
const nothingCached = () => undefined;
/**
 * Resolves the college (tenant) once per page load. An unmapped host stays "unavailable";
 * failed requests expose their error and a retry action to live sections.
 */
export function CollegeProvider({ children, client: provided, apiBaseUrl, assetBaseUrl, timeoutMs, cacheMs = 60_000, host, onError }) {
    const { client, clearCache } = useMemo(() => {
        if (provided)
            return { client: provided, clearCache: nothingCached };
        const cachedFetch = sharedFetch && cacheMs > 0 ? createCachedFetch(sharedFetch, { ttlMs: cacheMs }) : undefined;
        const fetch = cachedFetch ?? sharedFetch;
        return {
            client: createCollegeClient({
                baseUrl: apiBaseUrl || DEFAULT_API_BASE_URL,
                assetBaseUrl: assetBaseUrl || DEFAULT_ASSET_BASE_URL,
                timeoutMs: timeoutMs || 15_000,
                ...(fetch ? { fetch } : {}),
            }),
            clearCache: cachedFetch?.clear ?? nothingCached,
        };
    }, [provided, apiBaseUrl, assetBaseUrl, timeoutMs, cacheMs]);
    const [state, setState] = useState({ tenant: null, status: "loading", error: undefined });
    const [attempt, setAttempt] = useState(0);
    const refetch = useCallback(() => {
        clearCache();
        setState({ tenant: null, status: "loading", error: undefined });
        setAttempt((value) => value + 1);
    }, [clearCache]);
    const hostValue = typeof host === "function" ? undefined : host;
    const readHost = typeof host === "function" ? host : undefined;
    useEffect(() => {
        const target = (readHost ? readHost() : hostValue ?? "").trim();
        let cancelled = false;
        const done = (next) => { if (!cancelled)
            setState(next); };
        if (!target) {
            done({ tenant: null, status: "unavailable", error: new Error("A college host has not been configured for this website.") });
        }
        else {
            resolveTenant(client, target)
                .then((tenant) => done({ tenant, status: "ready", error: undefined }))
                .catch((error) => {
                onError?.(error, target);
                done({ tenant: null, status: "unavailable", error });
            });
        }
        return () => { cancelled = true; };
        // readHost/onError identity is not a reason to resolve again.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [attempt, client, hostValue]);
    const value = useMemo(() => ({ client, ...state, refetch, clearCache }), [client, state, refetch, clearCache]);
    return _jsx(CollegeContext.Provider, { value: value, children: children });
}
export function useCollege() {
    const value = useContext(CollegeContext);
    if (!value)
        throw new Error("useCollege must be used inside <CollegeProvider>.");
    return value;
}
//# sourceMappingURL=CollegeProvider.js.map