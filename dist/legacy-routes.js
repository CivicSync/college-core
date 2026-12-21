/** Static bridge entry points for previous college websites. */
export const legacyPaths = [
    "institute", "society", "administration", "accrediation", "faculties", "department",
    "academic-course", "academic/course", "admission", "alumini", "library", "research-and-development",
    "examination", "notices", "events", "gallery", "video-gallery", "contact-us",
    "committee", "governing", "iqac", "naac", "aqar", "nirf", "institutional-distinctiveness",
    "special-status", "stcorner", "dynamic", "naac/view-pdf", "flipbook/from-url",
];
/** Translate old bookmarks without losing their tenant-specific IDs or nested selection. */
export function resolveLegacyRoute(pathname, search = "", options = {}) {
    const explorePath = options.explorePath ?? "/explore";
    const contactPath = options.contactPath ?? "/contact";
    const academicsPath = options.academicsPath ?? "/academics";
    const segments = pathname.split("/").filter(Boolean);
    const path = segments[0];
    const old = new URLSearchParams(search);
    const modules = {
        institute: "about", society: "society", administration: "administration",
        accrediation: "accreditation", faculties: "staff", department: "departments", "academic-course": "courses",
        admission: "admissions", alumini: "alumni", library: "library", "research-and-development": "rnd",
        examination: "examinations", notices: "notices", events: "events", gallery: "gallery",
        "video-gallery": "videos", committee: "committee", governing: "governance", iqac: "iqac",
        naac: "naac", aqar: "aqar", nirf: "nirf", "institutional-distinctiveness": "institutional",
        "special-status": "special", stcorner: "student-corner", dynamic: "dynamic",
    };
    if (path === "contact-us")
        return contactPath + (old.toString() ? `?${old}` : "");
    const pdf = path === "pdf-viewer" || (path === "naac" && segments[1] === "view-pdf") ||
        (path === "flipbook" && segments[1] === "from-url");
    if (pdf) {
        const file = old.get("pdfKey") || old.get("file") || segments.slice(1).join("/");
        return `${explorePath}?${new URLSearchParams({ module: "viewer", file })}`;
    }
    let moduleName = path && Object.hasOwn(modules, path) ? modules[path] : undefined;
    const params = new URLSearchParams(old);
    const put = (key, value) => { if (value)
        params.set(key, value); };
    const decodeSegment = (value) => {
        if (!value)
            return undefined;
        try {
            return decodeURIComponent(value);
        }
        catch {
            return undefined;
        }
    };
    const academic = path === "academic" && segments[1] === "course";
    const departmentCustom = path === "department" && segments[1] === "custom";
    if (academic && segments.length === 2) {
        return academicsPath + (params.toString() ? `?${params}` : "");
    }
    if (academic && segments[2] === "type") {
        const course = decodeSegment(segments[3]);
        const programme = decodeSegment(segments[4]);
        if (!course || segments.length > 5 || (segments.length === 5 && !programme))
            return null;
        moduleName = "course";
        params.set("id", course);
        params.delete("programme");
        put("programme", programme);
    }
    else if (academic || departmentCustom) {
        const [section, ...rest] = segments.slice(academic ? 2 : 1);
        const nested = section === "custom" && rest[0] === "nested";
        const id = decodeSegment(rest[nested ? 1 : 0]);
        const parent = nested ? decodeSegment(rest[3]) : undefined;
        if (!id || (section !== "custom" && !(academic && section === "syllabus")))
            return null;
        if (nested ? rest.length !== 4 || rest[2] !== "level" || !parent : rest.length !== 1)
            return null;
        moduleName = academic ? "academic-tab" : "module";
        params.set("id", id);
        if (departmentCustom || parent)
            params.set("parent_key", parent ?? "");
        else
            params.delete("parent_key");
        if (departmentCustom) {
            params.set("is_flow", "INSTITUTE");
            params.set("module_type", "DEPARTMENT");
        }
    }
    else if (path === "oneacademic" && segments[1] === "course") {
        const programme = decodeSegment(segments[2]);
        if (!programme || segments.length !== 3)
            return null;
        moduleName = "course";
        params.delete("id");
        params.set("programme", programme);
    }
    else if (path === "department" && segments[1] === "type") {
        const type = decodeSegment(segments[2]);
        if (!type || segments.length !== 3)
            return null;
        params.delete("id");
        params.set("type", type);
    }
    else if (path === "onedepartment" || (path === "department" && segments.length > 1)) {
        const chowpatty = path === "onedepartment";
        const departmentId = chowpatty ? decodeSegment(segments[1]) : segments[2] || segments[1];
        const tab = chowpatty ? decodeSegment(segments[3]) : old.get("tab");
        if (!departmentId || (chowpatty && segments.length !== 2 && (segments.length !== 4 || segments[2] !== "tab" || !tab)))
            return null;
        moduleName = "department";
        params.set("id", departmentId);
        if (chowpatty)
            put("tab", tab);
        if (tab === "faculties" || tab === "faculty")
            moduleName = "faculty";
        if (tab === "mou-collaboration" || tab === "mou-collabration")
            moduleName = "mou-batches";
        if (tab === "activity" || tab === "activities" || tab === "projects") {
            moduleName = tab === "projects" ? "projects" : "activities";
            params.delete("id");
            params.set("sid", departmentId);
            params.set("flow", "DEPARTMENT");
        }
    }
    if (!moduleName)
        return null;
    if (path === "academic-course" && segments[1]) {
        moduleName = "course";
        put("id", segments[1]);
    }
    if (path === "notices" && old.get("nid")) {
        moduleName = "announcement";
        put("id", old.get("nid"));
    }
    if (path === "events" && old.get("eid")) {
        moduleName = "event";
        put("id", old.get("eid"));
    }
    if (path === "faculties")
        put("category", old.get("active") || "teaching");
    if (path === "committee") {
        put("id", old.get("active"));
        put("view", old.get("n"));
    }
    if (path === "governing")
        put("categoryId", old.get("active"));
    if (["iqac", "naac", "aqar", "nirf", "institutional-distinctiveness", "special-status"].includes(path ?? "")) {
        put("id", old.get("iqdid"));
        put("node", old.get("d") || old.get("n") || old.get("active"));
    }
    if (path === "stcorner")
        put("id", old.get("active"));
    if (path === "dynamic") {
        put("id", old.get("parent"));
        put("parent_key", old.get("active"));
    }
    if (["gallery", "video-gallery"].includes(path ?? "")) {
        put("bid", old.get("active"));
        put("categoryId", old.get("category"));
    }
    if (path === "alumini")
        put("view", old.get("active"));
    if (path === "research-and-development") {
        const tab = old.get("tab");
        if (tab === "research-paper")
            put("view", "papers");
        if (tab === "meetings")
            put("view", "meetings");
        if (tab === "mou")
            moduleName = "mous";
        if (tab === "activities" || tab === "projects") {
            moduleName = "research-departments";
            put("view", tab);
        }
    }
    if (path === "admission") {
        const tab = old.get("tab");
        if (tab === "new-admission")
            moduleName = "applications";
        if (tab === "admission-enquiry" || tab === "contact-us")
            return `${contactPath}#enquiry`;
        if (tab === "document-checklist")
            moduleName = "documents";
    }
    params.set("module", moduleName);
    return `${explorePath}?${params}`;
}
//# sourceMappingURL=legacy-routes.js.map