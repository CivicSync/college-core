/**
 * Legacy PDF / flipbook links (`/explore?module=viewer&file=…`) on static Hosting:
 * the file is shown inline by type — PDFs embedded, images large with zoom, anything
 * else as a download tile — with open, download and share actions.
 * `file` comes from the address bar, so only the college's own storage is embedded: anyone could
 * otherwise craft a link that shows their document as if the college had published it.
 */
export declare function DocumentViewer({ file }: {
    file: string;
}): import("react").JSX.Element;
//# sourceMappingURL=DocumentViewer.d.ts.map