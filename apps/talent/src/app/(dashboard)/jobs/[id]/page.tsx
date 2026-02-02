import { notFound } from "next/navigation";
import { getJob, getApplications } from "@/actions/entities";
import { JobDetailClient } from "./job-detail-client";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}

export default async function JobDetailPage({
  params,
  searchParams,
}: Props) {
  const { id } = await params;
  const { tab = "description" } = await searchParams;

  const jobReqId = parseInt(id, 10);
  if (isNaN(jobReqId)) {
    notFound();
  }

  const job = await getJob(jobReqId);
  if (!job) {
    notFound();
  }

  // Fetch applications for this job
  const allApplications = await getApplications();
  const applications = allApplications.filter(
    (app) => app.jobReqId === jobReqId
  );

  return (
    <JobDetailClient
      job={job}
      applications={applications}
      initialTab={tab}
    />
  );
}
