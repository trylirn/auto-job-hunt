// POST /api/public/posts — external blog publishing endpoint.
// Cloudflare port of supabase/functions/publish-post: Bearer
// env.BLOG_PUBLISH_KEY (timing-safe), same payload normalisation and
// validation, upsert into D1 posts by source_id (id/created_at preserved),
// 409 when the slug belongs to a different source_id, IndexNow ping.
import { submitIndexNow } from "../../_shared/indexnow.js";
import {
  asObj, bearerToken, blogUrl, corsHeaders, isHttpUrl, isValidPublishedAt,
  jsonResponse, normalizeTags, picker, secretOk, slugify, upsertPost,
  validateFields,
} from "../../_shared/publish.js";
import { SITE_URL } from "../../_shared/seo.js";

const ALLOW_HEADERS = "content-type, authorization, apikey";
const json = (body, status = 200) => jsonResponse(body, status, ALLOW_HEADERS);

export async function onRequest({ request, env }) {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(ALLOW_HEADERS) });
  }
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  if (!secretOk(bearerToken(request), env?.BLOG_PUBLISH_KEY)) {
    return json({ error: "Unauthorized" }, 401);
  }
  if (!env?.DB) return json({ error: "database_not_configured" }, 503);

  let raw;
  try {
    raw = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  // Accept the post at the top level or nested under a common key.
  const top = asObj(raw);
  const obj = asObj(top.post ?? top.article ?? top.data ?? top);
  const pick = picker(obj);
  const title = pick("title", "headline", "name");
  const rawSlug = pick("slug");

  const p = {
    source_id: pick("source_id", "id", "external_id", "guid"),
    title,
    slug: slugify(rawSlug ?? (title ? slugify(title) : "")) || undefined,
    content_html: pick("content_html", "html", "content"),
    content_markdown: pick("content_markdown", "markdown", "body", "text"),
    excerpt: pick("excerpt", "summary", "description"),
    seo_title: pick("seo_title", "meta_title"),
    meta_description: pick("meta_description"),
    cover_image_prompt: pick("cover_image_prompt", "image_prompt"),
    cover_image_url: obj.cover_image_url === null ? null : pick("cover_image_url"),
    author: pick("author", "author_name", "byline"),
    category: pick("category"),
    published_at: pick("published_at", "date", "date_published"),
    tags: normalizeTags(obj.tags),
    citations: Array.isArray(obj.citations) ? obj.citations : undefined,
  };

  const errors = validateFields(p, {
    source_id: { required: true, min: 1, max: 255 },
    title: { required: true, min: 1, max: 300 },
    slug: { required: true, max: 200 },
    content_html: { max: 500_000 },
    content_markdown: { max: 200_000 },
    excerpt: { max: 1000 },
    seo_title: { max: 300 },
    meta_description: { max: 500 },
    cover_image_prompt: { max: 2000 },
    cover_image_url: { max: 2000, check: isHttpUrl, message: "must be an HTTP(S) URL" },
    author: { max: 120 },
    category: { max: 100 },
    published_at: { check: isValidPublishedAt, message: "must be an ISO date or datetime" },
    tags: { array: true, max: 30, itemMax: 60 },
    citations: { array: true, max: 200 },
  });
  if (!p.content_html && !p.content_markdown) {
    (errors.content ||= []).push("content_html or content_markdown is required");
  }
  if (Object.keys(errors).length) {
    return json({ error: "validation_failed", details: errors }, 400);
  }

  const row = {
    source_id: p.source_id,
    title: p.title,
    slug: p.slug,
    content_html: p.content_html ?? null,
    content_markdown: p.content_markdown ?? null,
    excerpt: p.excerpt ?? null,
    seo_title: p.seo_title ?? null,
    meta_description: p.meta_description ?? null,
    cover_image_prompt: p.cover_image_prompt ?? null,
    author: p.author ?? "Editorial Team",
    category: p.category ?? "Career Advice",
    tags: p.tags ?? [],
    citations: p.citations ?? [],
  };
  // undefined = preserve existing value on update (see _shared/publish.js).
  if (p.cover_image_url !== undefined) row.cover_image_url = p.cover_image_url;
  if (p.published_at) row.published_at = p.published_at;

  let result;
  try {
    result = await upsertPost(env, row, "source_id");
  } catch (e) {
    console.error("publish-post upsert failed:", e);
    return json({ error: "database_error" }, 500);
  }
  if (result.conflict) {
    return json({ error: "slug_conflict", slug: p.slug }, 409);
  }

  // Tell Bing/IndexNow about the post and the blog index, unless scheduled ahead.
  if (!p.published_at || new Date(p.published_at) <= new Date()) {
    await submitIndexNow([blogUrl(p.slug), `${SITE_URL}/blog`]);
  }

  return json({ ok: true, url: blogUrl(p.slug) });
}
