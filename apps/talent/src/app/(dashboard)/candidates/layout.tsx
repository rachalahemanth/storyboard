import { MasterDetailLayout } from "@repo/ui/components/layouts/master-detail-layout";
import { CandidateList } from "./components/candidate-list";
import { getCandidates } from "@/actions/entities";

export default async function CandidatesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const candidates = await getCandidates();

  return (
    <MasterDetailLayout
      master={<CandidateList initialCandidates={candidates as any[]} />}
      basePath="/candidates"
    >
      {children}
    </MasterDetailLayout>
  );
}
