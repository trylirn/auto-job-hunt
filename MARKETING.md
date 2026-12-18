# Eplicant marketing copy — member benefits (standing rule, Isaac 2026-12-17)

Every marketing post from now on (Medium, Substack, and any new channel,
except LinkedIn/Buffer job posts) must include the paid member benefits.
Searching is free;
membership locks these three features:

1. **Every apply link unlocked** — direct application link on every listing.
2. **Founder & HR contacts — rolling out in batches** — founder + hiring manager email + LinkedIn on company/job pages,
   labelled verified / published / likely.
3. **Unlimited AI resume checks** — against any job description: match
   score, matched/missing keywords, gaps, priority fixes, rewritten bullets.

Pricing: $6 one-time 7-day pass (no auto-renew), $20/month, $40/3 months.
Canonical line (keep in sync with `src/lib/memberBenefits.ts`):

> Members unlock every apply link, founder & HR contacts where available (email + LinkedIn; coming soon for more companies, rolling out in batches) and
> unlimited AI resume checks against any job description — from a $6 7-day pass.

## LinkedIn (Buffer auto-posts)
Template lives in `worker/src/buffer.js` (`buildBufferMessage`). Per Isaac
2026-12-18, do NOT include the members-unlock benefits line or pricing link
in LinkedIn job posts. Keep the newsletter subscribe and follow lines.

## Medium / Substack articles
- Include one benefits paragraph near the end of every article, with
  **clickable anchor text** (never raw URLs in article body):
  - anchor "unlock every apply link and founder & HR contacts where available (coming soon for more companies, rolling out in batches)" → https://eplicant.com/pricing?utm_source=medium&utm_medium=article (or utm_source=substack)
  - anchor "unlimited AI resume checks" → https://eplicant.com/resume-check?utm_source=medium&utm_medium=article (or utm_source=substack)
- Suggested paragraph:

  > Searching [Eplicant](https://eplicant.com) is free, and every listing is
  > labelled by who can actually apply. Members [unlock every apply link and
  > founder & HR contacts where available (coming soon for more companies, rolling out in batches)](https://eplicant.com/pricing) and get [unlimited AI
  > resume checks](https://eplicant.com/resume-check) against any job
  > description — from a $6 7-day pass.

  (Add the UTM parameters above to each link when publishing.)
- Honesty: never claim founder/hiring-manager contacts exist for every company yet —
  enrichment is still scaling; say "on company pages" not "for every company".
