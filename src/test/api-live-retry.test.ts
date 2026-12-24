import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => vi.unstubAllGlobals());

describe("api live retry before snapshot counts", () => {
  it("retries when API returns stale snapshot stats, then returns live stats", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ jobs: 2000, companies: 172, snapshot: true }))
      .mockResolvedValueOnce(json({ jobs: 16891, companies: 5587 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(api("/api/stats")).resolves.toEqual({ jobs: 16891, companies: 5587 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toContain("_live_retry=");
  });

  it("does not retry non-retryable client errors into snapshot", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ error: "Nope" }, 404));
    vi.stubGlobal("fetch", fetchMock);
    await expect(api("/api/stats")).rejects.toThrow("Nope");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
