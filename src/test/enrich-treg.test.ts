import { describe, it, expect, vi } from "vitest";
// @ts-ignore plain JS shared module
import { tregSeedCompanies, parsePeopleSearch, parseVerifiedEmail, tregHrEnrich, withD1Retry, isD1Overload, TREG_TOTAL_CAP_USD, tregProjectedUsd } from "../../functions/_shared/enrich-treg.js";

describe("enrich-treg", () => {
  it("seed picks companies with domain and no HR email, skips attempted", () => {
    const companies = {
      stripe: { company: "Stripe", website_url: "https://stripe.com", hiring_managers: [{ name: "A B" }] },
      ramp: { company: "Ramp", website_url: "https://ramp.com", hiring_managers: [{ name: "C D", email: "c@ramp.com" }] },
      linear: { company: "Linear", website_url: "https://linear.app" },
    };
    const t = tregSeedCompanies(companies, new Set(["linear"]));
    expect(t[0]).toMatchObject({ company: "Stripe", domain: "stripe.com", slug: "stripe", known_hr: { name: "A B" } });
  });
  it("parses people rows and only verified work emails", () => {
    expect(parsePeopleSearch({ output: [{ full_name: "Jane Doe", title: "Head of People", linkedin_url: "https://www.linkedin.com/in/jane" }, { name: "NoSpace" }] }))
      .toHaveLength(1);
    expect(parseVerifiedEmail({ output: { email: "jane@stripe.com", verified: true } }, "stripe.com")?.email_label).toBe("verified");
    expect(parseVerifiedEmail({ output: { email: "jane@stripe.com", verified: false } }, "stripe.com")).toBeNull();
    expect(parseVerifiedEmail({ output: { email: "jane@gmail.com", verified: true } }, "stripe.com")).toBeNull();
  });
  it("HR search then verified email.find, per-call cap header, spend tracked", async () => {
    const fetchFn = vi.fn(async (url: string, init?: any) => ({
      ok: true,
      headers: { get: () => null },
      json: async () => String(url).endsWith("treg.people.search:free")
        ? { output: [{ full_name: "Jane Doe", title: "HR Director", linkedin_url: "https://www.linkedin.com/in/jane" }] }
        : String(url).includes("email.verify") ? { output: { valid: true, status: "valid", score: 95 } }
        : { output: { email: "jane@stripe.com", verified: true, confidence: 90 } },
    }));
    const out = await tregHrEnrich({ TREG_API_KEY: "k" },
      [{ company: "Stripe", domain: "stripe.com" }], TREG_TOTAL_CAP_USD, fetchFn);
    expect(out.results[0].people[0].found.email).toBe("jane@stripe.com");
    expect(out.spent_usd).toBe(0); expect(out.calls).toEqual({search:1,email:1,verify:1});
    const searchBody = JSON.parse(fetchFn.mock.calls[0][1].body);
    expect(searchBody).toMatchObject({ company_domain: "stripe.com", title: "Human Resources" });
    expect(fetchFn.mock.calls[0][1].headers["X-Treg-Route-Max-Cost"]).toBeUndefined(); expect(String(fetchFn.mock.calls[0][0])).toContain(":free");
    const emailCall0 = fetchFn.mock.calls.find((c: any) => String(c[0]).includes("email.find:free"));
    expect(emailCall0[1].headers["X-Treg-Route-Max-Cost"]).toBeUndefined();
    expect(emailCall0[1].headers["X-Treg-Route-Verify"]).toBeUndefined();
    const emailCall = fetchFn.mock.calls.find((c: any) => String(c[0]).includes("email.find:free"));
    expect(JSON.parse(emailCall[1].body)).toEqual({ full_name: "Jane Doe", domain: "stripe.com" });
    expect(fetchFn.mock.calls[0][1].headers["X-Treg-Token"]).toBe("k");
  });
  it("aborts if a :free call reports any charge", async () => {
    const fetchFn = vi.fn(async () => ({
      ok: true,
      headers: { get: () => "5000" },
      json: async () => ({ output: [{ full_name: "Jane Doe", title: "HR Director", linkedin_url: "https://www.linkedin.com/in/jane" }] }),
    }));
    const out = await tregHrEnrich({ TREG_API_KEY: "k" },
      [{ company: "Stripe", domain: "stripe.com" }, { company: "Ramp", domain: "ramp.com" }], 0, fetchFn);
    expect(out.results[0].error).toContain("charged");
    expect(out.results[1].error).toBe("not_attempted_rate_limited");
  });
  it("founder mode searches Founder title and verifies founder candidate", async () => {
    const fetchFn = vi.fn(async (url: string) => ({
      ok: true, headers: { get: () => null },
      json: async () => String(url).includes("search")
        ? { output: [{ full_name: "Jane Doe", title: "Co-founder", linkedin_url: "https://www.linkedin.com/in/jane" }] }
        : String(url).includes("email.verify") ? { output: { valid: true, status: "valid" } }
        : { output: { email: "jane@stripe.com", verified: true } },
    }));
    const out = await tregHrEnrich({ TREG_API_KEY: "k" },
      [{ company: "Stripe", domain: "stripe.com" }], 0, fetchFn, "founder");
    expect(JSON.parse(fetchFn.mock.calls[0][1].body)).toMatchObject({ title: "Founder" });
    expect(out.results[0].people[0].found.email).toBe("jane@stripe.com");
  });
});

