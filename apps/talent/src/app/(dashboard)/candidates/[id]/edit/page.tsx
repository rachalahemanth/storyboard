import { notFound } from "next/navigation";
import { getCandidate } from "@/actions/entities";
import { CandidateForm } from "../../components/candidate-form";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EditCandidatePage({ params }: Props) {
  const { id } = await params;
  const candidateId = parseInt(id, 10);

  if (isNaN(candidateId)) {
    notFound();
  }

  const candidate = await getCandidate(candidateId);
  if (!candidate) {
    notFound();
  }

  return <CandidateForm candidate={candidate} />;
}
