"use client";

import { ApplicationDetails } from "@/components/application-details";

interface ApplicationData {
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
    candidateId: number;
    name: string;
    email: string;
    phone?: string | null;
    resumeText?: string | null;
  } | null;
  jobRequisition?: {
    jobReqId: number;
    title: string;
    department?: string | null;
    jobText?: string | null;
  } | null;
}

interface Props {
  application: ApplicationData;
}

export function ApplicationDetailClient({ application }: Props) {
  const candidate = application.candidate;
  const job = application.jobRequisition;

  return (
    <ApplicationDetails
      candidate={{
        candidateId: candidate?.candidateId || 0,
        name: candidate?.name || application.candidateName,
        email: candidate?.email || application.candidateEmail,
        phone: candidate?.phone,
        resumeText: candidate?.resumeText || null,
      }}
      job={{
        jobReqId: job?.jobReqId || application.jobReqId || 0,
        title: job?.title || application.jobTitle || "Unknown Job",
        department: job?.department || null,
        jobText: job?.jobText || null,
      }}
      application={{
        applicationId: application.applicationId,
        status: application.status,
        appliedAt: application.appliedAt,
        applicationText: application.applicationText,
      }}
      closePath="/pipeline"
      useServerAction
    />
  );
}
