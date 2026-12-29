// @ts-nocheck
/** Remote-work events: validation, filters, featured pinning, submit ->
 * pending -> Gumroad $25 ping -> admin approve -> pinned; refund unpins;
 * pending uploads gated. Real Pages handler vs in-memory SQLite fake D1. */
import { describe, expect, it, beforeAll } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { onRequest } from "../../functions/api/[[path]].js";
import { validateEventSubmission, decodeEventImage, publicEvent, SEEDED_EVENTS } from "../../functions/_shared/events.js";
import { gumroadListingEvent, gumroadListingCheckoutUrl, LISTINGS } from "../../functions/_shared/membership.js";
import { filterEvents, featuredEvents, mergeEvents } from "@/data/events";
import { eventsPage } from "../../functions/_middleware.js";

const sqlite = new DatabaseSync(":memory:");
sqlite.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,display_name TEXT,role TEXT);
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT);`);
class Stmt {
  constructor(sql) { this.sql = sql; this.args = []; }
  bind(...args) { this.args = args.map((a) => a === undefined ? null : a); return this; }
  async first() { return sqlite.prepare(this.sql).get(...this.args) ?? null; }
  async all() { return { results: sqlite.prepare(this.sql).all(...this.args) }; }
  async run() { const r = sqlite.prepare(this.sql).run(...this.args);
    return { success: true, meta: { changes: Number(r.changes) } }; }
}
const env = { DB: { prepare: (sql) => new Stmt(sql),
    batch: async (s) => { for (const x of s) await x.run(); } },
  GUMROAD_SELLER_ID: "seller-1", OWNER_ACCESS_EMAILS: "nokunato@gmail.com",
  GUMROAD_JOB_POSTING_URL: "https://nokunato.gumroad.com/l/eplicant-job-posting" };
const call = async (path, init = {}) => {
  const request = new Request(`https://eplicant.com/api/${path}`, init);
  const res = await onRequest({ request, env, params: { path: path.split("?")[0].split("/") } });
  return { status: res.status, body: await res.clone().json().catch(() => null), res };
};
const pngDataUrl = "data:image/png;base64," + Buffer.from(
  [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,1,2,3]).toString("base64");
const submission = {
  title: "Remote Hiring Summit Test", organizer: "Test Org", category: "Hiring conference",
  format: "physical", start_date: "2027-09-10", end_date: "2027-09-11", venue: "Hall",
  city: "Austin", state: "TX", country: "United States", url: "https://example.com/event",
  description: "A test remote hiring event with enough description text.",
  contact_name: "Test Person", contact_email: "test@example.com",
  image_data_url: pngDataUrl, featured: true, confirm: true,
};
let eventId = ""; let ownerCookie = "";

beforeAll(async () => {
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("owner-token")))]
    .map((x) => x.toString(16).padStart(2, "0")).join("");
  sqlite.prepare("INSERT INTO users VALUES('u1','nokunato@gmail.com','Owner',NULL)").run();
  sqlite.prepare("INSERT INTO sessions VALUES(?,?,datetime('now','+1 day'))").run(hash, "u1");
  ownerCookie = "eplicant_session=owner-token";
});

