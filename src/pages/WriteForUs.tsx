import { Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { WRITE_FOR_US } from "@/data/writeForUs";
import { absoluteUrl, breadcrumbJsonLd, buildMeta, faqJsonLd } from "@/lib/seo";
import { getStaticRoute } from "@/lib/routes";

const mailto = `mailto:${WRITE_FOR_US.email}?subject=${encodeURIComponent(WRITE_FOR_US.pitchSubject)}`;

const WriteForUs = () => {
  const route = getStaticRoute("/write-for-us");
  const meta = buildMeta({
    title: route?.title ?? "Write for Us: Guest Posts on Remote Work",
    description: route?.description ?? "",
    path: "/write-for-us",
  });
  return (
    <Layout>
      <Seo
        {...meta}
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: route?.title ?? "Write for Us: Guest Posts on Remote Work",
            description: route?.description ?? "",
            url: absoluteUrl("/write-for-us"),
            isPartOf: { "@type": "WebSite", name: "Eplicant", url: absoluteUrl("/") },
            about: ["remote work", "remote hiring", "remote job search", "distributed teams"],
          },
          faqJsonLd(WRITE_FOR_US.faqs),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Write for us", path: "/write-for-us" },
          ]),
        ]}
      />

      {/* Hero */}
      <section className="border-b border-border bg-card">
        <div className="container py-10 sm:py-12 md:py-16">
          <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
            <Link to="/" className="hover:text-primary">Home</Link>
            <span className="mx-1.5">/</span>Write for us
          </nav>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {WRITE_FOR_US.heroEyebrow}
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-[2rem] leading-tight sm:text-4xl md:text-5xl">
            {WRITE_FOR_US.heroTitle}
          </h1>
          <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">
            {WRITE_FOR_US.heroIntro}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button asChild className="min-h-11 rounded-lg">
              <a href={mailto}>Pitch an article</a>
            </Button>
            <Link to="/blog" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
              Read the blog first
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Contributions are unpaid, and links are never sold — see the guidelines below before pitching.
          </p>
        </div>
      </section>

      <div className="container max-w-[960px] py-10 md:py-14">
        {/* Topics we want */}
        <section aria-labelledby="topics-we-want">
          <h2 id="topics-we-want" className="font-display text-2xl sm:text-3xl">Topics we want</h2>
          <p className="mt-3 max-w-[720px] leading-relaxed text-muted-foreground">{WRITE_FOR_US.topicsIntro}</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {WRITE_FOR_US.topics.map((t) => (
              <article key={t.title} className="rounded-[10px] border border-border bg-card p-5">
                <h3 className="font-display text-xl leading-snug">{t.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t.body}</p>
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Pitches we would read
                </p>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-2">
                  {t.examples.map((e) => <li key={e}>{e}</li>)}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* What we don't accept */}
        <section className="mt-12" aria-labelledby="dont-accept">
          <h2 id="dont-accept" className="font-display text-2xl sm:text-3xl">What we don&apos;t accept</h2>
          <p className="mt-3 max-w-[720px] leading-relaxed text-muted-foreground">{WRITE_FOR_US.dontAcceptIntro}</p>
          <ul className="mt-4 max-w-[720px] list-disc space-y-2 pl-5 leading-relaxed text-ink-2">
            {WRITE_FOR_US.dontAccept.map((d) => <li key={d}>{d}</li>)}
          </ul>
        </section>

        {/* Guidelines */}
        <section className="mt-12" aria-labelledby="guidelines">
          <h2 id="guidelines" className="font-display text-2xl sm:text-3xl">Guidelines</h2>
          <ul className="mt-4 max-w-[720px] list-disc space-y-2 pl-5 leading-relaxed text-ink-2">
            {WRITE_FOR_US.guidelines.map((g) => <li key={g}>{g}</li>)}
          </ul>
        </section>

        {/* What you get */}
        <section className="mt-12" aria-labelledby="what-you-get">
          <h2 id="what-you-get" className="font-display text-2xl sm:text-3xl">What you get</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {WRITE_FOR_US.whatYouGet.map((w) => (
              <article key={w.title} className="rounded-[10px] border border-border bg-card p-5">
                <h3 className="font-display text-xl leading-snug">{w.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{w.body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* How to pitch */}
        <section className="mt-12" aria-labelledby="how-to-pitch">
          <h2 id="how-to-pitch" className="font-display text-2xl sm:text-3xl">How to pitch</h2>
          <p className="mt-3 max-w-[720px] leading-relaxed text-muted-foreground">{WRITE_FOR_US.pitchIntro}</p>
          <p className="mt-3 max-w-[720px] leading-relaxed text-ink-2">Include:</p>
          <ol className="mt-2 max-w-[720px] list-decimal space-y-2 pl-5 leading-relaxed text-ink-2">
            {WRITE_FOR_US.pitchSteps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <p className="mt-5 max-w-[720px] leading-relaxed text-ink-2">
            Email your pitch to{" "}
            <a href={mailto} className="font-medium text-primary underline underline-offset-2">
              {WRITE_FOR_US.email}
            </a>{" "}
            with the subject line “{WRITE_FOR_US.pitchSubject}”.
          </p>
          <Button asChild className="mt-5 min-h-11 rounded-lg">
            <a href={mailto}>Email your pitch</a>
          </Button>
        </section>

        {/* FAQ */}
        <section className="mt-12" aria-labelledby="write-for-us-faq">
          <h2 id="write-for-us-faq" className="font-display text-2xl sm:text-3xl">Frequently asked questions</h2>
          <div className="mt-6 max-w-[720px] space-y-6">
            {WRITE_FOR_US.faqs.map((f) => (
              <div key={f.question}>
                <h3 className="text-lg font-semibold text-ink">{f.question}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{f.answer}</p>
              </div>
            ))}
          </div>
        </section>

        <nav aria-label="More from Eplicant" className="mt-12 border-t border-border pt-6 text-sm">
          <Link to="/blog" className="font-medium text-primary hover:underline">Career advice blog</Link>
          {" · "}
          <Link to="/" className="font-medium text-primary hover:underline">Browse live remote jobs</Link>
          {" · "}
          <Link to="/companies" className="font-medium text-primary hover:underline">Companies hiring remotely</Link>
          {" · "}
          <Link to="/about" className="font-medium text-primary hover:underline">About Eplicant</Link>
        </nav>

        <div className="mt-12"><NewsletterSignup id="write-for-us-newsletter" /></div>
      </div>
    </Layout>
  );
};

export default WriteForUs;
