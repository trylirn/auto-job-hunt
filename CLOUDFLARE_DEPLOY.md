# Eplicant on Cloudflare — exact deploy steps

Architecture (no Supabase):

- **Cloudflare Pages** project `eplicant`: React SPA (`dist/`) + Pages Functions
  (`functions/`: `/api/*`, publish endpoints, SEO middleware, dynamic
  sitemaps/robots/llms).
- **Cloudflare D1** database `eplicant-db`, binding name **`DB`** on both the
  Pages project and the Cron Worker.
- **Cloudflare Worker** `eplicant-cron` (`worker/`): Cron Triggers fetch jobs
  from Greenhouse/Lever/Ashby/Breezy boards every 15 minutes (8 rotating
  slices, every board ~2-hourly, Workers Free) and archive/clean expired listings daily.

> Important: uploading a zip in the Pages dashboard does **not** compile
> `functions/`. Deploy either by connecting the GitHub repo (recommended) or
> with Wrangler (`wrangler pages deploy dist`), which bundles Functions.

## 1. Create the D1 database

Dashboard: **Workers & Pages → D1 → Create database** → name `eplicant-db`
(location: Automatic). Copy the **Database ID**.

Apply the schema (either way):

- Dashboard: open `eplicant-db` → **Console**, paste and run
  `migrations/0001_cloudflare.sql`, then `migrations/0002_phase2.sql`.
- Or Wrangler: `wrangler d1 execute eplicant-db --remote --file=migrations/0001_cloudflare.sql`
  then the same for `0002_phase2.sql`.

## 2. Create the Pages project (Git, recommended)

Dashboard: **Workers & Pages → Create → Pages → Connect to Git** →
repo `trylirn/auto-job-hunt`, production branch `cloudflare-d1`.

Build settings:

- Framework preset: **None**
- Build command: `bun install && bun run build`
  (npm ci is broken by a pre-existing lockfile issue; use bun)
- Build output directory: `dist`
- Root directory: `/`

Then **Settings → Bindings → Add → D1 database**: variable name `DB`,
database `eplicant-db` (Production and Preview).

**Settings → Variables and Secrets** (Production): add encrypted secrets
(values only in Cloudflare, never in git/chat):

- `BLOG_PUBLISH_KEY` — Bearer key for `POST /api/public/posts`
- `PUBLISH_SECRET_KEY` — `x-api-key` for `POST /api/public/webhooks/publish-article`

Deploy. Verify the `*.pages.dev` URL: home, `/api/stats`, a job page,
`/blog`, `/sitemap.xml`, `/robots.txt`, `/llms.txt`.

Wrangler alternative (from repo root, after putting the real database ID in
`wrangler.toml`): `bun install && bun run build && wrangler pages deploy dist --project-name eplicant`

## 3. Deploy the Cron Worker

Dashboard: **Workers & Pages → Create → Worker** → name `eplicant-cron`,
then deploy `worker/` with Wrangler (dashboard editor cannot upload the
multi-file source): from `worker/`, put the real database ID in
`worker/wrangler.toml`, then `wrangler deploy`.

In the Worker settings:

- **Bindings → D1**: variable `DB` → `eplicant-db`
  (already declared in `worker/wrangler.toml`).
- **Variables and Secrets**: encrypted secret `CRON_SECRET`
  (manual trigger auth; scheduled runs need no secret).
- **Triggers → Cron Triggers** (declared in `worker/wrangler.toml`):
  `*/15 * * * *` (fetch-jobs slice) and `17 3 * * *` (archive + cleanup, UTC).

Manual test (replace the key; never commit it):

```
curl -X POST "https://eplicant-cron.<account>.workers.dev/run?task=fetch&slice=0" \
  -H "Authorization: Bearer <CRON_SECRET>"
curl -X POST "https://eplicant-cron.<account>.workers.dev/run?task=archive" \
  -H "Authorization: Bearer <CRON_SECRET>"
```

## 4. Attach the domain

Once eplicant.com nameservers point to Cloudflare and the zone is Active:
Pages project `eplicant` → **Custom domains** → add `eplicant.com` and
`www.eplicant.com`. The middleware 301-redirects www → apex.
Keep the existing MX/SPF email records in the zone untouched.

## 5. After go-live

- Search Console + Bing: resubmit `https://eplicant.com/sitemap.xml`,
  request indexing for home/blog/remote-jobs.
- Verify GA4 tag firing (already in `index.html`).
- Point the external blog agent at `POST https://eplicant.com/api/public/posts`
  with `Authorization: Bearer <BLOG_PUBLISH_KEY>` (upsert by `source_id`,
  returns `{ok,url}`), or the article webhook with `x-api-key`.
- Watch Worker logs (Workers → eplicant-cron → Logs) for the first
  fetch cycle; the board fills from ATS boards within the first ~2 hours.
- Rotate any secret that was ever shared in chat.

## Secrets summary (names only)

| Name | Where | Purpose |
|---|---|---|
| `BLOG_PUBLISH_KEY` | Pages | `POST /api/public/posts` Bearer auth |
| `PUBLISH_SECRET_KEY` | Pages | publish-article webhook `x-api-key` |
| `CRON_SECRET` | Cron Worker | manual `/run` trigger auth |

No other secrets are required: ATS board APIs are public, IndexNow uses the
public key file in `public/`, and ReliefWeb/legacy aggregators are retired.
