"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { CollegeApiError, DEFAULT_ASSET_BASE_URL, alumniAppHomeLink, alumniErrorMessage, alumniInviteAppLink, alumniInviteToken, alumniInviteView, assetUrl, isAlumniRejection, } from "../index.js";
import { Button } from "./Button.js";
import { cn } from "./cn.js";
import { useCollege } from "./CollegeProvider.js";
const never = () => () => { };
const card = "ui mx-auto w-full min-w-0 max-w-lg rounded-2xl border border-border bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-16px_rgb(0_0_0/0.18)]";
const panel = `${card} grid grid-cols-1 justify-items-center gap-4 px-5 py-8 text-center sm:px-7`;
const lead = "font-display text-xl font-semibold leading-snug text-primary-ink md:text-2xl";
const copy = "leading-relaxed text-slate";
const INVALID = "This invite link is not valid.";
const MESSAGES = {
    inactive: "The alumni portal is not active right now. Contact the institute.",
    activated: "Your alumni profile is already active.",
    expired: "This invite link has expired. Ask the institute to send a new one.",
};
/** One read per token; it does not wait for the college, because an invite names its own institute. */
function useInvite(token) {
    const { client } = useCollege();
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState({ request: "" });
    const request = token ? `${token}#${attempt}` : null;
    useEffect(() => {
        if (!request || !token)
            return;
        let cancelled = false;
        client.alumni.invite(token).then(({ invite }) => !cancelled && setResult({ request, data: invite }), (error) => !cancelled && setResult({ request, error }));
        return () => { cancelled = true; };
    }, [client, token, request]);
    const reload = useCallback(() => setAttempt((value) => value + 1), []);
    const settled = request !== null && result.request === request;
    return { status: !request ? "idle" : !settled ? "loading" : result.data ? "success" : "error", data: settled ? result.data : undefined, error: settled ? result.error : undefined, reload };
}
/**
 * Preview of an alumni invite link (alumni.invite). It only shows who the invite is for; activation needs
 * a sign-in and happens in the Qviple app, which the button opens with the token. One state is shown at a
 * time. The token is read from the address and is never stored or put in any other link.
 */
export function AlumniInvite({ appLinkTemplate, basePath = "/alumni/invite" }) {
    const { client } = useCollege();
    // The token is part of the address, which only the browser knows (static export).
    const token = useSyncExternalStore(never, () => alumniInviteToken(window.location.pathname, window.location.search, basePath), () => null);
    const invite = useInvite(token);
    if (token === null || invite.status === "loading")
        return _jsx("div", { className: panel, role: "status", children: _jsx("p", { className: copy, children: "Checking your invite\u2026" }) });
    if (!token)
        return _jsx("div", { className: panel, role: "status", children: _jsx("p", { className: lead, children: INVALID }) });
    if (invite.status === "error" || !invite.data) {
        const error = invite.error;
        const limited = error instanceof CollegeApiError && error.details.status === 429;
        if (limited)
            return _jsx("div", { className: panel, role: "status", children: _jsx("p", { className: lead, children: "Too many tries. Wait a few seconds and reload." }) });
        if (isAlumniRejection(error))
            return _jsx("div", { className: panel, role: "status", children: _jsx("p", { className: lead, children: alumniErrorMessage(error) || INVALID }) });
        return (_jsxs("div", { className: panel, role: "status", children: [_jsx("p", { className: lead, children: "We could not check this invite. Try again." }), _jsx("p", { children: _jsx(Button, { type: "button", variant: "secondary", onClick: invite.reload, children: "Retry" }) })] }));
    }
    const data = invite.data;
    const view = alumniInviteView(data);
    if (view !== "welcome") {
        return (_jsxs("div", { className: panel, role: "status", children: [_jsx("p", { className: lead, children: MESSAGES[view] }), view === "activated" && _jsx("p", { children: _jsx(Button, { href: alumniAppHomeLink(appLinkTemplate), className: "w-full sm:w-auto", children: "Open Qviple app" }) })] }));
    }
    const photo = assetUrl(data.institute_photo, client.assetBaseUrl ?? DEFAULT_ASSET_BASE_URL);
    const name = data.institute_name?.trim() || "Your institute";
    const maskedName = data.masked_name?.trim();
    const department = data.department?.trim();
    const facts = [
        ["Graduation year", data.graduation_year ? String(data.graduation_year) : ""],
        ["Department", department ?? ""],
    ].filter(([, value]) => value);
    return (_jsxs("div", { className: card, children: [_jsxs("div", { className: "flex min-w-0 items-center gap-4 rounded-t-2xl border-b border-border-tint bg-surface-tint px-5 py-5 sm:px-7", children: [photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    _jsx("img", { src: photo, alt: "", width: 56, height: 56, className: "h-14 w-14 shrink-0 rounded-full bg-muted-light object-cover ring-2 ring-surface shadow-sm" })) : (_jsx("span", { "aria-hidden": "true", className: "flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary font-display text-xl font-semibold text-on-primary ring-2 ring-surface shadow-sm", children: name.charAt(0).toUpperCase() })), _jsxs("div", { className: "min-w-0", children: [_jsx("p", { className: "text-[11px] font-semibold uppercase tracking-[0.14em] text-primary", children: "Alumni invite" }), _jsx("p", { className: "font-display text-lg font-semibold leading-snug text-primary-ink [overflow-wrap:anywhere]", children: name })] })] }), _jsxs("div", { className: "grid gap-5 px-5 py-6 sm:px-7", children: [maskedName ? (_jsxs("p", { className: "grid gap-1", children: [_jsx("span", { className: "text-sm text-slate-muted", children: "Invite for " }), _jsx("span", { className: "font-display text-2xl font-semibold tracking-wide text-primary-ink [overflow-wrap:anywhere]", children: maskedName })] })) : null, facts.length > 0 && (_jsx("dl", { className: cn("grid gap-3", facts.length > 1 && "sm:grid-cols-2"), children: facts.map(([label, value]) => (_jsxs("div", { className: "min-w-0 rounded-lg border border-border bg-off-white px-4 py-3", children: [_jsxs("dt", { className: "text-xs text-slate-muted", children: [label, _jsx("span", { className: "sr-only", children: ": " })] }), _jsx("dd", { className: "tabular mt-0.5 font-semibold text-slate [overflow-wrap:anywhere]", children: value })] }, label))) })), _jsxs("div", { className: "grid gap-3 border-t border-border pt-5", children: [_jsx("p", { className: "text-sm leading-relaxed text-slate", children: data.has_user ? "Sign in to the Qviple app to activate your alumni profile." : "Create your Qviple account with OTP to activate your alumni profile." }), _jsxs(Button, { href: alumniInviteAppLink(appLinkTemplate, token), className: "w-full", children: ["Continue in Qviple app ", _jsx("span", { "aria-hidden": "true", children: "\u2192" })] }), _jsx("p", { className: "text-center text-xs text-slate-muted", children: "Nothing is activated on this page." })] })] })] }));
}
//# sourceMappingURL=AlumniInvite.js.map