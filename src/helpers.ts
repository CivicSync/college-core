import type { SiteFlashNotice, WebsiteProfile } from './models.js';

export interface SafeUrlOptions {
  baseUrl?: string;
  allowMailto?: boolean;
  allowTel?: boolean;
}

const controlCharacters = /[\u0000-\u001f\u007f-\u009f]/;
const encodedControlCharacters = /%(?:0[0-9a-f]|1[0-9a-f]|7f)/i;
const scheme = /^[a-z][a-z\d+.-]*:/i;
/** Editors often type `www.example.com`; without a scheme it would open as a page of this site. */
const bareWebsite = /^www\.[^\s/]+\.[a-z]{2,}/i;

/** Accepts navigable URLs without depending on a browser or DOM. */
export function safeUrl(value: unknown, options: SafeUrlOptions = {}): string | undefined {
  if (typeof value !== 'string' || controlCharacters.test(value)) return undefined;
  const typed = value.trim();
  if (!typed || typed.includes('\\') || typed.startsWith('//') || encodedControlCharacters.test(typed)) return undefined;
  const text = bareWebsite.test(typed) ? `https://${typed}` : typed;

  if (scheme.test(text)) {
    let parsed: URL;
    try { parsed = new URL(text); } catch { return undefined; }
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.username || parsed.password ? undefined : parsed.href;
    }
    if (options.allowMailto && parsed.protocol === 'mailto:' && parsed.pathname) return parsed.href;
    if (options.allowTel && parsed.protocol === 'tel:' && parsed.pathname) return parsed.href;
    return undefined;
  }

  if (options.baseUrl !== undefined) {
    const base = safeUrl(options.baseUrl);
    if (!base || !/^https?:/i.test(base)) return undefined;
    try { return new URL(text, base).href; } catch { return undefined; }
  }

  // Preserve relative navigation when no base is supplied, including subdirectory sites.
  return text.replace(/ /g, '%20');
}

/** Uploaded names such as `100% result.pdf` hold a literal percent sign, not an escape. */
function decodeSegment(segment: string): string {
  try { return decodeURIComponent(segment); } catch { return segment; }
}

/** Resolves a storage key beneath its CDN base; absolute HTTP(S) assets remain absolute. */
export function assetUrl(key: unknown, baseUrl: string): string | undefined {
  if (typeof key !== 'string' || controlCharacters.test(key)) return undefined;
  const text = key.trim();
  if (!text || text.includes('\\') || text.startsWith('//') || encodedControlCharacters.test(text)) return undefined;
  if (scheme.test(text)) return /^https?:/i.test(text) ? safeUrl(text) : undefined;

  const base = safeUrl(baseUrl);
  if (!base || !/^https?:/i.test(base)) return undefined;
  // Storage keys must not escape the configured base path, even through encoded dot segments.
  const keyPath = text.replace(/^\/+/, '');
  if (!keyPath) return undefined;
  const segments = keyPath.split('/');
  try {
    if (segments.some((segment) => {
      const decoded = decodeSegment(segment);
      return decoded === '.' || decoded === '..' || decoded.includes('/') || decoded.includes('\\');
    })) return undefined;
    const parsedBase = new URL(base);
    parsedBase.search = '';
    parsedBase.hash = '';
    if (!parsedBase.pathname.endsWith('/')) parsedBase.pathname += '/';
    const encodedKey = segments.map((segment) => encodeURIComponent(decodeSegment(segment))).join('/');
    return new URL(encodedKey, parsedBase).href;
  } catch { return undefined; }
}

const namedEntities: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', hellip: '…', copy: '©', reg: '®', trade: '™',
  lsquo: '‘', rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„', laquo: '«', raquo: '»',
  bull: '•', middot: '·', deg: '°', times: '×', divide: '÷', plusmn: '±', sect: '§', para: '¶',
  frac12: '½', frac14: '¼', frac34: '¾', sup2: '²', sup3: '³', larr: '←', rarr: '→',
  pound: '£', euro: '€', yen: '¥', cent: '¢', ensp: ' ', emsp: ' ', thinsp: ' ', shy: '',
  zwnj: '\u200c', zwj: '\u200d',
};

/** Windows-1252 characters 128–159. Node 20's TextDecoder decodes this range incorrectly. */
const windows1252 = '€ ‚ƒ„…†‡ˆ‰Š‹Œ Ž  ‘’“”•–—˜™š›œ žŸ';

