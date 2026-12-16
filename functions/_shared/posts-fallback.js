// Static blog fallback for D1 outages (e.g. free-tier rows-read quota
// exhausted on 2026-12-16, when /api/posts 500ed and /blog rendered blank).
//
// No published post content is recoverable from the repo (posts live only
// in D1, filled by the external publisher), so the fallback serves the
// site's own guide articles (functions/_shared/seo-data.js GUIDES, same
// content as /guides/:slug) in post shape. Used only when a D1 read
// throws; live posts return as soon as D1 does.
import { GUIDES } from "./seo-data.js";

const PUBLISHED_AT = "2026-12-15T00:00:00.000Z";

function guideMarkdown(g) {
  const parts = [g.intro];
  for (const sec of g.sections ?? []) {
    parts.push(`## ${sec.heading}`);
    for (const p of sec.paragraphs ?? []) parts.push(p);
    if (sec.list?.length) parts.push(sec.list.map((li) => `- ${li}`).join("\n"));
  }
  if (g.related?.length) {
    parts.push("## Related");
    parts.push(g.related.map((r) => `- [${r.label}](${r.to})`).join("\n"));
  }
  return parts.join("\n\n");
}

export const STATIC_POSTS = GUIDES.map((g) => ({
  id: `guide-${g.slug}`,
  slug: g.slug,
  title: g.title,
  excerpt: g.metaDescription,
  content_markdown: guideMarkdown(g),
  content_html: null,
  seo_title: g.metaTitle,
  meta_description: g.metaDescription,
  cover_image_url: null,
  author: "Eplicant Editorial Team",
  category: "Guides",
  tags: ["remote work", "guides"],
  citations: null,
  published_at: PUBLISHED_AT,
}));

/** List shape used by middleware listPosts / sitemap (slug,title,excerpt,published_at). */
export function staticPostsList(limit = 50) {
  return STATIC_POSTS.slice(0, limit).map(
    ({ slug, title, excerpt, published_at }) => ({ slug, title, excerpt, published_at })
  );
}

export function staticPost(slug) {
  return STATIC_POSTS.find((p) => p.slug === slug) ?? null;
}
