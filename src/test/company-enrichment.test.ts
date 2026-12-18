import { describe, it, expect } from "vitest";
import enrichment from "../../functions/_shared/company-enrichment.json";
describe("company enrichment seed", () => {
  it("labels emails honestly and work-domain only", () => {
    for (const c of Object.values(enrichment.companies) as any[])
      for (const f of [...(c.founders || []), ...(c.hiring_managers || [])]) {
        if (f.email) expect(["verified","published","likely"]).toContain(f.email_label);
        if (f.email) expect(f.email).not.toMatch(/@(gmail|yahoo|hotmail|outlook)\./);
      }
  });
  it("search fields present", () => {
    for (const c of Object.values(enrichment.companies) as any[])
      expect(c).toHaveProperty("city");
  });
});
