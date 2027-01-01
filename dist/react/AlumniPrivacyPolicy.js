"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { DEFAULT_ASSET_BASE_URL, alumniErrorMessage, assetUrl, isAlumniRejection } from "../index.js";
import { Button } from "./Button.js";
import { useCollege } from "./CollegeProvider.js";
import { useCollegeQuery } from "./hooks.js";
import { sanitizeHtml } from "./sanitize-html.js";
const textLink = "font-semibold text-primary-dark underline decoration-primary/30 underline-offset-4 hover:text-primary hover:decoration-primary";
const note = "max-w-2xl leading-relaxed text-slate";
function publishedDate(iso) {
    const time = iso ? Date.parse(iso) : NaN;
    if (Number.isNaN(time))
        return undefined;
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(time);
}
/**
 * The college's published alumni privacy policy (alumni.privacyPolicy): title, version,
 * published date, text and attachment. The text is cleaned on the server and again here.
 */
export function AlumniPrivacyPolicy() {
    const { client, tenant, status } = useCollege();
    const alumniId = tenant?.alumniId;
    const policy = useCollegeQuery(`alumni-privacy-policy:${alumniId ?? ""}`, async (c) => (await c.alumni.privacyPolicy(alumniId)).policy, { skip: !alumniId });
    const content = policy.data?.content;
    const html = useMemo(() => (content ? sanitizeHtml(content) : ""), [content]);
    if (status !== "loading" && !alumniId)
        return _jsx("p", { className: note, role: "status", children: "The alumni portal is not set up for this college yet." });
    if (!policy.data) {
        if (policy.status !== "error")
            return _jsx("p", { className: note, role: "status", children: "Loading the privacy policy\u2026" });
        return (_jsxs("div", { className: "grid gap-4", role: "status", children: [_jsx("p", { className: note, children: alumniErrorMessage(policy.error) }), !isAlumniRejection(policy.error) && (_jsx("p", { className: "ui", children: _jsx(Button, { type: "button", variant: "secondary", onClick: policy.refetch, children: "Try again" }) }))] }));
    }
    const { title, version, published_at, change_note, attachment } = policy.data;
    const published = publishedDate(published_at);
    const file = assetUrl(attachment, client.assetBaseUrl ?? DEFAULT_ASSET_BASE_URL);
    return (_jsxs(_Fragment, { children: [_jsx("h2", { children: title?.trim() || "Alumni privacy policy" }), _jsx("p", { className: "tabular text-sm text-slate-muted", children: [version !== undefined ? `Version ${version}` : undefined, published ? `Published ${published}` : undefined].filter(Boolean).join(" · ") }), change_note?.trim() ? _jsxs("p", { className: "text-sm text-slate-muted", children: ["What changed: ", change_note.trim()] }) : null, _jsx("div", { className: "grid gap-4 [overflow-wrap:anywhere]", dangerouslySetInnerHTML: { __html: html } }), file ? (_jsx("p", { children: _jsxs("a", { href: file, target: "_blank", rel: "noopener noreferrer", className: textLink, children: ["Download the policy document ", _jsx("span", { "aria-hidden": "true", children: "\u2197" }), _jsx("span", { className: "sr-only", children: " (opens in new tab)" })] }) })) : null] }));
}
//# sourceMappingURL=AlumniPrivacyPolicy.js.map