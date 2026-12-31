import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module
import { extractHiringManagers, isHiringTitle } from "../../scripts/hiring-managers.mjs";
import { sourceLabel } from "@/components/JobRow";
import { gateContacts } from "../../functions/_shared/membership.js";

describe("hiring manager extraction", () => {
  it("extracts name+title pairs and JSON-LD, ignores non-hiring titles", () => {
    const html = `<div><h3>Jane Smith</h3><p>Head of Talent Acquisition</p>
      <a href="https://www.linkedin.com/in/janesmith">Jane Smith</a></div>
      <div>Bob Jones — Chief Executive Officer</div>
      <script type="application/ld+json">{"name":"Priya Patel","jobTitle":"VP of People"}</script>`;
    const out = extractHiringManagers(html, "https://acme.com/team");
    expect(out.map((x: any) => x.name).sort()).toEqual(["Jane Smith", "Priya Patel"]);
    expect(out.find((x: any) => x.name === "Jane Smith").linkedin_url).toContain("linkedin.com/in/janesmith");
    expect(isHiringTitle("Hiring Manager")).toBe(true);
    expect(isHiringTitle("Engineering Manager")).toBe(false);
  });
  it("ignores customer testimonials, open-role cards and duplicate name forms", () => {
    const html = `<div><p>Alan Cairns</p><p>Chief People Officer</p><p>@ GoCardless</p></div>
      <div><p>Open Roles</p><p>VP of People</p></div>
      <div><p>Marisa Alves Pereira</p><p>VP of People &amp; Org</p></div>
      <div><p>Marisa Pereira</p><p>VP of People &amp; Organization</p></div>`;
    const out = extractHiringManagers(html, "https://acme.com/");
    expect(out).toHaveLength(1);
    expect(out[0].name).toContain("Marisa");
  });
  it("hiring-manager email/LinkedIn free signed-out (paywall removed 2026-12-31)", () => {
    const h = [{ name: "Hana", title: "Head of Talent", email: "hana@acme.com", email_label: "published", linkedin_url: "https://linkedin.com/in/hana" }];
    expect(gateContacts(h, false)[0]).toMatchObject({ email: "hana@acme.com", email_label: "published", linkedin_url: "https://linkedin.com/in/hana", contact_locked: false, name: "Hana" });
    expect(gateContacts(h, true)[0].email).toBe("hana@acme.com");
  });
});

describe("job source labels", () => {
  it("never shows ATS source in UI, keeps Posted on Eplicant", () => {
    for (const s of ["greenhouse", "lever", "ashby", "breezy"]) expect(sourceLabel(s)).toBeNull();
    expect(sourceLabel("user_submission")).toBe("Posted on Eplicant");
  });
});
