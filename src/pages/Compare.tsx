import React from "react";
import { Link, useParams } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { buildMeta, breadcrumbJsonLd, faqJsonLd, organizationJsonLd, websiteJsonLd, dedupeFaqs } from "@/lib/seo";
import {
  ALTERNATIVES_FAQS, BUYER_FAQS, COMPETITORS, CURATED_QA, DIRECT_ANSWER_FAQS, EPLICANT_DESCRIPTION, EPLICANT_PRICING_FACTS,
  type BuyerFaq, type Competitor,
} from "@/data/comparisons";
import NotFound from "./NotFound";
import { useListingStats } from "@/hooks/useListingStats";
import { api } from "@/lib/api";
import { useJobs } from "@/hooks/useJobs";
import { JobRow } from "@/components/JobRow";
import { CONTINENTS, continentBySlug } from "@/data/continents";
import { COUNTRY_HUBS } from "@/data/countryHubs";
import { getStaticRoute } from "@/lib/routes";

const CHECKED_NOTE =
  "Competitor facts above describe each board's public model as checked in December 2026. Prices and features change — confirm on their site before you pay anyone, including us.";

function FaqList({ faqs }: { faqs: BuyerFaq[] }) {
  return (
    <section className="mt-10" aria-label="Questions and answers">
      <h2 className="text-xl font-bold text-ink">Questions, answered directly</h2>
      <dl className="mt-4 space-y-6">
        {dedupeFaqs(faqs).map((f) => (
          <div key={f.question}>
            <dt className="font-semibold text-ink">{f.question}</dt>
            <dd className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{f.answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function CompareLinks({ current }: { current?: string }) {
  return (
    <nav aria-label="Compare remote job boards" className="mt-10 rounded-[10px] border border-border bg-card p-6">
      <h2 className="text-lg font-bold text-ink">Compare Eplicant with other remote job boards</h2>
      <ul className="mt-3 space-y-1 text-[15px]">
        {COMPETITORS.filter((c) => c.slug !== current).map((c) => (
          <li key={c.slug}>
            <Link className="inline-flex min-h-11 items-center font-medium text-primary hover:underline" to={`/vs/${c.slug}`}>
              Eplicant vs {c.name}
            </Link>
          </li>
        ))}
        <li><Link className="inline-flex min-h-11 items-center font-medium text-primary hover:underline" to="/alternatives">Remote job board alternatives, compared</Link></li>
        <li><Link className="inline-flex min-h-11 items-center font-medium text-primary hover:underline" to="/answers">Is Eplicant legit? Eligibility and membership answers</Link></li>
        <li><Link className="inline-flex min-h-11 items-center font-medium text-primary hover:underline" to="/pricing">Eplicant pricing</Link></li>
      </ul>
    </nav>
  );
}

function Shell({ crumbs, children }: { crumbs: [string, string][]; children: React.ReactNode }) {
  return (
    <Layout>
      <div className="container max-w-[820px] py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          {crumbs.map(([to, label], i) => (
            <span key={to + label}>
              {i > 0 && <span className="mx-1.5">/</span>}
              {i === crumbs.length - 1 ? label : <Link to={to} className="hover:text-primary">{label}</Link>}
            </span>
          ))}
        </nav>
        {children}
      </div>
    </Layout>
  );
}

export function VsPage() {
  const { competitor = "" } = useParams();
  const c: Competitor | undefined = COMPETITORS.find((x) => x.slug === competitor);
  if (!c) return <NotFound />;
  const path = `/vs/${c.slug}`;
  const meta = buildMeta({ title: c.title, description: c.description, path });
  return (
    <Shell crumbs={[["/", "Home"], ["/alternatives", "Alternatives"], [path, `Eplicant vs ${c.name}`]]}>
      <Seo {...meta} jsonLd={[
        breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Alternatives", path: "/alternatives" }, { name: `Eplicant vs ${c.name}`, path }]),
        faqJsonLd(c.faqs),
      ]} />
      <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">Eplicant vs {c.name}: which remote job board fits you?</h1>
      <p className="mt-4 text-[17px] leading-relaxed text-ink">{c.verdict}</p>
      <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{EPLICANT_DESCRIPTION}</p>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{EPLICANT_PRICING_FACTS}</p>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        <section className="rounded-[10px] border border-border bg-card p-6" aria-label={`Pick ${c.name} if`}>
          <h2 className="text-lg font-bold text-ink">Pick {c.name} if…</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-muted-foreground">
            {c.pickThem.map((x) => <li key={x}>{x}</li>)}
          </ul>
          <p className="mt-4 text-[15px]"><a className="font-medium text-primary hover:underline" href={c.url} rel="noopener noreferrer" target="_blank">Visit {c.name}</a></p>
        </section>
        <section className="rounded-[10px] border border-border bg-card p-6" aria-label="Pick Eplicant if">
          <h2 className="text-lg font-bold text-ink">Pick Eplicant if…</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-muted-foreground">
            {c.pickEplicant.map((x) => <li key={x}>{x}</li>)}
          </ul>
          <p className="mt-4 text-[15px]"><Link className="font-medium text-primary hover:underline" to="/">Search remote jobs free</Link></p>
        </section>
      </div>

      <h2 className="mt-10 text-xl font-bold text-ink">Eplicant vs {c.name}, side by side</h2>
      <div className="mt-4 overflow-x-auto rounded-[10px] border border-border">
        <table className="w-full text-left text-sm">
          <thead><tr className="bg-muted/50"><th className="p-4 font-semibold">Compare</th><th className="p-4 font-semibold">Eplicant</th><th className="p-4 font-semibold">{c.name}</th></tr></thead>
          <tbody>
            {c.rows.map(([label, ours, theirs]) => (
              <tr key={label} className="border-t border-border align-top">
                <th className="p-4 font-medium text-ink">{label}</th>
                <td className="p-4 text-muted-foreground">{ours}</td>
                <td className="p-4 text-muted-foreground">{theirs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[13px] text-muted-foreground">{CHECKED_NOTE}</p>
      <FaqList faqs={c.faqs} />
      <CompareLinks current={c.slug} />
    </Shell>
  );
}

export function AlternativesPage() {
  const meta = buildMeta({
    title: "Remote Job Board Alternatives, Compared Honestly",
    description: "Remotive, Remote OK, We Work Remotely, Wellfound and Eplicant compared: cost, eligibility labels, applying, contacts — including where Eplicant loses.",
    path: "/alternatives",
  });
  return (
    <Shell crumbs={[["/", "Home"], ["/alternatives", "Alternatives"]]}>
      <Seo {...meta} jsonLd={[
        breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Alternatives", path: "/alternatives" }]),
        faqJsonLd(ALTERNATIVES_FAQS),
      ]} />
      <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">Remote job board alternatives, compared honestly</h1>
      <p className="mt-4 text-[17px] leading-relaxed text-ink">
        There is no single best remote job site, and this page does not rank Eplicant first. The right board depends on whether you want free applying, startup roles, maximum volume, curation — or eligibility you can trust before you apply.
      </p>
      <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{EPLICANT_DESCRIPTION}</p>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{EPLICANT_PRICING_FACTS}</p>

      <div className="mt-8 overflow-x-auto rounded-[10px] border border-border">
        <table className="w-full text-left text-sm">
          <thead><tr className="bg-muted/50"><th className="p-4 font-semibold">Board</th><th className="p-4 font-semibold">Best for</th><th className="p-4 font-semibold">Cost to job seeker</th><th className="p-4 font-semibold">Honest trade-off</th></tr></thead>
          <tbody>
            <tr className="border-t border-border align-top">
              <th className="p-4 font-medium text-ink"><Link className="text-primary hover:underline" to="/">Eplicant</Link></th>
              <td className="p-4 text-muted-foreground">Knowing who can apply before you invest time</td>
              <td className="p-4 text-muted-foreground">Free search and applying; $6 resume pass via Gumroad</td>
              <td className="p-4 text-muted-foreground">Apply links and contacts are free for everyone; founder/HR contacts are not available for every company yet</td>
            </tr>
            {COMPETITORS.map((c) => (
              <tr key={c.slug} className="border-t border-border align-top">
                <th className="p-4 font-medium text-ink"><Link className="text-primary hover:underline" to={`/vs/${c.slug}`}>{c.name}</Link></th>
                <td className="p-4 text-muted-foreground">{c.bestFor}</td>
                <td className="p-4 text-muted-foreground">{c.rows.find(([l]) => l === "Cost to job seeker")?.[2]}</td>
                <td className="p-4 text-muted-foreground">{c.pickThem[0]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[13px] text-muted-foreground">{CHECKED_NOTE}</p>

      {COMPETITORS.map((c) => (
        <section key={c.slug} className="mt-8" aria-label={`Eplicant vs ${c.name}`}>
          <h2 className="text-xl font-bold text-ink">
            <Link className="hover:text-primary hover:underline" to={`/vs/${c.slug}`}>Eplicant vs {c.name}</Link>
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{c.verdict}</p>
        </section>
      ))}
      <FaqList faqs={ALTERNATIVES_FAQS} />
      <CompareLinks />
    </Shell>
  );
}

export function AnswersPage() {
  const { data: stats, isLoading: statsLoading } = useListingStats();
  const meta = buildMeta({
    title: "Is Eplicant Legit? Eligibility, Contacts & Membership Answers",
    description: "Direct answers: is Eplicant legit, how to find remote jobs you can apply for, HR and founder contacts, resume checks and apply links.",
    path: "/answers",
  });
  return (
    <Shell crumbs={[["/", "Home"], ["/answers", "Answers"]]}>
      <Seo {...meta} jsonLd={[
        organizationJsonLd, websiteJsonLd,
        breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Answers", path: "/answers" }]),
        faqJsonLd([BUYER_FAQS[0], ...DIRECT_ANSWER_FAQS, ...CURATED_QA, ...BUYER_FAQS.slice(1)]),
      ]} />
      <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">Is Eplicant legit? Eligibility, contacts and membership answers</h1>
      {stats && !stats.snapshot && stats.jobs > 0 && (
        <p className="mt-4 text-[17px] leading-relaxed text-ink">
          {stats.jobs.toLocaleString()} live fully remote jobs are listed on Eplicant right now, alongside {stats.companies.toLocaleString()} companies in the permanent company directory, {stats.worldwide.toLocaleString()} of them explicitly open worldwide; the rest are labelled by the region or countries the employer stated.
        </p>
      )}
      <p className="mt-4 text-[17px] leading-relaxed text-ink">{BUYER_FAQS[0].answer}</p>
      <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{EPLICANT_DESCRIPTION}</p>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{EPLICANT_PRICING_FACTS}</p>
      <FaqList faqs={[...DIRECT_ANSWER_FAQS, ...CURATED_QA, ...BUYER_FAQS.slice(1)]} />
      <p className="mt-8 text-[15px] text-muted-foreground">
        More detail: <Link className="font-medium text-primary hover:underline" to="/faq">FAQ</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/pricing">Pricing</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/jobs/in">Remote jobs by country</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/resume-check">AI resume check</Link>
      </p>
      <CompareLinks />
    </Shell>
  );
}

const AFRICA_FAQS: BuyerFaq[] = [
  { question: "Are there remote jobs open to people in Africa on Eplicant?", answer: "Yes, but only where the employer said so. Roles labelled worldwide are open to anyone, anywhere, including applicants based in Africa. Roles labelled for a named African country or region (for example Nigeria, Kenya, Ghana, South Africa, East Africa or Sub-Saharan Africa) are open to people there. A role labelled for another country or region is not open to you just because it is remote, and Eplicant never relabels it as worldwide." },
  { question: "How do I find remote jobs I can apply to from Nigeria, Kenya, Ghana or South Africa?", answer: "Start with the worldwide hub, then check your country's hub under remote jobs by country. Every listing shows its who-can-apply label from the employer's own posting, so check that label before investing time in an application. If a listing says eligibility not stated, confirm your country on the employer's application page first." },
  { question: "Do remote jobs for Africans on Eplicant require experience?", answer: "It varies by role. Entry-level and junior hubs group roles by seniority in the job title, but eligibility and experience are set by each employer. Combine the worldwide or country hub with the entry-level hub, then read each listing's stated requirements." },
  { question: "Can I find remote data jobs open worldwide?", answer: "Yes. The data category hub lists live remote data roles, and each listing is labelled worldwide, by region, or by named countries. Only the worldwide-labelled roles are open from anywhere; check the label on every role." },
];

export function AfricaPage() {
  const { data: ww } = useJobs({ worldwide: true, pageSize: 20 });
  const path = "/remote-jobs-for-africans";
  const meta = buildMeta({ title: "Remote Jobs for Africans: Worldwide & Africa-Labelled Roles", description: "Remote jobs open to applicants in Africa: roles employers explicitly labelled worldwide or for a named African country or region, each labelled by who can apply.", path });
  return (
    <Shell crumbs={[["/", "Home"], ["/jobs/in", "Jobs by country"], [path, "Remote jobs for Africans"]]}>
      <Seo {...meta} jsonLd={[organizationJsonLd, websiteJsonLd, faqJsonLd(AFRICA_FAQS), breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Jobs by country", path: "/jobs/in" }, { name: "Remote jobs for Africans", path }])]} />
      <h1 className="mt-4 text-3xl font-bold text-ink">Remote jobs for Africans, labelled by who can apply</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">Most remote jobs are not open everywhere. On Eplicant, a role counts as open to applicants in Africa only when the employer explicitly labelled it worldwide, or named an African country or region. Roles restricted to other countries stay labelled that way — never relabelled as work-from-anywhere.</p>
      <h2 className="mt-8 text-xl font-bold text-ink">Start here</h2>
      <ul className="mt-3 space-y-1 text-[15px]">
        <li><Link className="font-medium text-primary hover:underline" to="/jobs/in/usa-global">Remote jobs open worldwide</Link> — open to anyone, anywhere, including Africa.</li>
        <li><Link className="font-medium text-primary hover:underline" to="/jobs/in">Remote jobs by country</Link> — pick Nigeria, Kenya, Ghana, South Africa or your region where a hub exists.</li>
        <li><Link className="font-medium text-primary hover:underline" to="/remote-jobs/data">Remote data jobs</Link> · <Link className="font-medium text-primary hover:underline" to="/remote-jobs/level/entry-level">Entry-level remote jobs</Link> — narrow by field or seniority, then check each who-can-apply label.</li>
        <li><Link className="font-medium text-primary hover:underline" to="/answers">Is Eplicant legit? Eligibility answers</Link></li>
      </ul>
      <h2 className="mt-8 text-xl font-bold text-ink">Newest remote jobs open worldwide (open to applicants in Africa)</h2>
      {ww?.jobs?.length ? (
        <div className="job-list mt-3">{ww.jobs.map((j) => <JobRow key={j.id} job={j} />)}</div>
      ) : <p className="mt-3 text-[15px] text-muted-foreground">Loading live worldwide listings…</p>}
      <p className="mt-4 text-[15px]">
        <Link className="font-medium text-primary hover:underline" to="/remote-jobs-worldwide">All remote jobs open worldwide</Link> · <Link className="font-medium text-primary hover:underline" to="/remote-jobs-with-salary">Remote jobs with salary stated</Link> ·{" "}
        {CONTINENTS.filter((c) => c.slug !== "africa").map((c) => (
          <React.Fragment key={c.slug}><Link className="font-medium text-primary hover:underline" to={c.path}>Remote jobs in {c.name}</Link> ·{" "}</React.Fragment>
        ))}
        <Link className="font-medium text-primary hover:underline" to="/companies">Companies hiring remotely</Link> · <Link className="font-medium text-primary hover:underline" to="/events">Remote work events</Link> · <Link className="font-medium text-primary hover:underline" to="/statistics">Remote work statistics</Link>
      </p>
      <FaqList faqs={AFRICA_FAQS} />
      <CompareLinks />
    </Shell>
  );
}



/* --- continent segment pages (2026-12-29): Europe, Asia, North America,
   South America, Oceania. Same honest pattern as the Africa page:
   worldwide listings (open to the continent) + explicitly-labelled
   country/region hubs with live counts. SSR mirror in
   functions/_middleware.js. Global segments lead; continents secondary. --- */
export function ContinentPage({ slug }: { slug: string }) {
  const continent = continentBySlug(slug)!;
  const { data: ww } = useJobs({ worldwide: true, pageSize: 20 });
  const [hubs, setHubs] = React.useState<Record<string, number>>({});
  React.useEffect(() => {
    fetch("/api/hub-counts").then((r) => r.json()).then((j) => setHubs(j.counts ?? {})).catch(() => {});
  }, []);
  const route = getStaticRoute(continent.path)!;
  const meta = buildMeta({ title: route.title, description: route.description, path: continent.path });
  const faqs: BuyerFaq[] = [
    { question: `Are there remote jobs open to people in ${continent.name} on Eplicant?`, answer: `Yes, but only where the employer said so. Roles labelled worldwide are open to anyone, anywhere, including applicants based in ${continent.name}. Roles labelled for ${continent.examples} are open to people there. A role labelled for another country or region is not open to you just because it is remote, and Eplicant never relabels it as worldwide.` },
    { question: `How do I find remote jobs I can apply to from ${continent.name}?`, answer: `Start with the worldwide page, then check your country's hub under remote jobs by country. Every listing shows its who-can-apply label from the employer's own posting, so check that label before investing time in an application. If a listing says eligibility not stated, confirm your country on the employer's application page first.` },
    { question: "Is Eplicant only for one continent?", answer: "No. Eplicant is a global fully remote job board for job seekers on every continent. Worldwide and salary-stated segments lead; continent pages are secondary segments for roles employers labelled by continent, region or country." },
  ];
  const hubLinks = continent.hubSlugs
    .map((s) => COUNTRY_HUBS.find((h) => h.slug === s))
    .filter(Boolean)
    .map((h) => ({ hub: h!, n: hubs[h!.slug] ?? 0 }));
  return (
    <Shell crumbs={[["/", "Home"], ["/jobs/in", "Jobs by country"], [continent.path, `Remote jobs in ${continent.name}`]]}>
      <Seo {...meta} jsonLd={[organizationJsonLd, websiteJsonLd, faqJsonLd(faqs), breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Jobs by country", path: "/jobs/in" }, { name: `Remote jobs in ${continent.name}`, path: continent.path }])]} />
      <h1 className="mt-4 text-3xl font-bold text-ink">Remote jobs in {continent.name}, labelled by who can apply</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
        Eplicant is a global board; this is its {continent.name} segment. A role counts as open to applicants in {continent.name} only
        when the employer explicitly labelled it worldwide, or named {continent.examples}. Roles restricted to other countries stay
        labelled that way — never relabelled as work-from-anywhere.
      </p>
      {continent.note && <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{continent.note}</p>}
      <h2 className="mt-8 text-xl font-bold text-ink">Start where you can actually apply</h2>
      <ul className="mt-3 space-y-1 text-[15px]">
        <li><Link className="font-medium text-primary hover:underline" to="/remote-jobs-worldwide">Remote jobs open worldwide</Link> — open to anyone, anywhere, including {continent.name}.</li>
        <li><Link className="font-medium text-primary hover:underline" to="/remote-jobs-with-salary">Remote jobs with salary stated</Link> — pay published by the employer, no estimates.</li>
        {hubLinks.map(({ hub, n }) => (
          <li key={hub.slug}>
            <Link className="font-medium text-primary hover:underline" to={`/jobs/in/${hub.slug}`}>Remote jobs you can do from {hub.name}</Link>
            {n > 0 ? ` — ${n.toLocaleString()} live roles explicitly labelled for ${hub.name}` : " — no live roles explicitly labelled for this place right now; worldwide roles are still open to you"}
          </li>
        ))}
        <li><Link className="font-medium text-primary hover:underline" to="/jobs/in">All remote jobs by country</Link> · <Link className="font-medium text-primary hover:underline" to="/answers">Is Eplicant legit? Eligibility answers</Link></li>
      </ul>
      <h2 className="mt-8 text-xl font-bold text-ink">Newest remote jobs open worldwide (open to applicants in {continent.name})</h2>
      {ww?.jobs?.length ? (
        <div className="job-list mt-3">{ww.jobs.map((j) => <JobRow key={j.id} job={j} />)}</div>
      ) : <p className="mt-3 text-[15px] text-muted-foreground">Loading live worldwide listings…</p>}
      <p className="mt-4 text-[15px]">
        {CONTINENTS.filter((c) => c.slug !== continent.slug).map((c) => (
          <React.Fragment key={c.slug}>
            <Link className="font-medium text-primary hover:underline" to={c.path}>Remote jobs in {c.name}</Link> ·{" "}
          </React.Fragment>
        ))}
        <Link className="font-medium text-primary hover:underline" to="/companies">Companies hiring remotely</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/events">Remote work events</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/statistics">Remote work statistics</Link>
      </p>
      <FaqList faqs={faqs} />
      <CompareLinks />
    </Shell>
  );
}

/* --- fan-out segment pages (2026-12-29): worldwide / salary-stated,
   real live listings only, SSR mirror in functions/_middleware.js --- */
export function SegmentPage({ kind }: { kind: "worldwide" | "salary" }) {
  const worldwide = kind === "worldwide";
  const path = worldwide ? "/remote-jobs-worldwide" : "/remote-jobs-with-salary";
  const { data, isLoading } = useJobs(worldwide ? { worldwide: true, pageSize: 30 } : { salaryStated: true, pageSize: 30 });
  const title = worldwide ? "Remote Jobs Open Worldwide: Anyone Can Apply" : "Remote Jobs With Salary Stated by Employer";
  const description = worldwide
    ? "Live fully remote jobs employers explicitly labelled open worldwide — anyone, anywhere can apply, on every continent. Eligibility and salary shown per listing."
    : "Live fully remote jobs that publish a salary in the employer's own listing — no estimated pay. Who can apply and the stated salary on every listing.";
  const meta = buildMeta({ title, description, path });
  const faqs: BuyerFaq[] = worldwide ? [
    { question: "Which remote jobs are open worldwide?", answer: "Only roles where the employer explicitly said worldwide, global or anywhere in the world. Every job listed on this page carries that label from the employer's own posting; restricted roles are never relabelled as worldwide. Confirm eligibility on the employer's application page before applying." },
    { question: "Can I apply to worldwide remote jobs from my continent?", answer: "Yes — a worldwide label means no country restriction in the listing, whichever continent you work from. Continent pages (Europe, Asia, North America, South America, Oceania, Africa) add roles employers labelled for that continent, region or country." },
  ] : [
    { question: "Which remote jobs state a salary?", answer: "Every job on this page publishes a salary figure in the employer's own listing. Roles that do not state pay are excluded here rather than estimated. Check the stated range and eligibility label on each listing before applying." },
    { question: "Are these salaries verified?", answer: "They are the employer's stated figures from their hiring system, shown as published. Eplicant does not invent or estimate pay for roles that do not state it." },
  ];
  const n = data?.totalCount ? data.totalCount.toLocaleString() : null;
  return (
    <Shell crumbs={[["/", "Home"], [path, title]]}>
      <Seo {...meta} jsonLd={[organizationJsonLd, websiteJsonLd, faqJsonLd(faqs), breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: title, path }])]} />
      <h1 className="mt-4 text-3xl font-bold text-ink">{worldwide ? "Remote jobs open worldwide — who can apply: anyone, anywhere" : "Remote jobs with salary stated by the employer"}</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
        {worldwide
          ? `${n ?? "Live"} live fully remote jobs on Eplicant are explicitly labelled open worldwide by the employer — open to anyone, anywhere, on every continent. Restricted roles stay labelled by their region or countries and are not listed here. Newest first; each listing shows its eligibility and salary (or salary not stated) before you open it. Apply direct with the employer.`
          : `${n ?? "Live"} live fully remote jobs on Eplicant state a salary in the employer's own listing. No pay figure here is estimated: if the employer did not publish one, the role is not on this page. Each listing shows who can apply and the stated salary before you open it. Apply direct with the employer.`}
      </p>
      <h2 className="mt-8 text-xl font-bold text-ink">{worldwide ? "Newest worldwide remote jobs" : "Newest remote jobs with stated salary"}</h2>
      {data?.jobs?.length ? (
        <div className="job-list mt-3">{data.jobs.map((j) => <JobRow key={j.id} job={j} />)}</div>
      ) : <p className="mt-3 text-[15px] text-muted-foreground">{isLoading ? "Loading live listings…" : "Live listings are loading — browse all remote jobs from the homepage."}</p>}
      <p className="mt-4 text-[15px]">
        <Link className="font-medium text-primary hover:underline" to={worldwide ? "/remote-jobs-with-salary" : "/remote-jobs-worldwide"}>{worldwide ? "Remote jobs with salary stated" : "Remote jobs open worldwide"}</Link> ·{" "}
        {CONTINENTS.map((c) => (
          <React.Fragment key={c.slug}>
            <Link className="font-medium text-primary hover:underline" to={c.path}>Remote jobs in {c.name}</Link> ·{" "}
          </React.Fragment>
        ))}
        <Link className="font-medium text-primary hover:underline" to="/jobs/in">Remote jobs by country</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/companies">Companies hiring remotely</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/events">Remote work events</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/statistics">Remote work statistics</Link>
      </p>
      <FaqList faqs={faqs} />
      <CompareLinks />
    </Shell>
  );
}

/* --- statistics/data page (2026-12-29): own live numbers only, dated,
   methodology stated, no pricing, no work-from-anywhere overclaim.
   SSR mirror in functions/_middleware.js (/statistics). --- */
const STAT_COUNTRIES: [string, string][] = [
  ["united-states", "United States"], ["united-kingdom", "United Kingdom"],
  ["canada", "Canada"], ["germany", "Germany"], ["india", "India"],
  ["philippines", "Philippines"], ["europe", "Europe (region)"],
  ["latin-america", "Latin America (region)"], ["south-africa", "South Africa"],
  ["nigeria", "Nigeria"], ["kenya", "Kenya"], ["ghana", "Ghana"],
];
const STAT_CATEGORIES: [string, string][] = [
  ["software-engineering", "Software engineering"], ["sales", "Sales"],
  ["data", "Data & analytics"], ["operations", "Operations"],
  ["marketing", "Marketing"], ["finance", "Finance"],
  ["customer-support", "Customer support"], ["product-management", "Product management"],
  ["hr-recruiting", "HR & recruiting"], ["design", "Design"],
];
export const STATISTICS_FAQS: BuyerFaq[] = [
  { question: "How many remote jobs are open worldwide?", answer: "Only a small share. On Eplicant, a job counts as open worldwide only when the employer explicitly said anyone, anywhere can apply; most fully remote roles are restricted to a region or named countries, or do not state eligibility. The live worldwide count and its share of all listings are at the top of this page." },
  { question: "Where do these remote work statistics come from?", answer: "Every figure on this page is counted from Eplicant's own live listings and permanent company directory on the date shown. Listings come from employers' own hiring systems, duplicate copies of the same role are counted once, and closed or expired roles are excluded. No external survey figures are mixed in." },
  { question: "Can I cite these statistics?", answer: "Yes. Cite the figure, the date on this page, and Eplicant as the source, and link to this page. Counts change as employers post and close roles, so a cited figure describes the live listings on that date, not a fixed annual total." },
  { question: "Why do country counts not add up to the total?", answer: "A role can be open to several named countries, so it can appear in more than one country count, and many roles state a region or no eligibility at all. Country figures are explicit-label counts, not a partition of all jobs." },
];

export function StatisticsPage() {
  const { data: stats, isLoading: statsLoading } = useListingStats();
  const [hubs, setHubs] = React.useState<Record<string, number> | null>(null);
  const [cats, setCats] = React.useState<Record<string, number> | null>(null);
  const [countsFailed, setCountsFailed] = React.useState(false);
  React.useEffect(() => {
    // api() retries past a snapshot response; a snapshot payload that
    // still arrives is a stale sample, never published as live counts.
    // Loaded-but-missing slug = 0; failed/snapshot = "—", never a
    // permanent "…" placeholder (2027-01-02 live test).
    api<{ counts?: Record<string, number>; snapshot?: boolean }>("/api/hub-counts")
      .then((j) => { if (!j.snapshot) setHubs(j.counts ?? {}); else setCountsFailed(true); })
      .catch(() => setCountsFailed(true));
    api<{ categories?: Record<string, number>; snapshot?: boolean }>("/api/combo-counts")
      .then((j) => { if (!j.snapshot) setCats(j.categories ?? {}); else setCountsFailed(true); })
      .catch(() => setCountsFailed(true));
  }, []);
  const today = new Date().toISOString().slice(0, 10);
  const year = today.slice(0, 4);
  // Snapshot stats are the 2,000-job sample placeholder: show "…"
  // (refreshing) rather than publishing sample counts as live.
  const liveStats = stats && !stats.snapshot ? stats : undefined;
  const jobs = liveStats?.jobs ?? 0;
  const worldwide = liveStats?.worldwide ?? 0;
  const num = (v?: number) => (statsLoading || !liveStats ? "…" : v == null ? (countsFailed ? "—" : "…") : v.toLocaleString());
  const hubNum = (slug: string) => num(hubs ? hubs[slug] ?? 0 : undefined);
  const catNum = (slug: string) => num(cats ? cats[slug] ?? 0 : undefined);
  const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(2)}%` : "—");
  const src = (href: string, label: string) => (
    <> — Source: Eplicant live listings, {year} — <Link className="font-medium text-primary hover:underline" to={href}>{label}</Link></>
  );
  const meta = buildMeta({
    title: "Remote Work Statistics 2027: Who Can Apply",
    description: "Live remote work statistics from Eplicant's own listings: how many fully remote jobs are open worldwide, by country and by field, and how many companies are hiring. Dated, with methodology.",
    path: "/statistics",
  });
  return (
    <Shell crumbs={[["/", "Home"], ["/statistics", "Statistics"]]}>
      <Seo {...meta} jsonLd={[
        organizationJsonLd, websiteJsonLd,
        { "@context": "https://schema.org", "@type": "Dataset", name: "Eplicant live remote job statistics", description: "Counts of live fully remote jobs by who can apply (worldwide, region, named countries), by field, and companies hiring, counted from Eplicant listings.", url: "https://eplicant.com/statistics", creator: { "@type": "Organization", name: "Eplicant", url: "https://eplicant.com" }, dateModified: today, license: "https://creativecommons.org/licenses/by/4.0/", isAccessibleForFree: true },
        faqJsonLd(STATISTICS_FAQS),
        breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Statistics", path: "/statistics" }]),
      ]} />
      <h1 className="mt-4 text-3xl font-bold text-ink">Remote work statistics {year}: who can actually apply?</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
        Every figure below is counted from Eplicant's own live fully remote listings on <time dateTime={today}>{today}</time>. A role counts as open worldwide only when the employer explicitly said so — most remote jobs are restricted to a region or named countries, and Eplicant never relabels them as work-from-anywhere.
      </p>
      {stats?.snapshot && (
        <p className="mt-3 text-[15px] text-muted-foreground" role="status">
          Live counts are refreshing — figures appear here as soon as the live count loads, rather than showing a cached sample.
        </p>
      )}
      <h2 className="mt-8 text-xl font-bold text-ink">The top 6 numbers</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-muted-foreground">
        <li><strong className="text-ink">{num(liveStats?.jobs)} live fully remote jobs</strong> listed right now{src("/", "all live remote jobs")}.</li>
        <li><strong className="text-ink">{num(liveStats?.worldwide)} jobs explicitly open worldwide ({pct(worldwide, jobs)} of live listings)</strong>{src("/jobs/in/usa-global", "remote jobs open worldwide")}.</li>
        <li><strong className="text-ink">{liveStats ? (jobs - worldwide).toLocaleString() : "…"} jobs not labelled worldwide ({pct(jobs - worldwide, jobs)})</strong> — restricted to a region or named countries, or eligibility not stated{src("/jobs/in", "remote jobs by country")}.</li>
        <li><strong className="text-ink">{hubNum("united-states")} jobs explicitly open to people in the United States</strong>, the largest single-country label{src("/jobs/in/united-states", "remote jobs in the United States")}.</li>
        <li><strong className="text-ink">{num(liveStats?.hiring_companies)} companies hiring remotely right now</strong>{src("/companies", "companies hiring remotely")}.</li>
        <li><strong className="text-ink">{num(liveStats?.companies)} companies in the permanent directory</strong>, including companies not hiring today{src("/companies", "company directory")}.</li>
      </ol>
      <h2 className="mt-8 text-xl font-bold text-ink">Which countries can apply to the most remote jobs?</h2>
      <ul className="mt-3 space-y-1 text-[15px] leading-relaxed text-muted-foreground">
        {STAT_COUNTRIES.map(([slug, name]) => (
          <li key={slug}><strong className="text-ink">{hubNum(slug)} live jobs explicitly open to {name}</strong>{src(`/jobs/in/${slug}`, `remote jobs for ${name}`)}.</li>
        ))}
      </ul>
      <h2 className="mt-8 text-xl font-bold text-ink">Which fields hire the most remotely?</h2>
      <ul className="mt-3 space-y-1 text-[15px] leading-relaxed text-muted-foreground">
        {STAT_CATEGORIES.map(([slug, name]) => (
          <li key={slug}><strong className="text-ink">{catNum(slug)} live remote {name.toLowerCase()} jobs</strong> (matched from job titles; a role can match more than one field){src(`/remote-jobs/${slug}`, `remote ${name.toLowerCase()} jobs`)}.</li>
        ))}
      </ul>
      <h2 className="mt-8 text-xl font-bold text-ink">How many companies are hiring remotely?</h2>
      <ul className="mt-3 space-y-1 text-[15px] leading-relaxed text-muted-foreground">
        <li><strong className="text-ink">{num(liveStats?.hiring_companies)} of {num(liveStats?.companies)} directory companies ({stats ? pct(stats.hiring_companies ?? 0, stats.companies ?? 0) : "…"}) have at least one live remote role</strong>{src("/companies", "companies hiring remotely")}.</li>
        <li><strong className="text-ink">{liveStats?.jobs && liveStats?.hiring_companies ? (liveStats.jobs / liveStats.hiring_companies).toFixed(1) : "…"} live roles per hiring company on average</strong> (mean; a few large employers post hundreds of roles, most post a handful){src("/companies", "companies hiring remotely")}.</li>
      </ul>
      <h2 className="mt-8 text-xl font-bold text-ink">How are these numbers counted?</h2>
      <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
        Sample: all live, unexpired, fully remote listings on Eplicant on {today}, with duplicate copies of the same company-and-title role counted once and closed roles excluded. Eligibility labels come from each employer's own listing. Country counts are explicit-label counts: a role open to several countries appears in each, so country figures overlap and do not sum to the total. Field counts are matched from job titles and can also overlap. Counts change during the day as employers post and close roles; cite the figure with this page's date.
      </p>
      <FaqList faqs={STATISTICS_FAQS} />
      <p className="mt-8 text-[15px] text-muted-foreground">
        <Link className="font-medium text-primary hover:underline" to="/jobs/in">Remote jobs by country</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/companies">Companies hiring remotely</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/answers">Is Eplicant legit?</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/tools">Remote salary tools</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/remote-jobs-worldwide">Remote jobs open worldwide</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/remote-jobs-with-salary">Remote jobs with salary stated</Link> ·{" "}
        <Link className="font-medium text-primary hover:underline" to="/events">Remote work events</Link>
      </p>
    </Shell>
  );
}
