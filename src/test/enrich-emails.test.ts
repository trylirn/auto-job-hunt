import { describe, it, expect, vi } from "vitest";
// @ts-ignore plain JS shared module
import { cleanTargets, seedTargets, parseFindpeople, findpeopleEmails } from "../../functions/_shared/enrich-emails.js";

describe("enrich-emails", () => {
  it("cleans, dedupes and caps targets", () => {
    const t = cleanTargets({ targets: [
      { company: "Stripe", name: "Patrick Collison", domain: "https://www.stripe.com/about" },
      { company: "Stripe", name: "Patrick Collison", domain: "stripe.com" },
      { company: "Bad", name: "X Y", domain: "not a domain" },
    ]});
    expect(t).toHaveLength(1);
    expect(t[0].domain).toBe("stripe.com");
  });
  it("only verified flag labels verified; work domain only", () => {
    expect(parseFindpeople({ data: { email: "a@stripe.com", verified: true } }, "stripe.com")?.email_label).toBe("verified");
    expect(parseFindpeople({ email: "a@stripe.com" }, "stripe.com")?.email_label).toBe("likely");
    expect(parseFindpeople({ email: "a@gmail.com", verified: true }, "stripe.com")).toBeNull();
  });
  it("inspects pinned sft free endpoint and runs lookups at maxCost 0", async () => {
    const fetchFn = vi.fn(async (url: string, init?: any) => ({
      ok: true,
      json: async () => String(url).endsWith("/v1/inspect")
        ? { provider: "sft", endpoint: "/free/people/enrich", price: 0 }
        : { data: { email: "patrick@stripe.com", verified: true } },
    }));
    const out = await findpeopleEmails({ MONID_API_KEY: "k" },
      [{ company: "Stripe", name: "Patrick Collison", domain: "stripe.com" }], fetchFn);
    expect(out.calls).toBe(1);
    expect(out.results[0].found.email_label).toBe("verified");
    const runBody = JSON.parse(fetchFn.mock.calls[1][1].body);
    expect(runBody).toMatchObject({ provider: "sft", endpoint: "/free/people/enrich", maxCost: 0 });
  });
});

describe("seedTargets", () => {
  it("picks contacts without email, skips attempted", () => {
    const companies = { stripe: { company: "Stripe", website_url: "https://stripe.com",
      founders: [{ name: "Patrick Collison" }, { name: "Has Email", email: "h@stripe.com" }],
      hiring_managers: [{ name: "Patricia HR", title: "Head of People" }] } };
    const t = seedTargets(companies, new Set(["stripe|patricia hr"]));
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ name: "Patrick Collison", domain: "stripe.com", role: "founder" });
  });
});
