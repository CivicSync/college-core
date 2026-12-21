"use client";

import { assetUrl, DEFAULT_ASSET_BASE_URL } from "../index.js";
import { useCollege } from "./CollegeProvider.js";
import { LiveEmpty } from "./LiveState.js";
import { ContentDetail } from "./ContentDetail.js";

/**
 * Legacy PDF / flipbook links (`/explore?module=viewer&file=…`) on static Hosting:
 * the file is shown inline by type — PDFs embedded, images large with zoom, anything
 * else as a download tile — with open, download and share actions.
 * `file` comes from the address bar, so only the college's own storage is embedded: anyone could
 * otherwise craft a link that shows their document as if the college had published it.
 */
export function DocumentViewer({ file }: { file: string }) {
  const { client } = useCollege();
  const base = client.assetBaseUrl ?? DEFAULT_ASSET_BASE_URL;
  const url = assetUrl(file, base);
  if (!url) return <LiveEmpty>This document link is unavailable.</LiveEmpty>;
  const { origin, hostname } = new URL(url);
  if (![base, DEFAULT_ASSET_BASE_URL].some((trusted) => assetUrl("file", trusted)?.startsWith(`${origin}/`))) {
    return (
      <LiveEmpty>
        This document is on another website, {hostname}.{" "}
        <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline underline-offset-4">
          Open it there<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </LiveEmpty>
    );
  }
  const raw = url.split(/[?#]/)[0]!.split("/").pop() ?? "";
  let label = raw;
  try {
    label = decodeURIComponent(raw);
  } catch {
    /* keep the encoded name */
  }
  return (
    <ContentDetail
      item={{ id: url, title: "College document", description: "", files: [{ label, url }] }}
      backHref="/"
      backLabel="Back to home"
    />
  );
}
