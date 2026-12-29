# Eplicant on Cloudflare — exact deploy steps

Architecture (no Supabase):

- **Cloudflare Pages** project `eplicant`: React SPA (`dist/`) + Pages Functions
  (`functions/`: `/api/*`, publish endpoints, SEO middleware, dynamic
  sitemaps/robots/llms).
- **Cloudflare D1** database `eplicant-db`, binding name **`DB`** on both the
  Pages project and the Cron Worker.
- **Cloudflare Worker** `eplicant-cron` (`worker/`): Cron Trigger fetches jobs
  from all Greenhouse/Lever/Ashby/Breezy boards every 2 hours (one event
  chains 8 slice invocations via a `SELF` service binding, Workers Free)
  and archives/cleans expired listings daily.

> Important: uploading a zip in the Pages dashboard does **not** compile
> `functions/`. Deploy either by connecting the GitHub repo (recommended) or
> with Wrangler (`wrangler pages deploy dist`), which bundles Functions.
> For a dashboard upload, use `scripts/package-dashboard-zip.sh [out.zip]`:
> it zips the `dist/` contents at the zip root plus `_worker.js` (the
> Functions bundled from `scripts/worker-entry.js`, Pages advanced mode),
> so `/api/*` and the SEO middleware ship with the upload. A zip with a
> `dist/` prefix or a raw `functions/` folder is the source package
> (`scripts/package-cloudflare.sh`), not a dashboard deployment.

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
- **Bindings → Service binding**: variable `SELF` → service
  `eplicant-cron` (itself; declared in `worker/wrangler.toml`) — the
  2-hourly fetch chains its 8 slices through this binding.
- **Variables and Secrets**: encrypted secrets `CRON_SECRET`
  (manual trigger auth, and the Bearer secret the scheduled chain uses
  for its slice self-calls — required) and `BUFFER_ACCESS_TOKEN`
  (Buffer API token; without it the 45-minute LinkedIn cron fails
  closed). Apply `migrations/0003_buffer_social_posts.sql` to D1 first.
- **Triggers → Cron Triggers** (declared in `worker/wrangler.toml`):
  `0 */2 * * *` (fetch all boards, chained slices),
  `17 3 * * *` (archive + cleanup, UTC) and `*/45 * * * *` (newest
  unposted job -> Buffer/LinkedIn channel 6a9985ca065799be467eb4f9).

Manual test (replace the key; never commit it):

```
curl -X POST "https://eplicant-cron.<account>.workers.dev/run?task=fetch" \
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
  fetch cycle; the board fills from ATS boards in the first chained fetch (all 8 slices).
- Rotate any secret that was ever shared in chat.

## Secrets summary (names only)

| Name | Where | Purpose |
|---|---|---|
| `BLOG_PUBLISH_KEY` | Pages | `POST /api/public/posts` Bearer auth |
| `PUBLISH_SECRET_KEY` | Pages | publish-article webhook `x-api-key` |
| `CRON_SECRET` | Cron Worker | manual `/run` auth + chained slice self-calls |
| `BUFFER_ACCESS_TOKEN` | Cron Worker | Buffer GraphQL API Bearer token (LinkedIn posts) |

No other secrets are required: ATS board APIs are public, IndexNow uses the
public key file in `public/`, and ReliefWeb/legacy aggregators are retired.

## Payments (Gumroad membership + Paystack sponsored)

Membership ($6 one-time 7-day pass with no auto-renew — buyers
then subscribe monthly or buy another pass — plus $20/month and
$40/3 months subscriptions) gates apply
links + founder contacts and is sold on **Gumroad** so checkout
shows USD. Live product: https://nokunato.gumroad.com/l/eplicant
with one `Member` tier (monthly $20 / quarterly $40).
`GUMROAD_PRODUCT_URL`, `GUMROAD_SELLER_ID` (verified on every ping)
and `GUMROAD_VARIANT_MONTH/QUARTER=Member` are set in
`wrangler.toml` `[vars]`; checkout links add `monthly=true` /
`quarterly=true` to preselect billing frequency. Optional: per-plan
`GUMROAD_PRODUCT_URL_MONTH/QUARTER`, `GUMROAD_PRODUCT_ID` filter,
and `GUMROAD_PING_SECRET` (recommended: Gumroad pings are unsigned;
set as a Pages secret, not in wrangler.toml).
Point Gumroad Settings → Advanced → Ping endpoint at
`https://eplicant.com/api/gumroad/ping?secret=<GUMROAD_PING_SECRET>`.
That endpoint only receives sales; for refund/cancellation revokes,
also create API resource subscriptions (`refund`, `dispute`,
`cancellation`, `subscription_ended`) posting to the same URL.
Pricing buttons enable once the wrangler.toml vars deploy. The pass
is a separate one-time Gumroad product, live at
https://nokunato.gumroad.com/l/eplicant-7-day-pass
(`GUMROAD_PASS_URL` + `GUMROAD_PASS_PRODUCT_ID=ykfcvy` in
wrangler.toml). Its sale ping grants 7 days via the same
/api/gumroad/ping endpoint.

