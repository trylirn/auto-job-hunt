import { Link, useParams } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { GUIDES, getGuide } from "@/data/guides";
import { absoluteUrl, breadcrumbJsonLd, buildMeta, dedupeFaqs, faqJsonLd, SITE_LOGO, SITE_NAME } from "@/lib/seo";
import NotFound from "./NotFound";
import { MoneyHubLinks } from "@/components/MoneyHubLinks";

const GuidePage = () => {
  const { slug = "" } = useParams<{ slug: string }>();
  const guide = getGuide(slug);
  if (!guide) return <NotFound />;

  const path = `/guides/${guide.slug}`;
  const meta = buildMeta({ title: guide.metaTitle, description: guide.metaDescription, path, type: "article" });
  const others = GUIDES.filter((g) => g.slug !== guide.slug);
  const updatedLabel = new Date(`${guide.updated}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });

  return (
    <Layout>
      <Seo
        {...meta}
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: guide.title,
            description: meta.description,
            image: SITE_LOGO,
            author: { "@type": "Organization", name: "Eplicant team", url: absoluteUrl("/about") },
            publisher: { "@type": "Organization", name: SITE_NAME, logo: { "@type": "ImageObject", url: SITE_LOGO } },
            mainEntityOfPage: absoluteUrl(path),
            dateModified: guide.updated,
          },
          faqJsonLd(guide.faqs),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Guides", path: "/blog" },
            { name: guide.title, path },
          ]),
        ]}
      />
      <article className="container max-w-3xl py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground">Home</Link>
          <span className="mx-1.5">/</span>
          <Link to="/blog" className="hover:text-foreground">Career advice</Link>
        </nav>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Guide</p>
        <h1 className="mt-3 font-display text-3xl leading-tight md:text-5xl">{guide.title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          By <Link to="/about" className="font-medium text-primary hover:underline">Eplicant team</Link>
          {" · "}Updated <time dateTime={guide.updated}>{updatedLabel}</time>
        </p>
        <p className="mt-5 text-lg text-muted-foreground">{guide.intro}</p>
        <nav aria-label="Start here" className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <Link to="/" className="font-medium text-primary underline underline-offset-2">Browse live remote jobs</Link>
          <Link to="/jobs/in" className="font-medium text-primary underline underline-offset-2">Jobs by country you can work from</Link>
          <Link to="/companies" className="font-medium text-primary underline underline-offset-2">Companies hiring remotely</Link>
          {guide.related.slice(0, 2).map((r) => (
            <Link key={r.to} to={r.to} className="font-medium text-primary underline underline-offset-2">{r.label}</Link>
          ))}
        </nav>

        <section aria-label="Key takeaways" className="mt-8 rounded-sm border border-rule bg-card p-6">
          <h2 className="font-display text-xl">Key takeaways</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed">
            {guide.takeaways.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </section>

        <div className="prose prose-neutral dark:prose-invert mt-8 max-w-none prose-headings:font-display">
          {guide.sections.map((s) => (
            <section key={s.heading}>
              <h2>{s.heading}</h2>
              {s.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
              {s.list && <ul>{s.list.map((l) => <li key={l}>{l}</li>)}</ul>}
            </section>
          ))}
        </div>

        {guide.sources && guide.sources.length > 0 && (
          <section className="mt-10 border-t border-rule pt-6">
            <h2 className="font-display text-xl">Sources</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
              {guide.sources.map((s) => (
                <li key={s.url}><a className="text-primary underline underline-offset-2" href={s.url} rel="noopener noreferrer" target="_blank">{s.label}</a></li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-10 border-t border-rule pt-6">
          <h2 className="font-display text-2xl">Frequently asked questions</h2>
          <div className="mt-4 space-y-5">
            {dedupeFaqs(guide.faqs).map((f) => (
              <div key={f.question}>
                <h3 className="font-display text-lg leading-snug">{f.question}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.answer}</p>
              </div>
            ))}
          </div>
        </section>

        <MoneyHubLinks heading="Put it into practice: live remote jobs" className="mt-10 border-t border-rule pt-6" />

        <section className="mt-10 border-t border-rule pt-6">
          <h2 className="font-display text-xl">Related reading</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            {guide.related.map((r) => (
              <li key={r.to}><Link to={r.to} className="text-primary underline underline-offset-2">{r.label}</Link></li>
            ))}
          </ul>
        </section>

        <aside className="mt-10 rounded-sm border border-rule bg-card p-6 md:flex md:items-center md:justify-between md:gap-6">
          <div>
            <h2 className="font-display text-2xl">Ready for your next remote role?</h2>
            <p className="mt-1 text-sm text-muted-foreground">Live fully remote jobs, from employers' own hiring systems.</p>
          </div>
          <Button asChild className="mt-4 rounded-sm md:mt-0"><Link to="/">Browse remote jobs</Link></Button>
        </aside>
      </article>

      <section className="border-t border-rule bg-card">
        <div className="container py-10">
          <h2 className="font-display text-2xl">More guides</h2>
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {others.map((g) => (
              <li key={g.slug}>
                <Link to={`/guides/${g.slug}`} className="font-display text-lg leading-snug hover:text-primary">{g.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </Layout>
  );
};

export default GuidePage;
