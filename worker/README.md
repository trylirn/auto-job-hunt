# eplicant-cron Worker

Cloudflare Worker port of the active Supabase automation (ATS job fetch,
archive expired, cleanup old) running against the same D1 database as the
Pages site. Legacy aggregator sources are retired and Himalayas stays
paused, matching the Supabase `fetch-jobs` state.

## Schedule (UTC)

| Cron           | Task                                                                 |
| -------------- | -------------------------------------------------------------------- |
| `*/15 * * * *` | Fetch one rotating slice (of 8, ~41 boards) of Greenhouse/Lever/Ashby/Breezy boards — every board once per ~2 hours |
| `17 3 * * *`   | Archive deadline-passed + office-required listings, unfeature expired, then delete old listings |

Board lists live in `src/ats-companies.js` (generated; regenerate with
`bun scripts/generate-cloudflare-data.mjs` from the repo root).

## Endpoints

- `GET /` — public health check (pings D1).
- `POST /run?task=fetch|archive|cleanup|all&slice=0..7` — manual run.
  Requires `Authorization: Bearer <secret>` where the secret is the
  Worker's `CRON_SECRET` (or `CRON_TOKEN`) secret. With neither set the
  endpoint fails closed (503). `slice` defaults to the current
  quarter-hour; `task` defaults to `fetch`.

```bash
curl -X POST "https://eplicant-cron.<account>.workers.dev/run?task=fetch&slice=0" \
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
3. Set the secret: `npx wrangler secret put CRON_SECRET`
   (the only secret this Worker needs; `CRON_TOKEN` is an accepted alias,
   not an additional requirement).
4. Deploy: `npx wrangler deploy` (from this directory).

Plan note (Workers Free): 331 boards / 8 slices = 40–42 board calls per
15-minute run. Breezy detail-page hydration only spends leftover fetch
budget (hard cap 44 fetch subrequests, reserving room for D1 batches and
one IndexNow call), so a slice stays under the Free plan's
50-subrequest-per-invocation limit. Trade-off vs Workers Paid: each board
is checked every ~2 hours instead of hourly. The fetch response reports
`fetch_subrequests` so the budget can be verified after deploy.

## First fetch + seed removal

Fresh start, no Supabase data: after deploy, trigger all eight slices once
(each board is then covered; the `*/15` cron keeps rotating every ~2 hours):

```bash
for s in 0 1 2 3 4 5 6 7; do
  curl -X POST "https://eplicant-cron.<account>.workers.dev/run?task=fetch&slice=$s" \
    -H "Authorization: Bearer $CRON_SECRET"
done
```

Check each response's `per_source.*.inserted` and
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
