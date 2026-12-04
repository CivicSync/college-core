"use client";

import { useEffect, useRef } from "react";
import { activeFlashNotices, assetUrl, DEFAULT_ASSET_BASE_URL, plainText, safeUrl } from "../index.js";
import { useCollegeQuery } from "./hooks.js";
import { useCollege } from "./CollegeProvider.js";


/**
 * The current college's active flash notices in one dismissible native dialog.
 * Inactive notices (`is_active: false`) are skipped; notices without the flag count as active.
 * With no active notice that has a title, image or link the dialog never opens.
 */
export function TenantFlashNotice() {
  const dialog = useRef<HTMLDialogElement>(null);
  const { client } = useCollege();
  const base = client.assetBaseUrl ?? DEFAULT_ASSET_BASE_URL;
  const query = useCollegeQuery("flash-notice", async (client, tenant) => {
    const { institute } = await client.site.opener(tenant.instituteId);
    return activeFlashNotices(institute?.site_flash_notice).flatMap((notice, index) => {
      const title = plainText(notice?.notice_title);
      const image = assetUrl(notice?.notice_image, base);
      const href = safeUrl(notice?.notice_button_link);
      if (!title && !image && !href) return [];
      return [{
        id: plainText(notice?._id) || String(index),
        title,
        image,
        href,
        linkLabel: plainText(notice?.notice_button_name) || "Open notice",
      }];
    });
  });
  const notices = query.data;
  const hasNotices = Boolean(notices?.length);

  useEffect(() => {
    if (hasNotices && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [hasNotices]);

  if (!notices?.length) return null;

  return (
    <dialog
      ref={dialog}
      aria-label="College flash notice"
      className="m-auto max-h-[90dvh] w-[min(92vw,640px)] overflow-hidden rounded-xl border border-border bg-white p-0 text-slate shadow-xl backdrop:bg-black/60"
    >
      <div className="flex max-h-[calc(90dvh-2px)] flex-col">
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-4 py-3">
          <h2 className="text-lg font-semibold">{notices.length === 1 ? "Flash notice" : "Flash notices"}</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close college notice" className="min-h-11 rounded-md border border-border px-4">
            Close
          </button>
        </div>
        <div role="region" aria-label="Published notices" tabIndex={0} className="min-h-0 overflow-y-auto px-4 focus-visible:-outline-offset-4!">
          <ul className="divide-y divide-border">
            {notices.map(({ id, title, image, href, linkLabel }, index) => (
              <li key={id} className="space-y-2 py-4">
                <h3 className="font-semibold">{title || (notices.length === 1 ? "College notice" : `College notice ${index + 1}`)}</h3>
                {image && (
                  <a href={image} target="_blank" rel="noopener noreferrer" className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image} alt={title || `College notice ${index + 1}`} className="h-auto w-full" />
                  </a>
                )}
                {href && (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-md border border-border px-4">
                    {linkLabel}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </dialog>
  );
}
