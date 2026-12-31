import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { FoundersContacts } from "@/components/FoundersContacts";
import type { CompanySummary } from "@/hooks/useJobs";

const base: CompanySummary = {
  company: "Acme", company_logo: null, jobs: 3, worldwide: 1,
  latest_posted_at: null, categories: null, slug: "acme",
  website_url: "https://acme.com", linkedin_url: "https://linkedin.com/company/acme",
  careers_url: "https://acme.com/careers", office_address: null,
  city: "Austin", country: "United States", founders: [], member: false,
};
const show = (company: CompanySummary) =>
  render(<MemoryRouter><FoundersContacts company={company} name="Acme" /></MemoryRouter>);

describe("HR contacts panel (HR first, founder fallback)", () => {
  it("signed-out visitor sees business contacts and real founder contacts free, no lock CTA", () => {
    show({ ...base, member: false, founders: [{ name: "Ada Founder", title: "CEO",
      email: "ada@acme.com", email_label: "verified",
      linkedin_url: "https://linkedin.com/in/ada", contact_locked: false }] });
    expect(screen.getByRole("heading", { name: /HR contacts/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Company website/ })).toHaveAttribute("href", "https://acme.com");
    expect(screen.getByRole("link", { name: /Company LinkedIn/ })).toHaveAttribute("href", "https://linkedin.com/company/acme");
    expect(screen.getByRole("link", { name: /Careers page/ })).toBeInTheDocument();
    expect(screen.getByText("Ada Founder")).toBeInTheDocument();
    expect(screen.getByText("Free for everyone")).toBeInTheDocument();
    expect(screen.getByText(/free for everyone where available — no membership needed/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ada@acme\.com/ })).toHaveAttribute("href", "mailto:ada@acme.com");
    expect(screen.getByRole("link", { name: /LinkedIn profile/ })).toHaveAttribute("href", "https://linkedin.com/in/ada");
    expect(screen.queryByText("Members only")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Unlock the HR contacts/ })).not.toBeInTheDocument();
  });

  it("signed-in member/owner sees the same free founder LinkedIn and email with label", () => {
    show({ ...base, member: true, founders: [{ name: "Ada Founder", title: "CEO",
      email: "ada@acme.com", email_label: "verified",
      linkedin_url: "https://linkedin.com/in/ada" }] });
    expect(screen.getByText("Free for everyone")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /LinkedIn profile/ })).toHaveAttribute("href", "https://linkedin.com/in/ada");
    expect(screen.getByRole("link", { name: /ada@acme\.com/ })).toHaveAttribute("href", "mailto:ada@acme.com");
    expect(screen.getAllByText("Verified").length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByRole("link", { name: /Unlock the HR contacts where available/ })).not.toBeInTheDocument();
  });

  it("paid featured job context: contacts free signed-out, no lock CTA", () => {
    show({ ...base, member: false, free_for_all: true,
      founders: [{ name: "Ada Founder", title: "CEO", email: "ada@acme.com",
        linkedin_url: "https://linkedin.com/in/ada" }],
      hiring_managers: [{ name: "Hana Hiring", title: "Head of Talent", email: "hana@acme.com",
        linkedin_url: "https://linkedin.com/in/hana" }] });
    expect(screen.getByText("Free for everyone")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /hana@acme\.com/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /ada@acme\.com/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Members only")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Unlock the HR contacts/ })).not.toBeInTheDocument();
  });

  it("HR shown instead of founders when both exist, free signed-out", () => {
    const { unmount } = show({ ...base, member: false,
      founders: [{ name: "Ada Founder", title: "CEO", email: "ada@acme.com", linkedin_url: "https://linkedin.com/in/ada", contact_locked: false }],
      hiring_managers: [{ name: "Hana Hiring", title: "Head of Talent", email: "hana@acme.com", email_label: "published", linkedin_url: "https://linkedin.com/in/hana", contact_locked: false }] });
    expect(screen.getByRole("heading", { name: "HR / people team" })).toBeInTheDocument();
    expect(screen.queryByText("Ada Founder")).not.toBeInTheDocument();
    expect(screen.getByText("Hana Hiring")).toBeInTheDocument();
    expect(screen.getByText("Head of Talent")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /hana@acme\.com/ })).toHaveAttribute("href", "mailto:hana@acme.com");
    expect(screen.queryByText("Members only")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Unlock the HR contacts/ })).not.toBeInTheDocument();
    unmount();
    show({ ...base, member: true, hiring_managers: [{ name: "Hana Hiring", title: "Head of Talent",
      email: "hana@acme.com", email_label: "published", linkedin_url: "https://linkedin.com/in/hana" }] });
    expect(screen.getByRole("link", { name: /hana@acme\.com/ })).toHaveAttribute("href", "mailto:hana@acme.com");
    expect(screen.getAllByText("Published").length).toBeGreaterThanOrEqual(2);
  });

  it("likely email is clearly labelled not confirmed, with removal route", () => {
    show({ ...base, member: true, hiring_managers: [{ name: "Hana Hiring", title: "Head of Talent",
      email: "hana@acme.com", email_label: "likely", linkedin_url: null }] });
    expect(screen.getAllByText(/Likely — not confirmed/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/may bounce or reach the wrong person/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /trylirn@gmail\.com/ })).toBeInTheDocument();
  });

  it("member with missing founder data is told honestly, panel still prominent", () => {
    show({ ...base, member: true, founders: [{ name: "Ada Founder", title: "CEO", email: null, linkedin_url: null }] });
    expect(screen.getByText("LinkedIn not listed yet")).toBeInTheDocument();
    expect(screen.getByText("Email not listed yet")).toBeInTheDocument();
  });

  it("company with no enrichment still shows the panel (free, not-added note, no lock CTA)", () => {
    const { unmount } = show({ ...base, member: false, website_url: null, linkedin_url: null, careers_url: null, city: null, country: null });
    expect(screen.getByRole("heading", { name: /HR contacts/ })).toBeInTheDocument();
    expect(screen.getByText("Free for everyone")).toBeInTheDocument();
    expect(screen.getAllByText(/are coming soon — contacts are rolling out in batches/)).toHaveLength(1);
    expect(screen.queryByText("Members only")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Unlock the HR contacts/ })).not.toBeInTheDocument();
    unmount();
    show({ ...base, member: true, founders: [] });
    expect(screen.getAllByText(/are coming soon — contacts are rolling out in batches/)).toHaveLength(1);
  });
});
