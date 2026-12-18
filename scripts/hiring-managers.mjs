// Conservative hiring-manager extraction from a company's own pages.
// Only people whose published title is a hiring/talent/people-leadership
// role are returned; names/titles must appear together on the page
// (JSON-LD Person, "Name — Title", or name line followed by title line).
// Nothing is inferred beyond what the page states.
const TITLE_RE = /\b(hiring manager|head of (?:talent(?: acquisition)?|recruiting|recruitment|people)|talent acquisition (?:lead|manager|director|head)|recruiting (?:lead|manager|director|head)|recruitment (?:lead|manager|director|head)|chief people officer|vp,? (?:of )?people|vice president,? (?:of )?people|people (?:lead|director)|director of (?:talent|recruiting|people))\b/i;
const NAME_RE = /^[A-Z][a-zà-ÿ'’-]+(?: [A-Z][a-zà-ÿ'’-]+){1,3}$/;
const BAD_NAME = /\b(our|the|team|people|talent|hiring|careers|jobs|about|meet|leadership|company|join|work|life|culture|open|roles|cloud|view|see|all)\b/i;

const decode = (s) => s
  .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;|&apos;/g, "'")
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));

export function isHiringTitle(title) { return TITLE_RE.test(title || ''); }

export function extractHiringManagers(html, sourceUrl = null) {
  if (!html) return [];
  const found = new Map();
  const add = (name, title, linkedin_url = null) => {
    name = decode(String(name || '')).trim().replace(/\s+/g, ' ');
    title = decode(String(title || '')).trim().replace(/\s+/g, ' ').replace(/[.|]+$/, '');
    if (!NAME_RE.test(name) || BAD_NAME.test(name) || !isHiringTitle(title)) return;
    if (title.length > 80) return;
    let k = name.toLowerCase();
    // Same person listed with and without a middle name (e.g. Marisa
    // Alves Pereira / Marisa Pereira) is one contact, not two.
    const parts = k.split(' ');
    for (const key of found.keys()) {
      const kp = key.split(' ');
      if (kp[0] === parts[0] && kp.at(-1) === parts.at(-1)) { k = key; break; }
    }
    const prev = found.get(k);
    found.set(k, { name, title: prev?.title || title,
      linkedin_url: linkedin_url || prev?.linkedin_url || null,
      email: null, email_label: null,
      source: sourceUrl ? `company website (${sourceUrl})` : 'company website' });
  };

  // JSON-LD / embedded JSON: name + jobTitle in either order, close together.
  for (const m of html.matchAll(/"name"\s*:\s*"([^"]{3,60})"[\s\S]{0,300}?"jobTitle"\s*:\s*"([^"]{3,80})"/g)) add(m[1], m[2]);
  for (const m of html.matchAll(/"jobTitle"\s*:\s*"([^"]{3,80})"[\s\S]{0,300}?"name"\s*:\s*"([^"]{3,60})"/g)) add(m[2], m[1]);

  // Visible text lines.
  const text = decode(html
    .replace(/<script[\s\S]*?<\/script>/gi, '\n')
    .replace(/<style[\s\S]*?<\/style>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6]|span|a|td|section|article)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' '));
  const lines = text.split('\n').map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const pair = line.match(/^([A-Z][a-zà-ÿ'’-]+(?: [A-Z][a-zà-ÿ'’-]+){1,3})\s*(?:—|–|-|\||,)\s*(.{3,80})$/);
    // "Name / Title / @ OtherCompany" is a customer testimonial, not staff.
    const testimonial = /^@/.test(lines[i + 1] || '') || /^@/.test(lines[i + 2] || '');
    if (pair && !testimonial) add(pair[1], pair[2]);
    if (!testimonial && NAME_RE.test(line) && lines[i + 1] && lines[i + 1].length <= 80) add(line, lines[i + 1]);
  }

  // LinkedIn profile links whose anchor text is the person's name.
  for (const m of html.matchAll(/href=["'](https?:\/\/(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9\-_%]+)["'][^>]*>([^<]{3,60})</gi)) {
    const name = decode(m[2]).trim();
    const hit = found.get(name.toLowerCase());
    if (hit) hit.linkedin_url ??= m[1];
  }
  return [...found.values()].slice(0, 3);
}
