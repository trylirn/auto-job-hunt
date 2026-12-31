import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS shared module
import { cleanJobSlug, resolveJobSlugs, uniqueJobSlug } from "../../functions/_shared/job-slug.js";

function mockDb(existing: string[]) {
  return {
    prepare(sql: string) {
      return {
        bind(...args: string[]) {
          return {
            async all() {
              if (sql.includes("LIKE")) {
                const prefix = args[0].replace(/%$/, "");
                return { results: existing.filter((s) => s.startsWith(prefix)).map((slug) => ({ slug })) };
              }
              return { results: existing.filter((s) => args.includes(s)).map((slug) => ({ slug })) };
            },
          };
        },
      };
    },
  };
}

describe("cleanJobSlug", () => {
  it("title + company, no random suffix", () => {
    expect(cleanJobSlug("Technical Support Specialist", "Acme Inc."))
      .toBe("technical-support-specialist-acme-inc");
  });
  it("same title, different company differs", () => {
    expect(cleanJobSlug("Designer", "Acme")).not.toBe(cleanJobSlug("Designer", "Globex"));
  });
  it("symbols, accents and punctuation stripped", () => {
    expect(cleanJobSlug("Café Manager (Remote) — EU!", "Société Générale"))
      .toBe("cafe-manager-remote-eu-societe-generale");
  });
  it("long titles capped ~90 chars, no trailing hyphen", () => {
    const slug = cleanJobSlug("Senior ".repeat(30) + "Engineer", "A Very Long Company Name Holdings International");
    expect(slug.length).toBeLessThanOrEqual(90);
    expect(slug.endsWith("-")).toBe(false);
  });
  it("empty company falls back to title only", () => {
    expect(cleanJobSlug("Nurse", "")).toBe("nurse");
    expect(cleanJobSlug("", "")).toBe("job");
  });
});

describe("resolveJobSlugs collisions", () => {
  it("duplicate title+company in D1 gets -2, then -3", async () => {
    const db = mockDb(["designer-acme", "designer-acme-2"]);
    await expect(uniqueJobSlug(db, "Designer", "Acme")).resolves.toBe("designer-acme-3");
  });
  it("duplicates inside one batch are numbered", async () => {
    const db = mockDb([]);
    await expect(resolveJobSlugs(db, [
      { title: "Designer", company: "Acme" },
      { title: "Designer", company: "Acme" },
      { title: "Designer", company: "Globex" },
    ])).resolves.toEqual(["designer-acme", "designer-acme-2", "designer-globex"]);
  });
  it("existing suffixed legacy slugs do not block clean slug", async () => {
    const db = mockDb(["technical-support-specialist-8140352a"]);
    await expect(uniqueJobSlug(db, "Technical Support Specialist", "Acme"))
      .resolves.toBe("technical-support-specialist-acme");
  });
});
