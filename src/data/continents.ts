// Continent segment pages (2026-12-29). Eplicant is a global board:
// worldwide and salary segments lead, continents are secondary segments
// listed in this order everywhere (routes, llms.txt, cross-links), with
// Africa last so no single continent reads as the board's positioning.
// A role counts for a continent only when the employer explicitly
// labelled it worldwide, or named that continent, region or country.

export interface Continent {
  slug: string;
  path: string;
  name: string;
  /** Country/region hub slugs (src/data/countryHubs.ts) in this continent. */
  hubSlugs: string[];
  /** Example employer labels, for honest eligibility copy. */
  examples: string;
  /** Extra honesty note where employer labels do not map 1:1. */
  note?: string;
}

export const CONTINENTS: Continent[] = [
  {
    slug: "europe",
    path: "/remote-jobs-in-europe",
    name: "Europe",
    hubSlugs: ["europe", "united-kingdom", "germany", "netherlands", "france", "ireland", "switzerland", "sweden", "denmark", "austria", "belgium"],
    examples: "Europe, EMEA, the European Union, or a named European country such as the United Kingdom, Germany or France",
  },
  {
    slug: "asia",
    path: "/remote-jobs-in-asia",
    name: "Asia",
    hubSlugs: ["asia-pacific", "india", "philippines", "pakistan", "singapore", "japan", "south-korea", "thailand", "bangladesh", "china", "jordan"],
    examples: "Asia, APAC, or a named Asian country such as India, the Philippines or Pakistan",
  },
  {
    slug: "north-america",
    path: "/remote-jobs-in-north-america",
    name: "North America",
    hubSlugs: ["united-states", "canada"],
    examples: "North America, the United States or Canada",
    note: "Employers often label Mexico and Central America as Latin America instead — check the Latin America hub from the South America page if that is where you work from.",
  },
  {
    slug: "south-america",
    path: "/remote-jobs-in-south-america",
    name: "South America",
    hubSlugs: ["latin-america"],
    examples: "Latin America, LATAM, the Americas, or a named South American country",
    note: "Employers rarely label South America on its own; most use Latin America or LATAM, which can also include Mexico and Central America. Check each listing's label before applying.",
  },
  {
    slug: "oceania",
    path: "/remote-jobs-in-oceania",
    name: "Oceania",
    hubSlugs: ["australia", "asia-pacific"],
    examples: "Oceania, Australia, New Zealand, or APAC",
    note: "APAC labels usually cover Asia as well as Oceania, so an APAC role is not automatically open from Australia or New Zealand — check each listing.",
  },
  {
    slug: "africa",
    path: "/remote-jobs-for-africans",
    name: "Africa",
    hubSlugs: ["nigeria", "kenya", "south-africa", "ghana", "ethiopia", "uganda", "senegal", "egypt", "sub-saharan-africa", "east-africa", "west-africa", "southern-africa"],
    examples: "Africa, Sub-Saharan Africa, East or West Africa, or a named African country such as Nigeria, Kenya or Ghana",
  },
];

export function continentBySlug(slug: string): Continent | undefined {
  return CONTINENTS.find((c) => c.slug === slug);
}
