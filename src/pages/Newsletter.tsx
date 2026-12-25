import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, Check, Copy, Globe2, Lightbulb, Mail, ShieldCheck } from "lucide-react";
import { Layout } from "@/components/Layout";
import { StaticPageSeo } from "@/components/Seo";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { JobRow } from "@/components/JobRow";
import { useJobs } from "@/hooks/useJobs";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { toast } from "@/hooks/use-toast";
import { sanitizeHtml } from "@/lib/sanitize";
import { NEWSLETTER_GUIDE } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";

const BENEFITS = [
  {
    icon: Globe2,
    title: "Eligibility up front",
    body: "Every role is labelled worldwide, by region, or by country — so you only open jobs you can actually apply to.",
  },
  {
    icon: CalendarClock,
    title: "Closing soon, flagged",
    body: "Roles near their deadline are called out before they disappear, not after.",
  },
  {
    icon: Lightbulb,
    title: "One practical tip",
    body: "A short, useful idea for remote job hunting in every issue — CVs, interviews, spotting scams.",
  },
];

const FAQS = [
  {
    question: "How often does the digest arrive?",
    answer: "Once a week. One short email with recent fully remote roles — no daily noise.",
  },
  {
    question: "Is it free?",
    answer: "Yes. Subscribing is free, and searching Eplicant is free too. Members unlock apply links and founder & HR contacts where available (coming soon for more companies, rolling out in batches), but the digest itself costs nothing.",
  },
  {
    question: "Which jobs are included?",
    answer: "Recent fully remote roles from employers' own hiring systems, each labelled by who can apply: worldwide, a named region, or specific countries. Roles closing soon are flagged before their deadlines.",
  },
  {
    question: "Can I unsubscribe?",
    answer: "Any time, in one click from the link at the bottom of every email. No account to manage and no questions asked.",
  },
  {
    question: "What do you do with my email address?",
    answer: "It is used to send the digest and is never sold. See the privacy policy for the full details.",
  },
];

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
      <div className="container max-w-5xl py-10 md:py-16">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link><span className="mx-1.5">/</span>Newsletter
        </nav>

        {/* Hero + sample issue */}
        <section className="mt-6 grid items-start gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-orange-700">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" /> Free weekly digest
            </p>
            <h1 className="mt-4 text-[clamp(2rem,4.5vw,3.25rem)] font-bold leading-[1.05] text-ink">
              Remote jobs you can actually apply to, once a week.
            </h1>
            <p className="mt-4 max-w-xl text-[1.0625rem] leading-relaxed text-ink-2">
              One short email with recent fully remote roles, each labelled by
              who can apply — worldwide, by region, or by country. No spam,
              unsubscribe in one click.
            </p>
            <div className="mt-6 max-w-xl">
              <NewsletterSignup variant="bare" id="newsletter-page" />
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Never sold
                </span>
                <span>Free forever</span>
                <Link to="/privacy" className="font-medium text-primary hover:underline">Privacy policy</Link>
              </p>
            </div>
          </div>

          <aside aria-labelledby="sample-issue" className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 id="sample-issue" className="text-base font-bold text-ink">Sample issue</h2>
              <span className="chip">This week</span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              A taste of what lands in your inbox — fresh worldwide roles like these:
            </p>
            {latest && latest.jobs.length > 0 ? (
              <div className="job-list mt-4">
                {latest.jobs.map((j) => <JobRow key={j.id} job={j} />)}
              </div>
            ) : (
              <ul className="mt-4 space-y-2 text-[15px] text-ink-2">
                <li>Recent roles labelled worldwide, by region, or by country</li>
                <li>Roles closing soon, before their deadlines</li>
                <li>One practical tip for remote job hunting</li>
              </ul>
            )}
            <p className="mt-4 border-t border-border pt-4 text-sm text-muted-foreground">
              Plus one practical tip for remote job hunting in every issue.
            </p>
          </aside>
        </section>

        {/* Benefits */}
        <section aria-labelledby="benefits" className="mt-16">
          <h2 id="benefits" className="text-2xl font-bold text-ink">Why subscribe?</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {BENEFITS.map(({ icon: Icon, title, body }) => (
              <article key={title} className="rounded-2xl border border-border bg-card p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-700">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-bold text-ink">{title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Latest issue */}
        <section className="mt-16" aria-labelledby="latest-issue">
          <h2 id="latest-issue" className="text-2xl font-bold text-ink">Latest issue</h2>
          {isLoading ? (
            <div className="mt-4 space-y-3" aria-busy="true">
              <div className="h-6 w-2/3 animate-pulse rounded bg-muted" />
              <div className="h-4 w-full animate-pulse rounded bg-muted" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-muted" />
            </div>
          ) : newsletter ? (
            <article className="mt-4 rounded-2xl border border-border bg-card p-6 sm:p-8">
              <h3 className="text-xl text-ink">{newsletter.title}</h3>
              <div className="prose prose-sm dark:prose-invert mt-4 max-w-none text-ink-2 prose-a:text-primary"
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

        {/* FAQ */}
        <section aria-labelledby="newsletter-faq" className="mt-16">
          <h2 id="newsletter-faq" className="text-2xl font-bold text-ink">Frequently asked questions</h2>
          <Accordion type="single" collapsible defaultValue={FAQS[0].question} className="mt-4 w-full">
            {FAQS.map((faq) => (
              <AccordionItem key={faq.question} value={faq.question}>
                <AccordionTrigger className="text-left text-[1.0625rem] font-semibold text-ink">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-[15px] leading-relaxed text-muted-foreground">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        <div className="mt-14">
          <NewsletterSignup id="newsletter-page-bottom" />
        </div>

        <ContentSections sections={NEWSLETTER_GUIDE} className="mt-16" />
      </div>
    </Layout>
  );
};
export default Newsletter;
