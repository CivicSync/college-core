import { CollegeApiError, getApiResponseMessage } from './errors.js';
import { plainText } from './helpers.js';
import type { ContentItem } from './website.js';

/* ── Text ──────────────────────────────────────────────────────────────── */

const placeholder = /^(?:require information|n\/a|na|-|\.+|null|undefined)$/i;
const cmsReference = /^(?:[0-9a-f]{20,32}|require information|n\/a|na|null|undefined|[-.]+)$/i;

/** Plain text with backend placeholder copy ("Require information", "N/A", "-") removed. */
export function cleanText(value: unknown): string {
  const text = plainText(value).trim();
  return placeholder.test(text) ? '' : text;
}

/** CMS references and placeholder values are not readable public content. */
export function contentText(value?: string): string {
  const text = value?.trim() ?? '';
  return cmsReference.test(text) ? '' : text;
}

/** Splits "• a • b" / multi-line statements into list items. */
export function splitStatement(value: string): string[] {
  return value
    .split(/\n|•|·/)
    .map((part) => part.replace(/^[\s\-–*]+/, '').trim())
    .filter(Boolean);
}

/** Keep real labels, contact details and documents; omit empty CMS slots recursively. */
export function presentableItems(items: ContentItem[]): ContentItem[] {
  return items.flatMap((item) => {
    const title = contentText(item.title);
    const description = contentText(item.description);
    const meta = item.meta?.map(contentText).filter(Boolean);
    const children = item.children ? presentableItems(item.children) : undefined;
    const hasContent = description || item.image || item.files?.length || item.href || item.externalHref || meta?.length || children?.length;
    if (!hasContent && (!title || /^(?:information|department contacts|library contacts)$/i.test(title) || item.children?.length)) return [];
    return [{ ...item, title: title || 'Information', description, meta, children }];
  });
}

/** Depth-first search through nested content. */
export function findContentItem(items: readonly ContentItem[], id: string): ContentItem | undefined {
  for (const item of items) {
    if (item.id === id) return item;
    const child = findContentItem(item.children ?? [], id);
    if (child) return child;
  }
  return undefined;
}

/* ── Errors ────────────────────────────────────────────────────────────── */

/** Pages whose office has not filled in its site info yet, by the name the backend uses in its answer. */
const siteInfoNames: Record<string, string> = { admission: 'Admission', admissions: 'Admission', library: 'Library', department: 'Department' };

/** Only explicit unpublished/empty API responses qualify; transport failures remain retryable. */
export function isUnpublishedPage(error: unknown, module: string): boolean {
  if (!(error instanceof CollegeApiError) || !['api', 'response'].includes(error.kind)) return false;
  const response = error.details.response as Record<string, unknown> | undefined;
  const message = getApiResponseMessage(response) ?? '';
  const siteInfo = Object.hasOwn(siteInfoNames, module) ? siteInfoNames[module] : undefined;
  if (siteInfo && response?.access === true && new RegExp(`^${siteInfo} site info is not updated\\b`, 'i').test(message)) return true;
  if (siteInfo === 'Admission') return false;
  if (module === 'scholarships') {
    return /^No\s+scholar\s*ship\s*[.!]?$/i.test(message)
      && Array.isArray(response?.all_scholar) && response.all_scholar.length === 0;
  }
  // "No Document Available", "No images found", …: an explicit empty answer, not a failure to retry.
  const status = error.details.status;
  if (typeof status === 'number' && status >= 500) return false;
  return /^No\s+[\p{L} ]{1,40}\s+(?:available|found)\s*[.!]?$/iu.test(message);
}

/** The colleges' calendar. A build server or visitor in another zone must not shift a date by a day. */
const timeZone = 'Asia/Kolkata';

/** `1 November 2026` in Indian time; text that is not a date is returned unchanged. */
export function formatDate(value?: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone });
}

/** Day, three-letter month and year for calendar tiles, or undefined when the value is not a date. */
export function calendarDate(value?: string): { day: string; month: string; year: string } | undefined {
  if (!value || Number.isNaN(new Date(value).getTime())) return undefined;
  const [day, month, year] = formatDate(value)!.split(' ');
  return { day: day!, month: month!.slice(0, 3), year: year! };
}

/** Backend notes to developers; they tell a website visitor nothing. */
const developerMessage = /^(?:Their is a bug need to|You fetch api with proper)\b/i;

