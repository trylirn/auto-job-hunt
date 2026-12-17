import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Briefcase, Rocket } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";

interface Listing {
  id: string; kind: "hiring" | "product"; name: string;
  website_url: string; target_url: string | null; tagline: string | null;
}

/** Paid top cards. Rendered above the job list; empty state is just the CTA. */
export const SponsoredCards = () => {
  const { data } = useQuery({
    queryKey: ["sponsored"],
    queryFn: () => api<{ listings: Listing[] }>("/api/sponsored").catch(() => ({ listings: [] })),
    staleTime: 300_000,
  });
  const listings = data?.listings ?? [];
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("reference");
    if (ref && window.location.search.includes("sponsored=return"))
      api(`/api/paystack/verify?reference=${encodeURIComponent(ref)}`)
        .then(() => window.location.replace("/")).catch(() => {});
  }, []);
  return (
    <div className="mb-6">
      {listings.map((l) => (
        <a key={l.id} href={l.target_url || l.website_url} target="_blank" rel="sponsored noopener"
          className="mb-3 flex items-center gap-4 rounded-2xl border border-[#F17821]/50 bg-orange-50/60 p-4 transition hover:border-[#F17821]">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#F17821]">
            {l.kind === "hiring" ? <Briefcase className="h-5 w-5" /> : <Rocket className="h-5 w-5" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold text-ink">{l.name}
              <span className="ml-2 rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-orange-800">Sponsored</span>
            </span>
            <span className="block truncate text-sm text-ink-2">
              {l.tagline || (l.kind === "hiring" ? "Hiring remotely" : "Product for remote teams")}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#F17821]">
            {l.kind === "hiring" ? "Apply" : "Visit"} <ArrowUpRight className="h-4 w-4" />
          </span>
        </a>
      ))}
      <p className="text-right text-xs text-muted-foreground">
        <Link to="/sponsored" className="font-medium underline-offset-2 hover:underline">
          List your company here — $45 for 30 days
        </Link>
      </p>
    </div>
  );
};
