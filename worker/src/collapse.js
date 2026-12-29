// Per-country duplicate collapse + staffing/aggregator caps.
//
// Some boards post the same role once per country/state (Bjakcareer:
// ~19 copies of each title, descriptions ~99% identical; Gotham
// Enterprises / Allara: same licensed role per city/state). Those are
// ONE job with many eligibility labels, not 19 jobs. We collapse a
// company+title group only when descriptions are near-identical
// (token Jaccard >= 0.85 vs the keeper), so genuinely distinct roles
// that share a title (different teams, different staffing clients —
// e.g. Pavago's SDR roles, ~0.4 similarity) are never merged. Staffing
// boards are instead capped, newest first, so they cannot dominate
// the board. Merged listings keep every eligibility label in
// `location` (search/hub matching keeps working) and every direct
// apply link in `apply_variants` (members-only, gated in the API).

export const SIMILARITY_THRESHOLD = 0.85;
export const STAFFING_CAP = 100;
export const COMPANY_CAP = 300;

// Known staffing / recruiting / aggregator boards (slug or company
// name, normalised). Keyword match below catches new ones; this list
// covers brands whose name gives nothing away.
const STAFFING_KEYS = new Set([
  "pavago", "gotham enterprises", "gotham enterprises ltd",
  "20four7va", "hunt st", "clera",
]);
const STAFFING_KEYWORDS =
  /\b(staffing|recruiting|recruitment|talent solutions|virtual assistants?|outsourcing|headhunting|employment agency)\b/i;

