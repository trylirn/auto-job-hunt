// @ts-nocheck
/** Remote-work events: validation, free/paid filter, pinned paid
 * listings. Paid-only model (Isaac 2026-12-29): submit -> unpaid and
 * invisible (admin cannot publish it) -> Gumroad $25 ping auto-publishes
 * pinned 30 days, no approval -> refund unlists. Real Pages handler vs
 * in-memory SQLite fake D1. */
import { describe, expect, it, beforeAll } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { onRequest } from "../../functions/api/[[path]].js";
import { validateEventSubmission, decodeEventImage, publicEvent, SEEDED_EVENTS } from "../../functions/_shared/events.js";
import { gumroadListingEvent, gumroadListingCheckoutUrl, LISTINGS } from "../../functions/_shared/membership.js";
import { eventPath, eventSlug, filterEvents, featuredEvents, findEventBySlug, mergeEvents } from "@/data/events";
import { eventDetailPage, eventsPage } from "../../functions/_middleware.js";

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
  GUMROAD_SELLER_ID: "seller-1", GUMROAD_PING_SECRET: "test-ping-secret", OWNER_ACCESS_EMAILS: "nokunato@gmail.com",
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
  contact_name: "Test Person", contact_email: "test@example.com", ticket_cost: "paid",
  image_data_url: pngDataUrl, featured: false, confirm: true,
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
  it("every event has a unique indexable detail slug; bot detail page is complete", () => {
    const slugs = SEEDED_EVENTS.map((e) => eventSlug(e));
    expect(new Set(slugs).size).toBe(SEEDED_EVENTS.length);
    expect(slugs).toContain("nomad-summit-chiang-mai-2027");
    const ev = findEventBySlug(SEEDED_EVENTS, "recfest-usa-2027");
    expect(eventPath(ev)).toBe("/events/recfest-usa-2027");
    const page = eventDetailPage(ev, SEEDED_EVENTS.slice(0, 2));
    expect(page.meta.canonical).toContain("/events/recfest-usa-2027");
    expect(page.bodyHtml).toContain("Free ticket");
    expect(page.bodyHtml).toContain("Register on the official event site");
    expect(page.bodyHtml).toContain('href="/events"');
    expect(page.bodyHtml).toContain('href="/remote-jobs-worldwide"');
    expect(page.bodyHtml).toContain('href="/companies"');
    expect(page.bodyHtml).not.toContain("$25");
    const ld = JSON.stringify(page.jsonLd);
    expect(ld).toContain("BreadcrumbList"); expect(ld).toContain("isAccessibleForFree");
    // List page links cards to detail pages, official site kept as CTA.
    const list = eventsPage("2026-12-29");
    expect(list.bodyHtml).toContain('href="/events/nomad-summit-chiang-mai-2027"');
    expect(list.bodyHtml).toContain("Official event site");
    // Paid user event slug: title + stable id suffix.
    const pub = publicEvent({ ...submission, id: "EVT-ABC123", payment_status: "paid" });
    expect(pub.slug).toBe("remote-hiring-summit-test-evt-abc123");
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
    expect(page.bodyHtml).toContain("Free ticket");
    expect(page.bodyHtml).toContain("Paid ticket");
    expect(page.bodyHtml).toContain("Ticket cost not stated");
    expect(JSON.stringify(page.jsonLd)).toContain("isAccessibleForFree");
  });
  it("seeded ticket costs verified on organiser sites: 5 free, 13 paid, 3 not stated", () => {
    const n = (c) => SEEDED_EVENTS.filter((e) => e.ticket_cost === c).length;
    expect(SEEDED_EVENTS.length).toBe(21);
    expect([n("free"), n("paid"), n("unknown")]).toEqual([5, 13, 3]);
    for (const e of SEEDED_EVENTS) expect(e.ticket_cost_basis).toMatch(/2026-12-29/);
    expect(SEEDED_EVENTS.filter((e) => e.ticket_cost === "unknown").map((e) => e.id).sort())
      .toEqual(["seed-ivy-just-in-time-fair-2027", "seed-nul-career-week-2027",
        "seed-wharton-future-work-2027"]);
    // Official-site images on most cards; the rest use the equal-size
    // title fallback (same aspect box in EventCard).
    expect(SEEDED_EVENTS.filter((e) => e.image_url).length).toBe(15);
    for (const e of SEEDED_EVENTS.filter((e) => e.image_url))
      expect(e.image_url).toMatch(/^https:\/\//);
  });
  it("filters by free / paid / cost-not-stated, covering every event once", () => {
    const all = mergeEvents([], "2026-12-29");
    const base = { month: "", location: "", format: "", category: "", search: "" };
    const free = filterEvents(all, { ...base, cost: "free" });
    const paid = filterEvents(all, { ...base, cost: "paid" });
    const unknown = filterEvents(all, { ...base, cost: "unknown" });
    expect([free.length, paid.length, unknown.length]).toEqual([5, 13, 3]);
    expect(free.every((e) => e.ticket_cost === "free")).toBe(true);
    expect(paid.every((e) => e.ticket_cost === "paid")).toBe(true);
    // Featured stays pinned/always visible: page filters only the
    // non-featured list, so no cost filter can hide a featured event.
    const feat = { ...SEEDED_EVENTS[0], id: "f-cost", featured: true, ticket_cost: "paid" };
    const withFeat = [feat, ...all];
    for (const cost of ["free", "paid", "unknown"]) {
      expect(featuredEvents(withFeat)).toEqual([feat]);
      expect(filterEvents(withFeat.filter((e) => !e.featured), { ...base, cost })
        .find((e) => e.id === "f-cost")).toBeUndefined();
    }
  });
});

