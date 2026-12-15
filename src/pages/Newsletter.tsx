import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy } from "lucide-react";
import { Layout } from "@/components/Layout";
import { StaticPageSeo } from "@/components/Seo";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { JobRow } from "@/components/JobRow";
import { useJobs } from "@/hooks/useJobs";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { sanitizeHtml } from "@/lib/sanitize";
import { NEWSLETTER_GUIDE } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";

const Newsletter = () => {
  const [copied, setCopied] = useState(false);
  const { data: newsletter, isLoading } = useQuery({
    queryKey: ["newsletter"],
    queryFn: () => api<any>("/api/newsletter"),
  });
  const { data: latest } = useJobs({ pageSize: 3, worldwide: true, listingType: "jobs" });

  const handleCopy = async () => {
    if (!newsletter) return;
    try {
      const div = document.createElement("div");
      div.innerHTML = newsletter.content;
      await navigator.clipboard.writeText(`${newsletter.title}\n\n${div.textContent || div.innerText || ""}`);
      setCopied(true);
      toast({ title: "Newsletter copied to clipboard" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Failed to copy", variant: "destructive" });
    }
  };

  return (
    <Layout>
      <StaticPageSeo path="/newsletter" />
      <div className="container max-w-[640px] py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link><span className="mx-1.5">/</span>Newsletter
        </nav>
        <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">The Eplicant weekly digest</h1>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-2">
          One short email a week with recent fully remote roles, each labelled
          by who can apply. No spam, unsubscribe in one click. See our{" "}
          <Link to="/privacy" className="font-medium text-primary hover:underline">privacy policy</Link>.
        </p>
        <ul className="mt-5 list-disc space-y-1.5 pl-5 text-[15px] text-ink-2">
          <li>Recent roles labelled worldwide, by region, or by country</li>
          <li>Roles closing soon, before their deadlines</li>
          <li>One practical tip for remote job hunting</li>
        </ul>

        <div className="mt-7"><NewsletterSignup id="newsletter-page" /></div>

        {latest && latest.jobs.length > 0 && (
          <section className="mt-10" aria-labelledby="would-include">
            <h2 id="would-include" className="text-lg text-ink">This week's digest would include</h2>
            <div className="job-list mt-3">
              {latest.jobs.map((j) => <JobRow key={j.id} job={j} />)}
            </div>
          </section>
        )}

        <section className="mt-12" aria-labelledby="latest-issue">
          <h2 id="latest-issue" className="text-lg text-ink">Latest issue</h2>
          {isLoading ? (
            <div className="mt-4 space-y-3" aria-busy="true">
              <div className="h-6 w-2/3 animate-pulse rounded bg-muted" />
              <div className="h-4 w-full animate-pulse rounded bg-muted" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-muted" />
            </div>
          ) : newsletter ? (
            <article className="mt-4 rounded-[10px] border border-border bg-card p-6">
              <h3 className="text-xl text-ink">{newsletter.title}</h3>
              <div className="prose prose-sm mt-4 max-w-none text-ink-2 prose-a:text-primary"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(newsletter.content) }} />
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <p className="text-[13px] text-muted-foreground">
                  Published {new Date(newsletter.created_at).toLocaleDateString("en-GB",
                    { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                </p>
                <Button variant="outline" size="sm" className="rounded-lg" onClick={handleCopy}>
                  {copied ? <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                          : <Copy className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />}
                  Copy issue
                </Button>
              </div>
            </article>
          ) : (
            <p className="mt-3 text-[15px] text-muted-foreground">
              The first issue is on its way — subscribe above and it will land in your inbox.
            </p>
          )}
        </section>

        <ContentSections sections={NEWSLETTER_GUIDE} className="mt-12" />
      </div>
    </Layout>
  );
};
export default Newsletter;
