import { Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { StaticPageSeo } from "@/components/Seo";
import { EligibilityBadge } from "@/components/JobRow";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { Button } from "@/components/ui/button";
import { ABOUT_SECTIONS } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";

const About = () => (
  <Layout>
    <StaticPageSeo path="/about" />
    <div className="container max-w-[720px] py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
        <Link to="/" className="hover:text-primary">Home</Link><span className="mx-1.5">/</span>About
      </nav>
      <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">About Eplicant</h1>

      {/* Same sections the middleware prerenders (src/data/pageContent.ts). */}
      <p className="mt-4 text-[15px] leading-relaxed text-ink-2">Eplicant is operated by Eplicant Limited.</p>
      <ContentSections sections={ABOUT_SECTIONS} className="mt-8" />

      <section className="mt-10" aria-labelledby="about-labels">
        <h2 id="about-labels" className="text-[1.375rem] text-ink">The labels at a glance</h2>
        <ul className="mt-4 space-y-3 text-[15px] text-ink-2">
          <li className="flex flex-wrap items-center gap-2">
            <EligibilityBadge location="Remote — worldwide" />
            <span>The employer stated the role is open anywhere in the world.</span>
          </li>
          <li className="flex flex-wrap items-center gap-2">
            <EligibilityBadge location="Remote — EMEA" />
            <span>The employer named a region or countries; only candidates there can apply.</span>
          </li>
          <li className="flex flex-wrap items-center gap-2">
            <EligibilityBadge location="Remote" />
            <span>The employer didn't say where candidates may live — confirm before applying.</span>
          </li>
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-[1.375rem] text-ink">Get in touch</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
          Spotted a broken listing, a company we should cover, or something we
          could do better? We read everything.
        </p>
        <Button asChild className="mt-4 rounded-lg">
          <Link to="/contact">Contact us</Link>
        </Button>
      </section>

      <div className="mt-12"><NewsletterSignup id="about-newsletter" /></div>
    </div>
  </Layout>
);
export default About;