describe("validation + image gate", () => {
  it("requires US state dropdown value for US physical events", () => {
    expect(validateEventSubmission({ ...submission, state: "Texas" }, "2026-12-29").error)
      .toMatch(/state/i);
    expect(validateEventSubmission(submission, "2026-12-29").value.state).toBe("TX");
  });
  it("validates ticket cost; missing means not stated, never guessed", () => {
    expect(validateEventSubmission(submission, "2026-12-29").value.ticket_cost).toBe("paid");
    expect(validateEventSubmission({ ...submission, ticket_cost: "free" }, "2026-12-29").value.ticket_cost).toBe("free");
    const { ticket_cost, ...noCost } = submission;
    expect(validateEventSubmission(noCost, "2026-12-29").value.ticket_cost).toBe("unknown");
    expect(validateEventSubmission({ ...submission, ticket_cost: "cheap" }, "2026-12-29").error)
      .toMatch(/ticket cost/i);
    expect(publicEvent({ ...submission, id: "x", ticket_cost: "paid" }).ticket_cost).toBe("paid");
    expect(publicEvent({ ...submission, id: "x", ticket_cost: null }).ticket_cost).toBe("unknown");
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
    const ev = gumroadListingEvent({ seller_id: "seller-1", price: 2500, sale_id: "s1", product_id: "jdxvwz",
      url_params: { listing_type: "event", listing_id: "EVT-1" } }, env);
    expect(ev.action).toBe("grant");
    expect(gumroadListingEvent({ seller_id: "seller-1", price: 100, product_id: "jdxvwz",
      url_params: { listing_type: "event", listing_id: "EVT-1" } }, env).action).toBe("ignore");
  });
});

