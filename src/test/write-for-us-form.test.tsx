import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WriteForUsPitchForm } from "@/components/WriteForUsPitchForm";
import {
  buildPitchEmail,
  handlePitchRequest,
  validatePitch,
  PITCH_CATEGORIES,
} from "../../functions/_shared/write-for-us-pitch.js";
import { writeForUsPage } from "../../functions/_middleware.js";

const NOW = 1_800_000_000_000;
const ENV = { PLUNK_API_URL: "https://plunk.example.com", PLUNK_SECRET_KEY: "sk_test" };
const VALID = {
  name: "Ada Writer",
  email: "ada@example.com",
  website_or_company: "example.com",
  category: "Remote work in practice",
  title: "Async stand-ups that replaced three meetings",
  pitch:
    "What it teaches: running an async stand-up across five time zones. Sections: the problem, the format, the template, what broke, results after ninety days. About 1,800 words, no conflicts.",
  bio: "Operations lead at a distributed company of forty people across nine countries; I have run our async rituals for three years.",
  sample_links: "https://example.com/sample-one\nhttps://example.com/sample-two",
  agree: true,
  company_website_confirm: "",
  started_at: NOW - 60_000,
};

const jsonRequest = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://eplicant.com/api/write-for-us/pitch", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://eplicant.com", ...headers },
    body: JSON.stringify(body),
  });

const okFetch = () =>
  vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }));

