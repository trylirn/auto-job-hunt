// Display + filter helpers for job locations.
//
// We deliberately do NOT rewrite the DB. The string "Global" stays as-is in
// `jobs.location`; it is rendered as "USA / Global" everywhere and counts as
// a US-region match for the region filter. This targets U.S. SEO while
// keeping the underlying data reversible.

export function formatLocation(loc: string | null | undefined): string {
  if (!loc) return "";
  const v = loc.trim();
  if (!v) return "";
  if (v.toLowerCase() === "global") return "Remote";
  return v;
}

const US_TOKENS = ["united states", "usa", "u.s.a", "u.s.", "global"];

export function isUsRegion(loc: string | null | undefined): boolean {
  if (!loc) return false;
  const v = loc.toLowerCase();
  return US_TOKENS.some((t) => v.includes(t));
}

/** Company name -> /companies/:slug segment. Must match companySlug() in
 * functions/_middleware.js exactly, or canonical company URLs won't resolve. */
export function slugify(s: string): string {
  return (
    String(s ?? "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "company"
  );
}
