/** Shared homepage discovery links for the React page and Netlify renderer. */
export const HOME_REMOTE_CATEGORY_SLUGS = [
  "software-engineering",
  "design",
  "marketing",
  "customer-support",
  "operations",
] as const;

export const HOME_LOCATION_SLUGS = [
  "united-states",
  "united-kingdom",
  "canada",
  "germany",
] as const;

export const HOME_TOP_COMPANIES = [
  "Grafana Labs",
  "DigitalOcean",
  "Wiz",
  "MongoDB",
  "Bitpanda",
] as const;

export function homeCompanySearchHref(company: string): string {
  return `/?q=${encodeURIComponent(company)}#latest-jobs`;
}