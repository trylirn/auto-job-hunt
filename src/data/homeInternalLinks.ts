/** Shared homepage discovery links for the React page and Netlify renderer. */
export const HOME_REMOTE_CATEGORY_SLUGS = [
  "software-engineering",
  "design",
  "marketing",
  "customer-support",
  "data",
  "operations",
] as const;

// Priority money hubs first (worldwide + underserved countries from the
// 2026-12-28 SEO audit), then the large established hubs. Renderers gate
// each link at HUB_MIN_JOBS live jobs.
export const HOME_LOCATION_SLUGS = [
  "usa-global",
  "nigeria",
  "kenya",
  "south-africa",
  "philippines",
  "pakistan",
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