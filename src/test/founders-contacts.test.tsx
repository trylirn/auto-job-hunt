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

describe("Founders & contacts panel", () => {
  it("non-member sees business contacts, founder names and a locked preview, never the real contacts", () => {
    show({ ...base, founders: [{ name: "Ada Founder", title: "CEO", email: null, linkedin_url: null, contact_locked: true }] });
    expect(screen.getByRole("heading", { name: /Founders & contacts/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Company website/ })).toHaveAttribute("href", "https://acme.com");
    expect(screen.getByRole("link", { name: /Company LinkedIn/ })).toHaveAttribute("href", "https://linkedin.com/company/acme");
    expect(screen.getByRole("link", { name: /Careers page/ })).toBeInTheDocument();
    expect(screen.getByText("Ada Founder")).toBeInTheDocument();
    expect(screen.getByText("Members only")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Unlock the founder contacts/ })).toHaveAttribute("href", "/pricing");
    expect(screen.queryByRole("link", { name: /LinkedIn profile/ })).not.toBeInTheDocument();
  });

  it("member/owner sees unlocked founder LinkedIn and email with label", () => {
    show({ ...base, member: true, founders: [{ name: "Ada Founder", title: "CEO",
      email: "ada@acme.com", email_label: "verified",
      linkedin_url: "https://linkedin.com/in/ada" }] });
    expect(screen.getByText("Unlocked")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /LinkedIn profile/ })).toHaveAttribute("href", "https://linkedin.com/in/ada");
    expect(screen.getByRole("link", { name: /ada@acme\.com/ })).toHaveAttribute("href", "mailto:ada@acme.com");
    expect(screen.getByText("verified")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Unlock the founder contacts/ })).not.toBeInTheDocument();
  });

  it("member with missing founder data is told honestly, panel still prominent", () => {
    show({ ...base, member: true, founders: [{ name: "Ada Founder", title: "CEO", email: null, linkedin_url: null }] });
    expect(screen.getByText("LinkedIn not listed yet")).toBeInTheDocument();
    expect(screen.getByText("Email not listed yet")).toBeInTheDocument();
  });

  it("company with no enrichment still shows the panel (locked preview / not-added note)", () => {
    const { unmount } = show({ ...base, website_url: null, linkedin_url: null, careers_url: null, city: null, country: null });
    expect(screen.getByRole("heading", { name: /Founders & contacts/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Unlock the founder contacts/ })).toBeInTheDocument();
    unmount();
    show({ ...base, member: true, founders: [] });
    expect(screen.getByText(/have not been added yet/)).toBeInTheDocument();
  });
});
