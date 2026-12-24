// @ts-nocheck
/** Removed jobs: marked closed, kept 20 days (bannered Closed page), then deleted. */
import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import {
  CLOSED_RETENTION_DAYS, backfillClosedAt, markRemovedBoardJobsClosed,
  deleteClosedJobs, removalCloseSkipReason,
} from "../../worker/src/job-lifecycle.js";

function makeDb() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(`
  CREATE TABLE jobs(id TEXT PRIMARY KEY, slug TEXT, source TEXT, external_id TEXT,
    board_id TEXT, archived_at TEXT, closed_at TEXT, last_seen_at TEXT, is_featured INTEGER DEFAULT 0,
    featured_until TEXT, payment_status TEXT, updated_at TEXT);
  CREATE TABLE applications(id TEXT PRIMARY KEY, job_id TEXT);
  INSERT INTO jobs(id,slug,source,external_id,board_id) VALUES
   ('1','kept-role','greenhouse','a','greenhouse:co'),
   ('2','removed-role','greenhouse','b','greenhouse:co'),
   ('3','other-board','lever','c','lever:co');`);
  class Stmt {
    constructor(sql) { this.sql = sql; this.args = []; }
    bind(...a) { this.args = a.map((x) => x ?? null); return this; }
    async first() { return sqlite.prepare(this.sql).get(...this.args) ?? null; }
    async all() { return { results: sqlite.prepare(this.sql).all(...this.args) }; }
    async run() { const r = sqlite.prepare(this.sql).run(...this.args);
      return { success: true, meta: { changes: Number(r.changes) } }; }
  }
  return { sqlite, db: { prepare: (s) => new Stmt(s) } };
}
const NOW = "2026-12-24T10:00:00.000Z";
const row = (sqlite, id) => sqlite.prepare("SELECT * FROM jobs WHERE id=?").get(id);

describe("job closed lifecycle", () => {
  it("marks employer-removed jobs closed, keeps still-listed jobs live", async () => {
    const { sqlite, db } = makeDb();
    const r = await markRemovedBoardJobsClosed(db, {
      boardId: "greenhouse:co", seenExternalIds: ["a"], seenCount: 1,
      previousSeenCount: 2, nowIso: NOW,
    });
    expect(r.closed).toBe(1);
    expect(row(sqlite, "1").archived_at).toBeNull();
    expect(row(sqlite, "2").closed_at).toBe(NOW);
    expect(row(sqlite, "2").archived_at).toBe(NOW);
    expect(row(sqlite, "3").archived_at).toBeNull();
  });

  it("does not mass-close on an unconfirmed empty/truncated fetch", async () => {
    expect(removalCloseSkipReason({ seenCount: 0, previousSeenCount: 40, liveCount: 9 })).toBeTruthy();
    expect(removalCloseSkipReason({ seenCount: 2, previousSeenCount: 40, liveCount: 9 })).toBeTruthy();
    // Confirmed empty (previous fetch also empty) closes normally.
    expect(removalCloseSkipReason({ seenCount: 0, previousSeenCount: 0, liveCount: 9 })).toBeNull();
    const { sqlite, db } = makeDb();
    const r = await markRemovedBoardJobsClosed(db, {
      boardId: "greenhouse:co", seenExternalIds: [], seenCount: 0,
      previousSeenCount: 2, nowIso: NOW,
    });
    expect(r.closed).toBe(0);
    expect(row(sqlite, "2").archived_at).toBeNull();
  });

  it("capped adapter slice: absent but recently seen stays live, 24h unseen closes", async () => {
    const { sqlite, db } = makeDb();
    sqlite.exec("UPDATE jobs SET last_seen_at='2026-12-24T09:00:00Z' WHERE id='2'");
    const args = { boardId: "greenhouse:co", seenExternalIds: ["a"], seenCount: 50,
      previousSeenCount: 50, nowIso: NOW, immediate: false,
      absentCutoffIso: "2026-12-23T10:00:00.000Z" };
    expect((await markRemovedBoardJobsClosed(db, args)).closed).toBe(0);
    sqlite.exec("UPDATE jobs SET last_seen_at='2026-12-22T09:00:00Z' WHERE id='2'");
    expect((await markRemovedBoardJobsClosed(db, args)).closed).toBe(1);
    expect(row(sqlite, "2").closed_at).toBe(NOW);
  });

  it("deletes only after 20 days closed, never live or pending rows", async () => {
    const { sqlite, db } = makeDb();
    sqlite.exec(`
    UPDATE jobs SET archived_at='2026-12-05T10:00:00Z', closed_at='2026-12-05T10:00:00Z' WHERE id='2';
    INSERT INTO jobs(id,slug,source,archived_at,closed_at) VALUES
     ('4','closed-21d','lever','2026-12-03T10:00:00Z','2026-12-03T10:00:00Z'),
     ('5','pending-paid','user_submission','2026-12-01T10:00:00Z',NULL);
    UPDATE jobs SET payment_status='pending' WHERE id='5';
    INSERT INTO applications VALUES('app1','4');`);
    expect(CLOSED_RETENTION_DAYS).toBe(20);
    // 19 days closed: kept (Closed page still up). 21 days: deleted (with applications).
    const r = await deleteClosedJobs(db, { nowIso: NOW });
    expect(r.deleted).toBe(1);
    expect(row(sqlite, "2")).toBeTruthy();
    expect(row(sqlite, "4")).toBeUndefined();
    expect(row(sqlite, "1")).toBeTruthy();
    expect(row(sqlite, "5")).toBeTruthy();
    expect(sqlite.prepare("SELECT COUNT(*) n FROM applications").get().n).toBe(0);
    // Two days later the 19-day row passes retention and is deleted.
    const later = await deleteClosedJobs(db, { nowIso: "2026-12-26T10:00:01.000Z" });
    expect(later.deleted).toBe(1);
    expect(row(sqlite, "2")).toBeUndefined();
  });

  it("backfills pre-existing archived rows as closed at archive time", async () => {
    const { sqlite, db } = makeDb();
    sqlite.exec(`
    UPDATE jobs SET archived_at='2026-12-10T10:00:00Z' WHERE id='2';
    INSERT INTO jobs(id,slug,source,archived_at,payment_status) VALUES
     ('6','pending','user_submission','2026-12-10T10:00:00Z','pending');`);
    await backfillClosedAt(db);
    expect(row(sqlite, "2").closed_at).toBe("2026-12-10T10:00:00Z");
    expect(row(sqlite, "6").closed_at).toBeNull();
  });
});
