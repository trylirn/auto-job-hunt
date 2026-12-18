import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS worker modules
import { canonicalUrl, jobFingerprint } from "../../worker/src/board-registry.js";
// @ts-expect-error plain JS worker modules
import { fetchWorkableBoard, fetchRecruiteeBoard, fetchPersonioBoard, fetchTeamtailorBoard } from "../../worker/src/ats-adapters.js";

const deps = (responses: Record<string, { ok: boolean; json?: unknown; text?: string }>) => ({
  timedFetch: async (url: string) => {
    const r = responses[Object.keys(responses).find((k) => url.includes(k)) || ""];
    return {
      ok: r?.ok ?? false,
      status: r?.ok ? 200 : 404,
      json: async () => r?.json,
      text: async () => r?.text ?? "",
    };
  },
  htmlToText: (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
  strOrNull: (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null),
  isoOrNull: (v: unknown) => (v ? new Date(String(v)).toISOString() : null),
  logo: (slug: string) => `logo:${slug}`,
});

describe("canonicalUrl dedupe", () => {
  it("strips tracking and unifies greenhouse hosts", () => {
    expect(canonicalUrl("https://boards.greenhouse.io/acme/jobs/1?utm_source=x&gh_src=y"))
      .toBe(canonicalUrl("https://job-boards.greenhouse.io/acme/jobs/1"));
  });
  it("strips lever apply suffix", () => {
    expect(canonicalUrl("https://jobs.lever.co/acme/abc/apply"))
      .toBe("https://jobs.lever.co/acme/abc");
  });
  it("fingerprint ignores remote suffix", () => {
    expect(jobFingerprint({ company: "Acme", title: "Engineer (Remote)", location: "Remote" }))
      .toBe(jobFingerprint({ company: "acme", title: "Engineer", location: "remote" }));
  });
});

describe("new ATS adapters", () => {
  it("workable telecommuting flag", async () => {
    const jobs = await fetchWorkableBoard({ source: "workable", slug: "acme", name: "Acme" }, deps({
      "widget/accounts/acme": { ok: true, json: { name: "Acme Inc", jobs: [{ shortcode: "ABC", title: "Dev", telecommuting: true, description: "<p>Build things remotely with us every day</p>", url: "https://apply.workable.com/acme/j/ABC/", published_on: "2026-12-01" }] } },
    }));
    expect(jobs[0]).toMatchObject({ source: "workable", is_remote: true, external_id: "acme-ABC", company: "Acme Inc" });
  });
  it("recruitee remote flag", async () => {
    const jobs = await fetchRecruiteeBoard({ source: "recruitee", slug: "acme", name: "Acme" }, deps({
      "acme.recruitee.com": { ok: true, json: { offers: [{ id: 7, title: "Designer", remote: true, description: "<p>Design</p>", careers_url: "https://acme.recruitee.com/o/designer", published_at: "2026-12-01" }] } },
    }));
    expect(jobs[0]).toMatchObject({ source: "recruitee", is_remote: true, external_id: "acme-7" });
  });
  it("personio xml", async () => {
    const xml = `<workzag-jobs><position><id>42</id><name>Support Lead</name><office>Remote</office><department>Support</department><employmentType>full-time</employmentType><createdAt>2026-12-01</createdAt><jobDescriptions><jobDescription><name>Role</name><value><![CDATA[<p>Help customers</p>]]></value></jobDescription></jobDescriptions></position></workzag-jobs>`;
    const jobs = await fetchPersonioBoard({ source: "personio", slug: "acme", name: "Acme", host: "acme.jobs.personio.com" }, deps({
      "personio.com/xml": { ok: true, text: xml },
    }));
    expect(jobs[0]).toMatchObject({ source: "personio", is_remote: true, external_id: "acme-42" });
    expect(jobs[0].url).toContain("acme.jobs.personio.com/job/42");
  });
  it("teamtailor rss", async () => {
    const rss = `<rss><channel><title>Acme</title><item><title>Remote Engineer</title><link>https://acme.teamtailor.com/jobs/99-remote-engineer</link><guid>https://acme.teamtailor.com/jobs/99-remote-engineer</guid><pubDate>Mon, 01 Dec 2026 00:00:00 GMT</pubDate><description>&lt;p&gt;Remote role&lt;/p&gt;</description></item></channel></rss>`;
    const jobs = await fetchTeamtailorBoard({ source: "teamtailor", slug: "acme", name: "Acme" }, deps({
      "teamtailor.com/jobs.rss": { ok: true, text: rss },
    }));
    expect(jobs[0]).toMatchObject({ source: "teamtailor", is_remote: true });
  });
});
