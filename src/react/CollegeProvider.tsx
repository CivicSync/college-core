"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createCollegeClient, type CollegeClient } from "../client.js";
import { DEFAULT_API_BASE_URL, DEFAULT_ASSET_BASE_URL } from "../config.js";
import { createCachedFetch, createDedupedFetch } from "../fetch.js";
import { resolveTenant, type TenantContext } from "../tenant.js";

export type TenantStatus = "loading" | "ready" | "unavailable";

export type CollegeContextValue = {
  client: CollegeClient;
  tenant: TenantContext | null;
  status: TenantStatus;
  error: unknown;
  refetch: () => void;
  /** Forgets cached reads, so the next request reaches the college server. */
  clearCache: () => void;
};

type TenantState = Omit<CollegeContextValue, "client" | "refetch" | "clearCache">;

export interface CollegeProviderProps {
  children: ReactNode;
  /** A pre-built client. Otherwise one is created from apiBaseUrl/assetBaseUrl/timeoutMs. */
  client?: CollegeClient;
  apiBaseUrl?: string;
  assetBaseUrl?: string;
  timeoutMs?: number;
  /**
   * How long successful reads are reused in memory while the visitor moves between pages.
   * Default: 60 seconds; 0 disables it. Retries, refetches and mutations always read fresh data.
   * Not applied to a pre-built `client`.
   */
  cacheMs?: number;
  /** Host to resolve, or a function evaluated in the browser (e.g. from window.location). */
  host: string | (() => string);
  /** Called when tenant resolution fails (logging/diagnostics). */
  onError?: (error: unknown, host: string) => void;
}

const CollegeContext = createContext<CollegeContextValue | null>(null);

/** Shared GET de-duplication across every client created by this module. */
const sharedFetch = typeof globalThis.fetch === "function" ? createDedupedFetch((input, init) => globalThis.fetch(input, init)) : undefined;
const nothingCached = () => undefined;

/**
 * Resolves the college (tenant) once per page load. An unmapped host stays "unavailable";
 * failed requests expose their error and a retry action to live sections.
 */
export function CollegeProvider({ children, client: provided, apiBaseUrl, assetBaseUrl, timeoutMs, cacheMs = 60_000, host, onError }: CollegeProviderProps) {
  const { client, clearCache } = useMemo(() => {
    if (provided) return { client: provided, clearCache: nothingCached };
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
  const [state, setState] = useState<TenantState>({ tenant: null, status: "loading", error: undefined });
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
    const done = (next: TenantState) => { if (!cancelled) setState(next); };
    if (!target) {
      done({ tenant: null, status: "unavailable", error: new Error("A college host has not been configured for this website.") });
    } else {
      resolveTenant(client, target)
        .then((tenant) => done({ tenant, status: "ready", error: undefined }))
        .catch((error: unknown) => {
          onError?.(error, target);
          done({ tenant: null, status: "unavailable", error });
        });
    }
    return () => { cancelled = true; };
    // readHost/onError identity is not a reason to resolve again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, client, hostValue]);

  const value = useMemo(() => ({ client, ...state, refetch, clearCache }), [client, state, refetch, clearCache]);
  return <CollegeContext.Provider value={value}>{children}</CollegeContext.Provider>;
}

export function useCollege(): CollegeContextValue {
  const value = useContext(CollegeContext);
  if (!value) throw new Error("useCollege must be used inside <CollegeProvider>.");
  return value;
}
