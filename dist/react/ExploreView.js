"use client";
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useCollegeNavigation, useCollegeUI } from "./adapters.js";
import { Section } from "./Section.js";
import { Button } from "./Button.js";
import { PageHero } from "./PageHero.js";
import { useWebsitePage } from "./hooks.js";
import { ContentList } from "./ContentList.js";
import { LiveEmpty, LiveError, LiveLoading } from "./LiveState.js";
import { AlumniRegister } from "./AlumniRegister.js";
import { AlumniPrivacyPolicy } from "./AlumniPrivacyPolicy.js";
import { LibrarySearch } from "./LibrarySearch.js";
import { FacultyDirectory } from "./FacultyDirectory.js";
import { DocumentViewer } from "./DocumentViewer.js";
import { ContentDetail } from "./ContentDetail.js";
import { useCollege } from "./CollegeProvider.js";
import { isGalleryModule, MediaGallery } from "./MediaGallery.js";
import { isUnpublishedPage } from "../index.js";
/** Single-record modules → their listing, for "Back to all …" and breadcrumbs. */
const parents = {
    announcement: { module: "notices", label: "Notices" },
    event: { module: "events", label: "Events" },
    application: { module: "applications", label: "Applications" },
    examination: { module: "examinations", label: "Examinations" },
    activity: { module: "activities", label: "Activities" },
    department: { module: "departments", label: "Departments" },
    course: { module: "courses", label: "Programmes" },
    staff: { module: "faculty", label: "Faculty & staff" },
};
const sectionTitles = {
    faculty: "Faculty & staff", staff: "Faculty & staff", admissions: "Admissions", admission: "Admissions",
    scholarships: "Scholarships", documents: "Admission documents", departments: "Academic departments",
    department: "Department", notices: "Notices", announcement: "Notice", events: "Events", event: "Event",
    applications: "Open admission applications", application: "Admission application", library: "Library",
    "library-books": "Library catalogue", fees: "Fee structures", courses: "Academic programmes", course: "Academic programme",
    administration: "Administration", accreditation: "Accreditation", governance: "Governance",
    iqac: "IQAC", naac: "NAAC", aqar: "AQAR", nirf: "NIRF", rnd: "Research and development",
    "research-papers": "Research papers", "student-corner": "Student Corner", dynamic: "Resources",
    alumni: "Alumni", committee: "Committees", "academic-tabs": "Academics", "academic-tab": "Academic resources",
};
const cardGrids = new Set(["departments", "applications", "documents", "fees", "mous", "mou-batches"]);
/** Long notice titles stay readable in the hero heading; the breadcrumb only needs a hint. */
const crumb = (title) => (title.length > 60 ? `${title.slice(0, 57).trimEnd()}…` : title);
/** These records are dated by when they take place, not by when they were published. */
const datedModules = new Set(["event", "activity"]);
/** Notices are announcements: "New" for a week, and list rows read their attachments. */
const NOTICE_FRESH_DAYS = 7;
/**
 * Detail view for every link @college/core produces (`/explore?module=…&id=…`) —
 * the static-host replacement for HPTRYK's per-module routes
 * (/notices/:notice, /department/:name/:id, /committee/:name, …).
 */
