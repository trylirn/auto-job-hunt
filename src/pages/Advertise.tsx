import { Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { StaticPageSeo } from "@/components/Seo";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { Button } from "@/components/ui/button";
import { ADVERTISE_SECTIONS } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";

const Advertise = () => (
  <Layout>
    <StaticPageSeo path="/advertise" />
    <div className="container max-w-[720px] py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
        <Link to="/" className="hover:text-primary">Home</Link><span className="mx-1.5">/</span>Advertise
      </nav>
      <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">Advertise a remote job</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
        Reach remote job seekers who filter by eligibility first. Posting a fully
        remote role on Eplicant is free — state where candidates may live and
        applications go straight to you.
      </p>

      {/* Same sections the middleware prerenders (src/data/pageContent.ts). */}
      <ContentSections sections={ADVERTISE_SECTIONS} className="mt-8" />

      <section className="mt-10">
        <h2 className="text-[1.375rem] text-ink">Post your role</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
          Free, no account needed, live immediately with the eligibility label
          you state. For partnerships or featured placement, contact the team.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button asChild className="rounded-lg">
            <Link to="/submit">Post a remote job — free</Link>
          </Button>
          <Button asChild variant="outline" className="rounded-lg">
            <Link to="/contact">Contact us</Link>
          </Button>
        </div>
      </section>

      <div className="mt-12"><NewsletterSignup id="advertise-newsletter" /></div>
    </div>
  </Layout>
);
export default Advertise;
