import type { CollegeClient } from "../client.js";
import type { TenantContext } from "../tenant.js";
import { type ContentItem, type WebsitePage, type WebsitePageParams } from "../website.js";
import { useCollege } from "./CollegeProvider.js";
export type QueryStatus = "idle" | "loading" | "success" | "error";
export type QueryResult<T> = {
    data: T | undefined;
    error: unknown;
    status: QueryStatus;
    refetch: () => void;
};
export type QueryOptions = {
    skip?: boolean;
    /** Keep showing the last result while a changed `key` loads (filters, "show more"). `status` is still "loading". */
    keepPrevious?: boolean;
};
/**
 * Generic read hook — the `useX({ id, skip }) → { data, refetch }` shape of HPTRYK's
 * hooks/about-api.js, backed by @college/core instead of RTK Query.
 * Waits for the tenant; `key` must change whenever the request inputs change.
 */
export declare function useCollegeQuery<T>(key: string, read: (client: CollegeClient, tenant: TenantContext) => Promise<T>, options?: QueryOptions): QueryResult<T> & {
    tenantStatus: ReturnType<typeof useCollege>["status"];
};
/** Explicit user-action mutation. Never retried; rejection stays an error. */
export declare function useCollegeMutation<A, T>(send: (client: CollegeClient, tenant: TenantContext, args: A) => Promise<T>): {
    mutate: (args: A) => Promise<void>;
    reset: () => void;
    ready: boolean;
    status: QueryStatus;
    data?: T;
    error?: unknown;
};
/** The value once it has stopped changing for `ms`, so typing does not send a request per letter. */
export declare function useDebouncedValue<T>(value: T, ms?: number): T;
/** Any `loadCollegePage` module (notices, departments, faculty, library, gallery, …). */
export declare function useWebsitePage(module: string, params?: WebsitePageParams, options?: QueryOptions): QueryResult<WebsitePage> & {
    tenantStatus: ReturnType<typeof useCollege>["status"];
};
/** Principal / leadership messages (site.principalMessages). */
export declare function usePrincipalMessages(): QueryResult<ContentItem[]> & {
    tenantStatus: ReturnType<typeof useCollege>["status"];
};
/** Home "about" blocks (site.homeAbout). */
export declare function useHomeAbout(): QueryResult<ContentItem[]> & {
    tenantStatus: ReturnType<typeof useCollege>["status"];
};
//# sourceMappingURL=hooks.d.ts.map