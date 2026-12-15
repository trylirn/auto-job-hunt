# eplicant-cron Worker

Cloudflare Worker port of the active Supabase automation (ATS job fetch,
archive expired, cleanup old) running against the same D1 database as the
Pages site. Legacy aggregator sources are retired and Himalayas stays
paused, matching the Supabase `fetch-jobs` state.

## Schedule (UTC)

| Cron           | Task                                                                 |
| -------------- | -------------------------------------------------------------------- |
| `*/15 * * * *` | Fetch one rotating slice (of 4) of Greenhouse/Lever/Ashby/Breezy boards — every board once an hour |
| `17 3 * * *`   | Archive deadline-passed + office-required listings, unfeature expired, then delete old listings |

Board lists live in `src/ats-companies.js` (generated; regenerate with
`bun scripts/generate-cloudflare-data.mjs` from the repo root).

## Endpoints

- `GET /` — public health check (pings D1).
- `POST /run?task=fetch|archive|cleanup|all&slice=0..3` — manual run.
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
2. Apply migrations: `npx wrangler d1 migrations apply eplicant-db --remote`
   (from the repo root or this directory — both point at `../migrations`).
3. Set the secret: `npx wrangler secret put CRON_SECRET`
4. Deploy: `npx wrangler deploy` (from this directory).

IndexNow submissions use the public key file at
`public/8aac24519bd55434079e97180d8a080d.txt` on eplicant.com; keep the
file and the key in `src/index.js` in sync.
