// Single source of truth for everything locked behind Eplicant membership.
// Pricing page, job pages and marketing templates all list these benefits —
// keep them in sync here. Searching/browsing stays free.
export const MEMBER_BENEFITS = [
  {
    key: "apply-links",
    title: "Every apply link unlocked",
    detail: "Direct application link on every job listing — no hunting through company sites.",
  },
  {
    key: "founder-contacts", // founders + hiring managers
    title: "HR contacts — rolling out in batches",
    detail: "Available for some companies now and coming soon for more, rolling out in batches. Where available, HR email and LinkedIn appear (founder contacts only for small companies with no HR contact yet) on company and job pages, labelled published (listed by the company), verified (mail server accepted, not catch-all) or likely — not confirmed (worked out from the company's email pattern, may be wrong). Coverage is not complete yet — please do not buy membership expecting contacts for every company.",
  },
  {
    key: "resume-checks",
    title: "Unlimited AI resume checks",
    detail: "Free accounts get 5 checks. Members check against any job description with no quota: match score, matched/missing keywords, gaps, priority fixes and rewritten bullets.",
  },
] as const;

export const FREE_FEATURES = [
  "Search and browse every remote job",
  "First part of every job description, plus eligibility labels (who can actually apply)",
  "5 free AI resume checks with a free account",
  "Opt-in daily new-jobs email (weekly newsletter stays separate)",
  "Company profiles, website, LinkedIn and careers pages",
  "Weekly newsletter",
] as const;

/** One-line benefits summary for marketing copy (LinkedIn/Medium/Substack). */
export const MEMBER_BENEFITS_LINE =
  "Members unlock every apply link, HR contacts where available (email + LinkedIn; founder fallback for small companies; coming soon for more companies, rolling out in batches) and unlimited AI resume checks against any job description — with a 7-day pass option.";