describe("write-for-us pitch endpoint", () => {
  it("validates every required field and the agreement checkbox", () => {
    const { errors } = validatePitch({ ...VALID, name: "", email: "nope", category: "SEO", agree: false });
    expect(errors.name).toBeTruthy();
    expect(errors.email).toBeTruthy();
    expect(errors.category).toBeTruthy();
    expect(errors.agree).toBeTruthy();
    expect(validatePitch(VALID).pitch.email).toBe("ada@example.com");
    expect(PITCH_CATEGORIES).toContain("Other");
  });

  it("emails the pitch to the inbox via Plunk with the submitter as reply-to (mocked)", async () => {
    const fetchImpl = okFetch();
    const res = await handlePitchRequest(jsonRequest(VALID), ENV, { fetchImpl, now: NOW });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://plunk.example.com/v1/send");
    const sent = JSON.parse(String(init.body));
    expect(sent.to).toBe("trylirn@gmail.com");
    expect(sent.reply).toBe("ada@example.com");
    expect(sent.subject).toBe("Guest post pitch: Async stand-ups that replaced three meetings");
    expect(sent.subscribed).toBe(false);
    // Anchors only in the HTML body: no raw sample/website URLs as text.
    expect(sent.body).toContain('<a href="https://example.com/sample-one">Writing sample 1</a>');
    expect(sent.body).not.toContain(">https://example.com/sample-one<");
    expect(sent.body).toContain("Ada Writer");
    expect(sent.text).toContain("https://example.com/sample-one");
  });

  it("sends to a single /v1/send when PLUNK_API_URL already ends in /v1 (live env form)", async () => {
    // Regression: live PLUNK_API_URL ends in /v1 because the newsletter
    // posts {PLUNK_API_URL}/contacts; the pitch send used to append
    // /v1/send on top, hitting /v1/v1/send (404 -> pitch error live).
    const fetchImpl = okFetch();
    const res = await handlePitchRequest(jsonRequest(VALID),
      { PLUNK_API_URL: "https://plunk.example.com/v1", PLUNK_SECRET_KEY: "sk_test" },
      { fetchImpl, now: NOW });
    expect(res.status).toBe(201);
    expect(fetchImpl.mock.calls[0][0]).toBe("https://plunk.example.com/v1/send");
  });

  it("honeypot and too-fast submissions never reach Plunk", async () => {
    const fetchImpl = okFetch();
    const honey = await handlePitchRequest(
      jsonRequest({ ...VALID, company_website_confirm: "spam.example" }), ENV, { fetchImpl, now: NOW });
    expect(honey.status).toBe(201); // silent success for bots
    const fast = await handlePitchRequest(
      jsonRequest({ ...VALID, started_at: NOW - 100 }), ENV, { fetchImpl, now: NOW });
    expect(fast.status).toBe(400);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rejects bad origin and invalid fields with per-field errors", async () => {
    const fetchImpl = okFetch();
    const badOrigin = await handlePitchRequest(
      jsonRequest(VALID, { Origin: "https://evil.example" }), ENV, { fetchImpl, now: NOW });
    expect(badOrigin.status).toBe(403);
    const invalid = await handlePitchRequest(
      jsonRequest({ ...VALID, pitch: "too short" }), ENV, { fetchImpl, now: NOW });
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).fields.pitch).toBeTruthy();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("returns 503 when Plunk is not configured and 502 when Plunk fails", async () => {
    const unconfigured = await handlePitchRequest(jsonRequest(VALID), {}, { fetchImpl: okFetch(), now: NOW });
    expect(unconfigured.status).toBe(503);
    const failing = vi.fn(async () => new Response("no", { status: 500 }));
    const failed = await handlePitchRequest(jsonRequest(VALID), ENV, { fetchImpl: failing, now: NOW });
    expect(failed.status).toBe(502);
  });

  it("rate-limits repeat pitches per IP/email via D1", async () => {
    const rows: Array<{ ip_hash: string; email: string; created_at: number }> = [];
    const DB = {
      prepare(sql: string) {
        return {
          bind(...args: unknown[]) {
            return {
              async first() {
                if (sql.includes("ip_hash=?"))
                  return { n: rows.filter((r) => r.ip_hash === args[0] && r.created_at > Number(args[1])).length };
                return { n: rows.filter((r) => r.email === args[0] && r.created_at > Number(args[1])).length };
              },
              async run() {
                if (sql.startsWith("INSERT"))
                  rows.push({ ip_hash: String(args[0]), email: String(args[1]), created_at: Number(args[2]) });
                return {};
              },
            };
          },
          async run() { return {}; },
        };
      },
    };
    const fetchImpl = okFetch();
    let last: Response | null = null;
    for (let i = 0; i < 6; i++) {
      last = await handlePitchRequest(
        jsonRequest({ ...VALID, email: `ada${i}@example.com` }, { "cf-connecting-ip": "203.0.113.9" }),
        { ...ENV, DB }, { fetchImpl, now: NOW });
    }
    expect(last!.status).toBe(429);
    expect(fetchImpl).toHaveBeenCalledTimes(5);
  });

  it("accepts the no-JS form post and redirects back with submitted=1", async () => {
    const fetchImpl = okFetch();
    const form = new URLSearchParams({
      ...Object.fromEntries(Object.entries(VALID).map(([k, v]) => [k, String(v)])),
      agree: "yes",
    });
    const res = await handlePitchRequest(new Request("https://eplicant.com/api/write-for-us/pitch", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Origin: "https://eplicant.com" },
      body: form.toString(),
    }), ENV, { fetchImpl, now: NOW });
    expect(res.status).toBe(303);
    expect(res.headers.get("Location")).toContain("/write-for-us?submitted=1");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("buildPitchEmail escapes submitter HTML", () => {
    const { pitch } = validatePitch({ ...VALID, name: "<script>alert(1)</script>" });
    const { html } = buildPitchEmail(pitch);
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("server-rendered page carries the full form in Arizona order", () => {
    const { bodyHtml } = writeForUsPage();
    const order = ["Topics we want", "What we don&#39;t accept", "Guidelines", "What you get",
      "Send your pitch", "Frequently asked questions"];
    const positions = order.map((h) => bodyHtml.indexOf(h));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    for (const name of ["name", "email", "website_or_company", "category", "title",
      "pitch", "bio", "sample_links", "agree", "company_website_confirm", "started_at"]) {
      expect(bodyHtml).toContain(`name="${name}"`);
    }
    expect(bodyHtml).toContain("1,200 to 2,500 words");
  });
});

describe("WriteForUsPitchForm (React)", () => {
  it("renders all fields and shows success after a mocked submit", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ ok: true }), { status: 201, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    render(<WriteForUsPitchForm />);
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: VALID.name } });
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: VALID.email } });
    fireEvent.change(screen.getByLabelText(/Website or company/), { target: { value: "example.com" } });
    fireEvent.change(screen.getByLabelText(/Topic category/), { target: { value: VALID.category } });
    fireEvent.change(screen.getByLabelText(/Proposed title/), { target: { value: VALID.title } });
    fireEvent.change(screen.getByLabelText(/Your pitch and outline/), { target: { value: VALID.pitch } });
    fireEvent.change(screen.getByLabelText(/Why you are qualified/), { target: { value: VALID.bio } });
    fireEvent.change(screen.getByLabelText(/Links to writing samples/), { target: { value: VALID.sample_links } });
    fireEvent.click(screen.getByLabelText(/original, unpublished article, written unpaid/));
    fireEvent.click(screen.getByRole("button", { name: "Send your pitch" }));
    await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());
    expect(screen.getByRole("status").textContent).toMatch(/your pitch is on its way/);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/write-for-us/pitch");
    const sent = JSON.parse(String(init.body));
    expect(sent.agree).toBe(true);
    expect(sent.company_website_confirm).toBe("");
    expect(typeof sent.started_at).toBe("number");
    vi.unstubAllGlobals();
  });

  it("shows the server error and field errors without losing the pitch", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({
        ok: false,
        error: "Please check the highlighted fields and try again.",
        fields: { pitch: "Tell us more." },
      }), { status: 400, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    render(<WriteForUsPitchForm />);
    fireEvent.change(screen.getByLabelText(/Your pitch and outline/), { target: { value: "short" } });
    fireEvent.click(screen.getByRole("button", { name: "Send your pitch" }));
    await waitFor(() => expect(screen.getByText("Tell us more.")).toBeTruthy());
    expect(screen.getByText(/Please check the highlighted fields/)).toBeTruthy();
    expect((screen.getByLabelText(/Your pitch and outline/) as HTMLTextAreaElement).value).toBe("short");
    vi.unstubAllGlobals();
  });
});
