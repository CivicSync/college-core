/**
 * Second check on policy HTML before it is put in the page. The server already cleans it;
 * this keeps only plain document markup, so a fault there cannot run script on the college site.
 * Browser only (uses DOMParser).
 */
const ALLOWED = new Set([
    "a", "abbr", "b", "blockquote", "br", "caption", "code", "col", "colgroup", "dd", "div", "dl", "dt", "em",
    "h1", "h2", "h3", "h4", "h5", "h6", "hr", "i", "li", "ol", "p", "pre", "s", "small", "span", "strong",
    "sub", "sup", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "u", "ul",
]);
const DROPPED_WITH_CONTENT = new Set(["script", "style", "iframe", "object", "embed", "form", "template", "noscript", "svg", "math", "link", "meta", "base", "title", "head"]);
const ATTRIBUTES = { a: ["href", "title"], td: ["colspan", "rowspan"], th: ["colspan", "rowspan", "scope"], ol: ["start"] };
export function sanitizeHtml(html) {
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
    const clean = (parent) => {
        for (const node of [...parent.childNodes]) {
            if (node.nodeType === Node.TEXT_NODE)
                continue;
            if (node.nodeType !== Node.ELEMENT_NODE) {
                node.remove();
                continue;
            }
            const element = node;
            const tag = element.tagName.toLowerCase();
            if (DROPPED_WITH_CONTENT.has(tag)) {
                element.remove();
                continue;
            }
            clean(element);
            if (!ALLOWED.has(tag)) {
                element.replaceWith(...element.childNodes);
                continue;
            }
            for (const attribute of [...element.attributes]) {
                if (!(ATTRIBUTES[tag] ?? []).includes(attribute.name.toLowerCase()))
                    element.removeAttribute(attribute.name);
            }
            if (tag === "a") {
                const href = element.getAttribute("href") ?? "";
                if (!/^(https?:|mailto:|tel:|#|\/)/i.test(href.trim()))
                    element.removeAttribute("href");
                else if (/^https?:/i.test(href.trim())) {
                    element.setAttribute("target", "_blank");
                    element.setAttribute("rel", "noopener noreferrer");
                }
            }
            // Policy headings sit under the page's own h1/h2.
            if (/^h[12]$/.test(tag)) {
                const heading = doc.createElement("h3");
                heading.append(...element.childNodes);
                element.replaceWith(heading);
            }
        }
    };
    clean(doc.body);
    return doc.body.innerHTML;
}
//# sourceMappingURL=sanitize-html.js.map