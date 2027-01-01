"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { ALUMNI_FIELDS, alumniConsentRequired, alumniErrorMessage, alumniFieldLabel, alumniFieldMaxLength, alumniFieldState, isAlumniRejection, normalizeAlumniRegistrationForm, requiredAlumniPolicyVersion, validateAlumniRegistration, } from "../index.js";
import { Button } from "./Button.js";
import { cn } from "./cn.js";
import { useCollege } from "./CollegeProvider.js";
import { useCollegeQuery } from "./hooks.js";
import { Link } from "./adapters.js";
const textLink = "font-semibold text-primary-dark underline decoration-primary/30 underline-offset-4 hover:text-primary hover:decoration-primary";
const eyebrow = "flex items-center gap-2.5 text-sm font-semibold text-primary";
/**
 * Public alumni registration (alumni.registrationForm → alumni.submitRegistration); no login.
 * Renders nothing when the college has no alumni module. States: loading, closed, form,
 * submitting, success, error. Required and optional marks come from the API. Activation
 * happens later in the Qviple app, never here.
 */
export function AlumniRegister({ id = "alumni-register", policyHref = "/alumni/privacy-policy/" }) {
    const { tenant, status } = useCollege();
    const alumniId = tenant?.alumniId;
    const form = useCollegeQuery(`alumni-registration-form:${alumniId ?? ""}`, async (client) => normalizeAlumniRegistrationForm((await client.alumni.registrationForm(alumniId)).form), { skip: !alumniId });
    // No alumni module (or the college could not be resolved): the section is hidden.
    if (status !== "loading" && !alumniId)
        return null;
    if (form.data)
        return _jsx(RegisterForm, { id: id, policyHref: policyHref, form: form.data, alumniId: alumniId, reloadForm: form.refetch });
    if (form.status !== "error") {
        return (_jsx("div", { className: panel, id: id, role: "status", children: _jsx("p", { className: eyebrow, children: "Loading the registration form" }) }));
    }
    const closed = isAlumniRejection(form.error);
    return (_jsxs("div", { className: panel, id: id, role: "status", children: [_jsx("p", { className: eyebrow, children: closed ? "Registration is closed" : "Registration form unavailable" }), _jsx("p", { className: "max-w-2xl leading-relaxed text-slate", children: alumniErrorMessage(form.error) }), !closed && (_jsx("p", { children: _jsx(Button, { type: "button", variant: "secondary", onClick: form.refetch, children: "Try again" }) }))] }));
}
const card = "ui mx-auto w-full min-w-0 max-w-3xl rounded-2xl border border-border bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-16px_rgb(0_0_0/0.18)]";
const panel = `${card} grid grid-cols-1 gap-3 p-5 sm:p-6`;
const fieldClass = "input-glow h-10 w-full min-w-0 rounded-lg border border-input-border bg-off-white px-3 text-base text-slate sm:text-sm placeholder:text-slate-muted hover:border-primary/50 focus:bg-surface aria-[invalid=true]:border-error aria-[invalid=true]:bg-error-bg";
const labelClass = "flex items-baseline justify-between gap-3 text-[13px] font-semibold text-slate";
/** Fields in the order of `ALUMNI_FIELDS`, grouped under short headings. */
const GROUPS = [
    { title: "About you", fields: ["name", "email", "phone"] },
    { title: "Your studies", fields: ["graduation_year", "department", "course_name"] },
    { title: "Where you are now", fields: ["current_company", "designation", "current_city", "linkedin_url"] },
];
const alertClass = "rounded-lg border border-error-border bg-error-bg px-4 py-3 text-sm leading-relaxed text-error-fg";
const INPUT = {
    name: { type: "text", autoComplete: "name" },
    email: { type: "email", autoComplete: "email", inputMode: "email" },
    phone: { type: "tel", autoComplete: "tel", inputMode: "tel" },
    graduation_year: { type: "text", inputMode: "numeric" },
    course_name: { type: "text" },
    current_company: { type: "text", autoComplete: "organization" },
    designation: { type: "text", autoComplete: "organization-title" },
    current_city: { type: "text", autoComplete: "address-level2" },
    linkedin_url: { type: "url", inputMode: "url", placeholder: "https://linkedin.com/in/…" },
};
function RegisterForm({ id, policyHref, form, alumniId, reloadForm }) {
    const { client } = useCollege();
    const [errors, setErrors] = useState({});
    const [consent, setConsent] = useState(false);
    // Ticking applies to one policy version; a newer policy must be accepted again.
    const [consentVersion, setConsentVersion] = useState(form.policy?.version);
    const [send, setSend] = useState({ status: "idle" });
    const inFlight = useRef(false);
    const successRef = useRef(null);
    const fid = (name) => `${id}-${name}`;
    const accepted = consent && consentVersion === form.policy?.version;
    const needsConsent = alumniConsentRequired(form);
    useEffect(() => {
        if (send.status === "success")
            successRef.current?.focus();
    }, [send.status]);
    if (send.status === "success") {
        return (_jsxs("div", { className: "ui mx-auto grid w-full min-w-0 max-w-3xl grid-cols-1 gap-3 rounded-2xl border border-success-border bg-success-bg p-5 sm:p-7", id: id, ref: successRef, tabIndex: -1, role: "status", children: [_jsxs("p", { className: "flex items-center gap-2 text-sm font-semibold text-success-fg", children: [_jsx("span", { "aria-hidden": "true", children: "\u2713" }), "Registration received"] }), _jsx("h3", { className: "font-display text-xl font-semibold leading-snug text-primary-ink md:text-2xl", children: "Thank you for registering." }), _jsx("p", { className: "max-w-2xl leading-relaxed text-slate", children: "The institute will verify your details and email you an invite link." })] }));
    }
    async function onSubmit(event) {
        event.preventDefault();
        if (inFlight.current)
            return;
        const data = new FormData(event.currentTarget);
        const values = { consent: accepted };
        for (const field of ALUMNI_FIELDS)
            values[field] = String(data.get(field) ?? "");
        const checked = validateAlumniRegistration(values, form);
        setErrors(checked.errors);
        if (!checked.body) {
            const first = [...ALUMNI_FIELDS, "consent"].find((key) => checked.errors[key]);
            if (first)
                document.getElementById(fid(first))?.focus();
            return;
        }
        inFlight.current = true;
        setSend({ status: "sending" });
        try {
            await client.alumni.submitRegistration(alumniId, checked.body);
            setSend({ status: "success" });
        }
        catch (error) {
            // The policy changed while the form was open: load the new one and ask again.
            const policyChanged = requiredAlumniPolicyVersion(error) !== null;
            if (policyChanged) {
                setConsent(false);
                reloadForm();
            }
            setSend({ status: "error", message: alumniErrorMessage(error), policyChanged });
        }
        finally {
            inFlight.current = false;
        }
    }
    const sending = send.status === "sending";
    const describedBy = (key, extra) => [extra, errors[key] ? fid(`${key}-err`) : undefined].filter(Boolean).join(" ") || undefined;
    const errorFor = (key) => errors[key] ? (_jsx("p", { className: "text-sm font-medium text-error-fg", id: fid(`${key}-err`), children: errors[key] })) : null;
    const mark = (field) => alumniFieldState(form, field) === "required"
        ? _jsx("span", { className: "text-error-fg", "aria-hidden": "true", children: "*" })
        : _jsx("span", { className: "text-xs font-normal text-slate-muted", children: "(optional)" });
    const shown = (field) => alumniFieldState(form, field) !== "hidden" && (field !== "department" || form.departments.length > 0);
    const groups = GROUPS.map((group) => ({ ...group, fields: group.fields.filter(shown) })).filter((group) => group.fields.length);
    return (_jsxs("form", { className: card, id: id, onSubmit: onSubmit, noValidate: true, "aria-busy": sending, children: [_jsxs("div", { className: "grid gap-1 rounded-t-2xl border-b border-border-tint bg-surface-tint px-5 py-4 sm:px-6", children: [_jsx("p", { className: "font-display text-lg font-semibold text-primary-ink", children: "Register online" }), _jsx("p", { className: "max-w-2xl text-sm leading-relaxed text-slate-muted", children: "Send your details to the college. The institute verifies each registration and emails an invite link to the alumni portal." }), _jsxs("p", { className: "text-xs text-slate-muted", children: ["Fields marked ", _jsx("span", { className: "text-error-fg", "aria-hidden": "true", children: "*" }), _jsx("span", { className: "sr-only", children: "with a star" }), " are required."] })] }), _jsxs("div", { className: "grid gap-4 px-5 py-4 sm:px-6", children: [groups.map((group) => (_jsxs("fieldset", { className: "grid min-w-0", children: [_jsxs("legend", { className: "mb-3 flex w-full items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary", children: [group.title, _jsx("span", { "aria-hidden": "true", className: "h-px flex-1 bg-border" })] }), _jsx("div", { className: "grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3", children: group.fields.map((field, index) => {
                                    const required = alumniFieldState(form, field) === "required";
                                    // The last field fills what is left of its row, so no row ends part empty.
                                    const count = group.fields.length;
                                    const last = index === count - 1;
                                    const wide = last ? cn(count % 2 === 1 && "sm:col-span-2", count % 3 === 1 ? "lg:col-span-3" : count % 3 === 2 ? "lg:col-span-2" : "lg:col-span-1") : undefined;
                                    const common = {
                                        id: fid(field),
                                        name: field,
                                        required,
                                        className: fieldClass,
                                        "aria-invalid": errors[field] ? true : undefined,
                                    };
                                    return (_jsxs("div", { className: cn("grid min-w-0 content-start gap-1", wide), children: [_jsxs("label", { className: labelClass, htmlFor: fid(field), children: [_jsxs("span", { children: [alumniFieldLabel(field), " ", required ? mark(field) : null] }), field === "graduation_year" ? (_jsxs("span", { className: "tabular text-xs font-normal text-slate-muted", id: fid("year-hint"), children: [_jsx("span", { className: "sr-only", children: "Between " }), form.graduation_year.min, _jsx("span", { "aria-hidden": "true", children: "\u2013" }), _jsx("span", { className: "sr-only", children: " and " }), form.graduation_year.max] })) : required ? null : mark(field)] }), field === "department" ? (_jsxs("div", { className: "relative", children: [_jsxs("select", { ...common, className: cn(fieldClass, "cursor-pointer appearance-none pe-9"), defaultValue: "", "aria-describedby": describedBy(field), children: [_jsx("option", { value: "", children: "Select a department\u2026" }), form.departments.map((department) => (_jsx("option", { value: department._id, children: department.dName }, department._id)))] }), _jsx("svg", { "aria-hidden": "true", viewBox: "0 0 20 20", fill: "none", className: "pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-muted", children: _jsx("path", { d: "m5 7.5 5 5 5-5", stroke: "currentColor", strokeWidth: "1.75", strokeLinecap: "round", strokeLinejoin: "round" }) })] })) : field === "graduation_year" ? (_jsx("input", { ...common, ...INPUT[field], maxLength: 4, pattern: "[0-9]{4}", "aria-describedby": describedBy(field, fid("year-hint")) })) : (_jsx("input", { ...common, ...INPUT[field], maxLength: alumniFieldMaxLength(field), "aria-describedby": describedBy(field) })), errorFor(field)] }, field));
                                }) })] }, group.title))), needsConsent && (_jsxs("div", { className: "grid min-w-0 content-start gap-2", children: [_jsxs("label", { className: cn("flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm leading-snug text-slate transition-colors", accepted ? "border-primary/40 bg-surface-tint" : "border-border bg-off-white hover:border-primary/40"), htmlFor: fid("consent"), children: [_jsx("input", { className: "input-glow mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-input-border accent-primary", id: fid("consent"), type: "checkbox", required: true, checked: accepted, onChange: (event) => {
                                            setConsent(event.target.checked);
                                            setConsentVersion(form.policy?.version);
                                        }, "aria-invalid": errors.consent ? true : undefined, "aria-describedby": describedBy("consent") }), _jsxs("span", { children: ["I have read and accept the", " ", _jsxs(Link, { href: policyHref, target: "_blank", rel: "noopener noreferrer", className: textLink, children: [form.policy?.title?.trim() || "alumni privacy policy", _jsx("span", { className: "sr-only", children: " (opens in new tab)" })] }), form.policy ? _jsxs("span", { className: "tabular", children: [" (version ", form.policy.version, ")"] }) : null, ". ", _jsx("span", { className: "text-error-fg", "aria-hidden": "true", children: "*" })] })] }), errorFor("consent")] })), send.status === "error" && (_jsxs("p", { role: "alert", className: alertClass, children: [send.message, send.policyChanged ? " The privacy policy was updated while this form was open. Please read the new version and tick the box again." : ""] })), _jsxs("div", { className: "no-print grid gap-3 border-t border-border pt-4 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5", children: [_jsx(Button, { type: "submit", className: "w-full sm:w-auto sm:min-w-40", disabled: sending || (needsConsent && !accepted), children: sending ? "Sending…" : _jsxs(_Fragment, { children: ["Register ", _jsx("span", { "aria-hidden": "true", children: "\u2192" })] }) }), needsConsent && !accepted && _jsx("p", { className: "min-w-0 flex-1 text-sm text-slate-muted sm:basis-64", children: "Accept the privacy policy to register." })] })] })] }));
}
//# sourceMappingURL=AlumniRegister.js.map