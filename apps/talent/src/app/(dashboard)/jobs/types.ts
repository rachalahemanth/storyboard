export type Job = {
  jobReqId: number;
  title: string;
  department: string | null;
  jobText: string | null;
  status: string | null;
  organizationId: string | null;
  createdById: number | null;
  createdByName: string | null;
  createdAt: Date | null;
  updatedById: number | null;
  updatedByName: string | null;
  updatedAt: Date | null;
  _score?: number;
};

export type Application = {
  applicationId: number;
  candidateId: number | null;
  candidateName: string | null;
  candidateEmail: string | null;
  jobReqId: number | null;
  jobTitle: string | null;
  status: string | null;
  appliedAt: Date | null;
  candidate?: {
    name: string;
    email: string;
    phone?: string | null;
    resumeText?: string | null;
  } | null;
};

export type CandidateMatch = {
  candidateId: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  resumeText: string | null;
  createdAt: Date | null;
  _score: number;
};
