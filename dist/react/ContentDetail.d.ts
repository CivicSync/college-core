import type { ContentItem } from "../index.js";
/**
 * Single-record page (notice, event, application, …): the attached document itself is
 * shown inline — images large with a zoomable lightbox, PDFs embedded, other files as
 * download tiles — beside the date, description and actions (stacked on phones).
 */
export declare function ContentDetail({ item, backHref, backLabel, freshDays, dateLabel, }: {
    item: ContentItem;
    backHref: string;
    backLabel: string;
    /** Show a "New" badge when the record is at most this many days old. */
    freshDays?: number;
    /** What the record's date means, e.g. "Date" for an event. */
    dateLabel?: string;
}): import("react").JSX.Element;
//# sourceMappingURL=ContentDetail.d.ts.map