import { afterEach, describe, expect, it, vi } from "vitest";
// @ts-ignore plain JS bundle entry for dashboard zip uploads
import worker from "../../scripts/worker-entry.js";

// scripts/worker-entry.js replicates Pages Functions routing inside the
// _worker.js shipped in dashboard-upload zips (which never compile
// functions/). These tests pin that routing against mock ASSETS/DB/fetch;
// the bundled _worker.js is the same modules via esbuild.

const SHELL = `<!doctype html><html><head><title>Eplicant</title><!--seo-head--><!--/seo-head--></head>
<body><div id="root"></div></body></html>`;

const ASSET_FILES: Record<string, string> = {
  "/index.html": SHELL,
  "/assets/app-abc123.js": "console.log('app');",
  "/admin-enrich.html": "<html><body>admin enrich</body></html>",
  "/logo.png": "png-bytes",
};

const mockAssets = {
  async fetch(request: Request) {
    const { pathname } = new URL(request.url);
    const body = ASSET_FILES[pathname];
    if (body === undefined) return new Response("not found", { status: 404 });
    return new Response(request.method === "HEAD" ? null : body, { status: 200 });
  },
};

// Pitch rate-limit + any incidental reads: counts are zero, writes succeed.
const mockDb = {
  prepare() {
    const stmt = {
      bind: () => stmt,
      first: async () => ({ n: 0 }),
      all: async () => ({ results: [] }),
      run: async () => ({}),
    };
    return stmt;
  },
  batch: async () => [],
};

const ENV = {
  ASSETS: mockAssets,
  DB: mockDb,
  // Live Pages form: ends in /v1 (newsletter posts {PLUNK_API_URL}/contacts).
  PLUNK_API_URL: "https://plunk.example.com/v1",
  PLUNK_SECRET_KEY: "sk_test",
};

const call = (path: string, init: RequestInit = {}) =>
  worker.fetch(new Request(`https://eplicant.com${path}`, init), ENV, { waitUntil: () => {} });

afterEach(() => vi.unstubAllGlobals());

describe("dashboard zip worker entry routing", () => {
  it("serves the server-rendered write-for-us pitch form to crawlers", async () => {
    const res = await call("/write-for-us", {
      headers: { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" },
    });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('action="/api/write-for-us/pitch"');
    expect(html).toContain('name="pitch"');
    expect(html).toContain("Send your pitch");
  });

  it("routes POST /api/write-for-us/pitch to Plunk at a single /v1/send", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ success: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const res = await call("/api/write-for-us/pitch", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://eplicant.com" },
      body: JSON.stringify({
        name: "Ada Writer",
        email: "ada@example.com",
        website_or_company: "example.com",
        category: "Remote work in practice",
        submission_type: "free",
        reciprocal_link_url: "https://example.com/remote-resources",
        title: "Async stand-ups that replaced three meetings",
        pitch: "What it teaches: running an async stand-up across five time zones. Sections: the problem, the format, the template, what broke, results after ninety days.",
        bio: "Operations lead at a distributed company of forty people across nine countries; I have run our async rituals for three years.",
        sample_links: "https://example.com/sample-one",
        agree: true,
        company_website_confirm: "",
        started_at: Date.now() - 60_000,
      }),
    });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("https://plunk.example.com/v1/send");
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(sent.to).toBe("trylirn@gmail.com");
    expect(sent.reply).toBe("ada@example.com");
    expect(sent.subject).toContain("Free guest post");
    expect(sent.body).toContain("Reciprocal link page");
    expect(sent.text).toContain("https://example.com/remote-resources");
  });

  it("passes static assets through with _headers applied", async () => {
    const res = await call("/assets/app-abc123.js");
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("console.log('app')");
    expect(res.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });

  it("falls back to index.html for unknown non-file paths reaching assets", async () => {
    // Unknown GET pages are the middleware's SEO 404 (below); paths the
    // middleware passes downstream get the _redirects /* SPA fallback.
    const post = await call("/some/unknown-spa-path", { method: "POST" });
    expect(post.status).toBe(200);
    expect(await post.text()).toContain('<div id="root">');
    const wellKnown = await call("/.well-known/unknown-thing");
    expect(wellKnown.status).toBe(200);
    expect(await wellKnown.text()).toContain('<div id="root">');
  });

  it("keeps the middleware SEO 404 for unknown GET pages", async () => {
    const res = await call("/definitely-unknown-page-xyz", {
      headers: { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" },
    });
    expect(res.status).toBe(404);
  });

  it("applies the _redirects 301 rules", async () => {
    for (const [path, to] of [
      ["/advertise", "/"],
      ["/advertise/", "/"],
      ["/questions", "/faq"],
      ["/is-eplicant-legit/", "/answers"],
    ] as const) {
      const res = await call(path);
      expect(res.status).toBe(301);
      expect(res.headers.get("location")).toBe(to);
    }
  });

  it("routes the specific publish endpoints before the /api catch-all", async () => {
    const posts = await call("/api/public/posts", { method: "POST", body: "{}" });
    expect(posts.status).toBe(401);
    const webhook = await call("/api/public/webhooks/publish-article", { method: "POST", body: "{}" });
    expect(webhook.status).toBe(401);
    const unknown = await call("/api/nope-not-a-route");
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toEqual({ error: "Not found" });
  });

  it("serves /admin-enrich from admin-enrich.html (pretty URL)", async () => {
    const res = await call("/admin-enrich");
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("admin enrich");
  });
});
