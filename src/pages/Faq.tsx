import { Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { EligibilityBadge } from "@/components/JobRow";
import { HOME_FAQS } from "@/data/homeFaqs";
import { FAQ_EXTRA, FAQ_GUIDE } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";
import { buildMeta, breadcrumbJsonLd, dedupeFaqs, faqJsonLd } from "@/lib/seo";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";

const Faq = () => {
  const meta = buildMeta({
    title: "Frequently Asked Questions",
    description: "How Eplicant works: worldwide eligibility labels, where jobs come from, how fresh listings are, and how to post a remote job.",
    path: "/faq",
  });
  return (
    <Layout>
      <Seo {...meta} jsonLd={[
        breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "FAQ", path: "/faq" }]),
        faqJsonLd([...HOME_FAQS, ...FAQ_EXTRA]),
      ]} />
      <div className="container max-w-[720px] py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link><span className="mx-1.5">/</span>FAQ
        </nav>
        <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">Frequently asked questions</h1>

        <section className="mt-8 rounded-[10px] border border-border bg-card p-6" aria-labelledby="eligibility-labels">
          <h2 id="eligibility-labels" className="text-lg text-ink">How eligibility labels work</h2>
          <ul className="mt-4 space-y-3 text-[15px] text-muted-foreground">
            <li className="flex flex-wrap items-center gap-2">
              <EligibilityBadge location="Remote — worldwide" />
              The employer stated the role is open anywhere in the world.
            </li>
            <li className="flex flex-wrap items-center gap-2">
              <EligibilityBadge location="Remote — EMEA" />
              The employer named a region or countries; only candidates there can apply.
            </li>
            <li className="flex flex-wrap items-center gap-2">
              <EligibilityBadge location="Remote" />
              The employer didn't say — confirm on the application page.
            </li>
          </ul>
        </section>

        <ContentSections sections={FAQ_GUIDE} className="mt-8" />

        <Accordion type="single" collapsible defaultValue={HOME_FAQS[0].question} className="mt-6 w-full">
          {dedupeFaqs([...HOME_FAQS, ...FAQ_EXTRA]).map((faq) => (
            <AccordionItem key={faq.question} value={faq.question}>
              <AccordionTrigger className="text-left text-[1.0625rem] font-semibold text-ink">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="text-[15px] leading-relaxed text-muted-foreground">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        <p className="mt-8 text-[15px] text-muted-foreground">
          Is Eplicant legit, and what does it cost? <Link to="/answers" className="font-medium text-primary hover:underline">Direct answers on pricing and eligibility</Link>, or compare boards on the <Link to="/alternatives" className="font-medium text-primary hover:underline">alternatives page</Link>.<br />
          Still stuck? <Link to="/contact" className="font-medium text-primary hover:underline">Contact us</Link> or
          read more <Link to="/about" className="font-medium text-primary hover:underline">about Eplicant</Link>.
        </p>
        <div className="mt-8"><NewsletterSignup id="faq-newsletter" /></div>
      </div>
    </Layout>
  );
};

export default Faq;
