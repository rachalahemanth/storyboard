import { notFound } from "next/navigation";
import { getApplication } from "@/actions/entities";
import { ApplicationDetailClient } from "./application-detail-client";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ appId: string }>;
}

export default async function PipelineDetailPage({ params }: Props) {
  const { appId } = await params;

  const applicationId = parseInt(appId, 10);
  if (isNaN(applicationId)) {
    notFound();
  }

  const application = await getApplication(applicationId);
  if (!application) {
    notFound();
  }

  return <ApplicationDetailClient application={application} />;
}
