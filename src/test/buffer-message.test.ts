import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS worker module
import { buildBufferMessage } from "../../worker/src/buffer.js";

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

  it("never includes the members-unlock line", () => {
    const msg = buildBufferMessage(job).toLowerCase();
    expect(msg).not.toContain("members unlock");
    expect(msg).not.toContain("membership");
    expect(msg).not.toContain("/pricing");
  });
});
