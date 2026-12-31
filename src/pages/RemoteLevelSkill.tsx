import { Link, useParams } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { JobBrowser } from "@/components/JobBrowser";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { LEVEL_HUBS, SKILL_HUBS, getLevelHub, getSkillHub, type LevelSkillHub } from "@/data/levelSkillHubs";
import { REMOTE_CATEGORIES } from "@/data/remoteCategories";
import { useCategoryCounts, useJobs } from "@/hooks/useJobs";
import {
  HUB_MIN_JOBS, LEVEL_SKILL_MIN_JOBS, breadcrumbJsonLd, buildMeta, faqJsonLd,
  levelPath, skillPath, levelSkillHeading, levelSkillTitle, monthYearLabel, absoluteUrl, dedupeFaqs } from "@/lib/seo";
import { getStaticRoute } from "@/lib/routes";
import NotFound from "./NotFound";
import { getSsrTotalCount } from "@/lib/ssrSeed";

/**
 * Long-tail hubs: /remote-jobs/level/:slug and /remote-jobs/skill/:slug.
 * Mirrors the middleware prerender: same count-first title/H1, title-only
 * matching, noindex below LEVEL_SKILL_MIN_JOBS so thin hubs never become
 * doorway pages.
 */

type Kind = "level" | "skill";
const hubsFor = (kind: Kind) => (kind === "level" ? LEVEL_HUBS : SKILL_HUBS);
const pathFor = (kind: Kind, slug: string) => (kind === "level" ? levelPath(slug) : skillPath(slug));
const indexLabel = (kind: Kind) => (kind === "level" ? "Remote jobs by level" : "Remote jobs by skill");

