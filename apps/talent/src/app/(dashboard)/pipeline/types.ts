export type Application = {
  applicationId: number;
  candidateId: number | null;
  candidateName: string | null;
  candidateEmail: string | null;
  jobReqId: number | null;
  jobTitle: string | null;
  applicationText: string | null;
  status: string | null;
  appliedAt: Date | null;
  candidate?: {
    name: string;
    email: string;
    phone?: string | null;
    resumeText?: string | null;
  } | null;
  jobRequisition?: {
    title: string;
    department?: string | null;
    jobText?: string | null;
  } | null;
};
