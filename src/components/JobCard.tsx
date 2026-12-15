import { JobRow } from "@/components/JobRow";
import type { Job } from "@/types/job";
/** @deprecated Use JobRow — kept as a thin alias for legacy imports. */
export function JobCard({ job }: { job: Job }) { return <JobRow job={job} />; }
