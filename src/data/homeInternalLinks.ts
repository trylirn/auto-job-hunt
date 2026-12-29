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

// Segment & events discovery links (2026-12-29 internal-linking pass):
// global segments lead, continents secondary (Africa last), then events
// and statistics. Shared by homepage, /jobs/in and the SSR renderer.
export const HOME_SEGMENT_LINKS = [
  ["/remote-jobs-worldwide", "Remote jobs open worldwide"],
  ["/remote-jobs-with-salary", "Remote jobs with salary stated"],
  ["/remote-jobs-in-europe", "Remote jobs in Europe"],
  ["/remote-jobs-in-asia", "Remote jobs in Asia"],
  ["/remote-jobs-in-north-america", "Remote jobs in North America"],
  ["/remote-jobs-in-south-america", "Remote jobs in South America"],
  ["/remote-jobs-in-oceania", "Remote jobs in Oceania"],
  ["/remote-jobs-for-africans", "Remote jobs for Africans"],
  ["/events", "Remote work events"],
  ["/statistics", "Remote work statistics"],
] as const;

export const HOME_TOP_COMPANIES = [
  "Grafana Labs",
  "DigitalOcean",
  "Wiz",
  "MongoDB",
  "Bitpanda",
] as const;