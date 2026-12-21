"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
export function DocumentViewer({ file }) {
    const { client } = useCollege();
    const base = client.assetBaseUrl ?? DEFAULT_ASSET_BASE_URL;
    const url = assetUrl(file, base);
    if (!url)
        return _jsx(LiveEmpty, { children: "This document link is unavailable." });
    const { origin, hostname } = new URL(url);
    if (![base, DEFAULT_ASSET_BASE_URL].some((trusted) => assetUrl("file", trusted)?.startsWith(`${origin}/`))) {
        return (_jsxs(LiveEmpty, { children: ["This document is on another website, ", hostname, ".", " ", _jsxs("a", { href: url, target: "_blank", rel: "noopener noreferrer", className: "font-semibold text-primary underline underline-offset-4", children: ["Open it there", _jsx("span", { className: "sr-only", children: " (opens in a new tab)" })] })] }));
    }
    const raw = url.split(/[?#]/)[0].split("/").pop() ?? "";
    let label = raw;
    try {
        label = decodeURIComponent(raw);
    }
    catch {
        /* keep the encoded name */
    }
    return (_jsx(ContentDetail, { item: { id: url, title: "College document", description: "", files: [{ label, url }] }, backHref: "/", backLabel: "Back to home" }));
}
//# sourceMappingURL=DocumentViewer.js.map