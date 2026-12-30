# eplicant-cron Worker

Cloudflare Worker port of the active Supabase automation (ATS job fetch,
archive expired, cleanup old) running against the same D1 database as the
Pages site. Legacy aggregator sources are retired and Himalayas stays
paused, matching the Supabase `fetch-jobs` state.

## Schedule (UTC)

| Cron           | Task                                                                 |
| -------------- | -------------------------------------------------------------------- |
| `0 * * * *` | Fetch **due** boards from the D1 registry (`ats_boards`, migration 0013): curated Greenhouse/Lever/Ashby/Breezy tier A every 2h, Common-Crawl-discovered boards (Greenhouse/Lever/Ashby/Workable/Personio/SmartRecruiters/Recruitee/Teamtailor/Breezy/BambooHR/Pinpoint/Homerun/Rippling) tier B 12h / zero-yield tier C 48h. 16 chained slices claim up to 150 due boards each (~2,400 boards/hour capacity) |
| `17 3 * * *`   | Archive deadline-passed + office-required listings, unfeature expired, then delete old listings |
| `12,52 0,2,4,6,8,10,12,14,16,18,20,22 * * *` + `32 1,3,5,7,9,11,13,15,17,19,21,23 * * *` | Post the newest unposted live job to Buffer/LinkedIn every 40 minutes (Isaac 2026-12-29; alternating even/odd UTC hours gives a true 40-minute gap, offset from the hourly :00 fetch; one per run, `shareNow`) |

Board lists: curated in `src/ats-companies.js`; discovered boards in
`src/ats-boards.generated.js`, regenerated with
`node scripts/discover-ats-boards.mjs` (Common Crawl URL-index slug
discovery, verified against each ATS vendor's public endpoint; no
RemJobs/LinkedIn/Crunchbase scraping). The Worker self-seeds the D1
registry from both lists and records per-board yield/failure backoff.
Cross-source dedupe uses canonical apply URL hash + fingerprint;
board jobs unseen for 7 days are archived by the daily archive task.

## Endpoints

- `GET /` — public health check (pings D1).
- `POST /run?task=fetch|archive|cleanup|buffer|all[&slice=0..15][&dry_run=1]` — manual run (`dry_run=1` previews the Buffer post without sending).
  Requires `Authorization: Bearer <secret>` where the secret is the
  Worker's `CRON_SECRET` (or `CRON_TOKEN`) secret. With neither set the
  endpoint fails closed (503). `task` defaults to `fetch`. For `fetch`:
  no `slice` starts the full 16-slice chain at slice 0 (all due boards);
  `slice=N` alone runs only that slice; `slice=N&chain=1&run=<id>` is the
  self-call form each chained slice uses to trigger slice N+1 (stops at
  slice 15 — no wrap-around, so chains cannot loop).

```bash
# Full fetch, all boards (chains slices 0-7):
curl -X POST "https://eplicant-cron.<account>.workers.dev/run?task=fetch" \
  -H "Authorization: Bearer $CRON_SECRET"
```

Every task run is logged best-effort to the `automation_runs` table
(migration `0002_phase2.sql`).

## Setup

1. Create D1 and put the real `database_id` in both `../wrangler.toml`
   (Pages) and `wrangler.toml` here, replacing `REPLACE_AFTER_D1_CREATE`.
   Both files must carry the **same** id for `eplicant-db`, binding `DB`;
   deploying with the placeholder fails.
2. Apply migrations: `npx wrangler d1 migrations apply eplicant-db --remote`
   (from the repo root or this directory — both point at `../migrations`).
   Migration `0002` is mandatory before the first fetch: its partial unique
   index on `(source, external_id)` is what `INSERT OR IGNORE` dedupes on,
   and the Worker refuses to fetch without it.
3. Set the secrets: `npx wrangler secret put CRON_SECRET` (required even
   for scheduled runs: the 2-hourly chain self-calls `/run` with this
   Bearer secret; `CRON_TOKEN` is an accepted alias) and
   `npx wrangler secret put BUFFER_ACCESS_TOKEN` (Buffer API token for the
   LinkedIn posts; without it the 40-minute Buffer cron fails closed and
   posts nothing). Migration `0003_buffer_social_posts.sql` must be applied
   before Buffer posting works — its `job_social_posts` table is the
   dedupe/claim record, one row per job+platform.
4. Deploy: `npx wrangler deploy` (from this directory).

Plan note (Workers Free): 331 boards / 8 slices = 40–42 board calls per
slice invocation. Breezy detail-page hydration only spends leftover fetch
budget (hard cap 44 fetch subrequests, reserving room for D1 batches, one
IndexNow call and the chain self-call), so a slice stays under the Free
plan's 50-subrequest-per-invocation limit — no Workers Paid needed. The
fetch response reports `fetch_subrequests`, `chain_run` and `chain_next`
so the budget and chain can be verified after deploy.

## First fetch + seed removal

Fresh start, no Supabase data: after deploy, trigger one full fetch
(no `slice` = chain covers all eight slices / every board; the
`0 */2 * * *` cron then repeats every 2 hours):

```bash
curl -X POST "https://eplicant-cron.<account>.workers.dev/run?task=fetch" \
  -H "Authorization: Bearer $CRON_SECRET"
```

The response is slice 0 (`chain_next: 1`); slices 1–7 follow via
self-calls. Check `automation_runs` for 8 `fetch` rows with the same
chain timing, each response's `per_source.*.inserted`, and
`SELECT source, COUNT(*) FROM jobs GROUP BY source;` in D1. Only after a
successful first fetch with real rows, remove the migration seeds:

```sql
DELETE FROM applications WHERE job_id = 'seed-1';
DELETE FROM jobs WHERE id = 'seed-1' AND source = 'seed';
DELETE FROM posts WHERE id = 'seed-post' AND slug = 'welcome-to-eplicant';
```

Then confirm `SELECT COUNT(*) FROM jobs WHERE source = 'seed';` returns 0.

IndexNow submissions use the public key file at
`public/8aac24519bd55434079e97180d8a080d.txt` on eplicant.com; keep the
file and the key in `src/index.js` in sync.