describe("submit -> pay $25 -> auto live pinned; unpaid never listed; refund unlists", () => {
  it("submits unpaid/invisible with Gumroad checkout; admin cannot publish unpaid", async () => {
    const r = await call("events/submit", { method: "POST",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(submission) });
    expect(r.status).toBe(201); eventId = r.body.id;
    expect(r.body.status).toBe("pending_payment");
    expect(r.body.checkout_url).toContain("listing_type=event");
    expect(r.body.message).toMatch(/not listed/i);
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
    const row = adminList.body.events.find((e) => e.id === eventId);
    expect(row.status).toBe("pending"); expect(row.payment_status).toBe("unpaid");
    // No approval gate to bypass and no admin publish for unpaid:
    const approve = await call(`admin/events/${eventId}/status`, { method: "POST",
      headers: { "Content-Type": "application/json", Cookie: ownerCookie },
      body: JSON.stringify({ status: "approved" }) });
    expect(approve.body.ok).toBe(true);
    const pub2 = await call("events");
    expect(pub2.body.events.find((e) => e.id === eventId)).toBeUndefined();
    expect((await call(`events/image/${eventId}`)).status).toBe(404);
  });
  it("gumroad ping auto-publishes pinned, no approval step", async () => {
    const body = new URLSearchParams({ seller_id: "seller-1", price: "2500", sale_id: "sale-1", product_id: "jdxvwz",
      email: "test@example.com", "url_params[listing_type]": "event",
      "url_params[listing_id]": eventId }).toString();
    const r = await call("gumroad/ping?secret=test-ping-secret", { method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
    expect(r.body).toMatchObject({ ok: true, granted: "event", published: true });
    const pub = await call("events");
    const ev = pub.body.events.find((e) => e.id === eventId);
    expect(ev).toBeTruthy();
    expect(ev.featured).toBe(true); expect(ev.contact_email).toBeUndefined();
    expect(ev.ticket_cost).toBe("paid");
    expect((await call(`events/image/${eventId}`)).status).toBe(200);
  });
  it("admin can unlist and restore a paid event (moderation after the fact)", async () => {
    await call(`admin/events/${eventId}/status`, { method: "POST",
      headers: { "Content-Type": "application/json", Cookie: ownerCookie },
      body: JSON.stringify({ status: "pending" }) });
    let pub = await call("events");
    expect(pub.body.events.find((e) => e.id === eventId)).toBeUndefined();
    await call(`admin/events/${eventId}/status`, { method: "POST",
      headers: { "Content-Type": "application/json", Cookie: ownerCookie },
      body: JSON.stringify({ status: "approved" }) });
    pub = await call("events");
    expect(pub.body.events.find((e) => e.id === eventId)?.featured).toBe(true);
  });
  it("refund unlists the event entirely; admin cannot resurrect it unpaid", async () => {
    const body = new URLSearchParams({ seller_id: "seller-1", price: "2500", sale_id: "sale-1", product_id: "jdxvwz",
      resource_name: "refund", email: "test@example.com",
      "url_params[listing_type]": "event", "url_params[listing_id]": eventId }).toString();
    const r = await call("gumroad/ping?secret=test-ping-secret", { method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
    expect(r.body.revoked).toBe("event");
    let pub = await call("events");
    expect(pub.body.events.find((e) => e.id === eventId)).toBeUndefined();
    expect((await call(`events/image/${eventId}`)).status).toBe(404);
    await call(`admin/events/${eventId}/status`, { method: "POST",
      headers: { "Content-Type": "application/json", Cookie: ownerCookie },
      body: JSON.stringify({ status: "approved" }) });
    pub = await call("events");
    expect(pub.body.events.find((e) => e.id === eventId)).toBeUndefined();
  });
  it("admin can correct ticket cost alone; bad cost rejected", async () => {
    const bad = await call(`admin/events/${eventId}/status`, { method: "POST",
      headers: { "Content-Type": "application/json", Cookie: ownerCookie },
      body: JSON.stringify({ ticket_cost: "cheap" }) });
    expect(bad.status).toBe(400);
    const r = await call(`admin/events/${eventId}/status`, { method: "POST",
      headers: { "Content-Type": "application/json", Cookie: ownerCookie },
      body: JSON.stringify({ ticket_cost: "free" }) });
    expect(r.body).toMatchObject({ ok: true, ticket_cost: "free" });
    const adminList = await call("admin/events", { headers: { Cookie: ownerCookie } });
    expect(adminList.body.events.find((e) => e.id === eventId).ticket_cost).toBe("free");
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
