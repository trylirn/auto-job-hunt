import { useSimilarJobs } from "@/hooks/useJobs";
import { JobRow, JobRowSkeleton, isWorldwide } from "@/components/JobRow";
import type { Job } from "@/types/job";

export const SimilarJobs = ({ job }: { job: Job }) => {
  const { data: similarJobs, isLoading } = useSimilarJobs(job);
  if (isLoading) {
    return (
      <section className="mt-12" aria-label="More roles like this">
        <h2 className="mb-4 text-[1.375rem] text-ink">More roles like this</h2>
        <div className="job-list">{Array.from({ length: 3 }).map((_, i) => <JobRowSkeleton key={i} />)}</div>
      </section>
    );
  }
  if (!similarJobs?.length) return null;
  const sorted = [...similarJobs].sort(
    (a, b) => Number(isWorldwide(b.location)) - Number(isWorldwide(a.location))
  );
  return (
    <section className="mt-12" aria-label="More roles like this">
      <h2 className="mb-4 text-[1.375rem] text-ink">More roles like this</h2>
      <div className="job-list">
        {sorted.map((j) => <JobRow key={j.id} job={j} />)}
      </div>
    </section>
  );
};
