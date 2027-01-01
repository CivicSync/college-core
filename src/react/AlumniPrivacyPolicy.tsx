"use client";

import { useMemo } from "react";
import { DEFAULT_ASSET_BASE_URL, alumniErrorMessage, assetUrl, isAlumniRejection, type AlumniPrivacyPolicy as Policy } from "../index.js";
import { Button } from "./Button.js";
import { useCollege } from "./CollegeProvider.js";
import { useCollegeQuery } from "./hooks.js";
import { sanitizeHtml } from "./sanitize-html.js";

const textLink = "font-semibold text-primary-dark underline decoration-primary/30 underline-offset-4 hover:text-primary hover:decoration-primary";
const note = "max-w-2xl leading-relaxed text-slate";

function publishedDate(iso?: string): string | undefined {
  const time = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(time)) return undefined;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(time);
}

/**
 * The college's published alumni privacy policy (alumni.privacyPolicy): title, version,
 * published date, text and attachment. The text is cleaned on the server and again here.
 */
export function AlumniPrivacyPolicy() {
  const { client, tenant, status } = useCollege();
  const alumniId = tenant?.alumniId;
  const policy = useCollegeQuery<Policy>(`alumni-privacy-policy:${alumniId ?? ""}`, async (c) => (await c.alumni.privacyPolicy(alumniId!)).policy, { skip: !alumniId });
  const content = policy.data?.content;
  const html = useMemo(() => (content ? sanitizeHtml(content) : ""), [content]);

  if (status !== "loading" && !alumniId) return <p className={note} role="status">The alumni portal is not set up for this college yet.</p>;
  if (!policy.data) {
    if (policy.status !== "error") return <p className={note} role="status">Loading the privacy policy…</p>;
    return (
      <div className="grid gap-4" role="status">
        <p className={note}>{alumniErrorMessage(policy.error)}</p>
        {!isAlumniRejection(policy.error) && (
          <p className="ui">
            <Button type="button" variant="secondary" onClick={policy.refetch}>Try again</Button>
          </p>
        )}
      </div>
    );
  }

  const { title, version, published_at, change_note, attachment } = policy.data;
  const published = publishedDate(published_at);
  const file = assetUrl(attachment, client.assetBaseUrl ?? DEFAULT_ASSET_BASE_URL);
  return (
    <>
      <h2>{title?.trim() || "Alumni privacy policy"}</h2>
      <p className="tabular text-sm text-slate-muted">
        {[version !== undefined ? `Version ${version}` : undefined, published ? `Published ${published}` : undefined].filter(Boolean).join(" · ")}
      </p>
      {change_note?.trim() ? <p className="text-sm text-slate-muted">What changed: {change_note.trim()}</p> : null}
      <div className="grid gap-4 [overflow-wrap:anywhere]" dangerouslySetInnerHTML={{ __html: html }} />
      {file ? (
        <p>
          <a href={file} target="_blank" rel="noopener noreferrer" className={textLink}>
            Download the policy document <span aria-hidden="true">↗</span>
            <span className="sr-only"> (opens in new tab)</span>
          </a>
        </p>
      ) : null}
    </>
  );
}
