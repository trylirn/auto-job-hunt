// POST /api/public/webhooks/publish-article — article publishing webhook.
// Cloudflare port of supabase/functions/publish-article: x-api-key or
// Bearer env.PUBLISH_SECRET_KEY (timing-safe), same payload normalisation,
// upsert into D1 posts by slug with source_id "article:<slug>"
// (id/created_at preserved). A slug owned by a different source_id is a
// 409, never a silent overwrite.
import {
  asObj, bearerToken, blogUrl, corsHeaders, isHttpUrl, isValidPublishedAt,
  jsonResponse, normalizeTags, picker, secretOk, slugify, upsertPost,
  validateFields,
} from "../../../_shared/publish.js";

const ALLOW_HEADERS = "content-type, x-api-key, authorization, apikey";
const json = (body, status = 200) => jsonResponse(body, status, ALLOW_HEADERS);

export async function onRequest({ request, env }) {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(ALLOW_HEADERS) });
  }
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const supplied = request.headers.get("x-api-key") || bearerToken(request);
  if (!secretOk(supplied, env?.PUBLISH_SECRET_KEY)) {
    return json({ error: "Unauthorized" }, 401);
  }
  if (!env?.DB) return json({ error: "database_not_configured" }, 503);

  let raw;
  try {
    raw = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  // Normalize the incoming payload so different senders work.
  const top = asObj(raw);
  let candidate = top.article ?? top.post ?? top.data ?? top.payload;
  if (typeof candidate === "string") {
    try { candidate = JSON.parse(candidate); } catch { /* ignore */ }
  }
  let art = asObj(candidate);
  if (Object.keys(art).length === 0) art = { ...top };
  const site = asObj(top.site);
  const pick = picker(art);
  const title = pick("title", "headline", "name");

  const a = {
    title,
    slug: pick("slug")?.toLowerCase() ?? (title ? slugify(title) : undefined),
    content_markdown: pick("content_markdown", "content", "markdown", "body", "text"),
    excerpt: pick("excerpt", "summary", "description"),
    seo_title: pick("seo_title", "meta_title"),
    meta_description: pick("meta_description"),
    cover_image_prompt: pick("cover_image_prompt", "image_prompt"),
    cover_image_url: pick("cover_image_url", "cover_image", "image_url", "featured_image"),
    category: pick("category"),
    author_name: pick("author_name", "author"),
    published_at: pick("published_at", "date", "date_published"),
    tags: normalizeTags(art.tags),
    citations: Array.isArray(art.citations) ? art.citations : undefined,
  };

  const errors = validateFields(a, {
    title: { required: true, min: 1, max: 300 },
    slug: {
      required: true, max: 200,
      pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      message: "must be lowercase words separated by hyphens",
    },
    content_markdown: { required: true, min: 1, max: 200_000 },
    excerpt: { max: 1000 },
    seo_title: { max: 300 },
    meta_description: { max: 500 },
    cover_image_prompt: { max: 2000 },
    cover_image_url: { max: 2000, check: isHttpUrl, message: "must be an HTTP(S) URL" },
    category: { max: 100 },
    author_name: { max: 120 },
    published_at: { check: isValidPublishedAt, message: "must be an ISO date or datetime" },
    tags: { array: true, max: 30, itemMax: 60 },
    citations: { array: true, max: 200 },
  });
  if (Object.keys(errors).length) {
    return json({ error: errors, received_keys: Object.keys(top) }, 400);
  }

  const row = {
    source_id: `article:${a.slug}`,
    slug: a.slug,
    title: a.title,
    content_markdown: a.content_markdown,
    content_html: null, // markdown is the source here; drop any stale HTML
    excerpt: a.excerpt ?? null,
    seo_title: a.seo_title ?? null,
    meta_description: a.meta_description ?? null,
    cover_image_prompt: a.cover_image_prompt ?? null,
    author: a.author_name || (typeof site.default_author === "string" && site.default_author) || "Editorial Team",
    category: a.category || (typeof site.default_category === "string" && site.default_category) || "Career Advice",
    tags: a.tags ?? [],
    citations: a.citations ?? [],
  };
  if (a.cover_image_url) row.cover_image_url = a.cover_image_url;
  if (a.published_at) row.published_at = a.published_at;

  let result;
  try {
    result = await upsertPost(env, row, "slug");
  } catch (e) {
    console.error("publish-article upsert failed:", e);
    return json({ error: "database_error" }, 500);
  }
  if (result.conflict) {
    return json({ error: "slug_conflict", slug: a.slug }, 409);
  }

  return json({ success: true, slug: a.slug, url: blogUrl(a.slug) });
}
