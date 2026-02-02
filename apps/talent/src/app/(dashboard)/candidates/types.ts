export type Candidate = {
  candidateId: number;
  name: string;
  email: string;
  phone: string | null;
  resumeText: string | null;
  createdAt: Date | null;
  _score?: number;
};

export type Application = {
  applicationId: number;
  candidateId: number | null;
  jobReqId: number | null;
  jobTitle: string | null;
  status: string | null;
  appliedAt: Date | null;
  jobRequisition?: { title: string; department?: string | null } | null;
};

export type MatchedJob = {
  jobReqId: number;
  title: string;
  department: string | null;
  status: string | null;
  _score?: number;
};
