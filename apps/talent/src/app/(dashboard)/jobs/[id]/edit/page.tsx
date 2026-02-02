import { notFound } from "next/navigation";
import { getJob } from "@/actions/entities";
import { JobForm } from "../../components/job-form";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EditJobPage({ params }: Props) {
  const { id } = await params;
  const jobReqId = parseInt(id, 10);

  if (isNaN(jobReqId)) {
    notFound();
  }

  const job = await getJob(jobReqId);
  if (!job) {
    notFound();
  }

  return <JobForm job={job} />;
}
