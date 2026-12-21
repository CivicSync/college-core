"use client";

import { useState } from "react";
import type { WebsitePage, WebsitePageParams } from "../index.js";
import { Section, SectionHeading } from "./Section.js";
import { useWebsitePage } from "./hooks.js";
import { ContentList } from "./ContentList.js";
import { LiveEmpty, LiveError, LiveLoading } from "./LiveState.js";

type Props = {
  /** Any `loadWebsitePage` module: notices, departments, faculty, events, gallery, … */
  module: string;
  params?: WebsitePageParams;
  eyebrow?: string;
  title?: string;
  description?: string;
  tone?: "default" | "muted" | "white";
  layout?: "grid" | "list";
  /** Show "Load more" when the module reports more pages. */
  paginate?: boolean;
  /** Hide the whole section when the college published nothing (default). */
  hideWhenEmpty?: boolean;
  /** Render without the Section wrapper (for embedding in an existing section). */
  bare?: boolean;
};

/**
 * Live section for one Gosavi tab. Waits for the tenant, then displays content
 * or a retryable error, including failures while resolving the college.
 */
export function LiveModule(props: Props) {
  // Loaded pages belong to one query: a different module or filter starts again at page 1.
  return <LiveModuleContent key={`${props.module}?${JSON.stringify(props.params ?? {})}`} {...props} />;
}

function LiveModuleContent({
  module,
  params = {},
  eyebrow = "Live from the college office",
  title,
  description,
  tone = "white",
  layout = "grid",
  paginate = false,
  hideWhenEmpty = true,
  bare = false,
}: Props) {
  const [page, setPage] = useState(1);
  const limit = Number(params.limit) || 9;
  const query = useWebsitePage(module, paginate ? { ...params, page, limit } : params);
  const [pages, setPages] = useState<Record<number, WebsitePage>>({});

  if (query.status === "idle") return null; // tenant loading or request skipped
  if (paginate && query.status === "success" && query.data && pages[page] !== query.data) {
    setPages((prev) => ({ ...prev, [page]: query.data! }));
  }

  // A record published while the visitor is paging can shift onto the next page; show it once.
  const items = paginate
    ? [...new Map(Object.keys(pages).map(Number).sort((a, b) => a - b).flatMap((p) => pages[p]!.items).map((item) => [item.id, item])).values()]
    : query.data?.items ?? [];
  const heading = title || query.data?.title || pages[1]?.title;
  const empty = query.status === "success" && items.length === 0;
  if (empty && hideWhenEmpty) return null;

  const body = (
    <>
      {heading && <SectionHeading eyebrow={eyebrow} title={heading} description={description} />}
      {query.status === "error" && !items.length ? (
        <LiveError error={query.error} onRetry={query.refetch} />
      ) : items.length ? (
        <>
          <ContentList items={items} layout={layout} />
          {query.status === "error" && (
            <div className="mt-4"><LiveError error={query.error} onRetry={query.refetch} title="Couldn’t load more." /></div>
          )}
          {paginate && query.data?.hasMore && query.status === "success" && (
            <button
              type="button"
              onClick={() => setPage((p) => p + 1)}
              className="mt-6 min-h-11 rounded-md border border-primary px-5 text-sm font-semibold text-primary-dark hover:bg-muted-light"
            >
              Load more
            </button>
          )}
          {query.status === "loading" && <div className="mt-4"><LiveLoading rows={3} /></div>}
        </>
      ) : empty ? (
        <LiveEmpty />
      ) : (
        <LiveLoading />
      )}
      {query.data?.warnings?.length ? (
        <p className="mt-4 text-xs text-slate-muted [overflow-wrap:anywhere]">Some sections could not be loaded: {query.data.warnings.join("; ")}</p>
      ) : null}
    </>
  );

  if (bare) return <div className="mt-8 min-w-0 sm:mt-10">{body}</div>;
  return (
    <Section tone={tone} reveal={false}>
      {body}
    </Section>
  );
}
