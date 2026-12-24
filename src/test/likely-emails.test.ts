import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS script module
import { candidateFor, decideLikely, inferPattern } from "../../scripts/likely-emails.mjs";

describe("likely-email tier", () => {
  it("learns first.last pattern from published employee addresses", () => {
    const info = inferPattern(["jane.smith@acme.com", "info@acme.com"], "acme.com");
    expect(info).toMatchObject({ pattern: "first.last", known: true });
    expect(candidateFor("Hana Hiring", info.pattern, "acme.com")).toBe("hana.hiring@acme.com");
  });
  it("single-token pattern needs two published examples to be known", () => {
    expect(inferPattern(["jane@acme.com"], "acme.com").known).toBe(false);
    expect(inferPattern(["jane@acme.com", "bob@acme.com"], "acme.com")).toMatchObject({ pattern: "first", known: true });
  });
  it("large-company HR without known pattern gets no likely email", () => {
    expect(decideLikely({ name: "Hana Hiring", kind: "hr", domain: "big.com", jobs: 200, patternInfo: { known: false } })).toBeNull();
  });
  it("mid-size HR gets first.last likely; large HR still needs known pattern", () => {
    expect(decideLikely({ name: "Hana Hiring", kind: "hr", domain: "mid.com", jobs: 25, patternInfo: { known: false } }).email).toBe("hana.hiring@mid.com");
    expect(decideLikely({ name: "Hana Hiring", kind: "hr", domain: "mid.com", jobs: 0, patternInfo: { known: false } })).toBeNull();
  });
  it("founder / small company may use firstname pattern, labelled likely", () => {
    const d = decideLikely({ name: "Ada Founder", kind: "founder", domain: "acme.com", jobs: 200, patternInfo: { known: false } });
    expect(d.email).toBe("ada@acme.com");
    expect(d.source).toContain("likely");
    expect(d.source).toContain("not confirmed");
  });
});
