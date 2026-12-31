// @ts-nocheck
/** Materialised is_primary flag (2026-12-31 durable 503 fix): flag SQL
 * must select exactly the legacy NOT EXISTS self-join set, maintenance
 * must write only changed rows, and read paths must fall back to legacy
 * SQL until the column exists. */
import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import {
  LEGACY_PRIMARY_SQL, FLAG_PRIMARY_SQL, createPrimarySqlResolver,
  maintainPrimaryFlags, maybeMaintainPrimaryFlags,
} from "../../functions/_shared/primary-flag.js";

function makeDb(withColumn = true) {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(`
  CREATE TABLE jobs(id TEXT PRIMARY KEY,title TEXT,company TEXT,location TEXT,
    category TEXT,slug TEXT,source TEXT,listing_type TEXT,created_at TEXT,
    posted_at TEXT,updated_at TEXT,archived_at TEXT,apply_before_date TEXT,
    is_featured INTEGER DEFAULT 0,featured_until TEXT,salary TEXT,job_type TEXT
    ${withColumn ? ",is_primary INTEGER NOT NULL DEFAULT 1" : ""});
  INSERT INTO jobs(id,title,company,source,listing_type,created_at,slug) VALUES
   ('1','Engineer','Acme','greenhouse','job','2026-12-25 01:00','eng-1'),
   ('2','Engineer','Acme','lever','job','2026-12-25 02:00','eng-2'),
   ('3','Engineer','Acme','ashby','job','2026-12-25 03:00','eng-3'),
   ('4','Designer','Beta','greenhouse','job','2026-12-25 01:00','des-1'),
   ('5','Grant','Gamma','greenhouse','opportunity','2026-12-25 01:00','grant-1'),
   ('6','Old','Delta','greenhouse','job','2026-12-01 01:00','old-1'),
   ('7','Old','Delta','lever','job','2026-12-02 01:00','old-2');
  UPDATE jobs SET apply_before_date='2000-01-01' WHERE id='6';
  UPDATE jobs SET is_featured=1, featured_until='2999-01-01' WHERE id='3';
  `);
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

const LIVE = "archived_at IS NULL AND (source IS NULL OR source NOT IN ('himalayas','seed')) " +
  "AND (listing_type IS NULL OR listing_type <> 'opportunity') " +
  "AND (apply_before_date IS NULL OR apply_before_date >= date('now'))";
const ids = (sqlite, sql) =>
  sqlite.prepare(`SELECT id FROM jobs WHERE ${LIVE} AND ${sql} ORDER BY id`)
    .all().map((r) => r.id);

describe("materialised is_primary flag", () => {
  it("flag set equals legacy self-join set (incl. featured duplicate)", async () => {
    const { sqlite, db } = makeDb();
    const legacy = ids(sqlite, LEGACY_PRIMARY_SQL);
    const res = await maintainPrimaryFlags(db);
    // Writes only: demote eng-2, eng-3 (featured still visible via OR).
    // old-1 expired: not eligible, untouched; old-2 already primary.
    expect(res.written).toBe(2);
    expect(ids(sqlite, FLAG_PRIMARY_SQL)).toEqual(legacy);
    expect(legacy).toEqual(["1", "3", "4", "7"]);
  });

  it("second maintenance run writes zero rows (diff-only)", async () => {
    const { db } = makeDb();
    await maintainPrimaryFlags(db);
    const res = await maintainPrimaryFlags(db);
    expect(res.written).toBe(0);
  });

  it("promotes next copy when primary archives", async () => {
    const { sqlite, db } = makeDb();
    await maintainPrimaryFlags(db);
    sqlite.exec("UPDATE jobs SET archived_at='2026-12-31' WHERE id='1'");
    const res = await maintainPrimaryFlags(db);
    expect(res.promoted).toBe(1); // eng-2
    expect(ids(sqlite, FLAG_PRIMARY_SQL)).toEqual(ids(sqlite, LEGACY_PRIMARY_SQL));
  });

  it("batch-capped backfill still completes across batches", async () => {
    const { sqlite, db } = makeDb();
    const res = await maintainPrimaryFlags(db, { batch: 1, maxBatches: 10 });
    expect(res.written).toBe(2);
    expect(ids(sqlite, FLAG_PRIMARY_SQL)).toEqual(["1", "3", "4", "7"]);
  });

  it("resolver stays legacy without column, switches with it", async () => {
    const noCol = makeDb(false);
    const r1 = createPrimarySqlResolver();
    expect(await r1.ensure(noCol.db)).toBe(LEGACY_PRIMARY_SQL);
    const withCol = makeDb(true);
    const r2 = createPrimarySqlResolver();
    // Column alone is not enough: backfill must have completed.
    expect(await r2.ensure(withCol.db)).toBe(LEGACY_PRIMARY_SQL);
    await maybeMaintainPrimaryFlags(withCol.db);
    const r3 = createPrimarySqlResolver();
    expect(await r3.ensure(withCol.db)).toBe(FLAG_PRIMARY_SQL);
  });

  it("locked trigger runs once, then skips within 6h", async () => {
    const { sqlite, db } = makeDb(false);
    const first = await maybeMaintainPrimaryFlags(db);
    expect(first.skipped).toBe(false);
    expect(first.written).toBe(2);
    const second = await maybeMaintainPrimaryFlags(db);
    expect(second.skipped).toBe(true);
    expect(ids(sqlite, FLAG_PRIMARY_SQL)).toEqual(["1", "3", "4", "7"]);
  });

  it("maintenance self-heals schema on pre-migration DB", async () => {
    const { sqlite, db } = makeDb(false);
    const res = await maintainPrimaryFlags(db);
    expect(res.written).toBe(2);
    expect(ids(sqlite, FLAG_PRIMARY_SQL)).toEqual(["1", "3", "4", "7"]);
  });
});
