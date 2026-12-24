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

const BULLET = /^[•·▪◦●○\-*–—]\s+/;
const LONE_BULLET = /^[•·▪◦●○\-*–—]$/;
const NUMBERED = /^\d{1,3}[.)]\s+/;
const KNOWN_HEADING = /^(about( us| the (role|team|company|job))?|the role|role overview|overview|responsibilities|key responsibilities|what you.ll (be doing|do)|what you will (be doing|do)|your (role|responsibilities|mission)|requirements?|qualifications?|what we.re looking for|who you are|skills( & experience)?|experience|benefits|perks( & benefits)?|compensation( & benefits)?|salary|how to apply|apply( now)?|nice to have|preferred qualifications?|minimum qualifications?|basic qualifications?|equal opportunity.*|diversity.*|our (mission|values|culture)|the team|day[- ]to[- ]day|in this role|you will|you.ll|we offer|what we offer|why join.*|location|about grafana labs)$/i;

function inlineFormat(text, stripLinks) {
  let t = esc(text);
  t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|mailto:[^)\s]+)\)/g,
    (_m, label, url) => stripLinks ? label : `<a href="${url}" rel="nofollow noopener">${label}</a>`);
  t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
       .replace(/__([^_]+)__/g, "<strong>$1</strong>")
       .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
       .replace(/`([^`]+)`/g, "<code>$1</code>");
  if (stripLinks) {
    t = t.replace(/\b(?:https?:\/\/|www\.)[^\s<]+/gi, "").replace(/\s{2,}/g, " ");
  } else {
    t = t.replace(/(^|[\s(])((?:https?:\/\/)[^\s<)]+)/g,
      '$1<a href="$2" rel="nofollow noopener">$2</a>');
  }
  return t.trim();
}

function headingLevel(line) {
  const md = /^(#{1,6})\s+(.+)$/.exec(line);
  if (md) return { level: Math.min(4, Math.max(2, md[1].length)), text: md[2].trim() };
  const bold = /^\*\*(.+)\*\*:?$/.exec(line);
  if (bold && bold[1].length <= 90) return { level: 3, text: bold[1].trim() };
  const clean = line.replace(/:$/, "").trim();
  if (line.length <= 90 && KNOWN_HEADING.test(clean)) return { level: 3, text: clean };
  if (line.length <= 70 && /:$/.test(line) && !/[.!?]$/.test(clean) &&
      clean.split(/\s+/).length <= 9) return { level: 3, text: clean };
  return null;
}

/** Plain-text / markdown job description -> structured HTML.
 * Fixes feed flattening where list items became a lone "•" paragraph
 * followed by the item text in its own paragraph. */
export function formatPlainDescription(input, { stripLinks = false } = {}) {
  const lines = String(input).replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ")
    .split("\n").map((l) => l.trim());
  const out = [];
  let list = null; // {tag, items}
  let para = [];
  const flushPara = () => {
    if (para.length) out.push(`<p>${inlineFormat(para.join(" "), stripLinks)}</p>`);
    para = [];
  };
  const flushList = () => {
    if (list?.items.length)
      out.push(`<${list.tag}>${list.items.map((i) => `<li>${inlineFormat(i, stripLinks)}</li>`).join("")}</${list.tag}>`);
    list = null;
  };
  const addItem = (tag, text) => {
    flushPara();
    if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
    list.items.push(text);
  };
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (!line) { flushPara(); continue; }
    if (LONE_BULLET.test(line)) {
      // Merge with next non-empty line as one list item.
      let j = i + 1;
      while (j < lines.length && !lines[j]) j++;
      if (j < lines.length && !headingLevel(lines[j])) {
        addItem("ul", lines[j].replace(BULLET, ""));
        i = j;
      }
      continue;
    }
    const h = headingLevel(line);
    if (h) {
      flushPara(); flushList();
      out.push(`<h${h.level}>${inlineFormat(h.text, stripLinks)}</h${h.level}>`);
      continue;
    }
    if (BULLET.test(line)) { addItem("ul", line.replace(BULLET, "")); continue; }
    if (NUMBERED.test(line)) { addItem("ol", line.replace(NUMBERED, "")); continue; }
    if (list && para.length === 0 && lines[i - 1] !== "" && !headingLevel(line)) {
      // Wrapped continuation of the previous list item.
      list.items[list.items.length - 1] += ` ${line}`;
      continue;
    }
    flushList();
    para.push(line);
  }
  flushPara(); flushList();
  return out.join("\n");
}

/** Normalise feed HTML: lone-bullet paragraphs, bullet paragraphs -> lists,
 * empty blocks, div/span wrappers. Runs before allow-list sanitising. */
export function normalizeDescriptionHtml(v) {
  let s = String(v);
  s = s.replace(/<(script|style|iframe|object|embed|form|noscript|svg|template|button|select|textarea)\b[\s\S]*?<\/\1>/gi, "")
       .replace(/<!--[\s\S]*?-->/g, "");
  // <p>•</p><p>Item</p> and <li><p>Item</p></li> flattening artefacts.
  s = s.replace(/<p[^>]*>\s*[•·▪◦●○\-*–—]\s*<\/p>\s*<p[^>]*>([\s\S]*?)<\/p>/gi,
      "<ul><li>$1</li></ul>");
  s = s.replace(/<li[^>]*>\s*<p[^>]*>([\s\S]*?)<\/p>\s*<\/li>/gi, "<li>$1</li>");
  s = s.replace(/<p[^>]*>\s*[•·▪◦●○]\s+([\s\S]*?)<\/p>/gi, "<ul><li>$1</li></ul>");
  s = s.replace(/<\/ul>\s*<ul>/gi, "").replace(/<\/ol>\s*<ol>/gi, "");
  s = s.replace(/<div[^>]*>/gi, "<p>").replace(/<\/div>/gi, "</p>");
  s = s.replace(/<p[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, "");
  s = s.replace(/<h1\b[^>]*>/gi, "<h2>").replace(/<\/h1>/gi, "</h2>");
  return s;
}

/**
 * Allow-list sanitiser for job descriptions and blog HTML (no DOM in Workers).
 * Keeps basic formatting, strips every attribute except safe link hrefs.
 * Plain text/markdown is structured first (headings, lists, paragraphs).
 * stripLinks unwraps/removes every link (members-only apply links).
 */
export function sanitizeHtml(input, { stripLinks = false } = {}) {
  if (!input) return "";
  let v = String(input).trim();
  if (/&lt;\/?[a-z]/i.test(v)) {
    v = v.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  }
  if (!/<\/?[a-z][^>]*>/i.test(v)) return dedupeDescriptionHtml(formatPlainDescription(v, { stripLinks }));
  v = normalizeDescriptionHtml(v);
  const clean = v.replace(/<(\/?)([a-z][a-z0-9]*)\b([^>]*)>/gi, (_m, slash, rawTag, attrs) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (slash) return `</${tag}>`;
    if (tag === "a") {
      if (stripLinks) return "<a>";
      const href = /href\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "";
      return /^(https?:|mailto:)/i.test(href)
        ? `<a href="${esc(href)}" rel="nofollow noopener">` : "<a>";
    }
    return `<${tag}>`;
  });
  const deduped = dedupeDescriptionHtml(clean);
  return stripLinks
    ? deduped.replace(/\b(?:https?:\/\/|www\.)[^\s<]+/gi, "")
    : deduped;
}


/** Remove repeated employer boilerplate blocks without rewriting the text.
 * Exact duplicate paragraphs/headings/list items keep first occurrence;
 * very short repeated phrases are left alone. */
export function dedupeDescriptionHtml(html) {
  const seen = new Set();
  return String(html ?? "").replace(/<(p|h2|h3|h4|li)>([\s\S]*?)<\/\1>/gi, (m, tag, inner) => {
    const text = stripHtml(inner).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const min = tag.toLowerCase().startsWith("h") ? 4 : tag.toLowerCase() === "li" ? 8 : 80;
    if (text.length < min) return m;
    const key = `${tag.toLowerCase()}:${text.replace(/\s+/g, "")}`;
    if (seen.has(key)) return "";
    seen.add(key);
    return m;
  }).replace(/<h[234]>[^<]*(?:benefits|support(?:s|ing)?[^<]*(?:employees|team|you)|perks)[^<]*<\/h[234]>\s*<(?:ul|ol)>\s*<\/(?:ul|ol)>/gi, "")
    .replace(/<ul>\s*<\/ul>|<ol>\s*<\/ol>/gi, "")
    .replace(/<h[234]>[^<]*(?:benefits|support(?:s|ing)?[^<]*(?:employees|team|you)|perks)[^<]*<\/h[234]>\s*(?=<h[234]>|$)/gi, "");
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