export function ExploreView() {
    const search = useCollegeNavigation().searchParams;
    const moduleName = search.get("module") ?? "";
    if (isGalleryModule(moduleName)) {
        return _jsx(MediaGallery, { module: moduleName, id: search.get("id") ?? undefined, bid: search.get("bid") ?? undefined }, search.toString());
    }
    return _jsx(RecordView, {});
}
function RecordView() {
    const { searchParams: search, pathname } = useCollegeNavigation();
    const { explorePath } = useCollegeUI();
    // Real links (not router.push) so paging works with any router and stays crawlable.
    const pageHref = (page) => {
        const next = new URLSearchParams(search);
        if (page > 1)
            next.set("page", String(page));
        else
            next.delete("page");
        return `${pathname}?${next}`;
    };
    const { tenant } = useCollege();
    const params = {};
    search.forEach((value, key) => {
        if (key !== "module")
            params[key] = value;
    });
    const moduleName = search.get("module") ?? "";
    const academic = moduleName === "academic-tabs" || moduleName === "academic-tab";
    // Alumni: the registration form, or its privacy policy. No other public alumni records exist.
    const alumni = moduleName === "alumni";
    const policy = alumni && params.view === "policy";
    const directory = (moduleName === "faculty" || moduleName === "staff") && !params.id;
    const viewer = moduleName === "viewer";
    const query = useWebsitePage(moduleName, params, { skip: !moduleName || alumni || directory || viewer });
    const parent = params.id ? parents[moduleName] : undefined;
    const empty = !moduleName || isUnpublishedPage(query.error, moduleName)
        || query.status === "success" && !query.data?.items.length;
    const pageTitle = viewer ? "Document viewer" : policy ? "Alumni privacy policy" : alumni ? "Alumni registration" : directory ? "Faculty & staff"
        : query.data?.title ?? sectionTitles[moduleName] ?? (moduleName ? "College information" : "Explore the college");
    let body;
    if (viewer)
        body = _jsx(DocumentViewer, { file: String(params.file ?? "") });
    else if (alumni)
        body = !tenant ? _jsx(LiveLoading, {})
            : !tenant.alumniId ? _jsx(LiveEmpty, { children: "The alumni portal is not set up for this college yet." })
                : policy ? _jsxs(_Fragment, { children: [_jsx(AlumniPrivacyPolicy, {}), _jsx("div", { className: "mt-8", children: _jsx(Button, { href: `${explorePath}?module=alumni`, variant: "secondary", children: "Back to alumni registration" }) })] })
                    : _jsx(AlumniRegister, { policyHref: `${explorePath}?module=alumni&view=policy` });
    else if (directory)
        body = _jsx(FacultyDirectory, { initialCategory: String(params.category ?? "teaching") }, String(params.category ?? ""));
    else if (empty)
        body = _jsx(LiveEmpty, { actions: true, children: academic ? "The college has not published resources for this section." : moduleName === "documents" ? "The college has not published a readable list of required admission documents yet." : undefined });
    else if (query.status === "error")
        body = _jsx(LiveError, { error: query.error, onRetry: query.refetch });
    else if (query.status !== "success" || !query.data)
        body = _jsx(LiveLoading, {});
    else if (!academic && (params.id || params.programme) && query.data.items.length === 1 && !query.data.items[0].children?.length) {
        // One record (a notice, event, …): show its document itself, not a list card.
        body = (_jsx(ContentDetail, { item: query.data.items[0], backHref: parent ? `${explorePath}?module=${parent.module}` : "/", backLabel: parent ? `Back to all ${parent.label.toLowerCase()}` : "Back to home", freshDays: moduleName === "announcement" ? NOTICE_FRESH_DAYS : undefined, dateLabel: datedModules.has(moduleName) ? "Date" : undefined }));
    }
    else {
        const notices = moduleName === "notices";
        body = (_jsx(ContentList, { items: query.data.items, layout: cardGrids.has(moduleName) && !params.id && !params.cid ? "grid" : "list", preview: notices || moduleName === "events", loadDetails: notices, freshDays: notices ? NOTICE_FRESH_DAYS : undefined }));
    }
    const detail = viewer || !academic && Boolean(params.id || params.programme) && query.status === "success" && query.data?.items.length === 1 && !query.data.items[0].children?.length;
    const breadcrumbs = query.data?.breadcrumbs ?? (parent ? [{ label: parent.label, href: `${explorePath}?module=${parent.module}` }] : []);
    return (_jsxs(_Fragment, { children: [_jsx(PageHero, { title: pageTitle, breadcrumbs: [
                    ...breadcrumbs,
                    { label: crumb(pageTitle) },
                ] }), _jsxs(Section, { tone: "white", reveal: false, children: [body, query.status === "success" && (query.data?.hasMore || Number(params.page ?? 1) > 1) && _jsxs("nav", { "aria-label": "Results pages", className: "mt-6 flex flex-wrap gap-3", children: [Number(params.page ?? 1) > 1 && _jsx(Button, { variant: "secondary", href: pageHref(Number(params.page ?? 1) - 1), children: "Previous page" }), query.data?.hasMore && _jsx(Button, { href: pageHref(Number(params.page ?? 1) + 1), children: "Next page" })] }), !detail && !empty && (_jsx("div", { className: "mt-8", children: _jsx(Button, { href: "/", variant: "ghost", children: "\u2190 Back to home" }) }))] }), moduleName === "library" && params.view !== "opac" && _jsx(LibrarySearch, {})] }));
}
//# sourceMappingURL=ExploreView.js.map