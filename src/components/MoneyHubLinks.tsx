import { Link } from "react-router-dom";
import { COUNTRY_HUBS } from "@/data/countryHubs";
import { ENTRY_LEVEL_PATH, PRIORITY_COMBOS, PRIORITY_HUB_SLUGS } from "@/data/internalLinks";
import { comboPath, hubPlaceName } from "@/lib/seo";

/**
 * Contextual hub-and-spoke links to the priority money hubs (worldwide,
 * underserved countries, entry-level, /companies, top role x worldwide
 * combos), mirroring the middleware prerender block. "Worldwide" means
 * listings the employer explicitly labelled worldwide. Curated to
 * ~8-15 links; the prerenderer gates the same targets at the
 * indexability thresholds for crawlers.
 */
export function MoneyHubLinks({
  heading = "Remote jobs by who can apply",
  excludeHub,
  excludeCompanies = false,
  maxCombos = 4,
  className = "",
}: {
  heading?: string;
  excludeHub?: string;
  excludeCompanies?: boolean;
  maxCombos?: number;
  className?: string;
}) {
  const links: { to: string; label: string }[] = [];
  for (const slug of PRIORITY_HUB_SLUGS) {
    if (slug === excludeHub) continue;
    const hub = COUNTRY_HUBS.find((h) => h.slug === slug);
    if (!hub) continue;
    links.push({
      to: `/jobs/in/${slug}`,
      label: slug === "usa-global" ? "Worldwide-labelled remote jobs" : `Remote jobs in ${hubPlaceName(hub)}`,
    });
  }
  links.push({ to: ENTRY_LEVEL_PATH, label: "Entry-level remote jobs" });
  if (!excludeCompanies) links.push({ to: "/companies", label: "Companies hiring remotely" });
  for (const c of PRIORITY_COMBOS.slice(0, maxCombos)) {
    links.push({ to: comboPath(c.category, c.hub), label: c.anchor });
  }
  return (
    <section aria-label={heading} className={className}>
      <h2 className="font-display text-lg font-semibold md:text-xl">{heading}</h2>
      <ul className="mt-4 flex flex-wrap gap-2">
        {links.map((l) => (
          <li key={l.to + l.label}>
            <Link
              to={l.to}
              className="inline-flex min-h-11 items-center rounded-full border bg-background px-3.5 text-sm hover:border-primary/40 hover:text-foreground"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