export function normKey(s) {
  return String(s || "")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/\(remote\)/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

export function isStaffingBoard(board) {
  const slug = normKey(board?.slug);
  const name = normKey(board?.name || board?.company);
  if (STAFFING_KEYS.has(slug) || STAFFING_KEYS.has(name)) return true;
  return STAFFING_KEYWORDS.test(board?.name || board?.company || "");
}

export function boardCap(board) {
  return isStaffingBoard(board) ? STAFFING_CAP : COMPANY_CAP;
}

/** Eligibility label for one raw ATS location. */
export function eligibilityLabel(location) {
  const raw = String(location || "").replace(/\s+/g, " ").trim();
  if (!raw) return null;
  const parts = raw.split(",").map((p) => p.trim()).filter(Boolean);
  // "Knoxville, Tennessee, United States" -> "Tennessee, United States"
  // (city is not an eligibility boundary; state/country is).
  if (parts.length >= 3) return parts.slice(1).join(", ");
  return raw;
}

function descTokens(desc) {
  return new Set(normKey(desc).split(" ").filter((w) => w.length > 2));
}

export function descriptionSimilarity(a, b) {
  const A = descTokens(a), B = descTokens(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

/**
 * Merge a cluster of duplicate variants into the keeper job.
 * Returns { location, apply_variants } — labels deduped, plain
 * "Remote" dropped when real places exist, every variant's direct
 * apply link preserved.
 */
export function mergeVariants(variants) {
  const labels = [];
  const seenLabel = new Set();
  const applyVariants = [];
  const seenVariant = new Set();
  for (const v of variants) {
    const prior = Array.isArray(v.apply_variants) ? v.apply_variants : [];
    const entries = prior.length
      ? prior
      : [{ location: v.location || null, url: v.url || v.apply_url || null }];
    for (const e of entries) {
      const label = eligibilityLabel(e.location);
      if (label && !seenLabel.has(label.toLowerCase())) {
        seenLabel.add(label.toLowerCase());
        labels.push(label);
      }
      const key = `${label || ""}|${e.url || ""}`;
      if (e.url && !seenVariant.has(key)) {
        seenVariant.add(key);
        applyVariants.push({ location: label, url: e.url });
      }
    }
  }
  const places = labels.filter((l) => !/^remote$/i.test(l));
  const use = places.length ? places : labels;
  let location = use.slice(0, 40).join(", ");
  if (location.length > 600) location = location.slice(0, 600).replace(/,[^,]*$/, "");
  return { location: location || null, apply_variants: applyVariants };
}

/**
 * Collapse fetched jobs: group by company+title, cluster by
 * description similarity. Keeper is deterministic (smallest
 * external_id) so ingestion and the DB pass agree and slugs stay
 * stable. Each returned job gains `variant_external_ids`.
 */
export function collapseJobs(jobs) {
  const groups = new Map();
  for (const j of jobs) {
    const key = `${normKey(j.company)}|${normKey(j.title)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(j);
  }
  const out = [];
  for (const group of groups.values()) {
    if (group.length === 1) {
      out.push({ ...group[0], variant_external_ids: [] });
      continue;
    }
    const sorted = [...group].sort((a, b) =>
      String(a.external_id).localeCompare(String(b.external_id)));
    const clusters = [];
    for (const j of sorted) {
      const cluster = clusters.find(
        (c) => descriptionSimilarity(c[0].description, j.description) >= SIMILARITY_THRESHOLD
      );
      if (cluster) cluster.push(j);
      else clusters.push([j]);
    }
    for (const cluster of clusters) {
      const keeper = cluster[0];
      if (cluster.length === 1) {
        out.push({ ...keeper, variant_external_ids: [] });
        continue;
      }
      const merged = mergeVariants(cluster);
      out.push({
        ...keeper,
        location: merged.location || keeper.location,
        apply_variants: merged.apply_variants,
        variant_external_ids: cluster.slice(1).map((v) => v.external_id),
        collapsed_count: cluster.length,
      });
    }
  }
  return out;
}

/** Cap a board's publishable jobs, newest first. */
export function capJobs(jobs, board) {
  const cap = boardCap(board);
  if (jobs.length <= cap) return { kept: jobs, capped: 0 };
  const sorted = [...jobs].sort((a, b) =>
    String(b.posted_at || "").localeCompare(String(a.posted_at || "")));
  return { kept: sorted.slice(0, cap), capped: jobs.length - cap };
}

// ---------------------------------------------------------------------------
// DB pass over already-live rows. Bounded by group count so it can run
// inside fetch slices / the Buffer cron; the daily archive task runs
// it with a large bound. Archives duplicate variants (Closed page + IndexNow
// handled by caller via returned urls) and excess over caps.
// ---------------------------------------------------------------------------

export async function collapseExisting(db, { maxGroups = 25, nowIso = new Date().toISOString() } = {}) {
  const { results: groups } = await db.prepare(
    `SELECT lower(company) AS c, lower(title) AS t, COUNT(*) AS n
     FROM jobs
     WHERE archived_at IS NULL AND (source IS NULL OR source <> 'user_submission')
     GROUP BY c, t HAVING n > 1 ORDER BY n DESC LIMIT ?`
  ).bind(maxGroups).all();

  let archived = 0, mergedGroups = 0;
  const goneUrls = [], keeperUrls = [];

  for (const g of groups) {
    const { results: rows } = await db.prepare(
      `SELECT id, slug, title, company, location, description, apply_url, url,
              source, external_id, is_featured, apply_variants
       FROM jobs
       WHERE archived_at IS NULL AND lower(company) = ? AND lower(title) = ?
         AND (source IS NULL OR source <> 'user_submission')
       ORDER BY is_featured DESC, external_id ASC`
    ).bind(g.c, g.t).all();
    if (rows.length < 2) continue;
    for (const r of rows) {
      try { r.apply_variants = r.apply_variants ? JSON.parse(r.apply_variants) : null; }
      catch { r.apply_variants = null; }
    }
    const clusters = [];
    for (const r of rows) {
      const cluster = clusters.find(
        (c) => descriptionSimilarity(c[0].description, r.description) >= SIMILARITY_THRESHOLD
      );
      if (cluster) cluster.push(r);
      else clusters.push([r]);
    }
    for (const cluster of clusters) {
      if (cluster.length < 2) continue;
      const keeper = cluster[0];
      const merged = mergeVariants(cluster);
      // Skip the keeper rewrite when the merge changed nothing.
      await db.prepare(
        `UPDATE jobs SET location = ?, apply_variants = ?, updated_at = ?
         WHERE id = ? AND (location IS NOT ? OR apply_variants IS NOT ?)`
      ).bind(merged.location, JSON.stringify(merged.apply_variants), nowIso, keeper.id,
        merged.location, JSON.stringify(merged.apply_variants)).run();
      keeperUrls.push(`https://eplicant.com/job/${keeper.slug || keeper.id}`);
      mergedGroups++;
      const dupIds = cluster.slice(1).map((r) => r.id);
      for (let i = 0; i < dupIds.length; i += 50) {
        const chunk = dupIds.slice(i, i + 50);
        const ph = chunk.map(() => "?").join(",");
        const r = await db.prepare(
          `UPDATE jobs SET archived_at = ?, closed_at = ?, updated_at = ?
           WHERE archived_at IS NULL AND id IN (${ph})`
        ).bind(nowIso, nowIso, nowIso, ...chunk).run();
        archived += r?.meta?.changes ?? 0;
      }
      for (const r of cluster.slice(1)) goneUrls.push(`https://eplicant.com/job/${r.slug || r.id}`);
    }
  }
  return { groups_checked: groups.length, merged_groups: mergedGroups, archived, goneUrls, keeperUrls };
}

/** Archive live listings beyond per-company caps (staffing 100, else 300). */
export async function capExisting(db, { nowIso = new Date().toISOString() } = {}) {
  const { results: companies } = await db.prepare(
    `SELECT company, COUNT(*) AS n FROM jobs
     WHERE archived_at IS NULL AND (source IS NULL OR source <> 'user_submission')
     GROUP BY company HAVING n > ? ORDER BY n DESC`
  ).bind(STAFFING_CAP).all();

  let archived = 0;
  const goneUrls = [], cappedCompanies = [];
  for (const row of companies) {
    const cap = boardCap({ name: row.company });
    if (row.n <= cap) continue;
    const { results: excess } = await db.prepare(
      `SELECT id, slug FROM jobs
       WHERE archived_at IS NULL AND company = ?
         AND (source IS NULL OR source <> 'user_submission')
       ORDER BY is_featured DESC, posted_at DESC, created_at DESC
       LIMIT -1 OFFSET ?`
    ).bind(row.company, cap).all();
    if (!excess.length) continue;
    cappedCompanies.push({ company: row.company, live: row.n, cap, archived: excess.length });
    for (let i = 0; i < excess.length; i += 50) {
      const chunk = excess.slice(i, i + 50);
      const ph = chunk.map(() => "?").join(",");
      const r = await db.prepare(
        `UPDATE jobs SET archived_at = ?, closed_at = ?, updated_at = ?
         WHERE archived_at IS NULL AND id IN (${ph})`
      ).bind(nowIso, nowIso, nowIso, ...chunk.map((j) => j.id)).run();
      archived += r?.meta?.changes ?? 0;
    }
    for (const r of excess) goneUrls.push(`https://eplicant.com/job/${r.slug || r.id}`);
  }
  return { archived, goneUrls, cappedCompanies };
}