Unlimited AI resume checks (`/resume-check`, members + owner only)
use DeepSeek: set Pages secret `DEEPSEEK_API_KEY` (optional
`DEEPSEEK_MODEL`, default `deepseek-chat`). Without the key — or if
DeepSeek errors — checks fall back to built-in keyword analysis, so
the feature works either way. Resume/JD text is processed in memory
only and never stored.

Sponsored listings ($45/30 days, no login) remain **Paystack** and
publish a top card after payment. Set Pages secret
`PAYSTACK_SECRET_KEY`. Currency: `PAYSTACK_CURRENCY=USD` only if the
Paystack account has USD enabled; otherwise leave unset (NGN) and set
`PAYSTACK_USD_NGN_RATE` (naira per dollar) or the
`PAYSTACK_PRICE_SPONSORED_NGN` override (major naira). Point the
Paystack webhook at `https://eplicant.com/api/paystack/webhook`.
Apply migrations `0006_memberships.sql`,
`0007_paystack_sponsored.sql` and `0008_gumroad_membership.sql` to D1
before enabling checkout.

## Google Sign-In (SSO) — free

Google OAuth sign-in costs nothing: no per-login or per-user fee and
no paid Google Cloud plan is required (a free Google Cloud project is
enough; do not enable billing/APIs beyond the OAuth consent screen).
Code is live but disabled until the two env values below are set;
the "Continue with Google" button appears on /login automatically
once enabled. Flow: /api/auth/google → Google → 
/api/auth/google/callback verifies the ID token (signature, issuer,
audience, expiry, nonce, verified email), creates or links the user
by email, and sets the normal Eplicant session cookie.

Exact setup (Isaac, ~5 minutes, in his own Google account):
1. Go to https://console.cloud.google.com/ and create/select a
   project (e.g. "Eplicant"). No billing account needed.
2. APIs & Services → OAuth consent screen: User type **External**,
   app name `Eplicant`, support email, developer contact email,
   save. Scopes: only the default `openid`, `email`, `profile`
   (non-sensitive, so no Google verification review is needed).
   Publishing status: **Publish app** (otherwise only test users
   can sign in).
3. APIs & Services → Credentials → Create credentials →
   **OAuth client ID** → Application type **Web application**,
   name `Eplicant web`.
4. Authorised JavaScript origin: `https://eplicant.com`
   Authorised redirect URI (exact):
   `https://eplicant.com/api/auth/google/callback`
5. Copy the Client ID into `GOOGLE_CLIENT_ID` in wrangler.toml
   `[vars]` (it is public) and commit/push.
6. Copy the Client secret into Cloudflare Pages → eplicant →
   Settings → Variables and Secrets as secret
   `GOOGLE_CLIENT_SECRET` (never in code/chat), then redeploy.
7. Apply migration `0009_google_sso.sql` to D1 (adds
   `users.google_sub`; sign-in works without it, linking just
   falls back to email matching).
8. Test at https://eplicant.com/login → Continue with Google.

## Clerk auth (replaces home-grown auth once keys are set)

Auth moves to Clerk (https://clerk.com): email + Google SSO are
handled by Clerk; the header shows Eplicant's own profile menu
(avatar/name/email, Manage account, Account and billing, Sign out).
Until both keys below are set, the existing Google/password auth
keeps working unchanged as fallback — setting the keys switches
over automatically, no code change or user migration needed
(memberships match by email; local user rows link via
`users.clerk_user_id`, migration `0010_clerk_auth.sql`).

Setup (Isaac, ~5 minutes):
1. Create a Clerk application at https://dashboard.clerk.com
   (name: Eplicant). Enable **Google** under SSO connections
   (Clerk's shared Google credentials work for development; add
   your own Google OAuth client for production branding).
2. Copy the **Publishable key** into `CLERK_PUBLISHABLE_KEY` in
   wrangler.toml `[vars]` (public) and commit/push.
3. Copy the **Secret key** into Cloudflare Pages → eplicant →
   Settings → Variables and Secrets as secret `CLERK_SECRET_KEY`
   (never in code/chat), then redeploy.
4. Apply migration `0010_clerk_auth.sql` to D1.
5. In Clerk, add `https://eplicant.com` as an allowed origin /
   production domain when moving the instance to production.
6. Test at https://eplicant.com/login (Clerk sign-in incl. Google),
   then the avatar menu → Account and billing.

Server side: API calls carry the Clerk session JWT as a Bearer
token; Pages Functions verify it (RS256 vs the instance JWKS,
issuer derived from the publishable key, expiry) and resolve the
user's email via Clerk's Backend API, so Gumroad membership gating
by email is unchanged. Optional `CLERK_ISSUER` overrides the
derived issuer (custom Frontend API domain).
