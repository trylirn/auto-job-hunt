import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS function module
import { normalizeSubmissionContacts, storeSubmissionContacts } from "../../functions/_shared/submission-contacts.js";
import { MEMBER_BENEFITS, MEMBER_BENEFITS_LINE } from "@/lib/memberBenefits";

describe("optional founder/HR contacts on Post a Job", () => {
  it("blank contacts are optional and store nothing", async () => {
    expect(normalizeSubmissionContacts(undefined)).toEqual({ contacts: [] });
    expect(normalizeSubmissionContacts({ founder: {}, hr: { name: " " } })).toEqual({ contacts: [] });
    await expect(storeSubmissionContacts({ DB: null }, "job", "Acme", [])).resolves.toBe(0);
  });

  it("normalizes founder and HR name/title/email/LinkedIn", () => {
    const out = normalizeSubmissionContacts({
      founder: { name: " Ada ", title: "CEO", email: "ADA@ACME.COM", linkedin_url: "https://www.linkedin.com/in/ada" },
      hr: { name: "Hana", title: "Head of Talent", email: "", linkedin_url: "" },
    });
    expect(out.contacts).toEqual([
      { role: "founder", name: "Ada", title: "CEO", email: "ada@acme.com", linkedin_url: "https://www.linkedin.com/in/ada" },
      { role: "hr", name: "Hana", title: "Head of Talent", email: null, linkedin_url: null },
    ]);
  });

  it("rejects invalid optional email/LinkedIn instead of storing junk", () => {
    expect(normalizeSubmissionContacts({ hr: { email: "nope" } }).error).toMatch(/valid hr/);
    expect(normalizeSubmissionContacts({ founder: { linkedin_url: "https://evil.example/in/ada" } }).error).toMatch(/linkedin\.com/);
  });

  it("stores contacts pending review", async () => {
    const calls: unknown[][] = [];
    const env = { DB: { prepare: () => ({ bind: (...a: unknown[]) => ({ run: async () => { calls.push(a); } }), run: async () => {} }) } };
    const { contacts } = normalizeSubmissionContacts({ founder: { name: "Ada", email: "ada@acme.com" } });
    await expect(storeSubmissionContacts(env, "job1", "Acme", contacts)).resolves.toBe(1);
    expect(calls[0]).toContain("job1");
    expect(calls[0]).toContain("ada@acme.com");
  });
});

describe("contact rollout honesty", () => {
  it("advertises coming soon / batches, not contacts for every company", () => {
    const benefit = MEMBER_BENEFITS.find((b) => b.key === "founder-contacts")!;
    expect(benefit.title).toMatch(/rolling out in batches/);
    expect(benefit.detail).toMatch(/coming soon for more/);
    expect(benefit.detail).toMatch(/contacts are free where available/);
    expect(benefit.detail).not.toMatch(/buy membership/);
    expect(MEMBER_BENEFITS_LINE).toMatch(/free for everyone/);
    expect(MEMBER_BENEFITS_LINE).toMatch(/2 free, then a one-time \$6 pass for unlimited checks for 30 days/);
  });
});
