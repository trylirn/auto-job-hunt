// Single source of truth for everything locked behind Eplicant membership.
// Pricing page, job pages and marketing templates all list these benefits —
// keep them in sync here. Searching/browsing stays free.
export const MEMBER_BENEFITS = [
  {
    key: "apply-links",
    title: "Every apply link free",
    detail: "Direct application link on every job listing, free for everyone — no membership, no hunting through company sites.",
  },
  {
    key: "founder-contacts", // founders + hiring managers
    title: "HR contacts — rolling out in batches",
    detail: "Available for some companies now and coming soon for more, rolling out in batches. Where available, HR email and LinkedIn appear (founder contacts only for small companies with no HR contact yet) on company and job pages, labelled published (listed by the company), verified (mail server accepted, not catch-all) or likely — not confirmed (worked out from the company's email pattern, may be wrong). Coverage is not complete yet — contacts are free where available.",
  },
  {
    key: "resume-checks",
    title: "Unlimited AI resume checks",
    detail: "Free accounts get 2 checks. A one-time $6 pass then gives unlimited checks for 30 days: match score, matched/missing keywords, gaps, priority fixes and rewritten bullets.",
  },
] as const;

export const FREE_FEATURES = [
  "Search and browse every remote job",
  "Full job descriptions, apply links, HR/founder contacts where available, plus eligibility labels (who can actually apply)",
  "2 free AI resume checks with a free account",
  "Opt-in daily new-jobs email (weekly newsletter stays separate)",
  "Company profiles, website, LinkedIn and careers pages",
  "Weekly newsletter",
] as const;

/** One-line benefits summary for marketing copy (LinkedIn/Medium/Substack). */
export const MEMBER_BENEFITS_LINE =
  "Every apply link and HR contact where available is free for everyone. AI resume checks: 2 free, then a one-time $6 pass for unlimited checks for 30 days.";
