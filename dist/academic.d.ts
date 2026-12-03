import type { CollegeClient } from './client.js';
import type { TenantContext } from './tenant.js';
import { type WebsitePage, type WebsitePageParams } from './website.js';
/** Loads the published Academic CMS menu or one of its tab and branch pages. */
export declare function loadAcademicPage(client: CollegeClient, tenant: TenantContext, module: 'academic-tabs' | 'academic-tab', params?: WebsitePageParams, explorePath?: string): Promise<WebsitePage>;
//# sourceMappingURL=academic.d.ts.map