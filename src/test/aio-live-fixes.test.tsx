import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { dedupeFaqs, displaySalary, faqJsonLd, jobEligibilityLabel, jobPostingJsonLd } from "@/lib/seo";
import { displaySalary as ssrDisplaySalary, jobEligibilityLabel as ssrEligibility } from "../../functions/_shared/seo.js";
import { isJunkCompanyName, companyEvidenceFromRows } from "../../functions/_shared/company-evidence.js";
import { jobKeyTakeawaysHtml, latestRowDay } from "../../functions/_middleware.js";
import { jobCategoryLabel } from "@/lib/jobCategory";
import { ListingCard } from "@/components/ListingCard";
import type { Job } from "@/types/job";

const planLeft = {
  id: "c6910fa8",
  title: "Senior Project Manager",
  company: "Plan Left Llc",
  location: "Remote",
  category: "jobs",
  salary: null,
  description:
    "Location: Remote in Pakistan (you must live in Pakistan). Fixed monthly rate of $1,920 to $2,400 USD for 160 hours per month.",
} as Job;

describe("live AIO extraction", () => {
  it("extracts Plan Left Pakistan eligibility, monthly salary and category", () => {
    expect(jobEligibilityLabel(planLeft)).toBe("Pakistan");
    expect(ssrEligibility(planLeft)).toBe("Pakistan");
    expect(displaySalary(planLeft)).toBe("$1,920–$2,400 per month");
    expect(ssrDisplaySalary(planLeft)).toBe("$1,920–$2,400 per month");
    expect(jobCategoryLabel(planLeft)).toBe("Operations");
    const html = jobKeyTakeawaysHtml(planLeft);
    expect(html).toContain("Remote · Pakistan");
    expect(html).toContain("$1,920–$2,400 per month");
    expect(html).toContain("Operations");
    const schema = jobPostingJsonLd({ ...planLeft, is_remote: true });
    expect(schema.applicantLocationRequirements).toEqual({ "@type": "Country", name: "Pakistan" });
    expect(schema.baseSalary).toMatchObject({ currency: "USD", value: { minValue: 1920, maxValue: 2400, unitText: "MONTH" } });
  });

  it("company evidence counts extracted salary and named-place eligibility", () => {
    const evidence = companyEvidenceFromRows([{ ...planLeft, posted_at: "2026-12-25", created_at: "2026-12-25", updated_at: "2026-12-25" }]);
    expect(evidence.salary_stated).toBe(1);
    expect(evidence.eligibility).toEqual({ worldwide: 0, named_place: 1, not_stated: 0 });
  });

  it("filters junk company entities", () => {
    expect(isJunkCompanyName("Deaa6ad2 D184 436b B69e 17f761da1d94")).toBe(true);
    expect(isJunkCompanyName("Third-Party Job Posts")).toBe(true);
    expect(isJunkCompanyName("Plan Left Llc")).toBe(false);
  });

  it("dedupes FAQs in data and schema", () => {
    const faqs = [
      { question: "Is Eplicant legit?", answer: "Yes." },
      { question: "Is Eplicant legit", answer: "Duplicate." },
      { question: "Where do jobs come from?", answer: "Employers." },
    ];
    expect(dedupeFaqs(faqs)).toHaveLength(2);
    expect(faqJsonLd(faqs).mainEntity).toHaveLength(2);
  });

  it("sitemap hub lastmod uses posted/created, not the recheck date", () => {
    // updated_at bumps on every worker recheck; using it stamped every
    // hub with today. Newest posted/created is the honest lastmod.
    expect(latestRowDay([
      { posted_at: "2026-12-20", created_at: "2026-12-20", updated_at: "2026-12-25" },
      { posted_at: "2026-12-24", created_at: "2026-12-23", updated_at: "2026-12-25" },
    ])).toBe("2026-12-24");
  });

  it("job card does not truncate title/company and shows evidence", () => {
    const longTitle = "Senior Project Manager for Digital Agency Client Delivery and Resource Planning";
    render(
      <MemoryRouter>
        <ListingCard job={{ ...planLeft, title: longTitle, posted_at: "2026-12-25", is_remote: true } as Job} />
      </MemoryRouter>,
    );
    expect(screen.getByText(longTitle)).toBeTruthy();
    expect(screen.getByText(/Plan Left Llc/)).toBeTruthy();
    expect(screen.getAllByText(/Remote · Pakistan/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\$1,920–\$2,400 per month/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Operations").length).toBeGreaterThan(0);
  });
});
