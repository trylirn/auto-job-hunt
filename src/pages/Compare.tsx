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
              <td className="p-4 text-muted-foreground">Free search; membership paid via Gumroad</td>
              <td className="p-4 text-muted-foreground">Apply links are members-only, and founder/HR contacts are not available for every company yet</td>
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
  const { data: stats } = useListingStats();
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
      <FaqList faqs={AFRICA_FAQS} />
      <CompareLinks />
    </Shell>
  );
}
