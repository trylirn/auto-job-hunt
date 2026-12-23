import { describe, it, expect } from "vitest";
// @ts-ignore plain JS scripts
import { linkedinHrQueries, validateLinkedinHrFinding, mergeLinkedinHr } from "../../scripts/linkedin-hr-search.mjs";
// @ts-ignore plain JS shared module
import { seedTargets } from "../../functions/_shared/enrich-emails.js";

describe("LinkedIn-first HR search", () => {
  it("queries are public site:linkedin.com/in searches", () => {
    const q = linkedinHrQueries("Stripe", "stripe.com");
    expect(q[0]).toContain("site:linkedin.com/in");
    expect(q[0]).toContain('"Stripe"');
    expect(q[0]).toContain("Head of People");
  });
  it("accepts only snippet-evidenced HR + company + profile URL", () => {
    const ok = validateLinkedinHrFinding({ name: "Jane Doe", title: "Head of People",
      linkedin_url: "https://www.linkedin.com/in/janedoe",
      evidence: "Jane Doe - Head of People at Stripe | LinkedIn" }, "Stripe");
    expect(ok.ok).toBe(true);
    expect(ok.contact.source).toBe("LinkedIn public search");
    expect(validateLinkedinHrFinding({ name: "Jane Doe", title: "Engineer",
      linkedin_url: "https://www.linkedin.com/in/janedoe",
      evidence: "Jane Doe - Engineer at Stripe" }, "Stripe").ok).toBe(false);
    expect(validateLinkedinHrFinding({ name: "Jane Doe", title: "Head of People",
      linkedin_url: "https://www.linkedin.com/in/janedoe",
      evidence: "Jane Doe - Head of People at OtherCo" }, "Stripe").ok).toBe(false);
  });
  it("merge keeps existing email, LinkedIn record wins title/URL", () => {
    const co: any = { hiring_managers: [{ name: "Jane Doe", title: "People Lead",
      linkedin_url: null, email: "jane@stripe.com", email_label: "verified" }] };
    mergeLinkedinHr(co, [{ name: "Jane Doe", title: "Head of People",
      linkedin_url: "https://www.linkedin.com/in/janedoe", email: null,
      email_label: null, source: "LinkedIn public search" }]);
    expect(co.hiring_managers[0]).toMatchObject({ title: "Head of People",
      linkedin_url: "https://www.linkedin.com/in/janedoe", email: "jane@stripe.com" });
  });
  it("seedTargets: HR with LinkedIn first, then HR, then founders", () => {
    const companies = { stripe: { company: "Stripe", website_url: "https://stripe.com",
      founders: [{ name: "Patrick Collison", linkedin_url: "https://www.linkedin.com/in/patrick" }],
      hiring_managers: [{ name: "No Link", title: "HR Manager" },
        { name: "Has Link", title: "Head of People", linkedin_url: "https://www.linkedin.com/in/haslink" }] } };
    expect(seedTargets(companies).map((t: any) => t.name))
      .toEqual(["Has Link", "No Link", "Patrick Collison"]);
  });
});
