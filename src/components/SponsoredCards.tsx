import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Plus, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { CompanyLogo } from "@/components/CompanyLogo";

interface Listing {
  id: string; kind: "hiring" | "product"; name: string;
  website_url: string; target_url: string | null; tagline: string | null;
}

/** Paid featured company/product cards at the very top of the board. */
export const SponsoredCards = () => {
  const { data } = useQuery({
    queryKey: ["sponsored"],
    queryFn: () => api<{ listings: Listing[] }>("/api/sponsored").catch(() => ({ listings: [] })),
    staleTime: 300_000,
  });
  const listings = data?.listings ?? [];
  return (
    <section className="mb-6" aria-label="Featured companies and products">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-ink">
          <Star className="h-4 w-4 fill-[#F17821] text-[#F17821]" aria-hidden="true" /> Featured
        </h2>
        <Link to="/submit?type=company" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink-2 hover:text-[#F17821]">
          <Plus className="h-4 w-4" aria-hidden="true" /> List your company here
        </Link>
      </div>
      {listings.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((l) => (
            <a key={l.id} href={l.target_url || l.website_url} target="_blank" rel="sponsored noopener"
              className="flex items-center gap-3 rounded-2xl border border-[#F17821]/40 bg-orange-50/50 p-4 transition hover:border-[#F17821] hover:shadow-md">
              {/* No logo upload: the card mark is the favicon of the
                  website submitted with the listing (initials if the
                  site has no favicon). The whole card links out to the
                  product link, or the website if none was given. */}
              <CompanyLogo
                company={l.name}
                website={l.website_url || l.target_url}
                size={44}
                className="h-11 w-11 rounded-xl border-0 bg-white p-1.5 text-sm font-bold text-[#F17821]"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-ink">{l.name}</span>
                <span className="block truncate text-sm text-ink-2">
                  {l.tagline || (l.kind === "hiring" ? "Hiring remotely" : "Product for remote teams")}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-orange-100 px-2.5 py-1 text-xs font-semibold text-orange-800">
                {l.kind === "hiring" ? "Apply" : "Visit"} <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </a>
          ))}
        </div>
      ) : (
        <Link to="/submit?type=company"
          className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-[#F17821]/50 bg-orange-50/40 p-4 text-sm text-ink-2 transition hover:border-[#F17821]">
          <span><strong className="text-ink">Your company or product here</strong> — featured at the top for 30 days.</span>
          <span className="shrink-0 font-bold text-[#F17821]">$49</span>
        </Link>
      )}
    </section>
  );
};
