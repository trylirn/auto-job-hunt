import { describe, expect, it, vi } from "vitest";
import { parseSsrSeed } from "@/lib/ssrSeed";

describe("SSR seed", () => {
  it("parses a valid seed and rejects junk", () => {
    expect(parseSsrSeed('{"path":"/jobs/in/canada","totalCount":934}'))
      .toEqual({ path: "/jobs/in/canada", totalCount: 934 });
    expect(parseSsrSeed(null)).toBeNull();
    expect(parseSsrSeed("not json")).toBeNull();
    expect(parseSsrSeed('{"path":"/jobs/in/canada","totalCount":-1}')).toBeNull();
    expect(parseSsrSeed('{"totalCount":934}')).toBeNull();
  });

  it("seeds only the matching hub path (no stale count after SPA navigation)", async () => {
    document.body.innerHTML =
      '<script id="eplicant-ssr-seed" type="application/json">{"path":"/jobs/in/canada","totalCount":934}</script>';
    vi.resetModules();
    const { getSsrTotalCount } = await import("@/lib/ssrSeed");
    expect(getSsrTotalCount("/jobs/in/canada")).toBe(934);
    expect(getSsrTotalCount("/jobs/in/germany")).toBeUndefined();
    expect(getSsrTotalCount("/remote-jobs/product-management")).toBeUndefined();
  });
});
