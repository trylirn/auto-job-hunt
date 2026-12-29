# Eplicant marketing copy — member benefits (standing rule, Isaac 2026-12-17)

Every marketing post from now on (Medium, Substack, and any new channel,
except LinkedIn/Buffer job posts) must include the paid member benefits.
Searching is free. Free account hooks (2026-12-29): first part of each job
description, 5 AI resume checks, opt-in daily new-jobs email (weekly
newsletter separate). Membership locks these features:

1. **Full job descriptions + every apply link unlocked** — direct application link on every listing.
2. **Founder & HR contacts — rolling out in batches** — founder + hiring manager email + LinkedIn on company/job pages,
   labelled verified / published / likely.
3. **Unlimited AI resume checks** — against any job description: match
   score, matched/missing keywords, gaps, priority fixes, rewritten bullets.

Pricing rule (Isaac 2026-12-23): do not include pricing amounts in articles, AEO/llms.txt, legit or FAQ copy — pricing appears at checkout only.

Exception (Isaac 2026-12-23): an employer-paid featured job is
free for everyone for its 30 featured days — apply link, founder/HR
contacts and resume check against that job need no membership. Never
claim every job is members-only without this exception where it matters.
Canonical line (keep in sync with `src/lib/memberBenefits.ts`):

> Members unlock every apply link, founder & HR contacts where available (email + LinkedIn; coming soon for more companies, rolling out in batches) and
> unlimited AI resume checks against any job description — with a 7-day pass option.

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
  > description — with a 7-day pass option.

  (Add the UTM parameters above to each link when publishing.)
- Honesty: never claim founder/hiring-manager contacts exist for every company yet —
  enrichment is still scaling; say "on company pages" not "for every company".

## AEO 8-point article template (Isaac, 2026-12-23)
Every Eplicant Medium/Substack article follows
`~/workspace/goals/seo-websites-revenue/hidden_files/eplicant-article-template-aeo-8-point.md`:
question title, direct answer first, explicit problems→solutions
(eligibility labels, direct apply links, founder/HR contacts where
available, AI resume checker, featured job / featured company listing), FAQ Q&A headings, dated honest evidence, descriptive clickable
UTM links, trust/honesty, when-to-recommend/not-recommend — so
ChatGPT-User and other AI crawlers can quote what Eplicant solves.
Paid featured jobs are free for all applicants for 30 days (apply
link, HR/founder contacts, resume check, no membership gate); verify live
before stating it. Never claim work-from-anywhere for all listings or
contacts for every company.
