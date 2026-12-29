// Advanced-mode Pages worker entry for dashboard zip uploads.
//
// Why this exists: uploading a zip in the Cloudflare Pages dashboard does
// NOT compile functions/ (see CLOUDFLARE_DEPLOY.md), so a dist-only zip
// would ship the SPA with no /api/*, no SEO middleware and no pitch
// endpoint. scripts/package-dashboard-zip.sh bundles this entry with
// esbuild into _worker.js at the zip root (Pages "advanced mode"), which
// replicates the file-based Functions routing:
//
//   _redirects 301s (/advertise, /questions, /is-eplicant-legit)
//     -> functions/_middleware.js onRequest (wraps everything)
//          context.next() downstream:
//            /api/public/posts                     -> functions/api/public/posts.js
//            /api/public/webhooks/publish-article  -> functions/api/public/webhooks/publish-article.js
//            /api/* (and /api)                     -> functions/api/[[path]].js
//                                                     (params.path = segments after /api)
//            everything else                       -> env.ASSETS.fetch, with
//                                                     _headers applied and the
//                                                     /* /index.html 200 SPA
//                                                     fallback for non-file paths
//
// This file is ONLY used for the dashboard zip. The normal Git/Wrangler
// deploy keeps using functions/ directly and never reads this entry, so
// the two paths cannot drift in behaviour beyond the routing replicated
// here — the handlers themselves are the same modules either way.
//
// Note on /advertise: in Functions mode the middleware shadows that
// _redirects rule and 404s it (resolve() has no /advertise route), while
// /questions and /is-eplicant-legit are duplicated inside the middleware.
// Applying the _redirects 301s first makes all three rules effective in
// the zip, which is what public/_redirects intends.

import { onRequest as middleware } from "../functions/_middleware.js";
import { onRequest as apiCatchAll } from "../functions/api/[[path]].js";
import { onRequest as publicPosts } from "../functions/api/public/posts.js";
import { onRequest as publishArticle } from "../functions/api/public/webhooks/publish-article.js";

// public/_redirects exact-path 301s (the /* SPA fallback is handled in
// serveAsset below).
const REDIRECTS_301 = new Map([
  ["/advertise", "/"],
  ["/advertise/", "/"],
  ["/questions", "/faq"],
  ["/questions/", "/faq"],
  ["/is-eplicant-legit", "/answers"],
  ["/is-eplicant-legit/", "/answers"],
]);

// public/_headers, mirrored because _headers/_redirects are not applied
// to _worker.js (advanced mode) responses. Applied set-if-absent so an
// ASSETS response that already carries them is left untouched.
const GLOBAL_HEADERS = {
  "x-frame-options": "DENY",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation()",
};
const CACHE_HEADERS = [
  [/^\/assets\//, "public, max-age=31536000, immutable"],
  [/^\/(logo\.png|favicon\.ico|placeholder\.svg)$/, "public, max-age=604800"],
  [/^\/sw\.js$/, "public, max-age=0, must-revalidate"],
];

function withAssetHeaders(response, pathname) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(GLOBAL_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  for (const [pattern, value] of CACHE_HEADERS) {
    if (pattern.test(pathname) && !headers.has("cache-control")) {
      headers.set("cache-control", value);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

const decodeSegment = (segment) => {
  try { return decodeURIComponent(segment); } catch { return segment; }
};

async function serveAsset(request, env, url) {
  if (!env?.ASSETS?.fetch) {
    return new Response("Static assets binding (env.ASSETS) unavailable", { status: 500 });
  }
  const res = await env.ASSETS.fetch(request);
  if (res.status !== 404) return withAssetHeaders(res, url.pathname);

  const lastSegment = url.pathname.split("/").pop() || "";
  const isFilePath = /\.[a-z0-9]{2,8}$/i.test(lastSegment);
  if (!isFilePath) {
    // Pages pretty-URL behaviour: /admin-enrich serves admin-enrich.html.
    // Fresh GET/HEAD requests: the original may be a POST whose body the
    // first ASSETS.fetch already disturbed.
    const assetRequest = (path) => new Request(`${url.origin}${path}`, {
      method: request.method === "HEAD" ? "HEAD" : "GET",
      headers: request.headers,
    });
    if (url.pathname.length > 1) {
      const pretty = await env.ASSETS.fetch(
        assetRequest(`${url.pathname.replace(/\/+$/, "")}.html`));
      if (pretty.status !== 404) return withAssetHeaders(pretty, url.pathname);
    }
    // _redirects: /* /index.html 200 (SPA fallback, non-file paths only;
    // a missing file stays a real 404, matching the middleware's
    // soft-404 guard for /ads.txt etc.).
    const shell = await env.ASSETS.fetch(assetRequest("/index.html"));
    if (shell.ok) return withAssetHeaders(shell, "/index.html");
    return withAssetHeaders(shell, url.pathname);
  }
  return withAssetHeaders(res, url.pathname);
}

async function downstream(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  const context = {
    request,
    env,
    params: {},
    data: {},
    waitUntil: ctx?.waitUntil ? ctx.waitUntil.bind(ctx) : () => {},
    next: () => serveAsset(request, env, url),
  };
  if (path === "/api/public/posts") return publicPosts(context);
  if (path === "/api/public/webhooks/publish-article") return publishArticle(context);
  if (path === "/api" || path.startsWith("/api/")) {
    context.params = {
      path: path.slice("/api".length).split("/").filter(Boolean).map(decodeSegment),
    };
    return apiCatchAll(context);
  }
  return serveAsset(request, env, url);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const redirectTo = REDIRECTS_301.get(url.pathname);
    if (redirectTo && (request.method === "GET" || request.method === "HEAD")) {
      return new Response(null, {
        status: 301,
        headers: { location: `${redirectTo}${url.search}` },
      });
    }

    // context.next() may be called more than once (middleware shell fetch,
    // then fail-open); tee the request each time so a consumed body can
    // still be read by the next downstream handler.
    let nextRequest = request;
    const context = {
      request,
      env,
      params: {},
      data: {},
      waitUntil: ctx?.waitUntil ? ctx.waitUntil.bind(ctx) : () => {},
      next: () => {
        const current = nextRequest;
        try { nextRequest = current.clone(); } catch { nextRequest = current; }
        return downstream(current, env, ctx);
      },
    };
    return middleware(context);
  },
};
