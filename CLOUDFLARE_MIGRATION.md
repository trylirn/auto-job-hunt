# Eplicant: Supabase → Cloudflare (branch cloudflare-d1, not deployed)

## Audit
- Frontend used Supabase only as database REST: jobs (list/search/filters/detail/similar/stats/locations/salary/submit), posts (blog), newsletters (latest). No user auth UI, no storage buckets, no realtime in src/.
- Tables in migrations: jobs, newsletters, job_submissions, app_secrets, job_social_posts (+ posts used by blog/external publisher).
- 14 Supabase edge functions: fetch-jobs, archive/cleanup, clean/reclassify/fix-*, generate-newsletter, publish-article/post, post-to-buffer/socials, db-backup, sitemap. fetch-jobs/archive/cleanup/publish/sitemap ported in phase 2 (below); AI clean/reclassify, newsletter generation, social posting and db-backup not ported.
- Netlify SEO renderer + publish redirects ported to Pages Functions in phase 2.

## Implemented core
- Cloudflare Pages + Pages Functions `functions/api/[[path]].js`, D1 binding `DB`.
- `migrations/0001_cloudflare.sql`: jobs/posts/newsletters/users/sessions/applications + minimal seed (1 job, 1 post). Fresh clean data.
- API: GET /api/jobs (search/titleAny/type/location/date/listing/category/region/pagination), GET /api/jobs/:id-or-slug, POST /api/jobs (post job), /api/stats, /api/locations, /api/salary, /api/posts[/:slug], /api/newsletter.
- Auth (new, practical): email/password, PBKDF2-SHA256 100k iterations + per-user salt, opaque session token stored hashed in D1, HttpOnly Secure SameSite=Lax cookie, 30 days. POST /api/auth/register|login|logout, GET /api/auth/me. No email verification/password reset yet (needs email provider).
- Applications API: POST /api/jobs/:id/apply (signed-in), GET /api/me/applications. No frontend UI yet — Apply buttons still external links as before.
- Frontend hooks/pages switched from supabase-js to fetch `/api/*` (`src/lib/api.ts`). Sensitive job columns (submitter_email/payment) never returned by API.
- `wrangler.toml` with D1 binding placeholder ID; `public/_redirects` SPA fallback.
- R2 not needed (no uploads/storage in current app; logos are external URLs).

## Phase 2 (automation + SEO, implemented)
- Cron Worker `worker/` (eplicant-cron): fetch-jobs ATS boards (Greenhouse/Lever/Ashby/Breezy, 331 boards, 4 slices every 15 min), archive expired/office-required, cleanup old, IndexNow pings, automation_runs logging. Manual POST /run Bearer CRON_SECRET.
- Publish endpoints: POST /api/public/posts (Bearer BLOG_PUBLISH_KEY, upsert source_id), POST /api/public/webhooks/publish-article (x-api-key PUBLISH_SECRET_KEY, upsert slug).
- SEO middleware functions/_middleware.js: meta/OG/JSON-LD, bot prerender, 301/404/410, dynamic sitemap index/pages/jobs/blog, robots.txt, llms.txt/llm.txt.
- migrations/0002_phase2.sql: unique(source,external_id), cover_image_prompt, indexes, automation_runs.
- Generated data: scripts/generate-cloudflare-data.mjs regenerates functions/_shared/seo-data.js + worker/src/ats-companies.js from src/ + ATS list.

## Deploy steps
See CLOUDFLARE_DEPLOY.md for exact dashboard steps. Summary: create D1 eplicant-db, apply migrations 0001+0002, Pages project from Git branch cloudflare-d1 (bun build, dist) with DB binding + BLOG_PUBLISH_KEY/PUBLISH_SECRET_KEY secrets, deploy worker/ with DB binding + CRON_SECRET, attach domains.

## Risks / deferred
- Empty board at launch until fetch-jobs automation is ported to Workers Cron or jobs are submitted manually. This is the biggest gap.
- publish-article/publish-post external blog endpoints need porting with Bearer secret before external agent can post.
- Sitemap/SEO prerender (Netlify) not ported; SPA only.
- No password reset/email verification, no admin UI/moderation (submissions go live immediately, as before — spam risk; add Turnstile + moderation).
- package-lock is broken for npm ci (missing @esbuild/win32-x64 entry) — pre-existing.
- Supabase code/functions remain in repo for reference; remove after Cloudflare verified.

Build verified: `bun install && bun run build` passes (dist ~1.0MB JS). npm ci fails pre-existing lockfile issue; use bun.