describe("treg projection", () => {
  it("cheapest-route worst case for all companies", () => {
    expect(tregProjectedUsd(689)).toBeCloseTo(0.944, 3);
    expect(tregProjectedUsd(580, 47)).toBeLessThan(0.78);
  });
  it("known seed HR name skips paid search", async () => {
    const fetchFn = vi.fn(async (url: string) => ({ ok: true, headers: { get: () => null },
      json: async () => String(url).includes("email.verify") ? { output: { valid: true, status: "valid" } } : { output: { email: "jane@stripe.com", verified: true } } }));
    const out = await tregHrEnrich({ TREG_API_KEY: "k" },
      [{ company: "Stripe", domain: "stripe.com", known_hr: { name: "Jane Doe" } }], 0.9, fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(2); // find + verify even when finder-verified
    expect(out.results[0].people[0].found.email).toBe("jane@stripe.com");
  });
});

describe("treg progress regression", () => {
  it("zero HR candidates still returns a result row (attempt recorded, not re-selected forever)", async () => {
    const fetchFn = vi.fn(async () => ({ ok: true, headers: { get: () => null },
      json: async () => ({ output: [] }) }));
    const out = await tregHrEnrich({ TREG_API_KEY: "k" },
      [{ company: "Stripe", domain: "stripe.com" }, { company: "Ramp", domain: "ramp.com" }], 0.9, fetchFn);
    expect(out.results).toHaveLength(2);
    expect(out.results.map((r: any) => r.error)).toEqual(["no_people_found", "no_people_found"]);
  });
  it("429 marks the rest not_attempted so they are retried later, not burned", async () => {
    const fetchFn = vi.fn(async () => ({ ok: false, status: 429, headers: { get: () => null },
      json: async () => ({ error: "rate limited" }) }));
    const out = await tregHrEnrich({ TREG_API_KEY: "k" },
      [{ company: "Stripe", domain: "stripe.com" }, { company: "Ramp", domain: "ramp.com" }], 0.9, fetchFn);
    expect(out.results[1].error).toBe("not_attempted_rate_limited");
  });
});

describe("treg free 422 regression", () => {
  it("known HR without LinkedIn sends full_name+domain only; unverified hit checked via verify:free", async () => {
    const fetchFn = vi.fn(async (url: string) => ({ ok: true, headers: { get: () => null },
      json: async () => String(url).includes("email.verify")
        ? { output: { valid: true, status: "valid", score: 90 } }
        : { output: { email: "jane@stripe.com", verified: false } } }));
    const out = await tregHrEnrich({ TREG_API_KEY: "k" },
      [{ company: "Stripe", domain: "stripe.com", known_hr: { name: "Jane Doe" } }], 0, fetchFn);
    expect(JSON.parse(fetchFn.mock.calls[0][1].body)).toEqual({ full_name: "Jane Doe", domain: "stripe.com" });
    expect(String(fetchFn.mock.calls[1][0])).toContain("email.verify:free");
    expect(out.calls).toEqual({ search: 0, email: 1, verify: 1 });
    expect(out.results[0].people[0].found.email_label).toBe("verified");
  });
  it("catch_all verify verdict stored as likely, never verified", async () => {
    const fetchFn = vi.fn(async (url: string) => ({ ok: true, headers: { get: () => null },
      json: async () => String(url).includes("email.verify")
        ? { output: { valid: false, status: "catch_all" } }
        : { output: { email: "jane@stripe.com", verified: false } } }));
    const out = await tregHrEnrich({ TREG_API_KEY: "k" },
      [{ company: "Stripe", domain: "stripe.com", known_hr: { name: "Jane Doe", linkedin_url: "https://ca.linkedin.com/in/jane" } }], 0, fetchFn);
    expect(JSON.parse(fetchFn.mock.calls[0][1].body)).toEqual({ full_name: "Jane Doe", domain: "stripe.com" });
    expect(out.results[0].people[0].found.email_label).toBe("likely");
    expect(out.results[0].people[0].diag.verify_status).toBe("catch_all");
  });
});

describe("treg ledger callback", () => {
  it("onCall fires per endpoint before the call, even when email.find 422s", async () => {
    const seen: string[] = [];
    const fetchFn = vi.fn(async (url: string) => String(url).includes("email.find")
      ? { ok: false, status: 422, headers: { get: () => null }, json: async () => ({ error: "bad" }) }
      : { ok: true, headers: { get: () => null },
          json: async () => ({ output: [{ full_name: "Jane Doe", title: "HR Director", linkedin_url: "https://www.linkedin.com/in/jane" }] }) });
    const out = await tregHrEnrich({ TREG_API_KEY: "k" },
      [{ company: "Stripe", domain: "stripe.com" }], 0, fetchFn, "hr",
      { onCall: async (ep: string) => { seen.push(ep); } });
    expect(seen).toEqual(["search", "email"]);
    expect(out.calls).toEqual({ search: 1, email: 1, verify: 0 });
    expect(out.results[0].people[0].error).toContain("422");
  });
});

describe("treg D1 overload + targeting (2026-12-28 retest)", () => {
  it("withD1Retry retries overload with backoff, not other errors", async () => {
    let n = 0; const delays: number[] = [];
    const out = await withD1Retry(async () => {
      if (++n < 3) throw new Error("D1_ERROR: D1 DB is overloaded. Too many resources consumed within a 10 second window.");
      return "ok";
    }, { sleepFn: async (ms: number) => { delays.push(ms); } });
    expect(out).toBe("ok"); expect(delays).toEqual([1200, 2400]);
    expect(isD1Overload(new Error("D1 DB is overloaded"))).toBe(true);
    let m = 0;
    await expect(withD1Retry(async () => { m++; throw new Error("nope"); },
      { sleepFn: async () => {} })).rejects.toThrow("nope");
    expect(m).toBe(1);
  });
  it("seed ranking puts small hiring non-exec HR before huge-company chief people officer", () => {
    const companies = {
      elastic: { company: "Elastic", website_url: "https://elastic.com", source: "wikidata+company website",
        hiring_managers: [{ name: "Joanna Daly", title: "Chief Human Resources Officer", linkedin_url: "https://www.linkedin.com/in/j" }] },
      g2i: { company: "G2i", website_url: "https://g2i.co", source: "public search overnight batch 2026-12-25",
        hiring_managers: [{ name: "A B", title: "Senior Recruiter", linkedin_url: "https://www.linkedin.com/in/a", source: "likely: firstname pattern (small company)" }] },
    };
    const t = tregSeedCompanies(companies, new Set(), "hr", { elastic: 900, g2i: 6 });
    expect(t[0].company).toBe("G2i");
    expect(t[0].score).toBeGreaterThan(t[1].score);
  });
  it("D1 ledger failure makes no Treg call and stops batch as not_attempted", async () => {
    const fetchFn = vi.fn(async () => ({ ok: true, headers: { get: () => null },
      json: async () => ({ output: { email: "jane@stripe.com", verified: true } }) }));
    const out = await tregHrEnrich({ TREG_API_KEY: "k" },
      [{ company: "Stripe", domain: "stripe.com", known_hr: { name: "Jane Doe" } },
       { company: "Ramp", domain: "ramp.com", known_hr: { name: "Jo Roe" } }],
      0, fetchFn, "hr",
      { paceMs: 0, onCall: async () => { throw new Error("D1 DB is overloaded"); } });
    expect(fetchFn).not.toHaveBeenCalled();
    expect(out.results[0].error).toBe("d1_overloaded");
    expect(out.results[1].error).toBe("not_attempted_d1_overloaded");
  });
});

describe("treg candidate honesty (2026-12-28 zero-verified diagnosis)", () => {
  it("invalid verdict drops candidate with diag, no_email_found when finder empty", async () => {
    const fetchFn = vi.fn(async (url: string) => ({ ok: true, headers: { get: () => null },
      json: async () => String(url).includes("email.verify")
        ? { output: { valid: false, status: "invalid", score: 5 } }
        : { output: { email: "jane@stripe.com", verified: false, confidence: 40 } } }));
    const out = await tregHrEnrich({ TREG_API_KEY: "k" },
      [{ company: "Stripe", domain: "stripe.com", known_hr: { name: "Jane Doe" } }], 0, fetchFn);
    expect(out.results[0].people[0].found).toBeNull();
    expect(out.results[0].people[0].error).toBe("candidate_invalid");
    expect(out.results[0].people[0].diag).toMatchObject({ finder_email: true, confidence: 40, verify_status: "invalid" });
    const empty = vi.fn(async () => ({ ok: true, headers: { get: () => null }, json: async () => ({ output: {} }) }));
    const out2 = await tregHrEnrich({ TREG_API_KEY: "k" },
      [{ company: "Stripe", domain: "stripe.com", known_hr: { name: "Jane Doe" } }], 0, empty);
    expect(out2.results[0].people[0].error).toBe("no_email_found");
    expect(out2.calls.verify).toBe(0);
  });
  it("timeout is treg_timeout system error, not a burned miss", async () => {
    const fetchFn = vi.fn(async () => { const e: any = new Error("The operation was aborted due to timeout"); e.name = "TimeoutError"; throw e; });
    const out = await tregHrEnrich({ TREG_API_KEY: "k" },
      [{ company: "Stripe", domain: "stripe.com", known_hr: { name: "Doug Lawrence" } }], 0, fetchFn);
    expect(out.results[0].people[0].error).toBe("treg_timeout");
  });
});
