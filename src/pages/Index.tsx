import { Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { ListingBrowser } from "@/components/ListingBrowser";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { useListingStats } from "@/hooks/useListingStats";
import {
  buildMeta,
  faqJsonLd,
  organizationJsonLd,
  websiteJsonLd,
} from "@/lib/seo";
import { getStaticRoute } from "@/lib/routes";
import { HOME_FAQS } from "@/data/homeFaqs";
import { getCountryHubBySlug } from "@/data/countryHubs";
import { getRemoteCategory } from "@/data/remoteCategories";
import {
  HOME_LOCATION_SLUGS,
  HOME_REMOTE_CATEGORY_SLUGS,
  HOME_TOP_COMPANIES,
  homeCompanySearchHref,
} from "@/data/homeInternalLinks";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const FAQS = HOME_FAQS;


const Index = () => {
  const { data: stats } = useListingStats();
  const route = getStaticRoute("/")!;
  const homeCategories = HOME_REMOTE_CATEGORY_SLUGS.flatMap((slug) => {
    const category = getRemoteCategory(slug);
    return category ? [category] : [];
  });
  const homeLocations = HOME_LOCATION_SLUGS.flatMap((slug) => {
    const hub = getCountryHubBySlug(slug);
    return hub ? [hub] : [];
  });

  const meta = buildMeta({
    title: route.title,
    description: route.description,
    path: "/",
  });

  return (
    <Layout>
      <Seo
        {...meta}
        jsonLd={[organizationJsonLd, websiteJsonLd, faqJsonLd(FAQS)]}
      />

      {/* Masthead */}
      <section className="border-b border-rule bg-card">
        <div className="container py-12 md:py-20">
          <div className="grid gap-10 md:grid-cols-[1.7fr_1fr] md:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                The remote-only job board
              </p>
              <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.05] md:text-6xl">
                Find remote jobs you can do from anywhere
              </h1>
              <p className="mt-5 max-w-xl text-base text-muted-foreground md:text-lg">
                Engineering, design, marketing, support, operations, finance
                and more — fully remote roles only, updated daily. No commute,
                no relocation.
              </p>
            </div>

            <dl className="flex gap-10 border-l border-rule pl-6 md:flex-col md:gap-5">
              <div>
                <dt className="text-xs uppercase tracking-widest text-muted-foreground">
                  Live remote jobs
                </dt>
                <dd className="font-display text-4xl">
                  {stats ? stats.jobs.toLocaleString() : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-widest text-muted-foreground">
                  Updated
                </dt>
                <dd className="font-display text-4xl">Daily</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <div className="container pt-8 md:pt-10">
        <NewsletterSignup id="home-newsletter" />
      </div>

      <div className="container py-10 md:py-14">
        <ListingBrowser
          basePath="/"
          heading="Latest remote jobs"
          resultNoun="job"
          searchPlaceholder="Search remote jobs by title, organisation or keyword"
        />
      </div>

      <section className="border-y border-rule bg-card">
        <div className="container grid gap-8 py-10 md:grid-cols-3 md:py-12">
          <div>
            <h2 className="font-display text-xl">Browse by field</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {homeCategories.map((category) => (
                <li key={category.slug}>
                  <Link className="text-primary underline underline-offset-2" to={`/remote-jobs/${category.slug}`}>
                    Remote {category.name.toLowerCase()} jobs
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-display text-xl">Browse by location</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {homeLocations.map((hub) => (
                <li key={hub.slug}>
                  <Link className="text-primary underline underline-offset-2" to={`/jobs/in/${hub.slug}`}>
                    {hub.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-display text-xl">Explore leading employers</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {HOME_TOP_COMPANIES.map((company) => (
                <li key={company}>
                  <Link className="text-primary underline underline-offset-2" to={homeCompanySearchHref(company)}>
                    {company}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-rule bg-card">
        <div className="container grid gap-8 py-14 md:grid-cols-[1fr_1.6fr] md:py-20">
          <div>
            <h2 className="font-display text-3xl md:text-4xl">
              Frequently asked questions
            </h2>
            <p className="mt-3 max-w-sm text-sm text-muted-foreground">
              Still curious? Read more <Link to="/about" className="text-primary underline underline-offset-2">about Eplicant</Link>.
            </p>
          </div>
          <Accordion type="single" collapsible className="w-full">
            {FAQS.map((faq) => (
              <AccordionItem key={faq.question} value={faq.question}>
                <AccordionTrigger className="text-left font-display text-lg">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>
    </Layout>
  );
};

export default Index;
