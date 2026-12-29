// Permanent company directory (Isaac, 2026-12-24): a company stays listed
// after its last job expires. Jobs still expire/archive/delete normally;
// this table is the durable record, backfilled from every history source
// available (all job rows incl. archived/expired, enrichment seed,
// company profiles/founders/HR, paid listings, snapshot, ATS boards that
// previously produced remote jobs) and topped up whenever seen again.

/**
 * ATS placeholder entities, not employers: UUIDs, generic job-post buckets
 * ("Third-Party Job Posts"), test/demo accounts and vendor-host names
 * derived from a Workday board slug ("Alteryx Wd108 Myworkdayjobs
 * Com~Alteryxcareers"). Real names that merely contain those words
 * (TestGorilla, Third and Grove, Workday) are kept.
 */
export function isJunkCompanyName(name) {
  const v = String(name ?? "").trim();
  if (!v) return true;
  // UUID anywhere in the name (hyphen, space or slug form), not only alone.
  if (/[0-9a-f]{8}[- ][0-9a-f]{4}[- ][0-9a-f]{4}[- ][0-9a-f]{4}[- ][0-9a-f]{12}/i.test(v)) return true;
  if (/^[0-9a-f]{24,}$/i.test(v.replace(/[-_ ]/g, ""))) return true;
  // Vendor host / board-slug names, never an employer display name.
  if (/myworkday(jobs)?/i.test(v) || /\bwd\d+\b[^a-z0-9]+[a-z0-9.-]*\bcom\b/i.test(v)) return true;
  const words = v.toLowerCase().replace(/[-_~.]+/g, " ").replace(/\s+/g, " ").trim();
  const compact = words.replace(/ /g, "");
  // Numeric-only board ids ("84674", "123 456") are not employers; real
  // digit-led brands (3M, 7-Eleven, 23andMe) carry letters and survive.
  if (/^[\d\s.,-]+$/.test(v)) return true;
  // ATS internal boards: employee-referral, prospect/talent-pool and
  // candidate-experience buckets, incl. concatenated slug names
  // (Referralsuseonly, Ssreferrals, Rithumliboard, qualitygroup).
  if (/(referrals?useonly|referralonly|employeereferrals?|referrals?board|referrals?portal)/.test(compact)) return true;
  if (/^[a-z]{0,3}referrals$/.test(compact)) return true;
  if (/^(candidate experience|candidate experience team|talent pool|future opportunities|general application|prospects?|talent community)$/.test(words)) return true;
  if (/\b(prospects|talent pool|future opportunities|general application)$/.test(words)) return true;
  if (/(liboard|jobboard|careersboard)$/.test(compact)) return true;
  if (v.toLowerCase() === "qualitygroup") return true;
  if (/^(third party|3rd party)\b/.test(words)) return true;
  if (/^(test|testing|demo|sample|example|placeholder)( company| co| corp| inc| llc| account| employer| job| jobs| posting| post| posts)?$/.test(words)) return true;
  if (/^(test|demo|sample)\d+$/.test(words.replace(/ /g, ""))) return true;
  if (/^(job posts?|jobs?|careers?|company|unknown|confidential|stealth|n\/?a|null|undefined)$/.test(words)) return true;
  return false;
}

/** True permanent-directory count: non-junk rows only, so the headline
 * number agrees with the filtered /companies list (raw COUNT(*) included
 * placeholder rows). Reads names only; never triggers the backfill. */
let directoryCountCache = { at: 0, value: null };
export async function countDirectoryCompanies(db) {
  // 5-minute in-isolate memo: this scans every company name, and the
  // directory count does not need second-level freshness.
  if (directoryCountCache.value !== null && Date.now() - directoryCountCache.at < 300000) {
    return directoryCountCache.value;
  }
  const { results } = await db.prepare("SELECT name FROM companies").all();
  const value = (results ?? []).filter((c) => !isJunkCompanyName(c.name)).length;
  directoryCountCache = { at: Date.now(), value };
  return value;
}

export function companySlug(name) {
  return String(name ?? "")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "company";
}

/**
 * Favicon URL for a company's own website (paid listings submit a website,
 * not a logo upload). DuckDuckGo's icon service finds icons declared in
 * the page head and 404s on unknown domains, so the client falls back to
 * its initials tile instead of showing a generic globe.
 */