function HubLinks({ kind, heading, excludeSlug }: { kind: Kind; heading: string; excludeSlug?: string }) {
  const hubs = hubsFor(kind);
  const { data } = useCategoryCounts(hubs.map((h) => ({ slug: `${kind}:${h.slug}`, titleTerms: h.titleTerms })));
  const counts = data?.counts;
  // Featured links only to hubs clearing the index gate (same rule as the
  // middleware); before counts load, link nothing rather than thin hubs.
  const items = hubs
    .filter((h) => h.slug !== excludeSlug && (counts?.[`${kind}:${h.slug}`]?.jobs ?? 0) >= LEVEL_SKILL_MIN_JOBS)
    .sort((a, b) => (counts?.[`${kind}:${b.slug}`]?.jobs ?? 0) - (counts?.[`${kind}:${a.slug}`]?.jobs ?? 0))
    .slice(0, 20);
  if (!items.length) return null;
  return (
    <section className="mt-10">
      <h2 className="text-xl text-ink">{heading}</h2>
      <ul className="mt-4 flex flex-wrap gap-2">
        {items.map((h) => (
          <li key={h.slug}>
            <Link to={pathFor(kind, h.slug)}
              className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-ink-2 transition-colors hover:border-primary/50 hover:text-primary">
              {levelSkillHeading(counts![`${kind}:${h.slug}`].jobs, h)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RemoteLevelSkillIndex({ kind }: { kind: Kind }) {
  const route = getStaticRoute(`/remote-jobs/${kind}`)!;
  const meta = buildMeta({ title: route.title, description: route.description, path: route.path });
  const hubs = hubsFor(kind);
  const { data } = useCategoryCounts(hubs.map((h) => ({ slug: `${kind}:${h.slug}`, titleTerms: h.titleTerms })));
  const counts = data?.counts;
  const items = [...hubs].sort(
    (a, b) => (counts?.[`${kind}:${b.slug}`]?.jobs ?? 0) - (counts?.[`${kind}:${a.slug}`]?.jobs ?? 0)
  );
  return (
    <Layout>
      <Seo {...meta} jsonLd={[breadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Remote jobs by type", path: "/remote-jobs" },
        { name: indexLabel(kind), path: route.path },
      ])]} />
      <div className="container py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link>
          <span className="mx-1.5">/</span>
          <Link to="/remote-jobs" className="hover:text-primary">Categories</Link>
          <span className="mx-1.5">/</span>{indexLabel(kind)}
        </nav>
        <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">{route.title}</h1>
        <p className="mt-3 max-w-2xl text-[1.0625rem] text-ink-2">{route.description}</p>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
          Counts are live roles with the {kind === "level" ? "seniority" : "skill"} in the job
          title, updated {monthYearLabel()}. Every listing is fully remote and labelled by who
          can apply — worldwide, a region, named countries, or eligibility not stated.
        </p>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((h) => {
            const n = counts?.[`${kind}:${h.slug}`]?.jobs;
            const card = (<>
                <span className="flex items-start justify-between gap-2 text-lg font-semibold text-ink group-hover:text-primary">
                  Remote {h.name} jobs
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
                </span>
                <span className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{h.metaDescription}</span>
                {n !== undefined && (
                  <span className="mt-3 text-[13px] font-medium tabular-nums text-ink-2">
                    {n.toLocaleString()} live {n === 1 ? "job" : "jobs"}
                  </span>
                )}
            </>);
            const cls = "group flex h-full flex-col rounded-[10px] border border-border bg-card p-5 transition-colors hover:border-primary/50 hover:bg-blue-50/60";
            // Thin hubs (< LEVEL_SKILL_MIN_JOBS, noindex) are listed but not
            // linked, matching the middleware index; unknown counts too.
            return (
            <li key={h.slug}>
              {(n ?? 0) >= LEVEL_SKILL_MIN_JOBS
                ? <Link to={pathFor(kind, h.slug)} className={cls}>{card}</Link>
                : <div className={cls}>{card}</div>}
            </li>
            );
          })}
        </ul>
        <HubLinks kind={kind === "level" ? "skill" : "level"}
          heading={kind === "level" ? "Popular remote jobs by skill" : "Remote jobs by level"} />
        <p className="mt-8 text-sm">
          <Link to="/remote-jobs" className="text-primary hover:underline">Remote jobs by type</Link>
          {" · "}
          <Link to="/jobs/in" className="text-primary hover:underline">Remote jobs by country</Link>
          {" · "}
          <Link to="/companies" className="text-primary hover:underline">Companies hiring remotely</Link>
        </p>
      </div>
    </Layout>
  );
}

export default function RemoteLevelSkillPage({ kind }: { kind: Kind }) {
  const { slug = "" } = useParams<{ slug: string }>();
  const hub: LevelSkillHub | undefined = kind === "level" ? getLevelHub(slug) : getSkillHub(slug);
  const { data: catCountData } = useCategoryCounts(REMOTE_CATEGORIES);
  const { data } = useJobs({
    titleAny: hub?.titleTerms ?? [],
    pageSize: 1,
    countOnly: true,
    listingType: "jobs",
  });
  if (!hub) return <NotFound />;

  const path = pathFor(kind, hub.slug);
  const seeded = data?.totalCount ?? getSsrTotalCount(path);
  const count = seeded ?? 0;
  const heading = seeded !== undefined ? levelSkillHeading(count, hub) : `Remote ${hub.name} jobs hiring now`;
  const faqs = [
    {
      question: `How many remote ${hub.name} jobs are hiring right now?`,
      answer: seeded !== undefined
        ? `${count.toLocaleString()} live fully remote jobs on Eplicant have ${hub.name} in the job title (${monthYearLabel()}). The count comes from the same live listings shown on this page and changes as employers post and close roles. More roles use the ${kind === "level" ? "seniority" : "skill"} without naming it in the title — browse by type or country for those.`
        : `Live fully remote jobs on Eplicant with ${hub.name} in the job title are listed on this page (${monthYearLabel()}). The count changes as employers post and close roles. More roles use the ${kind === "level" ? "seniority" : "skill"} without naming it in the title — browse by type or country for those.`,
    },
    ...hub.faqs,
    {
      question: "How do I apply?",
      answer: "Searching and reading full listings is free, and a free account includes 2 AI resume checks. Full descriptions, the direct apply link to the employer's own hiring system, and founder and HR contacts where available (coming soon for more companies, rolling out in batches) are free for everyone. AI resume checks: 2 free, then a one-time $6 pass for unlimited checks for 30 days.",
    },
  ];
  const meta = buildMeta({
    title: seeded !== undefined ? levelSkillTitle(count, hub) : `Remote ${hub.name} Jobs`,
    description: seeded !== undefined
      ? `${count.toLocaleString()} live remote ${hub.name} jobs (${monthYearLabel()}), each labelled by who can apply. ${hub.metaDescription}`
      : hub.metaDescription,
    path,
    noindex: seeded === undefined || count < LEVEL_SKILL_MIN_JOBS,
  });

  return (
    <Layout>
      <Seo {...meta} jsonLd={[
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Remote jobs by type", path: "/remote-jobs" },
          { name: indexLabel(kind), path: `/remote-jobs/${kind}` },
          { name: hub.name, path },
        ]),
        {
          "@context": "https://schema.org", "@type": "CollectionPage",
          name: heading, url: absoluteUrl(path),
        },
        faqJsonLd(faqs),
      ]} />
      <div className="container py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link>
          <span className="mx-1.5">/</span>
          <Link to="/remote-jobs" className="hover:text-primary">Categories</Link>
          <span className="mx-1.5">/</span>
          <Link to={`/remote-jobs/${kind}`} className="hover:text-primary">{indexLabel(kind)}</Link>
          <span className="mx-1.5">/</span>{hub.name}
        </nav>
        <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">{heading}</h1>
        <p className="mt-3 max-w-2xl text-[1.0625rem] text-ink-2">{seeded !== undefined ? `${count.toLocaleString()} live fully remote ${hub.name} jobs (${monthYearLabel()}). Counts can change during the day as roles open or close. ` : ""}{hub.intro}</p>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
          Updated {monthYearLabel()}. Live, fully remote roles with {hub.name} in the job
          title — matched on the employer's own title, not guessed from the description.
          Each listing is labelled by who can apply: worldwide, a region, named countries,
          or eligibility not stated. Searching is free; each apply link is free for everyone.
        </p>

        <div className="mt-8">
          <JobBrowser
            fixedTitleAny={hub.titleTerms}
            heading={`Latest remote ${hub.name} jobs`}
          />
        </div>

        <div className="mt-12 max-w-[720px]">
          <section>
            <h2 className="text-[1.375rem] text-ink">What employers look for</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-muted-foreground">
              {hub.lookFor.map((x) => <li key={x}>{x}</li>)}
            </ul>
          </section>
          <section className="mt-10">
            <h2 className="text-[1.375rem] text-ink">Tips for getting hired</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-muted-foreground">
              {hub.tips.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </section>
          <section className="mt-10">
            <h2 className="text-[1.375rem] text-ink">Frequently asked questions</h2>
            <div className="mt-4 space-y-5">
              {dedupeFaqs(faqs).map((f) => (
                <div key={f.question}>
                  <h3 className="font-semibold text-ink">{f.question}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{f.answer}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="mt-12 border-t border-border pt-8">
          <HubLinks kind={kind} excludeSlug={hub.slug}
            heading={kind === "level" ? "Remote jobs at other levels" : "Remote jobs by other skills"} />
          <HubLinks kind={kind === "level" ? "skill" : "level"}
            heading={kind === "level" ? "Popular remote jobs by skill" : "Remote jobs by level"} />
          <h2 className="mt-10 text-xl text-ink">Remote jobs by type</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {REMOTE_CATEGORIES.filter((c) => (catCountData?.counts[c.slug]?.jobs ?? 0) >= HUB_MIN_JOBS).map((c) => (
              <li key={c.slug}>
                <Link to={`/remote-jobs/${c.slug}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-ink-2 transition-colors hover:border-primary/50 hover:text-primary">
                  Remote {c.name.toLowerCase()} jobs
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-sm">
            <Link to={`/remote-jobs/${kind}`} className="text-primary hover:underline">{indexLabel(kind)}</Link>
            {" · "}
            <Link to="/jobs/in" className="text-primary hover:underline">Remote jobs by country</Link>
            {" · "}
            <Link to="/companies" className="text-primary hover:underline">Companies hiring remotely</Link>
          </p>
          <div className="mt-10"><NewsletterSignup id="level-skill-newsletter" /></div>
        </section>
      </div>
    </Layout>
  );
}
