import { describe, it, expect } from "vitest";
// @ts-ignore -- plain JS Pages Function, no types
import { onRequest } from "../../functions/api/[[path]].js";
// @ts-ignore -- generated snapshot
import { JOBS_SNAPSHOT } from "../../functions/_shared/jobs-snapshot.js";

const quotaDb = {
  prepare() {
    throw new Error("D1_ERROR: exceeded daily rows read limit");
  },
};
const call = (path: string, init: RequestInit = {}, env: any = { DB: quotaDb }) =>
  onRequest({
    request: new Request(`https://eplicant.com/api/${path}`, init),
    env,
    params: { path: path.split("?")[0].split("/") },
    waitUntil: () => {},
  });

describe("snapshot quota fallback", () => {
  it("snapshot holds 2000 jobs and counts", () => {
    expect(JOBS_SNAPSHOT.jobs).toHaveLength(2000);
    expect(JOBS_SNAPSHOT.companies.length).toBeGreaterThan(100);
    expect(JOBS_SNAPSHOT.counts.jobs).toBeGreaterThan(50);
    for (const j of JOBS_SNAPSHOT.jobs) {
      expect(j.title).toBeTruthy();
      expect(j.company).toBeTruthy();
      expect(j.slug).toBeTruthy();
      expect(j.apply_url).toBeNull(); // apply links members-only, never in public snapshot
    }
  });

  it("serves homepage jobs when D1 throws", async () => {
    const res = await call("jobs?pageSize=25&listingType=jobs");
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Eplicant-Fallback")).toBe("snapshot");
    const body = await res.json();
    expect(body.snapshot).toBe(true);
    expect(body.jobs).toHaveLength(25);
    expect(body.totalCount).toBe(2000);
  });

  it("serves stats and companies when D1 throws", async () => {
    const stats = await (await call("stats")).json();
    expect(stats.jobs).toBe(JOBS_SNAPSHOT.counts.jobs);
    const companies = await (await call("companies")).json();
    expect(companies.companies.length).toBeGreaterThan(100);
  });

  it("serves a snapshot job detail and errors only where snapshot cannot help", async () => {
    const slug = JOBS_SNAPSHOT.jobs[0].slug;
    const res = await call(`jobs/${slug}`);
    expect(res.status).toBe(200);
    expect((await res.json()).slug).toBe(slug);
    const posts = await call("posts");
    expect(posts.status).toBe(200);
    const list = await posts.json();
    expect(list.length).toBeGreaterThanOrEqual(5);
    expect(list[0].content_markdown.length).toBeGreaterThan(2400);
    const one = await call(`posts/${list[0].slug}`);
    expect(one.status).toBe(200);
    expect((await one.json()).slug).toBe(list[0].slug);
    const missing = await call("posts/no-such-post");
    expect(await missing.json()).toBeNull();
    // Slug miss reads 0 rows, so D1 can succeed (null) even over quota:
    // guide fallback slugs must still resolve.
    const missDb = { prepare: () => ({ bind: () => ({ first: async () => null }) }) };
    const guide = await call(`posts/${list[0].slug}`, {}, { DB: missDb });
    expect((await guide.json()).slug).toBe(list[0].slug);
  });

  it("also falls back when DB binding is missing", async () => {
    const res = await call("jobs?pageSize=5", {}, {});
    expect(res.status).toBe(200);
    expect((await res.json()).jobs).toHaveLength(5);
  });
});

describe("snapshot search/category/company", () => {
  it("search, category and company filters work static", async () => {
    const search = await (await call("jobs?search=engineer&pageSize=5")).json();
    expect(search.jobs.length).toBeGreaterThan(0);
    expect(search.totalCount).toBeGreaterThan(50);
    const cat = await (await call("jobs?titleAny=engineer|developer&pageSize=5")).json();
    expect(cat.totalCount).toBeGreaterThan(50);
    const brex = await (await call("jobs?company=Brex&pageSize=5")).json();
    expect(brex.totalCount).toBeGreaterThan(0);
    const counts = await (await call("category-counts", {
      method: "POST", body: JSON.stringify({ categories: [] }),
    })).json();
    expect(counts.counts["software-engineering"].jobs).toBeGreaterThan(50);
  });
});
