import { notFound } from "next/navigation";
import { getCandidate, getApplications } from "@/actions/entities";
import { CandidateDetailClient } from "./candidate-detail-client";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}

export default async function CandidateDetailPage({
  params,
  searchParams,
}: Props) {
  const { id } = await params;
  const { tab = "resume" } = await searchParams;

  const candidateId = parseInt(id, 10);
  if (isNaN(candidateId)) {
    notFound();
  }

  const candidate = await getCandidate(candidateId);
  if (!candidate) {
    notFound();
  }

  // Fetch applications for this candidate
  const allApplications = await getApplications();
  const applications = allApplications.filter(
    (app) => app.candidateId === candidateId
  );

  return (
    <CandidateDetailClient
      candidate={candidate}
      applications={applications}
      initialTab={tab}
    />
  );
}
