import { Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { StaticPageSeo } from "@/components/Seo";
import { EligibilityBadge } from "@/components/JobRow";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { Button } from "@/components/ui/button";

const About = () => (
  <Layout>
    <StaticPageSeo path="/about" />
    <div className="container max-w-[720px] py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
        <Link to="/" className="hover:text-primary">Home</Link><span className="mx-1.5">/</span>About
      </nav>
      <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">About Eplicant</h1>

      <div className="mt-6 space-y-10 text-[15px] leading-relaxed text-ink-2">
        <section>
          <h2 className="text-[1.375rem] text-ink">What Eplicant is</h2>
          <p className="mt-3">
            We are a job board for fully remote work, built around one question most
            boards leave you to guess: <em>can I, where I live, actually apply?</em>{" "}
            Every listing on Eplicant is labelled by who can apply, in the employer's
            own terms — worldwide, a named region, or named countries.
          </p>
        </section>

        <section>
          <h2 className="text-[1.375rem] text-ink">How listings get here</h2>
          <p className="mt-3">
            We collect live roles directly from employers' hiring systems —
            Greenhouse, Lever, Ashby and Breezy — and re-check those feeds every
            15 minutes. New roles appear as employers publish them; roles that
            disappear from the source feed are removed here too, so you don't waste
            time applying to jobs that have already closed. Employers can also{" "}
            <Link to="/submit" className="font-medium text-primary hover:underline">post a remote role directly</Link>,
            free of charge.
          </p>
        </section>

        <section>
          <h2 className="text-[1.375rem] text-ink">How eligibility labels work</h2>
          <p className="mt-3">
            The label comes only from what the employer stated. We never infer
            “worldwide” from the word “remote”.
          </p>
          <ul className="mt-4 space-y-3">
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

        <section>
          <h2 className="text-[1.375rem] text-ink">What Eplicant is not</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>Not a recruitment agency — we don't screen, shortlist or place candidates.</li>
            <li>We never charge job seekers, for anything, ever.</li>
            <li>We don't collect your application — Apply always goes to the employer's own site.</li>
          </ul>
          <p className="mt-3">
            If a listing ever asks you for money, it isn't from us and it almost
            certainly isn't from a real employer. Report it from the listing page and walk away.
          </p>
        </section>

        <section>
          <h2 className="text-[1.375rem] text-ink">Get in touch</h2>
          <p className="mt-3">
            Spotted a broken listing, a company we should cover, or something we
            could do better? We read everything.
          </p>
          <Button asChild className="mt-4 rounded-lg">
            <Link to="/contact">Contact us</Link>
          </Button>
        </section>
      </div>

      <div className="mt-12"><NewsletterSignup id="about-newsletter" /></div>
    </div>
  </Layout>
);
export default About;
