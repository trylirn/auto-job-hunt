import { describe, expect, it } from "vitest";
import { LEVEL_HUBS, SKILL_HUBS, getLevelHub, getSkillHub } from "@/data/levelSkillHubs";
import {
  LEVEL_SKILL_MIN_JOBS, levelPath, skillPath, levelSkillHeading, levelSkillTitle,
} from "@/lib/seo";
// @ts-expect-error plain JS edge module
import { levelSkillCountsFromRows, indexableLevelSkills } from "../../functions/_middleware.js";

describe("level/skill hub data", () => {
  it("has junior, entry-level and senior levels plus core skills", () => {
    expect(LEVEL_HUBS.map((h) => h.slug)).toEqual(["junior", "entry-level", "senior"]);
    for (const slug of ["python", "react", "seo", "typescript", "devops", "backend"]) {
      expect(getSkillHub(slug), slug).toBeTruthy();
    }
    expect(getLevelHub("junior")?.name).toBe("Junior");
  });

  it("slugs are unique and URL-safe, guidance is present and unique", () => {
    const all = [...LEVEL_HUBS, ...SKILL_HUBS];
    expect(new Set(all.map((h) => h.slug)).size).toBe(all.length);
    for (const h of all) {
      expect(h.slug).toMatch(/^[a-z0-9-]+$/);
      expect(h.titleTerms.length).toBeGreaterThan(0);
      expect(h.intro.length).toBeGreaterThan(200);
      expect(h.lookFor.length).toBeGreaterThanOrEqual(3);
      expect(h.tips.length).toBeGreaterThanOrEqual(2);
      expect(h.faqs.length).toBeGreaterThanOrEqual(2);
      expect(h.metaDescription.length).toBeGreaterThan(50);
    }
    // No doorway boilerplate: every intro is distinct.
    expect(new Set(all.map((h) => h.intro)).size).toBe(all.length);
  });

  it("entry-level terms stay strict (no associate/intern inflation)", () => {
    const terms = getLevelHub("entry-level")!.titleTerms.join(" ");
    expect(terms).not.toContain("associate");
    expect(terms).not.toContain("intern");
  });
});

describe("level/skill title matching", () => {
  const counts = levelSkillCountsFromRows([
    { title: "Senior Python Engineer" },
    { title: "Junior React Developer" },
    { title: "Entry Level Support Agent" },
    { title: "Trust & Safety Manager" },
    { title: "JavaScript Developer" },
    { title: "Java Developer" },
    { title: "Rust Engineer" },
    { title: "SEO Specialist" },
    { title: "Sr. Backend Engineer" },
  ]);

  it("counts seniority and skill from the title", () => {
    expect(counts.get("level:senior")).toBe(2);
    expect(counts.get("level:junior")).toBe(1);
    expect(counts.get("level:entry-level")).toBe(1);
    expect(counts.get("skill:python")).toBe(1);
    expect(counts.get("skill:react")).toBe(1);
    expect(counts.get("skill:seo")).toBe(1);
    expect(counts.get("skill:backend")).toBe(1);
  });

  it("does not match rust inside trust or java inside javascript", () => {
    expect(counts.get("skill:rust")).toBe(1); // only the Rust Engineer
    expect(counts.get("skill:java")).toBe(1); // only the Java Developer
    expect(counts.get("skill:javascript")).toBe(1);
  });
});

describe("level/skill index gate", () => {
  it("only hubs at LEVEL_SKILL_MIN_JOBS+ are indexable/sitemapped", () => {
    const rows = [
      ...Array.from({ length: LEVEL_SKILL_MIN_JOBS }, () => ({ title: "Python Engineer" })),
      ...Array.from({ length: LEVEL_SKILL_MIN_JOBS - 1 }, () => ({ title: "Ruby Developer" })),
      ...Array.from({ length: LEVEL_SKILL_MIN_JOBS + 5 }, () => ({ title: "Senior Designer" })),
    ];
    const items = indexableLevelSkills(levelSkillCountsFromRows(rows), { limit: 50 });
    const paths = items.map((i: { path: string }) => i.path);
    expect(paths).toContain("/remote-jobs/skill/python");
    expect(paths).toContain("/remote-jobs/level/senior");
    expect(paths).not.toContain("/remote-jobs/skill/ruby");
    // Biggest first.
    expect(items[0].path).toBe("/remote-jobs/level/senior");
  });

  it("filters by kind and excludes the current hub", () => {
    const rows = Array.from({ length: 20 }, () => ({ title: "Senior Python Engineer" }));
    const counts = levelSkillCountsFromRows(rows);
    expect(indexableLevelSkills(counts, { kind: "skill" }).map((i: { path: string }) => i.path))
      .toEqual(["/remote-jobs/skill/python"]);
    expect(indexableLevelSkills(counts, { kind: "skill", excludeSlug: "python" })).toEqual([]);
  });
});

describe("level/skill titles", () => {
  it("are count-first with month", () => {
    const date = new Date("2026-12-22T00:00:00Z");
    expect(levelSkillTitle(44, { name: "Junior" }, date)).toBe("44 Remote Junior Jobs — Dec 2026");
    expect(levelSkillTitle(1660, { name: "Senior" }, date)).toBe("1,660 Remote Senior Jobs — Dec 2026");
    expect(levelSkillHeading(28, { name: "Python" })).toBe("28 remote Python jobs hiring now");
    expect(levelPath("junior")).toBe("/remote-jobs/level/junior");
    expect(skillPath("python")).toBe("/remote-jobs/skill/python");
  });
});
