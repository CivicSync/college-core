/**
 * Rules of the public alumni pages (register form, privacy policy, invite preview).
 * No login is involved; everything else in the alumni module belongs to the app.
 * Client-side checks mirror the backend's, whose own message is always final.
 */
import { CollegeApiError, isId } from './errors.js';
import type { AlumniFormPolicy, AlumniInvite, AlumniRegisterBody, AlumniRegistrationForm } from './models.js';
import { errorMessage } from './presentation.js';

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []);

/** Keeps only well-formed departments and fills safe year limits. */
export function normalizeAlumniRegistrationForm(raw: unknown): AlumniRegistrationForm {
  const form = isRecord(raw) ? raw : {};
  const years = isRecord(form.graduation_year) ? form.graduation_year : {};
  const fields = isRecord(form.fields) ? form.fields : {};
  return {
    institute: isRecord(form.institute) ? (form.institute as AlumniRegistrationForm['institute']) : undefined,
    departments: (Array.isArray(form.departments) ? form.departments : []).flatMap((entry) =>
      isRecord(entry) && isId(entry._id) && typeof entry.dName === 'string' ? [{ _id: entry._id, dName: entry.dName }] : []),
    graduation_year: { min: Number(years.min) || 1900, max: Number(years.max) || new Date().getFullYear() + 10 },
    fields: { required: strings(fields.required), optional: strings(fields.optional) },
    policy: isRecord(form.policy) && typeof form.policy.version === 'number' ? (form.policy as unknown as AlumniFormPolicy) : undefined,
  };
}

/** Fields the register form can draw, in display order. Which appear, and which are required, comes from the API. */
export const ALUMNI_FIELDS = [
  'name', 'email', 'phone', 'graduation_year', 'department', 'course_name',
  'current_company', 'designation', 'current_city', 'linkedin_url',
] as const;
export type AlumniField = (typeof ALUMNI_FIELDS)[number];
export type AlumniErrorKey = AlumniField | 'consent';

const CONSENT_KEY = 'consent.policy_version';
const MAX_LENGTH: Partial<Record<AlumniField, number>> = { name: 200, course_name: 200, current_company: 200, designation: 200, current_city: 100 };
const LABELS: Record<AlumniField, string> = {
  name: 'Name', email: 'Email', phone: 'Phone', graduation_year: 'Graduation year', department: 'Department',
  course_name: 'Course', current_company: 'Current company', designation: 'Designation',
  current_city: 'Current city', linkedin_url: 'LinkedIn URL',
};
export const alumniFieldLabel = (field: AlumniField): string => LABELS[field];
export const alumniFieldMaxLength = (field: AlumniField): number | undefined => MAX_LENGTH[field];

export function alumniFieldState(form: AlumniRegistrationForm, field: AlumniField): 'required' | 'optional' | 'hidden' {
  if (form.fields.required.includes(field)) return 'required';
  return form.fields.optional.includes(field) ? 'optional' : 'hidden';
}
export function alumniConsentRequired(form: AlumniRegistrationForm): boolean {
  return form.fields.required.includes(CONSENT_KEY) || Boolean(form.policy);
}

export type AlumniValues = Partial<Record<AlumniField, string>> & { consent?: boolean };
export interface AlumniValidation {
  errors: Partial<Record<AlumniErrorKey, string>>;
  /** Present only when there are no errors. */
  body?: AlumniRegisterBody;
}

