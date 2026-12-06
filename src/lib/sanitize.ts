import DOMPurify from "dompurify";

/**
 * Sanitise admin-authored HTML before it reaches the DOM.
 *
 * The rich-text editor constrains what an author can *type*; it is not a
 * sanitiser. `blog_posts.content` is a plain text column and PostgREST accepts
 * any string, so anyone able to write to the table — which, under the current
 * RLS policies, is any authenticated user — can store markup that the editor
 * would never produce.
 *
 * `<script>` inserted via innerHTML does not execute, but `<img onerror>`,
 * `<svg onload>` and `javascript:` URIs do. supabase-js keeps the session in
 * localStorage, so an unsanitised payload steals the owner's admin token the
 * moment they view their own post.
 *
 * Sanitise on render — that is the trust boundary. Sanitising only on write
 * protects nothing that was written another way.
 */
const ALLOWED_TAGS = [
  "p", "br", "hr",
  "h2", "h3", "h4",
  "strong", "em", "s", "u",
  "ul", "ol", "li",
  "blockquote",
  "a", "img", "figure", "figcaption",
  "table", "thead", "tbody", "tr", "th", "td",
];

const ALLOWED_ATTR = [
  "href", "src", "alt", "title", "target", "rel", "width", "height",
  // Merged cells lose their span without these, so a table that looked right
  // in the editor renders wrong on the site.
  "colspan", "rowspan", "class", "allowfullscreen",
];

/** Only these hosts may appear in an iframe src. */
const VIDEO_HOSTS = /^https:\/\/(?:www\.youtube(?:-nocookie)?\.com\/embed\/|player\.vimeo\.com\/video\/)/;

let hookInstalled = false;

/**
 * Drop any iframe whose src is not a known video embed.
 *
 * DOMPurify's URI regex applies to every attribute, so it cannot express
 * "https anywhere, but iframes only from these two hosts". This hook runs per
 * node after parsing and removes the element entirely rather than trying to
 * clean it — the same shape as the property-page video parser, which returns
 * null for anything it does not recognise instead of passing it through.
 */
function installIframeHook() {
  if (hookInstalled) return;
  DOMPurify.addHook("uponSanitizeElement", (node, data) => {
    if (data.tagName !== "iframe") return;
    const el = node as Element;
    const src = el.getAttribute?.("src") ?? "";
    if (!VIDEO_HOSTS.test(src)) el.remove();
  });
  hookInstalled = true;
}

export function sanitizeHtml(dirty: string): string {
  installIframeHook();
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    // Blocks javascript:, data: and vbscript: in href/src.
    ALLOWED_URI_REGEXP: /^(?:https?|mailto|tel):|^\/|^#/i,
    // ALLOWED_URI_REGEXP is applied to every attribute that is not on
    // DOMPurify's URI-safe list — so colspan="2" was being tested as though it
    // were a URL, failing, and being dropped. Merged cells silently lost their
    // spans. These carry no URI, so exempt them from that check.
    ADD_URI_SAFE_ATTR: ["colspan", "rowspan", "allowfullscreen"],
    // h1 belongs to the page, not to the body copy — two h1s break the outline.
    // iframe is permitted so articles can carry video, but only survives the
    // hook below — an unrestricted iframe in stored HTML is a serious XSS
    // vector, which is why it was forbidden outright until now.
    ADD_TAGS: ["iframe"],
    FORBID_TAGS: ["style", "script", "object", "embed", "form", "input", "h1"],
    FORBID_ATTR: ["style", "onerror", "onload", "onclick"],
  });
}
