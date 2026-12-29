import { Link } from "react-router-dom";
import { Check, X } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { WriteForUsPitchForm } from "@/components/WriteForUsPitchForm";
import { WRITE_FOR_US } from "@/data/writeForUs";
import { absoluteUrl, breadcrumbJsonLd, buildMeta, faqJsonLd } from "@/lib/seo";
import { getStaticRoute } from "@/lib/routes";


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
              <a href="#send-your-pitch">Pitch an article</a>
            </Button>
            <Link to="/blog" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
              Read the blog first
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Choose a sponsored article (disclosed to readers) or a free guest post (a quality reciprocal link back is expected) — see the guidelines below before pitching.
          </p>
        </div>
      </section>

      <div className="container max-w-[960px] py-10 md:py-14">
        {/* Four cards, 2x2: topics / don't accept / guidelines / what you get */}
        <div className="grid gap-4 sm:grid-cols-2">
          {WRITE_FOR_US.cards.map((card) => (
            <section
              key={card.title}
              aria-labelledby={`card-${card.title.toLowerCase().replace(/[^a-z]+/g, "-")}`}
              className="rounded-[10px] border border-border bg-card p-5"
            >
              <h2
                id={`card-${card.title.toLowerCase().replace(/[^a-z]+/g, "-")}`}
                className="font-display text-xl leading-snug sm:text-2xl"
              >
                {card.title}
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-ink-2">
                {card.items.map((item) => (
                  <li key={item} className="flex gap-2.5">
                    {card.marker === "x" ? (
                      <X aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                    ) : (
                      <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    )}
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {/* Send your pitch */}
        <section className="mt-12" aria-labelledby="send-your-pitch">
          <h2 id="send-your-pitch" className="font-display text-2xl sm:text-3xl">Send your pitch</h2>
          <p className="mb-6 mt-3 max-w-[720px] leading-relaxed text-muted-foreground">{WRITE_FOR_US.pitchIntro}</p>
          <WriteForUsPitchForm />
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
