"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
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
    const dialog = useRef(null);
    const { client } = useCollege();
    const base = client.assetBaseUrl ?? DEFAULT_ASSET_BASE_URL;
    const query = useCollegeQuery("flash-notice", async (client, tenant) => {
        const { institute } = await client.site.opener(tenant.instituteId);
        return activeFlashNotices(institute?.site_flash_notice).flatMap((notice, index) => {
            const title = plainText(notice?.notice_title);
            const image = assetUrl(notice?.notice_image, base);
            const href = safeUrl(notice?.notice_button_link);
            if (!title && !image && !href)
                return [];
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
        if (hasNotices && dialog.current && !dialog.current.open)
            dialog.current.showModal();
    }, [hasNotices]);
    if (!notices?.length)
        return null;
    return (_jsx("dialog", { ref: dialog, "aria-label": "College flash notice", className: "m-auto max-h-[90dvh] w-[min(92vw,640px)] overflow-hidden rounded-xl border border-border bg-white p-0 text-slate shadow-xl backdrop:bg-black/60", children: _jsxs("div", { className: "flex max-h-[calc(90dvh-2px)] flex-col", children: [_jsxs("div", { className: "flex shrink-0 items-center justify-between gap-4 border-b border-border px-4 py-3", children: [_jsx("h2", { className: "text-lg font-semibold", children: notices.length === 1 ? "Flash notice" : "Flash notices" }), _jsx("button", { type: "button", onClick: () => dialog.current?.close(), "aria-label": "Close college notice", className: "min-h-11 rounded-md border border-border px-4", children: "Close" })] }), _jsx("div", { role: "region", "aria-label": "Published notices", tabIndex: 0, className: "min-h-0 overflow-y-auto px-4 focus-visible:-outline-offset-4!", children: _jsx("ul", { className: "divide-y divide-border", children: notices.map(({ id, title, image, href, linkLabel }, index) => (_jsxs("li", { className: "space-y-2 py-4", children: [_jsx("h3", { className: "font-semibold", children: title || (notices.length === 1 ? "College notice" : `College notice ${index + 1}`) }), image && (_jsx("a", { href: image, target: "_blank", rel: "noopener noreferrer", className: "block", children: _jsx("img", { src: image, alt: title || `College notice ${index + 1}`, className: "h-auto w-full" }) })), href && (_jsx("a", { href: href, target: "_blank", rel: "noopener noreferrer", className: "inline-flex min-h-11 items-center rounded-md border border-border px-4", children: linkLabel }))] }, id))) }) })] }) }));
}
//# sourceMappingURL=TenantFlashNotice.js.map