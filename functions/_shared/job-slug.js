// Clean job slugs (Isaac, 2026-12-31): new jobs get
// /job/<title>-<company> with NO random suffix. Only when that exact
// slug already exists do we append -2, -3, ... Existing job URLs are
// never rewritten.

function slugPart(value, max) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}

/** "Technical Support Specialist" + "Acme Inc." -> "technical-support-specialist-acme-inc" (max ~90 chars) */
export function cleanJobSlug(title, company) {
  const companyPart = slugPart(company, 29);
  const titlePart = slugPart(title, companyPart ? 60 : 90) || "job";
  return companyPart ? `${titlePart}-${companyPart}` : titlePart;
}

function pickFreeSlug(base, taken) {
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
}

/**
 * Resolve unique clean slugs for a batch of new jobs.
 * One indexed IN lookup per 50 distinct bases; variant (-2, -3...)
 * lookups only for bases that already exist. Slugs reserved earlier
 * in the same batch count as taken, so duplicates inside one batch
 * also get numbered. Lookup failure falls back to in-batch
 * reservation only (never lose jobs over slug bookkeeping).
 */
export async function resolveJobSlugs(db, jobs) {
  const bases = jobs.map((j) => cleanJobSlug(j.title, j.company));
  const taken = new Set();
  try {
    const distinct = [...new Set(bases)];
    for (let i = 0; i < distinct.length; i += 50) {
      const chunk = distinct.slice(i, i + 50);
      const { results } = await db
        .prepare(`SELECT slug FROM jobs WHERE slug IN (${chunk.map(() => "?").join(",")})`)
        .bind(...chunk)
        .all();
      for (const r of results) taken.add(r.slug);
    }
    // For bases already in D1, fetch existing numbered variants too.
    const colliding = distinct.filter((b) => taken.has(b));
    for (const base of colliding) {
      const { results } = await db
        // Indexed range probe on jobs_slug, never LIKE (2027-01-02:
        // slug LIKE = 391M rows read). '-'..'.' brackets base- variants.
        .prepare("SELECT slug FROM jobs WHERE slug>=? AND slug<?")
        .bind(`${base}-`, `${base}.`)
        .all();
      for (const r of results) {
        if (/^-\d+$/.test(r.slug.slice(base.length))) taken.add(r.slug);
      }
    }
  } catch (e) {
    console.warn("slug lookup failed, using in-batch reservation:", e?.message || e);
  }
  return bases.map((base) => {
    const slug = pickFreeSlug(base, taken);
    taken.add(slug);
    return slug;
  });
}

/** Single-job convenience (featured/manual listings). */
export async function uniqueJobSlug(db, title, company) {
  const [slug] = await resolveJobSlugs(db, [{ title, company }]);
  return slug;
}
