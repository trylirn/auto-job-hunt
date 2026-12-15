// Shared helpers for the external blog publish endpoints
// (functions/api/public/posts.js and .../webhooks/publish-article.js).
// Validation/normalisation mirrors supabase/functions/publish-post and
// publish-article; storage is D1 `posts` (incl. cover_image_prompt from
// migration 0002). Secret values come from env only, never from code.
import { safeEqual, slugify } from "./html.js";
import { SITE_URL } from "./seo.js";

export { slugify };

export const corsHeaders = (allowHeaders) => ({
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": allowHeaders,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
});

export const jsonResponse = (body, status, allowHeaders) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(allowHeaders), "Content-Type": "application/json" },
  });

/** Bearer token from the Authorization header, or "" when absent. */
export function bearerToken(request) {
  const auth = request.headers.get("authorization") || "";
  const m = /^Bearer\s+(.+)$/i.exec(auth.trim());
  return m ? m[1].trim() : "";
}

/** Timing-safe check of a supplied secret against the env value. */
export function secretOk(supplied, expected) {
  return !!expected && !!supplied && safeEqual(supplied, expected);
}

export const asObj = (v) =>
  v && typeof v === "object" && !Array.isArray(v) ? v : {};

/** First non-empty string among alias keys. */
export function picker(obj) {
  return (...keys) => {
    for (const k of keys) {
      const v = obj[k];
      if (typeof v === "string" && v.trim() !== "") return v.trim();
    }
    return undefined;
  };
}

/** tags: array as-is, comma string split, anything else undefined. */
export function normalizeTags(value) {
  if (typeof value === "string") {
    return value.split(",").map((t) => t.trim()).filter(Boolean);
  }
  return Array.isArray(value) ? value : undefined;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_RE =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;

export function isValidPublishedAt(value) {
  if (DATE_RE.test(value)) return !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
  return DATETIME_RE.test(value) && !Number.isNaN(Date.parse(value));
}

export function isHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Field validator mirroring the zod schemas in the Supabase functions.
 * spec: { field: { required?, min?, max?, pattern?, check?, message? } }
 * Returns { errors } — empty object when valid.
 */
export function validateFields(values, spec) {
  const errors = {};
  const add = (field, message) => {
    (errors[field] ||= []).push(message);
  };
  for (const [field, rule] of Object.entries(spec)) {
    const v = values[field];
    if (v === undefined || v === null) {
      if (rule.required) add(field, "Required");
      continue;
    }
    if (rule.array) {
      if (!Array.isArray(v)) {
        add(field, "Expected an array");
        continue;
      }
      if (rule.max != null && v.length > rule.max) {
        add(field, `Too many items (max ${rule.max})`);
      }
      if (rule.itemMax != null && v.some((i) => typeof i !== "string" || i.length > rule.itemMax)) {
        add(field, `Items must be strings of at most ${rule.itemMax} characters`);
      }
      continue;
    }
    if (typeof v !== "string") {
      add(field, "Expected a string");
      continue;
    }
    if (rule.min != null && v.trim().length < rule.min) add(field, "Too short");
    if (rule.max != null && v.length > rule.max) add(field, `Too long (max ${rule.max})`);
    if (rule.pattern && !rule.pattern.test(v)) add(field, rule.message || "Invalid format");
    if (rule.check && !rule.check(v)) add(field, rule.message || "Invalid value");
  }
  return errors;
}

// Columns written by the publish endpoints. `undefined` in a row means
// "preserve the existing value on update" (cover_image_url, published_at);
// every other field is written as-is (null clears it), like the Supabase upserts.
const POST_COLUMNS = [
  "source_id", "slug", "title", "excerpt", "content_markdown", "content_html",
  "seo_title", "meta_description", "cover_image_url", "cover_image_prompt",
  "author", "category", "tags", "citations", "published_at",
];

/**
 * Upsert a post by source_id (identity "source_id") or by slug
 * (identity "slug"), preserving id and created_at of an existing row.
 * A slug already owned by a different source_id is a conflict, never an
 * overwrite. Returns { ok: true, id, created } or { conflict: true }.
 */
export async function upsertPost(env, row, identity) {
  const db = env.DB;
  const bySource = row.source_id
    ? await db.prepare("SELECT id, source_id, slug FROM posts WHERE source_id = ?")
        .bind(row.source_id).first()
    : null;
  const bySlug = await db.prepare("SELECT id, source_id, slug FROM posts WHERE slug = ?")
    .bind(row.slug).first();

  const existing = identity === "slug" ? bySlug : bySource;
  // Slug owned by somebody else (a different source_id, or — when upserting
  // by slug — a row that already carries a different source_id identity).
  if (bySlug && (!existing || bySlug.id !== existing.id)) return { conflict: true };
  if (
    identity === "slug" && bySlug && bySlug.source_id &&
    row.source_id && bySlug.source_id !== row.source_id
  ) {
    return { conflict: true };
  }

  const now = new Date().toISOString();
  const values = { ...row };
  if (values.published_at === undefined) values.published_at = existing ? undefined : now;
  if (values.cover_image_url === undefined && !existing) values.cover_image_url = null;
  values.tags = JSON.stringify(values.tags ?? []);
  values.citations = JSON.stringify(values.citations ?? []);

  try {
    if (existing) {
      const sets = POST_COLUMNS.filter((c) => values[c] !== undefined);
      await db
        .prepare(`UPDATE posts SET ${sets.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`)
        .bind(...sets.map((c) => values[c] ?? null), existing.id)
        .run();
      return { ok: true, id: existing.id, created: false };
    }
    const id = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO posts (id, ${POST_COLUMNS.join(", ")}, created_at)
         VALUES (?, ${POST_COLUMNS.map(() => "?").join(", ")}, ?)`
      )
      .bind(id, ...POST_COLUMNS.map((c) => values[c] ?? null), now)
      .run();
    return { ok: true, id, created: true };
  } catch (e) {
    // Unique-constraint race (slug/source_id taken between check and write).
    if (/unique|constraint/i.test(String(e?.message || e))) return { conflict: true };
    throw e;
  }
}

export const blogUrl = (slug) => `${SITE_URL}/blog/${slug}`;
