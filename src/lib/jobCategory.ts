import { REMOTE_CATEGORIES, type RemoteCategory } from "@/data/remoteCategories";
import type { Job } from "@/types/job";

const GENERIC = new Set(["", "jobs", "job", "remote", "other", "general", "uncategorized"]);

/** Category evidence: keep a real employer category; replace generic ATS
 * buckets ("jobs") with the title-matched hub category used by SSR. */
export function jobCategory(job: Pick<Job, "title" | "category">): RemoteCategory | null {
  const raw = String(job.category ?? "").trim();
  const bySlugOrName = REMOTE_CATEGORIES.find(
    (c) => c.slug === raw.toLowerCase() || c.name.toLowerCase() === raw.toLowerCase(),
  );
  if (bySlugOrName) return bySlugOrName;
  const title = String(job.title ?? "").toLowerCase();
  const inferred = REMOTE_CATEGORIES.find((c) =>
    c.titleTerms.some((term) => title.includes(term.toLowerCase())),
  );
  if (inferred) return inferred;
  return null;
}

export function jobCategoryLabel(job: Pick<Job, "title" | "category">): string | null {
  const category = jobCategory(job);
  if (category) return category.name;
  const raw = String(job.category ?? "").trim();
  return GENERIC.has(raw.toLowerCase()) ? null : raw;
}
