const trimSlash = (path: string) => path.replace(/\/+$/, "") || "/";

/**
 * Query of a link to an `<ExploreView />` record, or undefined for any other link.
 * Accepts the package's default `/explore` route as well as the site's own `explorePath`.
 */
export function exploreParams(href: string | undefined, explorePath: string): URLSearchParams | undefined {
  if (!href?.startsWith("/")) return undefined;
  const url = new URL(href, "https://college.invalid");
  if (url.origin !== "https://college.invalid") return undefined;
  return [trimSlash(explorePath), "/explore"].includes(trimSlash(url.pathname)) ? url.searchParams : undefined;
}
