import { MasterDetailLayout } from "@repo/ui/components/layouts/master-detail-layout";
import { JobList } from "./components/job-list";
import { getJobs } from "@/actions/entities";

export default async function JobsLayout({ children }: { children: React.ReactNode }) {
  const jobs = await getJobs();

  return (
    <MasterDetailLayout master={<JobList initialJobs={jobs as any[]} />} basePath="/jobs">
      {children}
    </MasterDetailLayout>
  );
}
