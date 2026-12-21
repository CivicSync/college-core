# Changelog

All notable changes to `@college/core`. Versions follow [SemVer](https://semver.org).

## 1.4.0 — 2026-12-22

Backwards compatible with 1.3.x.

### Security
- `flash-notice` page links are validated: a `javascript:` or other unsafe CMS link is dropped.
- `DocumentViewer` (`/explore?module=viewer&file=…`) embeds only files from the college's own storage. A document on another website is offered as a link that names the site, so a crafted address can no longer show someone else's document as the college's.
- `faviconScript` escapes `<`, so no configured value can close the inline script.

### Added
- `CollegeProvider` reuses successful reads for 60 seconds while the visitor moves between pages (`cacheMs`; `0` disables it). Retries, `refetch` and mutations always read fresh data. Pre-built clients are not affected; they can use the new `createCachedFetch`.
- `useCollege().clearCache`, `useDebouncedValue`, `calendarDate`, and a `keepPrevious` option for `useCollegeQuery` / `useWebsitePage`.
- `LibrarySearch` has "Show more books"; only the first 12 matches were reachable before.
- `ContentDetail` accepts `dateLabel`. Event and activity pages say "Date" instead of "Published".
- `default` export conditions, so tools that resolve without the `import` condition can load the package.

### Fixed
- `createDedupedFetch`: cancelling or timing out one caller no longer fails the others sharing its request, and mutations passed as `Request` objects are never shared.
- `loadCollegePage` applies a custom `explorePath` to every record link (notices, events, departments, … still pointed to `/explore/`).
- `plainText` keeps text such as "attendance < 75%", which was removed as if it were a tag, and decodes `&rsquo;`, `&ldquo;`, `&bull;`, `&deg;` and other common entities.
- `safeUrl` opens links typed as `www.example.com` on that website instead of as a page of the college site.
- `assetUrl` accepts storage keys with a literal `%` (`100% result.pdf`); those files had no link.
- Dates use Indian time everywhere; a build server or visitor in another time zone could show the previous day.
- `research-papers` no longer pairs a paper with another paper's department and authors when the CMS returns empty rows.
- `news` and `side-events` accept a malformed `page` like every other module.
- `LiveModule` keeps the loaded pages when "Load more" fails, and starts again when its module or params change.
- `FacultyDirectory` downloads the staff list once instead of on every key press, keeps the list visible while it updates, and follows `category` links from within the directory. Its category buttons are announced as toggle buttons; they were marked as tabs without tab panels.
- An unpublished library or department page shows the empty state instead of an error, and backend developer notes are no longer shown to visitors.
- Alumni registration requires a phone number with at least 10 digits.
- `AnnouncementTicker` renders nothing without items, and breadcrumbs may repeat a label.

## 1.3.0 — 2026-12-04

### Changed

- `TenantFlashNotice` and the `flash-notice` page show only active notices (`is_active !== false`; notices without the flag count as active). The dialog lists every active notice with its title, image and button link (`notice_button_name` / `notice_button_link`) and does not open when none is active.
- `flash-notice` page items link to `notice_button_link` (falling back to the older `notice_link`).

### Added

- `SiteFlashNotice` type (`Institute.site_flash_notice`), `isActiveFlashNotice` and `activeFlashNotices`.

## 1.2.0 — 2026-12-03

### Added

- Institute-scoped Academic CMS tabs and nested document pages through `loadCollegePage` and `useWebsitePage`.
- Programme-level course links and support for Chowpatty academic and department bookmarks.

## 1.1.1 — 2026-11-13

### Fixed
- `institute-documents` lists only document collections (with readable names) and no longer shows internal references such as `landing_control`.
- `side-events` treats the backend's empty answer ("No Main Event", `access: false`) as an empty list instead of an error.

## 1.1.0 — 2026-11-13

First release from the standalone Git repository. Fully backwards compatible with 1.0.x.

### Added
- `@college/core/react`: `CollegeProvider`, `CollegeUIProvider` (Link/Image/router adapters, explore/contact paths), hooks (`useCollege`, `useCollegeQuery`, `useCollegeMutation`, `useWebsitePage`, `usePrincipalMessages`, `useHomeAbout`) and the live-data UI previously duplicated in sites: `ExploreView`, `LiveModule`, `ContentList`/`ContentCard`/`ContentDetail`, `BoardItem`, attachment preview dialog, `MediaGallery`, `Lightbox`, `FacultyDirectory`, `LibrarySearch`, `AlumniRegistration`, `NewsletterSubscribe`, `TenantFlashNotice`, `LiveNoticesTicker`, `LivePrincipalMessages`, `LiveHomeAbout`, `DocumentViewer`, loading/error/empty states, and layout primitives (`Button`, `Section`, `SectionHeading`, `PageHero`, `Breadcrumbs`, `Reveal`, `AnnouncementTicker`).
- `@college/core/styles.css` and `@college/core/theme.css`: shared Tailwind v4 design system derived from brand inputs.
- `loadCollegePage`: every website module, including profile sections (about, society, administration, accreditation, courses), research papers/meetings, MOU batches, alumni feedback polls, committee members, and modules from the older Somani/HPT/PVG sites that were not exposed before: `infrastructure`, `student-zone`, `institute-activities`, `institute-documents`, `flash-notice`, `home-about`, `principal-messages`, `news`, `side-events`.
- `collegeBrand` (identity, home sections and module-aware navigation), presentation helpers (`cleanText`, `contentText`, `presentableItems`, `isUnpublishedPage`, `errorMessage`, `formatDate`, `fileKind`, `fileBadge`, `fileDisplayName`, `isRecent`, `splitStatement`, `findContentItem`), host helpers (`resolveCollegeHost`, `isPreviewHost`, `faviconScript`), `resolveLegacyRoute`, brand-colour utilities (`safePrimaryColor`, `resolveBrandPrimary`, `accentForegroundColor`, `applyBrandPrimary`, `applyLogoIcon`), `createDedupedFetch`, and `DEFAULT_API_BASE_URL` / `DEFAULT_ASSET_BASE_URL`.

### Changed
- Explore pagination uses real links instead of `router.push`, so it works with any router and is crawlable.

## 1.0.1

- Preserve backend error messages for HTTP failures and incomplete responses, including message-only responses with `access: true`.

## 1.0.0

- Framework-independent v3 public API client, models, tenant resolution, staff/department rules and website content adapters.
