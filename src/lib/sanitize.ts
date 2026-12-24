import DOMPurify from "dompurify";

// Sanitize untrusted HTML before injecting via dangerouslySetInnerHTML.
// Any newly-submitted job description is user-controlled until the AI
// cleanup pass runs, so treat all rich-text content as untrusted.
export function sanitizeHtml(html: string | null | undefined): string {
  if (!html) return "";
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["p","br","ul","ol","li","strong","b","em","i","u","h2","h3","h4","h5","h6","blockquote","a","hr","code","pre","table","thead","tbody","tr","td","th"],
    ALLOWED_ATTR: ["href", "rel"],
  });
}

const ESCAPED_TAG = /&lt;\/?[a-z][\s\S]*?&gt;/i;

/** Feeds append their own credit line ("Originally posted on <a>Himalayas</a>").
 * We never surface aggregator attribution, so strip those trailers. */
export function stripSourceAttribution(value: string): string {
  return value
    .replace(
      /<p[^>]*>\s*(?:originally\s+posted|first\s+posted|posted|apply|view\s+this\s+job|source)[^<]{0,40}on\b[\s\S]{0,300}?<\/p>/gi,
      ""
    )
    .replace(
      /(?:originally\s+posted|first\s+posted)\s+on\s+(?:<a[^>]*>[\s\S]*?<\/a>|[A-Za-z0-9.\- ]{0,40})/gi,
      ""
    )
    .trim();
}

/** Some feeds ship double-escaped markup ("&lt;p&gt;Text&lt;/p&gt;") which would
 * otherwise render as literal, unreadable text. Decode it back to real HTML. */
function decodeEscapedMarkup(value: string): string {
  if (!ESCAPED_TAG.test(value)) return value;
  const el = document.createElement("textarea");
  el.innerHTML = value;
  return el.value;
}


const HTML_TAG = /<\/?(p|div|br|ul|ol|li|h[1-6]|table|section|article|span|strong|em|blockquote|pre)\b[^>]*>/i;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// --- Job description formatting (mirror of functions/_shared/html.js; keep in sync) ---
const BULLET = /^[•·▪◦●○\-*–—]\s+/;
const LONE_BULLET = /^[•·▪◦●○\-*–—]$/;
const NUMBERED = /^\d{1,3}[.)]\s+/;
const KNOWN_HEADING = /^(about( us| the (role|team|company|job))?|the role|role overview|overview|responsibilities|key responsibilities|what you.ll (be doing|do)|what you will (be doing|do)|your (role|responsibilities|mission)|requirements?|qualifications?|what we.re looking for|who you are|skills( & experience)?|experience|benefits|perks( & benefits)?|compensation( & benefits)?|salary|how to apply|apply( now)?|nice to have|preferred qualifications?|minimum qualifications?|basic qualifications?|equal opportunity.*|diversity.*|our (mission|values|culture)|the team|day[- ]to[- ]day|in this role|you will|you.ll|we offer|what we offer|why join.*|location|about grafana labs)$/i;

function inlineFormat(text: string, stripLinks: boolean) {
  let t = escapeHtml(text);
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

function headingLevel(line: string) {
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
function formatPlainDescription(input: string, stripLinks: boolean) {
  const lines = String(input).replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ")
    .split("\n").map((l) => l.trim());
  const out = [];
  let list: { tag: string; items: string[] } | null = null;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) out.push(`<p>${inlineFormat(para.join(" "), stripLinks)}</p>`);
    para = [];
  };
  const flushList = () => {
    if (list?.items.length)
      out.push(`<${list.tag}>${list.items.map((i) => `<li>${inlineFormat(i, stripLinks)}</li>`).join("")}</${list.tag}>`);
    list = null;
  };
  const addItem = (tag: string, text: string) => {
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
function normalizeDescriptionHtml(v: string) {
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



/** Remove repeated employer boilerplate blocks without rewriting the text.
 * Exact duplicate paragraphs/headings/list items keep first occurrence;
 * very short repeated phrases are left alone. */
export function dedupeDescriptionHtml(html: string): string {
  const seen = new Set();
  return String(html ?? "").replace(/<(p|h2|h3|h4|li)>([\s\S]*?)<\/\1>/gi, (m, tag, inner) => {
    const text = inner.replace(/<[^>]+>/g, " ").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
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

/**
 * Parse HTML/markdown/plain-text descriptions into structured, sanitised
 * HTML: headings, paragraphs and real lists (never lone "•" lines).
 * stripLinks removes every link for non-members.
 */
export function renderDescriptionHtml(
  content: string | null | undefined,
  { stripLinks = false }: { stripLinks?: boolean } = {}
): string {
  if (!content) return "";
  const value = stripSourceAttribution(decodeEscapedMarkup(content)).trim();
  if (!value) return "";
  if (!HTML_TAG.test(value)) return sanitizeHtml(dedupeDescriptionHtml(formatPlainDescription(value, stripLinks)));
  let html = normalizeDescriptionHtml(value);
  if (stripLinks) {
    html = html
      .replace(/<a\s[^>]*href=["'](?:https?:|mailto:)[^"']*["'][^>]*>/gi, "<a>")
      .replace(/\b(?:https?:\/\/|www\.)[^\s<]+/gi, "");
  }
  return sanitizeHtml(dedupeDescriptionHtml(html));
}
