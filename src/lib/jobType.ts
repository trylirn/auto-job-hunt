/** Human-readable employment type for display. ATS feeds send raw values
 *  like "FullTime"/"PartTime"; schema mapping stays in lib/seo. */
const LABELS: Record<string, string> = {
  fulltime: "Full-time",
  parttime: "Part-time",
  contract: "Contract",
  contractor: "Contract",
  freelance: "Freelance",
  temporary: "Temporary",
  temp: "Temporary",
  internship: "Internship",
  intern: "Internship",
  volunteer: "Volunteer",
  perdiem: "Per diem",
  permanent: "Permanent",
};

export function humanizeJobType(value: string | null | undefined): string {
  if (!value) return "";
  const raw = String(value).trim();
  if (!raw) return "";
  const key = raw.toLowerCase().replace(/[^a-z]/g, "");
  if (LABELS[key]) return LABELS[key];
  // "FullTimeEmployee" / "RegularFullTime" style decoration.
  const stripped = key.replace(/^(regular|modified)/, "").replace(/employee$/, "");
  if (LABELS[stripped]) return LABELS[stripped];
  return raw;
}
