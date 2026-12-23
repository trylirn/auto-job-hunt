import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { buildMeta } from "@/lib/seo";
import { CompanyListingForm } from "@/components/CompanyListingForm";

const Sponsored = () => {
  const meta = buildMeta({
    title: "List Your Company or Product — Featured on Eplicant",
    description: "Feature your company or product at the top of Eplicant's remote job board for 30 days for $49 via Gumroad.",
    path: "/sponsored",
  });
  return (
    <Layout>
      <Seo {...meta} />
      <section className="container max-w-2xl py-12 md:py-16">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-[#F17821]">Featured</p>
        <h1 className="mt-4 text-[clamp(1.9rem,4vw,2.8rem)] font-extrabold leading-tight tracking-tight text-ink">
          Get featured on Eplicant
        </h1>
        <p className="mt-4 text-lg text-ink-2">
          Show your company or product at the top of the job board for 30 days.
          No account needed — fill this in, pay $49 via Gumroad, and it publishes
          as soon as payment confirms.
        </p>
        <div className="mt-8"><CompanyListingForm /></div>
      </section>
    </Layout>
  );
};
export default Sponsored;