export function validateAlumniRegistration(values: AlumniValues, form: AlumniRegistrationForm): AlumniValidation {
  const errors: AlumniValidation['errors'] = {};
  const text: Partial<Record<AlumniField, string>> = {};
  for (const field of ALUMNI_FIELDS) {
    const state = alumniFieldState(form, field);
    if (state === 'hidden') continue;
    const value = (values[field] ?? '').trim();
    if (!value) {
      if (state === 'required') errors[field] = `${LABELS[field]} is required.`;
      continue;
    }
    const max = MAX_LENGTH[field];
    if (max && value.length > max) { errors[field] = `${LABELS[field]} can be at most ${max} characters.`; continue; }
    text[field] = value;
  }

  if (text.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.email)) errors.email = 'Email is not valid.';
  let year: number | undefined;
  if (text.graduation_year) {
    const { min, max } = form.graduation_year;
    if (!/^\d{4}$/.test(text.graduation_year)) errors.graduation_year = 'Graduation year must be a 4-digit year.';
    else if (Number(text.graduation_year) < min || Number(text.graduation_year) > max) errors.graduation_year = `Graduation year must be between ${min} and ${max}.`;
    else year = Number(text.graduation_year);
  }
  if (text.department && !form.departments.some((department) => department._id === text.department)) errors.department = 'Pick a department from the list.';
  if (text.linkedin_url && !/^https?:\/\/\S+$/i.test(text.linkedin_url)) errors.linkedin_url = 'LinkedIn URL must start with http:// or https://';

  const version = form.policy?.version;
  if (alumniConsentRequired(form) && (!values.consent || version === undefined)) {
    errors.consent = version === undefined
      ? 'The privacy policy could not be loaded. Reload the page and try again.'
      : `Please accept the privacy policy (version ${version}) to register.`;
  }

  if (Object.keys(errors).length || !text.name || !text.email || year === undefined || version === undefined) {
    // The register route needs these even if the API did not mark them required.
    if (!errors.name && !text.name) errors.name = 'Name is required.';
    if (!errors.email && !text.email) errors.email = 'Email is required so the institute can send your invite.';
    if (!errors.graduation_year && year === undefined) errors.graduation_year = 'Graduation year must be a 4-digit year.';
    if (!errors.consent && version === undefined) errors.consent = 'The privacy policy could not be loaded. Reload the page and try again.';
    return { errors };
  }

  const body: AlumniRegisterBody = { name: text.name, email: text.email, graduation_year: year, consent: { policy_version: version } };
  for (const field of ['phone', 'department', 'course_name', 'current_company', 'designation', 'current_city', 'linkedin_url'] as const) {
    const value = text[field];
    if (value) body[field] = value;
  }
  return { errors, body };
}

export const ALUMNI_RATE_LIMIT_MESSAGE = 'Too many tries, wait a few seconds.';

/** True when the backend itself refused the request (closed registration, invalid invite, no policy). */
export function isAlumniRejection(error: unknown): boolean {
  return error instanceof CollegeApiError && (error.kind === 'api' || (error.kind === 'http' && error.details.status === 400));
}

/** Text to show for a failed alumni request: the backend's message as it is, or the rate-limit line. */
export function alumniErrorMessage(error: unknown): string {
  if (error instanceof CollegeApiError && error.details.status === 429) return ALUMNI_RATE_LIMIT_MESSAGE;
  if (isAlumniRejection(error) && error instanceof CollegeApiError && error.message.trim()) return error.message.trim();
  return errorMessage(error);
}

/** The policy version now required, when a registration was rejected because the policy changed while the form was open. */
export function requiredAlumniPolicyVersion(error: unknown): number | null {
  if (!isAlumniRejection(error)) return null;
  const match = /accept the privacy policy \(version (\d+)\)/i.exec((error as CollegeApiError).message);
  return match ? Number(match[1]) : null;
}

export type AlumniInviteView = 'inactive' | 'activated' | 'expired' | 'welcome';

/** The one state an invite page shows, in the backend's order. An invalid link is an API error, handled before this. */
export function alumniInviteView(invite: AlumniInvite): AlumniInviteView {
  if (invite.module_active === false) return 'inactive';
  if (invite.already_activated === true) return 'activated';
  if (invite.expired === true) return 'expired';
  return 'welcome';
}

/** The invite token of an address: `?token=<token>`, or the path segment after `basePath` (`/alumni/invite/<token>/`). */
export function alumniInviteToken(pathname: string, search: string, basePath = '/alumni/invite'): string {
  const fromQuery = new URLSearchParams(search).get('token')?.trim();
  if (fromQuery) return fromQuery;
  const base = basePath.replace(/\/+$/, '');
  if (!pathname.startsWith(`${base}/`)) return '';
  const segment = pathname.slice(base.length + 1).split('/')[0] ?? '';
  try { return decodeURIComponent(segment).trim(); } catch { return segment.trim(); }
}

/** Fills `{token}` in an app link template (deep link or store link). */
export function alumniInviteAppLink(template: string, token: string): string {
  return template.replace(/\{token\}/g, encodeURIComponent(token));
}

/** The app's home for an invite link template: same host, no token (`https://app.example/i/{token}` → `https://app.example/`). */
export function alumniAppHomeLink(template: string): string {
  try {
    const url = new URL(template.replace(/\{token\}/g, 'token'));
    return url.origin !== 'null' ? `${url.origin}/` : `${url.protocol}//`;
  } catch {
    return template.replace(/\{token\}.*$/, '');
  }
}
