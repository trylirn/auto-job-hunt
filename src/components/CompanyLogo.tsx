import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

/** Best-effort domain guess for a company name (used for logo lookup). */
function guessDomain(company: string): string | null {
  const cleaned = company
    .toLowerCase()
    .replace(/\b(inc|llc|ltd|limited|corp|corporation|gmbh|bv|plc|co)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
  if (cleaned.length < 2) return null;
  return `${cleaned}.com`;
}

/**
 * Favicon candidates for a company's own website, e.g. the website a paid
 * company listing was submitted with — no logo upload needed. The site's
 * own /favicon.ico first, then DuckDuckGo's icon service (which also finds
 * icons declared in the page head and 404s on unknown domains, so the
 * initials fallback still triggers). Accepts bare domains ("acme.com") as
 * typed into the listing form, as well as full URLs with paths.
 */
export function companyFaviconSources(website?: string | null): string[] {
  const raw = website?.trim();
  if (!raw) return [];
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return [];
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return [];
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  // Require a real-looking domain: at least one dot, no empty labels.
  if (!host.includes(".") || host.split(".").some((label) => !label)) return [];
  return [
    `https://${host}/favicon.ico`,
    `https://icons.duckduckgo.com/ip3/${host}.ico`,
  ];
}

interface CompanyLogoProps {
  company: string;
  logo?: string | null;
  /**
   * The company's website. When provided (even empty, e.g. a form preview
   * still being typed), the logo comes from that site's favicon and the
   * domain is never guessed from the company name — a paid card must not
   * show another company's mark.
   */
  website?: string | null;
  className?: string;
  /** Rendered size in px (used for width/height attributes). */
  size?: number;
}

/**
 * Company logo with graceful degradation: stored logo → website favicon →
 * favicon lookup by guessed domain → initials tile.
 */
export function CompanyLogo({ company, logo, website, className, size = 40 }: CompanyLogoProps) {
  const sources = useMemo(() => {
    const list: string[] = [];
    if (logo) list.push(logo);
    list.push(...companyFaviconSources(website));
    if (website === undefined) {
      const domain = guessDomain(company || "");
      if (domain) {
        list.push(`https://icons.duckduckgo.com/ip3/${domain}.ico`);
      }
    }
    return [...new Set(list)];
  }, [company, logo, website]);

  // Restart from the first candidate whenever the sources change (e.g. the
  // website being typed into the listing-form preview is corrected after a
  // failed lookup), instead of staying stuck on the initials tile.
  const sourcesKey = sources.join("|");
  const [attempt, setAttempt] = useState({ key: sourcesKey, index: 0 });
  if (attempt.key !== sourcesKey) setAttempt({ key: sourcesKey, index: 0 });
  const src = sources[attempt.key === sourcesKey ? attempt.index : 0];

  const initials = (company || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  if (!src) {
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-sm border border-rule bg-muted font-display text-xs text-muted-foreground",
          className
        )}
        aria-hidden="true"
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${company} logo`}
      loading="lazy"
      width={size}
      height={size}
      onError={() =>
        setAttempt((a) => (a.key === sourcesKey ? { key: sourcesKey, index: a.index + 1 } : a))
      }
      className={cn(
        "shrink-0 rounded-sm border border-rule bg-background object-contain p-0.5",
        className
      )}
    />
  );
}
