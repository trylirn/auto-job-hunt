import { useQuery } from "@tanstack/react-query";
import { StaticPageSeo } from "@/components/Seo";
import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { api } from "@/lib/api";
import { COUNTRY_HUBS } from "@/data/countryHubs";
import { HUB_MIN_JOBS } from "@/lib/seo";
import { HIDDEN_SOURCE_FILTER } from "@/hooks/useJobs";
import { Globe } from "lucide-react";
import { JOBS_INDEX_GUIDE } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";
import { HOME_SEGMENT_LINKS } from "@/data/homeInternalLinks";

/** Live-count jobs per hub; only hubs at/above the thin threshold are
 * linked, matching the bot prerender, sitemap and hub noindex rule. */
function useHubCounts() {
  return useQuery({
    queryKey: ["hub-counts"],
    queryFn: async () => {
      const { counts } = await api<{ counts: Record<string, number> }>("/api/hub-counts");
      return {
        countries: COUNTRY_HUBS
          .map((h) => ({ ...h, count: counts[h.slug] ?? 0 }))
          .filter((c) => c.count >= HUB_MIN_JOBS),
      };
    },
    staleTime: 2 * 60 * 1000,
  });
}

export default function JobsIndex() {
  const { data, isLoading } = useHubCounts();

  // Sort: worldwide remote first, then alphabetical.
  const countries = (data?.countries ?? []).slice().sort((a, b) => {
    const order = (s: string) => (s === "usa-global" ? 0 : 1);
    const oa = order(a.slug);
    const ob = order(b.slug);
    if (oa !== ob) return oa - ob;
    return a.name.localeCompare(b.name);
  });

  return (
    <div className="min-h-screen bg-background">
      <StaticPageSeo path="/jobs/in" />

      <Header />

      <section className="border-b bg-card">
        <div className="container py-8 md:py-12">
          <nav className="text-xs text-muted-foreground mb-3" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-foreground">Home</Link>
            <span className="mx-1.5">/</span>
            <span>Remote jobs by country</span>
          </nav>
          <h1 className="font-display text-2xl font-bold tracking-tight md:text-4xl">
            Browse remote jobs by country
          </h1>
          <p className="mt-3 max-w-3xl text-base text-muted-foreground md:text-lg">
            Every role on Eplicant is fully remote, and labelled by who can apply.
            Pick a country to see roles open to candidates there, or the worldwide
            hub for roles open anywhere.
          </p>
        </div>
      </section>

      <main className="container py-6 md:py-10 space-y-10">
        <section>
          <h2 className="font-display text-xl font-semibold mb-4 flex items-center gap-2">
            <Globe className="h-5 w-5" /> By country
          </h2>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : countries.length ? (
            <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4">
              {countries.map((h) => (
                <li key={h.slug}>
                  <Link
                    to={`/jobs/in/${h.slug}`}
                    className="flex min-h-11 items-center justify-between rounded-lg border bg-card px-3 py-2 text-sm hover:border-primary/40"
                  >
                    <span className="truncate">{h.name}</span>
                    <span className="text-xs text-muted-foreground ml-2">{h.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No countries with live jobs right now.</p>
          )}
        </section>

        <section aria-label="Remote jobs by segment">
          <h2 className="font-display text-xl font-semibold mb-4">By segment &amp; continent</h2>
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
            {HOME_SEGMENT_LINKS.map(([to, label]) => (
              <Link key={to} to={to} className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">{label}</Link>
            ))}
          </p>
        </section>

        <ContentSections sections={JOBS_INDEX_GUIDE} />
      </main>

      <Footer />
    </div>
  );
}