/** User-facing message; never claims success for a failed request. */
export function errorMessage(error: unknown): string {
  if (error instanceof CollegeApiError) {
    if (error.kind === 'timeout') return 'The college server took too long to respond. Please try again.';
    if (error.kind === 'network') return 'Could not reach the college server. Check your connection and try again.';
    const message = getApiResponseMessage(error.details.response);
    if (message) return developerMessage.test(message) ? 'This information is not available at the moment. Please contact the college office.' : message;
    if (error.kind === 'aborted') return 'The request was cancelled. Please try again.';
    if (error.kind === 'json' || error.kind === 'response') return 'The college server returned an incomplete or unreadable response. Please try again later.';
    if (error.kind === 'http') {
      const status = error.details.status;
      if (status === 401 || status === 403) return 'You do not have permission to access this information. Please contact the college office.';
      if (status === 404) return 'The requested information is not available. Please contact the college office.';
      if (status === 408 || status === 504) return 'The college server took too long to respond. Please try again.';
      if (status === 429) return 'Too many requests. Please wait a moment and try again.';
      if (status !== undefined && status >= 500) return 'The college server is temporarily unavailable. Please try again later.';
      return 'The college server could not complete this request. Please try again.';
    }
    if (error.message.trim()) return error.message.trim();
  }
  if (error instanceof Error && error.message.trim()) return error.message.trim();
  return 'Something went wrong while contacting the college server.';
}

/* ── Attachments ─────────────────────────────────────────────────────────── */

export type FileKind = 'image' | 'pdf' | 'doc' | 'sheet' | 'slides' | 'archive' | 'video' | 'audio' | 'file';

const kindByExtension: Record<string, FileKind> = {
  jpg: 'image', jpeg: 'image', png: 'image', gif: 'image', webp: 'image', avif: 'image', bmp: 'image', svg: 'image', jfif: 'image',
  pdf: 'pdf',
  doc: 'doc', docx: 'doc', odt: 'doc', rtf: 'doc', txt: 'doc',
  xls: 'sheet', xlsx: 'sheet', csv: 'sheet', ods: 'sheet',
  ppt: 'slides', pptx: 'slides', odp: 'slides',
  zip: 'archive', rar: 'archive', '7z': 'archive',
  mp4: 'video', webm: 'video', mov: 'video', avi: 'video', mkv: 'video',
  mp3: 'audio', wav: 'audio', ogg: 'audio', m4a: 'audio',
};

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Lower-case extension of a URL path or file name ('' when there is none). */
export function fileExtension(value?: string): string {
  if (!value) return '';
  let path = value;
  try {
    path = new URL(value, 'https://college.invalid').pathname;
  } catch {
    /* plain file name */
  }
  const name = safeDecode(path.split('/').pop() ?? '');
  const match = /\.([a-z0-9]{1,5})$/i.exec(name);
  return match ? match[1]!.toLowerCase() : '';
}

/** File type from the URL extension, falling back to the label (CDN keys can be opaque). */
export function fileKind(url: string, label?: string): FileKind {
  return kindByExtension[fileExtension(url)] ?? kindByExtension[fileExtension(label)] ?? 'file';
}

/** Short badge text for a file: 'PDF', 'JPG', 'DOCX', … */
export function fileBadge(url: string, label?: string): string {
  const ext = fileExtension(url) || fileExtension(label);
  if (ext === 'jpeg' || ext === 'jfif') return 'JPG';
  if (ext) return ext.toUpperCase();
  return fileKind(url, label) === 'image' ? 'Image' : 'File';
}

const generic = /^(?:img|image|photo|pic|picture|scan|unnamed|untitled|download|document|file|attachment|view document|image cropper)?[\s\d()_-]*$/i;

/**
 * Human-readable attachment name: strips upload timestamps / hash prefixes, the
 * extension and underscores — '1792646577581_WhatsApp_Image_2026-10-22_at_10.46.40_AM.jpeg'
 * → 'WhatsApp Image 2026-10-22 at 10.46.40 AM'. Returns `fallback` for meaningless names
 * ('image001 (2)', '1757308325113', 'image_cropper_1741101618995').
 */
export function fileDisplayName(label: string | undefined, url: string, fallback = 'Attachment'): string {
  let name = (label ?? '').trim();
  if (!name || /^https?:/i.test(name)) name = safeDecode(url.split(/[?#]/)[0]!.split('/').pop() ?? '');
  name = name
    .replace(/^[0-9a-f]{24,}-/i, '') // storage hash
    .replace(/^(?:qv_)?\d{10,}[_\s-]+/i, '') // upload timestamp
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .replace(/[_+]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return !name || generic.test(name) || /^[0-9a-f-]{16,}$/i.test(name) ? fallback : name;
}

/** True when the date is in the past `days` days (never for future dates). */
export function isRecent(value: string | undefined, days: number, now = Date.now()): boolean {
  if (!value) return false;
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return false;
  return time <= now + 60_000 && now - time <= days * 86_400_000;
}
