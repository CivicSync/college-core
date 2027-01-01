/**
 * Public alumni registration (alumni.registrationForm → alumni.submitRegistration); no login.
 * Renders nothing when the college has no alumni module. States: loading, closed, form,
 * submitting, success, error. Required and optional marks come from the API. Activation
 * happens later in the Qviple app, never here.
 */
export declare function AlumniRegister({ id, policyHref }: {
    id?: string;
    policyHref?: string;
}): import("react").JSX.Element | null;
//# sourceMappingURL=AlumniRegister.d.ts.map