# Eplicant newsletter on self-hosted Plunk

Status: **code ready, server not yet provisioned.** The subscribe form no
longer posts to the old Google Apps Script. It posts to
`POST /api/newsletter/subscribe` on eplicant.com, which records consent in
D1 (`newsletter_subscribers`) and upserts the contact into Plunk
server-side. Until the Plunk secrets below are set, signups are queued in
D1 (`plunk_sync_status='pending'`) — nobody is lost, and the owner can push
the queue into Plunk once it is live.

## What Isaac must provide / decide

1. **A server** for Docker Compose (small VPS is enough to start; Plunk +
   PostgreSQL 16 + Redis 7 + MinIO + ntfy). Cloudflare Pages cannot host
   Plunk — it needs a long-running Docker host.
2. **Subdomains** pointing at that server, e.g.
   `plunk-api.eplicant.com` (API), `plunk.eplicant.com` (dashboard),
   `newsletter.eplicant.com` (landing), `plunk-docs.eplicant.com` (wiki),
   optionally `smtp.eplicant.com`. A reverse proxy (Caddy/Traefik/nginx)
   terminates TLS in front of Plunk's nginx on port 80.
3. **Amazon SES** account with production access (Plunk sends through SES,
   not generic SMTP): region, IAM access key/secret with SES send
   permissions, configuration set(s), and the SNS webhook for
   bounces/complaints (`https://plunk-api.eplicant.com/webhooks/sns`).
4. **Sending identity**: from address on a verified domain
   (e.g. `newsletter@eplicant.com`), reply-to address, and the physical
   postal address for the email footer. Plunk shows the DKIM/SPF records
   to add in Cloudflare DNS; add a DMARC record too.
5. **Existing subscriber list** as CSV (the emails Isaac already has):
   header `email,subscribed,source,consent_at`. Mark anyone who
   unsubscribed/bounced as `subscribed=false` so they are never mailed.
6. **Plunk project secrets** after first login (Settings → API keys):
   the secret key `sk_*` goes into Cloudflare Pages secrets — never chat,
   never the repo, never the browser.

## Self-hosting outline (per docs.useplunk.com/self-hosting)

```bash
# On the VPS, using the docker-compose.yml from a pinned Plunk release
JWT_SECRET="$(openssl rand -base64 32)"
DB_PASSWORD="<strong password>"
API_DOMAIN="plunk-api.eplicant.com"
DASHBOARD_DOMAIN="plunk.eplicant.com"
LANDING_DOMAIN="newsletter.eplicant.com"
WIKI_DOMAIN="plunk-docs.eplicant.com"
USE_HTTPS="true"
AWS_SES_REGION="us-east-1"
AWS_SES_ACCESS_KEY_ID="<ses key id>"
AWS_SES_SECRET_ACCESS_KEY="<ses secret>"
SES_CONFIGURATION_SET="plunk-tracking"
docker compose up -d
curl https://plunk-api.eplicant.com/health
```

Back up the PostgreSQL volume (contacts/consent) and test a restore.
Keep the dashboard behind a strong password/SSO if available.

## Wire Eplicant to Plunk (Cloudflare Pages secrets)

```
PLUNK_API_URL=https://plunk-api.eplicant.com
PLUNK_SECRET_KEY=sk_...        # secret key, server-side only
PLUNK_SEGMENT_ID=              # optional static segment for newsletter contacts
PLUNK_WEBHOOK_SECRET=          # shared secret for unsubscribe sync webhook
```

Then, signed in as owner: `GET /api/admin/newsletter/status` should show
`plunk_configured: true`, and `POST /api/admin/newsletter/sync-pending`
pushes queued D1 signups into Plunk (100 per call, repeat until 0).

## Import existing subscribers

```bash
PLUNK_API_URL=https://plunk-api.eplicant.com PLUNK_SECRET_KEY=sk_... \
  node scripts/import-plunk-subscribers.mjs subscribers.csv --dry-run
# check the counts, then run without --dry-run
```

Idempotent upserts; unsubscribed rows stay unsubscribed; emails are never
printed. Plunk also offers dashboard CSV import (`POST /contacts/import`)
if preferred.

## Sending + unsubscribe compliance

- Send the newsletter as a Plunk **marketing campaign/template**: Plunk
  only delivers marketing email to `subscribed=true` contacts and appends
  a hosted one-click unsubscribe footer (`{{unsubscribeUrl}}`,
  `{{manageUrl}}`). If a headless template is ever used, the body must
  include `{{unsubscribeUrl}}` manually.
- Include the physical postal address and a clear from/reply-to.
- Optional but recommended: a Plunk workflow triggered by
  `contact.unsubscribed` (and `contact.subscribed`) with a Webhook step to
  `https://eplicant.com/api/newsletter/plunk-webhook`, header
  `X-Plunk-Webhook-Secret: <PLUNK_WEBHOOK_SECRET>`, body
  `{"email":"{{email}}","event":"contact.unsubscribed"}` — keeps the D1
  consent record in step with Plunk.
- Hard bounces and spam complaints auto-unsubscribe in Plunk via SES/SNS.
- Consider double opt-in later (Plunk recipe: create contact
  `subscribed=false`, transactional confirmation email containing
  `{{subscribeUrl}}`). Current form is single opt-in, as before.