function characterReference(codePoint: number): string {
  // HTML reads 128–159 as Windows-1252; text pasted from Word uses these for quotes and dashes.
  if (codePoint >= 0x80 && codePoint <= 0x9f) return windows1252[codePoint - 0x80]!;
  return codePoint > 0 && codePoint <= 0x10ffff && !(codePoint >= 0xd800 && codePoint <= 0xdfff)
    ? String.fromCodePoint(codePoint) : ' ';
}

/** Extracts a plain-text preview. Render the result as text, never as trusted HTML. */
export function plainText(value: unknown, options: { preserveLineBreaks?: boolean } = {}): string {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value !== 'string') return '';
  const text = value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(?:br\b[^>]*|\/(?:p|div|li)\s*)>/gi, options.preserveLineBreaks ? '\n' : ' ')
    // Only real tags: "attendance < 75%" is text.
    .replace(/<\/?[a-z!?][^>]*>/gi, ' ')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+\d*);/gi, (entity, name: string) => {
      if (name.startsWith('#')) {
        return characterReference(name[1]?.toLowerCase() === 'x'
          ? Number.parseInt(name.slice(2), 16)
          : Number.parseInt(name.slice(1), 10));
      }
      const key = name.toLowerCase();
      return Object.hasOwn(namedEntities, key) ? namedEntities[key]! : entity;
    });
  return options.preserveLineBreaks
    ? text.replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').trim()
    : text.replace(/\s+/g, ' ').trim();
}

export interface Pagination { page: number; limit: number }
export interface PaginatedItems<T> extends Pagination { items: T[]; total: number; totalPages: number }

function positiveInteger(value: unknown, fallback: number): number {
  if (typeof value !== 'number' && typeof value !== 'string') return fallback;
  if (typeof value === 'string' && !value.trim()) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(Math.floor(parsed)) && parsed >= 1 ? Math.floor(parsed) : fallback;
}

/** Matches the public API's default page and limit without silently capping list sizes. */
export function normalizePagination(page: unknown = 1, limit: unknown = 10): Pagination {
  return { page: positiveInteger(page, 1), limit: positiveInteger(limit, 10) };
}

export function paginate<T>(items: readonly T[], page: unknown = 1, limit: unknown = 10): PaginatedItems<T> {
  const pagination = normalizePagination(page, limit);
  const start = (pagination.page - 1) * pagination.limit;
  return {
    ...pagination,
    items: items.slice(start, start + pagination.limit),
    total: items.length,
    totalPages: Math.ceil(items.length / pagination.limit),
  };
}

const moduleKeys = [
  'home', 'about', 'academic_course', 'department', 'admission', 'new_admission',
  'examination', 'rnd', 'iqac', 'committee', 'notice', 'alumni', 'library',
  'contact_us', 'image_gallery', 'video_gallery', 'events',
] as const;
const moduleAliases: Record<string, string[]> = { alumni: ['alumini'], rnd: ['rnd_cell'], events: ['event'] };

/** Missing switches are enabled; only explicit false disables a module. */
export function enabledModules(profile: WebsiteProfile): Record<string, boolean> {
  const legacy = profile.website_active_tab ?? {};
  const current = profile.landing_control?.tab_toggle ?? {};
  const keys = new Set<string>([...moduleKeys, ...Object.keys(legacy), ...Object.keys(current)]);
  const result: Record<string, boolean> = {};
  for (const key of keys) {
    const candidates = [key, ...(moduleAliases[key] ?? [])];
    const currentKey = candidates.find((candidate) => typeof current[candidate] === 'boolean');
    const legacyKey = candidates.find((candidate) => typeof legacy[candidate] === 'boolean');
    result[key] = currentKey !== undefined ? current[currentKey] !== false
      : legacyKey !== undefined ? legacy[legacyKey] !== false : true;
  }
  // Existing menus place these sections beneath the IQAC switch.
  for (const key of ['naac', 'aqar', 'nirf', 'institutional', 'student_corner', 'special']) {
    result[key] = result.iqac !== false && current[key] !== false && legacy[key] !== false;
  }
  return result;
}

/** A notice is active unless it says otherwise: old notices have no is_active. */
export function isActiveFlashNotice(notice: Pick<SiteFlashNotice, 'is_active'> | null | undefined): boolean {
  return !!notice && notice.is_active !== false;
}

/** The notices the opener popup may show, in server order. */
export function activeFlashNotices<T extends Pick<SiteFlashNotice, 'is_active'>>(notices: readonly T[] | null | undefined): T[] {
  return Array.isArray(notices) ? notices.filter(isActiveFlashNotice) : [];
}
