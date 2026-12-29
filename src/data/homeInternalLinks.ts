/** Shared homepage discovery links for the React page and Netlify renderer. */
export const HOME_REMOTE_CATEGORY_SLUGS = [
  "software-engineering",
  "design",
  "marketing",
  "customer-support",
  "data",
  "operations",
] as const;

// Global first (2026-12-29): worldwide, then the large established hubs
// across continents, then underserved country hubs as secondary segments. Renderers gate
// each link at HUB_MIN_JOBS live jobs.
export const HOME_LOCATION_SLUGS = [
  "usa-global",
  "united-states",
  "united-kingdom",
  "canada",
  "germany",
  "india",
  "philippines",
  "nigeria",
  "kenya",
  "south-africa",
  "pakistan",
] as const;

export const HOME_TOP_COMPANIES = [
  "Grafana Labs",
  "DigitalOcean",
  "Wiz",
  "MongoDB",
  "Bitpanda",
] as const;