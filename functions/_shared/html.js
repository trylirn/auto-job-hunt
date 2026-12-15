// Shared HTML/text helpers for the Cloudflare Pages functions.
// Ported from netlify/shared/eplicant.ts (esc/sanitizeHtml/markdownToHtml)
// and src/lib/seo.ts (decodeEntities/stripHtml).

export function esc(value) {
  const v = value == null ? "" : String(value);
  return v.replace(/[&<>"']/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;"
  );
}

/** JSON for inside <script type="application/ld+json"> (no "</script>" breakouts). */
export function safeJson(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/** Decode the handful of HTML entities job feeds actually use. */
export function decodeEntities(text) {
  return String(text)
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

/** HTML (possibly entity-escaped) → one line of plain text. */
export function stripHtml(html) {
  if (!html) return "";
  let v = String(html);
  // Some feeds double-escape markup ("&lt;p&gt;") — decode it first.
  if (/&lt;\/?[a-z]/i.test(v)) v = decodeEntities(v);
  return decodeEntities(
    v
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

const ALLOWED_TAGS = new Set([
  "p", "br", "ul", "ol", "li", "strong", "b", "em", "i", "u",
  "h2", "h3", "h4", "h5", "h6", "blockquote", "a", "hr", "code", "pre",
  "table", "thead", "tbody", "tr", "td", "th",
]);

/**
 * Allow-list sanitiser for job descriptions and blog HTML (no DOM in Workers).
 * Keeps basic formatting, strips every attribute except safe link hrefs.
 */
export function sanitizeHtml(input) {
  if (!input) return "";
  let v = String(input).trim();
  // Double-escaped markup ("&lt;p&gt;") → real markup.
  if (/&lt;\/?[a-z]/i.test(v)) {
    v = v
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  }
  // Plain text with blank lines → paragraphs.
  if (!/<\/?[a-z][^>]*>/i.test(v)) {
    return v
      .replace(/\r\n/g, "\n")
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter(Boolean)
      .map((b) => `<p>${esc(b).replace(/\n/g, "<br>")}</p>`)
      .join("\n");
  }
  v = v
    .replace(/<(script|style|iframe|object|embed|form|noscript|svg|template|button|select|textarea)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  return v.replace(/<(\/?)([a-z][a-z0-9]*)\b([^>]*)>/gi, (_m, slash, rawTag, attrs) => {
    let tag = rawTag.toLowerCase();
    if (tag === "h1") tag = "h2"; // the page already has its own <h1>
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (slash) return `</${tag}>`;
    if (tag === "a") {
      const href = /href\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "";
      return /^(https?:|mailto:)/i.test(href)
        ? `<a href="${esc(href)}" rel="nofollow noopener">`
        : "<a>";
    }
    return `<${tag}>`;
  });
}

/** Very small markdown → HTML (headings, lists, paragraphs, links, bold). */
export function markdownToHtml(md) {
  if (!md) return "";
  const inline = (s) =>
    esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" rel="noopener">$1</a>');
  return String(md)
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => {
      const b = block.trim();
      if (!b) return "";
      const h = /^(#{1,6})\s+(.*)$/.exec(b);
      if (h) {
        const level = Math.min(6, Math.max(2, h[1].length));
        return `<h${level}>${inline(h[2])}</h${level}>`;
      }
      if (/^[-*]\s+/.test(b)) {
        const items = b.split(/\n/).map((l) => l.replace(/^[-*]\s+/, "").trim()).filter(Boolean);
        return `<ul>${items.map((i) => `<li>${inline(i)}</li>`).join("")}</ul>`;
      }
      if (/^\d+\.\s+/.test(b)) {
        const items = b.split(/\n/).map((l) => l.replace(/^\d+\.\s+/, "").trim()).filter(Boolean);
        return `<ol>${items.map((i) => `<li>${inline(i)}</li>`).join("")}</ol>`;
      }
      return `<p>${inline(b).replace(/\n/g, "<br>")}</p>`;
    })
    .join("\n");
}

/** Timing-safe string comparison for publish secrets. */
export function safeEqual(a, b) {
  const ea = new TextEncoder().encode(String(a ?? ""));
  const eb = new TextEncoder().encode(String(b ?? ""));
  if (ea.length !== eb.length) return false;
  let diff = 0;
  for (let i = 0; i < ea.length; i++) diff |= ea[i] ^ eb[i];
  return diff === 0;
}

export const slugify = (s) =>
  String(s).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim()
    .replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 200);