export function websiteFaviconUrl(website) {
  const raw = String(website ?? "").trim();
  if (!raw) return null;
  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (!host.includes(".") || host.split(".").some((label) => !label)) return null;
  return `https://icons.duckduckgo.com/ip3/${host}.ico`;
}

export const COMPANIES_TABLE_SQL = `CREATE TABLE IF NOT EXISTS companies(
 slug TEXT PRIMARY KEY,name TEXT NOT NULL,company_logo TEXT,
 first_seen_at TEXT,last_seen_at TEXT,source TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`;

let readyPromise = null;

async function insertMissing(db, rows, source) {
  const clean = [];
  const seen = new Set();
  for (const r of rows ?? []) {
    const name = String(r?.company ?? r?.name ?? "").trim();
    if (!name || isJunkCompanyName(name)) continue;
    const slug = r.slug && /^[a-z0-9-]+$/.test(r.slug) ? r.slug : companySlug(name);
    if (seen.has(slug)) continue;
    seen.add(slug);
    clean.push({ slug, name, logo: r.company_logo ?? r.logo ?? null,
      first: r.first_seen_at ?? null, last: r.last_seen_at ?? r.latest ?? null });
  }
  for (let i = 0; i < clean.length; i += 100) {
    await db.batch(clean.slice(i, i + 100).map((c) => db.prepare(
      `INSERT INTO companies(slug,name,company_logo,first_seen_at,last_seen_at,source)
       VALUES(?,?,?,?,?,?)
       ON CONFLICT(slug) DO UPDATE SET
         company_logo=COALESCE(companies.company_logo,excluded.company_logo),
         last_seen_at=MAX(COALESCE(companies.last_seen_at,''),COALESCE(excluded.last_seen_at,''))
       -- Cost audit 2026-12-29: ensureCompanies re-runs per Pages
       -- isolate; unchanged rows must not be rewritten each time.
       WHERE (companies.company_logo IS NULL AND excluded.company_logo IS NOT NULL)
          OR COALESCE(companies.last_seen_at,'') < COALESCE(excluded.last_seen_at,'')`
    ).bind(c.slug, c.name, c.logo, c.first, c.last, source)));
  }
  return clean.length;
}

async function optionalRows(db, sql) {
  try { return (await db.prepare(sql).all()).results ?? []; } catch { return []; }
}

/** Create + backfill/sync the permanent directory. Never deletes.
 * seedCompanies = [{company|name, slug?, company_logo?}] from bundled
 * enrichment/snapshot data the caller already has.
 *
 * Cost emergency 2026-12-29: billing proved INSERT INTO companies ran
 * 91.85M times in 7 days (~11M rows written/day). Root cause: the old
 * memo was a WeakMap keyed by env.DB, whose object identity changes
 * per request, so this full backfill (~25k upserts) re-ran on request
 * after request. Now: module-level memo per isolate AND a DB-side
 * marker so the backfill itself runs at most weekly across all
 * isolates. New companies still arrive via worker fetch inserts and
 * rememberCompany; this backfill only recovers history. */
