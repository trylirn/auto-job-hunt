import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS worker module
import {
  buildBufferMessage,
  BUFFER_SELECTION_SQL,
  BUFFER_CANDIDATE_SEED_SQL,
  isD1Overload,
  withD1Retry,
  postNextJobToBuffer,
  // @ts-expect-error plain JS worker module
} from "../../worker/src/buffer.js";

const job = {
  id: "job-123",
  slug: "senior-engineer-acme",
  title: "Senior Engineer",
  company: "Acme",
  location: "Remote (worldwide)",
  category: "Engineering",
  salary: "",
};

describe("Buffer LinkedIn message click tracking", () => {
  it("tags the job link with UTM params including the job slug", () => {
    const msg = buildBufferMessage(job);
    expect(msg).toContain(
      "https://eplicant.com/job/senior-engineer-acme" +
        "?utm_source=linkedin&utm_medium=social&utm_campaign=buffer_jobs" +
        "&utm_content=senior-engineer-acme"
    );
  });

  it("tags the newsletter link with the buffer_newsletter campaign", () => {
    const msg = buildBufferMessage(job);
    expect(msg).toContain(
      "https://eplicant.com/newsletter" +
        "?utm_source=linkedin&utm_medium=social&utm_campaign=buffer_newsletter" +
        "&utm_content=senior-engineer-acme"
    );
  });

  it("falls back to job id for utm_content when slug is missing", () => {
    const msg = buildBufferMessage({ ...job, slug: null });
    expect(msg).toContain("utm_campaign=buffer_jobs&utm_content=job-123");
  });

  it("includes the exact key phrase as CamelCase hashtags (Isaac 2026-12-29)", () => {
    const msg = buildBufferMessage({ ...job, title: "Senior Product Designer" });
    expect(msg).toContain("#SeniorProductDesigner");
    expect(msg).toContain("#RemoteSeniorProductDesignerJob");
    expect(msg).toContain("#RemoteJobs");
  });

  it("never includes the members-unlock line", () => {
    const msg = buildBufferMessage(job).toLowerCase();
    expect(msg).not.toContain("members unlock");
    expect(msg).not.toContain("membership");
    expect(msg).not.toContain("/pricing");
  });
});

describe("Buffer job selection freshness (Isaac 2026-12-29: new jobs only)", () => {
  it("hard-caps job age at 7 days on both ingest and posting date", () => {
    expect(BUFFER_SELECTION_SQL).toContain(
      "datetime(j.created_at) >= datetime('now', '-7 days')"
    );
    expect(BUFFER_SELECTION_SQL).toContain(
      "datetime(j.posted_at) >= datetime('now', '-7 days')"
    );
    expect(BUFFER_SELECTION_SQL).not.toContain("-15 days");
  });

  it("ranks by effective date so null posted_at jobs are not buried", () => {
    expect(BUFFER_SELECTION_SQL).toContain(
      "COALESCE(j.posted_at, j.created_at)"
    );
    expect(BUFFER_SELECTION_SQL).toContain("-48 hours");
  });

  it("does not let one failing job block the queue forever", () => {
    expect(BUFFER_SELECTION_SQL).toContain("p.attempts < 3");
  });

  it("excludes company+title duplicates sent in the last 7 days", () => {
    expect(BUFFER_SELECTION_SQL).toContain("NOT EXISTS");
    expect(BUFFER_SELECTION_SQL).toContain("lower(j2.title) = lower(j.title)");
  });
});


describe("Buffer D1 overload resilience (2026-12-30)", () => {
  it("seeds a candidate cache instead of scanning jobs every slot", () => {
    expect(BUFFER_CANDIDATE_SEED_SQL).toContain("LIMIT 60");
    expect(BUFFER_SELECTION_SQL).toContain("LIMIT 1");
  });

  it("recognises D1 overload errors only", () => {
    expect(isD1Overload(new Error("D1_ERROR: D1 DB is overloaded. Too many resources consumed within a 10 second window."))).toBe(true);
    expect(isD1Overload(new Error("no such table: jobs"))).toBe(false);
  });

  it("retries overload with exponential backoff, then succeeds", async () => {
    const delays: number[] = [];
    let calls = 0;
    const out = await withD1Retry(async () => {
      calls++;
      if (calls < 3) throw new Error("D1 DB is overloaded");
      return "ok";
    }, { sleepImpl: async (ms: number) => { delays.push(ms); } });
    expect(out).toBe("ok");
    expect(calls).toBe(3);
    expect(delays).toHaveLength(2);
    expect(delays[1]).toBeGreaterThan(delays[0]);
  });

  it("does not retry non-overload errors", async () => {
    let calls = 0;
    await expect(withD1Retry(async () => {
      calls++;
      throw new Error("no such table");
    }, { sleepImpl: async () => {} })).rejects.toThrow("no such table");
    expect(calls).toBe(1);
  });

  it("posts from the candidate cache with only point lookups", async () => {
    const candidate = {
      id: "job-1", title: "Senior Engineer", company: "Acme",
      location: "Remote", category: "Engineering", slug: "senior-engineer-acme",
      salary: "", created_at: new Date().toISOString(),
      posted_at: new Date().toISOString(), effective_at: new Date().toISOString(),
    };
    const queries: string[] = [];
    const db = {
      prepare(sql: string) {
        queries.push(sql);
        return {
          bind: () => ({
            run: async () => ({ meta: { changes: 1 } }),
            first: async () => sql.includes("archived_at")
              ? { archived_at: null, listing_type: "job", source: "greenhouse", apply_before_date: null, post_status: null, post_attempts: null }
              : null,
            all: async () => ({ results: sql.includes("buffer_candidates") && sql.includes("SELECT") ? [candidate] : [] }),
          }),
          run: async () => ({ meta: { changes: 1 } }),
          all: async () => ({ results: [candidate] }),
        };
      },
      batch: async () => [],
    };
    let queriesAtPublish = -1;
    const fetchImpl = async () => { queriesAtPublish = queries.length; return ({
      ok: true,
      json: async () => ({ data: { createPost: { post: { id: "post-1", status: "sent" } } } }),
    }); };
    const out: any = await postNextJobToBuffer(
      { DB: db, BUFFER_ACCESS_TOKEN: "test-token" },
      { fetchImpl, sleepImpl: async () => {} }
    );
    expect(out.posted).toBe(1);
    expect(out.buffer_post_id).toBe("post-1");
    // No heavy jobs-table scan before posting (seed SQL has NOT EXISTS;
    // replenishment seeding happens only after the post is sent).
    expect(queries.slice(0, queriesAtPublish).some((q) => q.includes("NOT EXISTS ("))).toBe(false);
  });
});
