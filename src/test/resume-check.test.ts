import { describe, expect, it, vi } from "vitest";
import { validateInput, extractKeywords, heuristicCheck, aiCheck, normalizeResult, buildPrompt } from "../../functions/_shared/resume-check.js";
import { extractPdfText } from "@/lib/resumeFile";

const JD = `Senior Product Manager. Own the product roadmap, run user research,
define success metrics and analytics, work with engineering on APIs and
stakeholder management. Roadmap planning, analytics dashboards and
experimentation experience required. `.repeat(2);
const RESUME = `Ada Lovelace ada@example.com
Summary: Product manager with analytics experience.
Experience
- Led product roadmap for a SaaS platform used by 40,000 users, grew activation 25%
- Built analytics dashboards with engineering, cut reporting time by 6 hours weekly
- Ran user research interviews and experimentation programme
Skills: roadmap, analytics, APIs, stakeholder management
Education: BSc Computer Science`;

describe("resume check validation", () => {
  it("rejects short resume/JD and strips HTML", () => {
    expect(validateInput({ resume: "short", job_description: JD }).error).toMatch(/Resume/);
    expect(validateInput({ resume: RESUME, job_description: "short" }).error).toMatch(/Job description/);
    const ok = validateInput({ resume: RESUME, job_description: `<p>${JD}</p>`, job_title: "PM" });
    expect(ok.error).toBeUndefined();
    expect(ok.jd).not.toContain("<p>");
  });
});

describe("heuristic fallback", () => {
  it("scores matched vs missing keywords with feedback", () => {
    const r = heuristicCheck(RESUME, JD);
    expect(r.source).toBe("heuristic");
    expect(r.score).toBeGreaterThan(40);
    expect(r.matched_keywords.join(" ")).toMatch(/roadmap|analytics/);
    expect(r.strengths.length).toBeGreaterThan(0);
    expect(r.fixes.length).toBeGreaterThan(0);
  });
  it("extracts repeated JD keywords", () => {
    expect(extractKeywords(JD).join(" ")).toMatch(/roadmap|analytics/);
  });
  it("speaks to you directly, never third person", () => {
    const r = heuristicCheck(RESUME, JD);
    const text = [r.summary, ...r.strengths, ...r.gaps, ...r.fixes].join(" ");
    expect(text).toMatch(/\byou\b|\byour\b/i);
    expect(text).not.toMatch(/candidate|applicant/i);
    const prompt = buildPrompt(RESUME, JD, "PM");
    expect(prompt).toMatch(/second person/i);
    expect(prompt).toMatch(/never say "the candidate"/i);
  });
  it("weak resume scores lower and lists gaps", () => {
    const weak = heuristicCheck("Cook. Made food. Cleaned kitchen. ".repeat(10), JD);
    expect(weak.score).toBeLessThan(heuristicCheck(RESUME, JD).score);
    expect(weak.missing_keywords.length).toBeGreaterThan(0);
    expect(weak.gaps.length).toBeGreaterThan(0);
  });
});

describe("AI check", () => {
  it("calls DeepSeek with env key and normalizes JSON", async () => {
    const fetchFn = vi.fn(async (_url: string, init: any) => {
      expect(init.headers.Authorization).toBe("Bearer test-key");
      const body = JSON.parse(init.body);
      expect(body.model).toBe("deepseek-chat");
      expect(body.messages[0].content).toContain("JOB DESCRIPTION");
      return {
        ok: true,
        json: async () => ({
          choices: [{ message: { content: JSON.stringify({
            score: 82, verdict: "Strong match", summary: "Good fit.",
            matched_keywords: ["roadmap"], missing_keywords: ["experimentation"],
            strengths: ["Metrics"], gaps: [], fixes: ["Add experimentation"],
            bullet_rewrites: [{ before: "Did stuff", after: "Grew activation 25%", why: "Metric" }],
          }) } }],
        }),
      };
    });
    const r = await aiCheck({ DEEPSEEK_API_KEY: "test-key" }, RESUME, JD, "PM", fetchFn);
    expect(r.source).toBe("ai");
    expect(r.score).toBe(82);
    expect(r.bullet_rewrites[0].after).toContain("25%");
  });
  it("throws without key so caller falls back", async () => {
    await expect(aiCheck({}, RESUME, JD, "", vi.fn())).rejects.toThrow(/DEEPSEEK/);
  });
  it("clamps scores and caps lists", () => {
    const r = normalizeResult({ score: 250, fixes: Array(30).fill("x") }, "ai");
    expect(r.score).toBe(100);
    expect(r.fixes.length).toBeLessThanOrEqual(10);
  });
});

describe("PDF text extraction", () => {
  it("extracts Tj text from an uncompressed stream", async () => {
    const content = "BT (Ada Lovelace) Tj T* (Product Manager with analytics experience) Tj ET";
    const pdf = `%PDF-1.4\n1 0 obj<</Length ${content.length}>>stream\n${content}\nendstream endobj %%EOF`;
    const text = await extractPdfText(new TextEncoder().encode(pdf));
    expect(text).toContain("Ada Lovelace");
    expect(text).toContain("Product Manager");
  }, 20000);
});
