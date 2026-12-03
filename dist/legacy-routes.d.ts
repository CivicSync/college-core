/** Static bridge entry points for previous college websites. */
export declare const legacyPaths: readonly string[];
export interface LegacyRouteOptions {
    explorePath?: string;
    contactPath?: string;
    academicsPath?: string;
}
/** Translate old bookmarks without losing their tenant-specific IDs or nested selection. */
export declare function resolveLegacyRoute(pathname: string, search?: string, options?: LegacyRouteOptions): string | null;
//# sourceMappingURL=legacy-routes.d.ts.map