export function ensureCompanies(db, seedCompanies = []) {
  if (!db) return Promise.resolve();
  if (!readyPromise) {
    readyPromise = (async () => {
      await db.prepare(COMPANIES_TABLE_SQL).run();
      try {
        const marker = await db.prepare(
          "SELECT completed_at FROM directory_backfill_state WHERE id = 1"
        ).first();
        if (marker?.completed_at &&
            Date.now() - Date.parse(marker.completed_at) < 7 * 24 * 60 * 60 * 1000) {
          return;
        }
        if (!marker?.completed_at) {
          // 2026-12-29 outage: marker table absent on an already-built
          // directory made every stats/companies read launch the full
          // ~25k backfill, overload D1, and fall back to the 2,000-job
          // snapshot. Populated directory = backfill already done:
          // stamp the marker and return, never rebuild on a read.
          const existing = await db.prepare(
            "SELECT COUNT(*) n FROM companies").first();
          if ((existing?.n ?? 0) > 100) {
            await db.prepare(
              "CREATE TABLE IF NOT EXISTS directory_backfill_state(id INTEGER PRIMARY KEY, completed_at TEXT NOT NULL)"
            ).run();
            await db.prepare(
              `INSERT INTO directory_backfill_state(id, completed_at) VALUES(1, ?)
               ON CONFLICT(id) DO UPDATE SET completed_at = excluded.completed_at`
            ).bind(new Date().toISOString()).run();
            return;
          }
        }
      } catch (e) {
        // Overload/missing-table on the marker check must not launch a
        // heavy backfill into an already struggling D1.
        if (/overloaded|too many resources/i.test(String(e?.message || e))) return;
        const existing = await db.prepare(
          "SELECT COUNT(*) n FROM companies").first().catch(() => null);
        if ((existing?.n ?? 0) > 100) return;
      }
      // 1. Every job row still in D1, live or archived/expired (pending
      // unpaid user submissions excluded until paid).
      await insertMissing(db, await optionalRows(db,
        `SELECT company,MAX(company_logo) company_logo,
                MIN(created_at) first_seen_at,
                MAX(COALESCE(last_seen_at,updated_at,created_at)) last_seen_at
         FROM jobs
         WHERE TRIM(company)<>''
           AND (source IS NULL OR source NOT IN ('himalayas','seed'))
           AND (listing_type IS NULL OR listing_type<>'opportunity')
           AND NOT (source='user_submission' AND COALESCE(payment_status,'pending')='pending')
         GROUP BY company`), "jobs");
      // 2. Bundled seed/history (enrichment seed, snapshot companies):
      // companies researched/listed before, even if no job row remains.
      await insertMissing(db, seedCompanies, "seed");
      // 3. Enrichment tables in D1.
      await insertMissing(db, await optionalRows(db,
        "SELECT company,slug FROM company_profiles"), "company_profiles");
      await insertMissing(db, await optionalRows(db,
        "SELECT DISTINCT company FROM company_founders"), "company_founders");
      await insertMissing(db, await optionalRows(db,
        "SELECT DISTINCT company FROM company_hiring_managers"), "company_hiring_managers");
      // 4. Companies that paid for a listing at some point. Their logo is
      // the favicon of the website submitted with the listing (fills in
      // only where no logo is stored yet).
      const paidListings = await optionalRows(db,
        "SELECT name AS company, website_url FROM sponsored_listings WHERE paid_at IS NOT NULL");
      await insertMissing(db, paidListings.map((r) => ({
        ...r, company_logo: websiteFaviconUrl(r.website_url),
      })), "paid_listing");
      // 5. ATS boards that previously produced remote jobs (their job rows
      // may already be deleted; the board record is the history).
      await insertMissing(db, await optionalRows(db,
        `SELECT company_name AS company,last_success_at AS last_seen_at
         FROM ats_boards WHERE COALESCE(remote_jobs_last,0)>0`), "ats_board_history");
      // 6. Purge placeholder rows inserted before the junk filter existed
      // (Third-Party/UUID/test/MyWorkday buckets). Real companies are
      // never deleted; only names that are not employers go, so raw and
      // filtered counts converge on the true directory size.
      const junkSlugs = (await optionalRows(db, "SELECT slug,name FROM companies"))
        .filter((c) => isJunkCompanyName(c.name)).map((c) => c.slug);
      for (let i = 0; i < junkSlugs.length; i += 100) {
        const chunk = junkSlugs.slice(i, i + 100);
        await db.prepare(
          `DELETE FROM companies WHERE slug IN (${chunk.map(() => "?").join(",")})`
        ).bind(...chunk).run();
      }
      await db.prepare(
        "CREATE TABLE IF NOT EXISTS directory_backfill_state(id INTEGER PRIMARY KEY, completed_at TEXT NOT NULL)"
      ).run();
      await db.prepare(
        `INSERT INTO directory_backfill_state(id, completed_at) VALUES(1, ?)
         ON CONFLICT(id) DO UPDATE SET completed_at = excluded.completed_at`
      ).bind(new Date().toISOString()).run();
    })().catch((e) => { readyPromise = null; throw e; });
  }
  return readyPromise;
}

/** Record one company as permanent (paid job/company listing publish). */
export async function rememberCompany(db, name, logo = null) {
  if (!db || !String(name ?? "").trim() || isJunkCompanyName(name)) return;
  await db.prepare(COMPANIES_TABLE_SQL).run();
  await insertMissing(db, [{ company: name, company_logo: logo,
    last_seen_at: new Date().toISOString() }], "listing");
}
