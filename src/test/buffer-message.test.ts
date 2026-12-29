import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS worker module
import {
  buildBufferMessage,
  BUFFER_SELECTION_SQL,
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