describe("seeded calendar + filters", () => {
  it("has verified virtual and physical events with official URLs", () => {
    expect(SEEDED_EVENTS.length).toBeGreaterThanOrEqual(20);
    expect(SEEDED_EVENTS.some((e) => e.format === "virtual")).toBe(true);
    expect(SEEDED_EVENTS.some((e) => e.format === "physical")).toBe(true);
    for (const e of SEEDED_EVENTS) {
      expect(e.url).toMatch(/^https:\/\//); expect(e.verified_at).toBeTruthy();
      expect(e.end_date >= e.start_date).toBe(true);
    }
  });
  it("filters by month, location and physical/virtual", () => {
    const all = mergeEvents([], "2026-12-29");
    expect(filterEvents(all, { month: "2027-01", location: "", format: "", category: "", search: "" })
      .every((e) => e.start_date.startsWith("2027-01"))).toBe(true);
    expect(filterEvents(all, { month: "", location: "Virtual", format: "", category: "", search: "" })
      .every((e) => e.format === "virtual")).toBe(true);
    expect(filterEvents(all, { month: "", location: "", format: "physical", category: "", search: "" })
      .every((e) => e.format === "physical")).toBe(true);
    expect(filterEvents(all, { month: "", location: "Thailand", format: "", category: "", search: "" })
      .map((e) => e.title)).toContain("Nomad Summit Chiang Mai 2027");
  });
  it("featured events are separate from filtered results (always visible)", () => {
    const feat = { ...SEEDED_EVENTS[0], id: "f1", featured: true };
    expect(featuredEvents([feat, ...SEEDED_EVENTS])).toEqual([feat]);
  });
  it("bot page lists events with schema and no pricing amount", () => {
    const page = eventsPage("2026-12-29");
    expect(page.bodyHtml).toContain("Nomad Summit Chiang Mai 2027");
    expect(page.bodyHtml).not.toContain("$25");
    expect(JSON.stringify(page.jsonLd)).toContain("VirtualLocation");
  });
});

describe("validation + image gate", () => {
  it("requires US state dropdown value for US physical events", () => {
    expect(validateEventSubmission({ ...submission, state: "Texas" }, "2026-12-29").error)
      .toMatch(/state/i);
    expect(validateEventSubmission(submission, "2026-12-29").value.state).toBe("TX");
  });
  it("rejects past events and bad images", () => {
    expect(validateEventSubmission({ ...submission, start_date: "2020-01-01", end_date: "2020-01-01" }, "2026-12-29").error)
      .toMatch(/ended/);
    expect(decodeEventImage("data:image/png;base64,aGVsbG8=").error).toMatch(/not a valid/);
    expect(decodeEventImage(pngDataUrl).type).toBe("image/png");
  });
  it("public shape never leaks contact details", () => {
    const p = publicEvent({ ...submission, id: "x", has_image: 1, payment_status: "unpaid" });
    expect(p.contact_email).toBeUndefined(); expect(p.image_url).toBe("/api/events/image/x");
    expect(p.featured).toBe(false);
  });
  it("gumroad event listing is $25 on the nokunato account fallback", () => {
    expect(LISTINGS.event.usd).toBe(25);
    const url = gumroadListingCheckoutUrl(env, "event", "EVT-1", "a@b.com");
    expect(url).toContain("nokunato.gumroad.com"); expect(url).toContain("listing_type=event");
    const ev = gumroadListingEvent({ seller_id: "seller-1", price: 2500, sale_id: "s1",
      url_params: { listing_type: "event", listing_id: "EVT-1" } }, env);
    expect(ev.action).toBe("grant");
    expect(gumroadListingEvent({ seller_id: "seller-1", price: 100,
      url_params: { listing_type: "event", listing_id: "EVT-1" } }, env).action).toBe("ignore");
  });
});

describe("submit -> pay -> approve -> pinned -> refund", () => {
  it("submits pending with Gumroad checkout; not public yet; image gated", async () => {
    const r = await call("events/submit", { method: "POST",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(submission) });
    expect(r.status).toBe(201); eventId = r.body.id;
    expect(r.body.status).toBe("pending"); expect(r.body.checkout_url).toContain("listing_type=event");
    const pub = await call("events");
    expect(pub.body.events.find((e) => e.id === eventId)).toBeUndefined();
    expect((await call(`events/image/${eventId}`)).status).toBe(404);
    const adminImg = await call(`admin/events/${eventId}/image`, { headers: { Cookie: ownerCookie } });
    expect(adminImg.status).toBe(200);
    expect((await call("admin/events")).status).toBe(403);
    // Owner list must actually load (2026-12-29: {} passed as HTTP
    // status made every owner admin-events load 500 "Server error").
    const adminList = await call("admin/events", { headers: { Cookie: ownerCookie } });
    expect(adminList.status).toBe(200);
    expect(adminList.body.events.find((e) => e.id === eventId)?.status).toBe("pending");
  });
  it("gumroad ping pays but pin waits for approval", async () => {
    const body = new URLSearchParams({ seller_id: "seller-1", price: "2500", sale_id: "sale-1",
      email: "test@example.com", "url_params[listing_type]": "event",
      "url_params[listing_id]": eventId }).toString();
    const r = await call("gumroad/ping", { method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
    expect(r.body).toMatchObject({ ok: true, granted: "event", published: true });
    const pub = await call("events");
    expect(pub.body.events.find((e) => e.id === eventId)).toBeUndefined();
  });
  it("admin approval publishes pinned featured; image becomes public", async () => {
    const r = await call(`admin/events/${eventId}/status`, { method: "POST",
      headers: { "Content-Type": "application/json", Cookie: ownerCookie },
      body: JSON.stringify({ status: "approved" }) });
    expect(r.body.ok).toBe(true);
    const pub = await call("events");
    const ev = pub.body.events.find((e) => e.id === eventId);
    expect(ev.featured).toBe(true); expect(ev.contact_email).toBeUndefined();
    expect((await call(`events/image/${eventId}`)).status).toBe(200);
  });
  it("refund unpins but keeps approved listing", async () => {
    const body = new URLSearchParams({ seller_id: "seller-1", price: "2500", sale_id: "sale-1",
      resource_name: "refund", email: "test@example.com",
      "url_params[listing_type]": "event", "url_params[listing_id]": eventId }).toString();
    const r = await call("gumroad/ping", { method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
    expect(r.body.revoked).toBe("event");
    const pub = await call("events");
    expect(pub.body.events.find((e) => e.id === eventId).featured).toBe(false);
  });
});

describe("admin events under D1 overload", () => {
  it("retries transient overload on list + approval instead of 500", async () => {
    const realPrepare = env.DB.prepare;
    let listFails = 2, updateFails = 1;
    env.DB.prepare = (sql) => {
      const stmt = realPrepare(sql);
      if (/FROM event_submissions ORDER BY CASE/.test(sql)) {
        const all = stmt.all.bind(stmt);
        stmt.all = async () => { if (listFails-- > 0) throw new Error("D1 DB is overloaded. Requests queued for too long."); return all(); };
      }
      if (/UPDATE event_submissions SET status/.test(sql)) {
        const run = stmt.run.bind(stmt);
        stmt.run = async () => { if (updateFails-- > 0) throw new Error("D1 DB is overloaded. Requests queued for too long."); return run(); };
      }
      return stmt;
    };
    try {
      const list = await call("admin/events", { headers: { Cookie: ownerCookie } });
      expect(list.status).toBe(200);
      expect(list.body.events.find((e) => e.id === eventId)).toBeTruthy();
      const approve = await call(`admin/events/${eventId}/status`, { method: "POST",
        headers: { "Content-Type": "application/json", Cookie: ownerCookie },
        body: JSON.stringify({ status: "approved" }) });
      expect(approve.status).toBe(200); expect(approve.body.ok).toBe(true);
    } finally { env.DB.prepare = realPrepare; }
  }, 20000);
});
