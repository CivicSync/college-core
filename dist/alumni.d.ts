import type { AlumniInvite, AlumniRegisterBody, AlumniRegistrationForm } from './models.js';
/** Keeps only well-formed departments and fills safe year limits. */
export declare function normalizeAlumniRegistrationForm(raw: unknown): AlumniRegistrationForm;
/** Fields the register form can draw, in display order. Which appear, and which are required, comes from the API. */
export declare const ALUMNI_FIELDS: readonly ["name", "email", "phone", "graduation_year", "department", "course_name", "current_company", "designation", "current_city", "linkedin_url"];
export type AlumniField = (typeof ALUMNI_FIELDS)[number];
export type AlumniErrorKey = AlumniField | 'consent';
export declare const alumniFieldLabel: (field: AlumniField) => string;
export declare const alumniFieldMaxLength: (field: AlumniField) => number | undefined;
export declare function alumniFieldState(form: AlumniRegistrationForm, field: AlumniField): 'required' | 'optional' | 'hidden';
export declare function alumniConsentRequired(form: AlumniRegistrationForm): boolean;
export type AlumniValues = Partial<Record<AlumniField, string>> & {
    consent?: boolean;
};
export interface AlumniValidation {
    errors: Partial<Record<AlumniErrorKey, string>>;
    /** Present only when there are no errors. */
    body?: AlumniRegisterBody;
}
export declare function validateAlumniRegistration(values: AlumniValues, form: AlumniRegistrationForm): AlumniValidation;
export declare const ALUMNI_RATE_LIMIT_MESSAGE = "Too many tries, wait a few seconds.";
/** True when the backend itself refused the request (closed registration, invalid invite, no policy). */
export declare function isAlumniRejection(error: unknown): boolean;
/** Text to show for a failed alumni request: the backend's message as it is, or the rate-limit line. */
export declare function alumniErrorMessage(error: unknown): string;
/** The policy version now required, when a registration was rejected because the policy changed while the form was open. */
export declare function requiredAlumniPolicyVersion(error: unknown): number | null;
export type AlumniInviteView = 'inactive' | 'activated' | 'expired' | 'welcome';
/** The one state an invite page shows, in the backend's order. An invalid link is an API error, handled before this. */
export declare function alumniInviteView(invite: AlumniInvite): AlumniInviteView;
/** The invite token of an address: `?token=<token>`, or the path segment after `basePath` (`/alumni/invite/<token>/`). */
export declare function alumniInviteToken(pathname: string, search: string, basePath?: string): string;
/** Fills `{token}` in an app link template (deep link or store link). */
export declare function alumniInviteAppLink(template: string, token: string): string;
/** The app's home for an invite link template: same host, no token (`https://app.example/i/{token}` → `https://app.example/`). */
export declare function alumniAppHomeLink(template: string): string;
//# sourceMappingURL=alumni.d.ts.map