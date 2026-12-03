import type { CollegeClient } from './client.js';
import { DEFAULT_ASSET_BASE_URL } from './config.js';
import { isId } from './errors.js';
import { enabledModules, plainText, safeUrl } from './helpers.js';
import type { AcademicRecord } from './models.js';
import { cleanText, contentText } from './presentation.js';
import type { TenantContext } from './tenant.js';
import { normalizeContent, type ContentItem, type WebsitePage, type WebsitePageParams } from './website.js';

const maxDepth = 12;
const recordTitle = (record: AcademicRecord) =>
  [record.name, record.title, record.tab_name, record.tab_title].map(cleanText).find(Boolean) ?? '';
const isBranch = (record: AcademicRecord) =>
  (record.is_nested === true || record.is_syllabus === true)
  && !(safeHttpUrl(record.name) && !record.pdf_key && !record.children?.length
    && (!cleanText(record.description) || safeHttpUrl(record.description)));

function tabHref(explorePath: string, tabId: string, path: readonly string[] = []): string {
  const query = new URLSearchParams({ module: 'academic-tab', id: tabId });
  if (path.length) query.set('parent_key', path[path.length - 1]!);
  if (path.length > 1) query.set('trail', path.slice(0, -1).join(','));
  return `${explorePath}?${query}`;
}

function academicItems(
  records: readonly AcademicRecord[], assetBaseUrl: string, tabId: string, path: string[], explorePath: string,
): ContentItem[] {
  const items = records.flatMap(record => {
    if (!record || typeof record !== 'object') return [];
    const [item] = normalizeContent(record, { assetBaseUrl, defaultTitle: 'Academic resource' });
    if (!item) return [];
    const id = isId(record._id) ? record._id : undefined;
    const canOpen = id !== undefined && isBranch(record) && path.length < maxDepth && !path.includes(id);
    const description = contentText(plainText(record.description, { preserveLineBreaks: true }) || item.description);
    const nameHref = safeHttpUrl(record.name);
    const externalHref = [item.href, record.description, nameHref].map(safeHttpUrl).find(Boolean);
    const title = recordTitle(record);
    if (!title && !description && !item.files?.length && !item.image && !item.children?.length && !externalHref && !canOpen) return [];
    return [{
      ...item,
      title: nameHref ? new URL(nameHref).hostname.replace(/^www\./i, '') : title || item.title,
      description: safeHttpUrl(description) ? '' : description,
      href: canOpen ? tabHref(explorePath, tabId, [...path, id]) : externalHref ?? item.href,
      externalHref: canOpen ? externalHref : undefined,
      academic: { isNested: record.is_nested === true, isSyllabus: record.is_syllabus === true },
    }];
  });
  return [...new Map(items.map(item => [item.id, item])).values()];
}

function safeHttpUrl(value: unknown): string | undefined {
  return typeof value === 'string' && /^https?:\/\/\S+$/i.test(value.trim()) ? safeUrl(value.trim()) : undefined;
}

/** Loads the published Academic CMS menu or one of its tab and branch pages. */
export async function loadAcademicPage(
  client: CollegeClient, tenant: TenantContext, module: 'academic-tabs' | 'academic-tab',
  params: WebsitePageParams = {}, explorePath = '/explore',
): Promise<WebsitePage> {
  const index: WebsitePage = { title: 'Academics', items: [] };
  if (!enabledModules(tenant.profile).academic_course) return index;

  const { dynamic_tab: tabs } = await client.site.academicTabs(tenant.instituteId);
  const published = new Map<string, string>();
  for (const tab of tabs) {
    if (!tab || !isId(tab._id)) continue;
    const title = recordTitle(tab);
    if (title && !published.has(tab._id)) published.set(tab._id, title);
  }

  if (module === 'academic-tabs') {
    return {
      ...index,
      items: [...published].map(([id, title]) => ({ id, title, description: '', href: tabHref(explorePath, id) })),
    };
  }

  const tabId = params.id;
  const tabTitle = isId(tabId) ? published.get(tabId) : undefined;
  if (!isId(tabId) || !tabTitle) return index;

  const breadcrumbs = [{ label: 'Academics', href: `${explorePath}?module=academic-tabs` }];
  const parent = params.parent_key;
  const ancestors = typeof params.trail === 'string' ? params.trail.split(',') : [];
  const path = parent ? [...ancestors, parent] : [];
  if (path.length > maxDepth || !path.every(isId) || new Set(path).size !== path.length) {
    return { title: tabTitle, items: [], breadcrumbs };
  }

  let title = tabTitle;
  let records = (await client.site.academicChildren(tabId)).data_list;
  const visited: string[] = [];
  for (const nodeId of path) {
    const node = records.find(record => record?._id === nodeId);
    if (!node && visited.length === 0) {
      // Older links can enter below the root. Resolve that anchor within the published tab.
      breadcrumbs.push({ label: tabTitle, href: tabHref(explorePath, tabId) });
      visited.push(nodeId);
      records = (await client.site.academicChildren(tabId, nodeId)).data_list;
      title = 'Academic section';
      continue;
    }
    if (!node || !isBranch(node)) return { title, items: [], breadcrumbs };
    breadcrumbs.push({ label: title, href: tabHref(explorePath, tabId, visited) });
    title = recordTitle(node) || title;
    visited.push(nodeId);
    records = (await client.site.academicChildren(tabId, nodeId)).data_list;
  }

  return {
    title,
    items: academicItems(records, client.assetBaseUrl ?? DEFAULT_ASSET_BASE_URL, tabId, visited, explorePath),
    breadcrumbs,
  };
}
