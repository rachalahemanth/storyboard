"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { MessageResponse } from "@repo/ui/components/ai-elements/message";
import { DetailPanel } from "@repo/ui/components/layouts/detail-panel";
import { useTabState } from "@repo/ui/hooks/use-url-state";
import { getCandidateJobMatches } from "@/actions/search";
import { getJob } from "@/actions/entities";
import { getCandidateActivity, addCandidateNote } from "@/actions/context";
import { ActivityTimeline } from "@/components/activity-timeline";
import { ApplicationDetails, type Job as MatchJob } from "@/components/application-details";
import { ResponsiveTabs } from "@/components/responsive-tabs";
import { Badge } from "@repo/ui/components/ui/badge";
import { Button } from "@repo/ui/components/ui/button";
import {
  Mail,
  Phone,
  Pencil,
  FileText,
  Briefcase,
  Sparkles,
  Clock,
  Plus,
  Loader2,
  X,
} from "lucide-react";
import type { Candidate, Application, MatchedJob } from "../types";

interface Props {
  candidate: Candidate;
  applications: Application[];
  initialTab: string;
}

export function CandidateDetailClient({
  candidate,
  applications,
  initialTab,
}: Props) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useTabState(initialTab);
  const [matchedJobs, setMatchedJobs] = useState<MatchedJob[]>([]);
  const [isLoadingMatches, setIsLoadingMatches] = useState(false);

  // Match drawer state
  const [matchDrawerJob, setMatchDrawerJob] = useState<MatchJob | null>(null);

  // Fetch matching jobs when matches tab is selected
  useEffect(() => {
    if (activeTab === "matches" && matchedJobs.length === 0 && !isLoadingMatches) {
      setIsLoadingMatches(true);
      getCandidateJobMatches(candidate.candidateId, 10)
        .then((jobs) => setMatchedJobs(jobs as MatchedJob[]))
        .catch((err) => console.error("Failed to load matching jobs:", err))
        .finally(() => setIsLoadingMatches(false));
    }
  }, [activeTab, candidate.candidateId, matchedJobs.length, isLoadingMatches]);

  // Reset matches when candidate changes
  useEffect(() => {
    setMatchedJobs([]);
  }, [candidate.candidateId]);

  const initials = (candidate.name || "?")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleSelectApplication = (app: Application) => {
    router.push(`/pipeline/${app.applicationId}`);
  };

  const handleSelectMatch = async (job: MatchedJob) => {
    const fullJob = await getJob(job.jobReqId);
    if (!fullJob) return;
    setMatchDrawerJob({
      jobReqId: fullJob.jobReqId,
      title: fullJob.title,
      department: fullJob.department,
      jobText: fullJob.jobText,
      status: fullJob.status,
    });
  };

  return (
    <>
      <DetailPanel
        closePath="/candidates"
        width="xl"
      >
        <div className="p-4 space-y-4">
          {/* Header */}
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-full gradient-teal-blue flex items-center justify-center text-white text-sm font-medium shrink-0">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-semibold">{candidate.name || "Unknown"}</h2>
              <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" />
                  {candidate.email}
                </div>
                {candidate.phone && (
                  <div className="flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" />
                    {candidate.phone}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                <Link href={`/candidates/${candidate.candidateId}/edit`}>
                  <Pencil className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                <Link href="/candidates">
                  <X className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>

          {/* Tabs */}
          <ResponsiveTabs
            tabs={[
              { id: "resume", label: "Resume", icon: FileText },
              {
                id: "applications",
                label: "Applications",
                icon: Briefcase,
                count: applications.length,
              },
              {
                id: "matches",
                label: "Matches",
                icon: Sparkles,
                count: matchedJobs.length > 0 ? matchedJobs.length : undefined,
              },
              { id: "activity", label: "Activity", icon: Clock },
            ]}
            activeTab={activeTab}
            onTabChange={setActiveTab}
          />

          {/* Tab Content */}
          {activeTab === "resume" && (
            <div className="space-y-4">
              {candidate.resumeText ? (
                <div className="p-4 rounded-lg border bg-muted/30 text-sm">
                  <MessageResponse>{candidate.resumeText}</MessageResponse>
                </div>
              ) : (
                <div className="text-center py-6">
                  <FileText className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                  <p className="text-sm text-muted-foreground">No resume on file</p>
                  <Button size="sm" variant="outline" className="mt-3" asChild>
                    <Link href={`/candidates/${candidate.candidateId}/edit`}>
                      <Plus className="h-3.5 w-3.5 mr-1.5" />
                      Add Resume
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          )}

          {activeTab === "applications" && (
            <div className="space-y-2">
              {applications.length === 0 ? (
                <div className="text-center py-6">
                  <Briefcase className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                  <p className="text-sm text-muted-foreground">No applications yet</p>
                </div>
              ) : (
                applications.map((app) => (
                  <button
                    key={app.applicationId}
                    onClick={() => handleSelectApplication(app)}
                    className="w-full flex items-center justify-between p-2 rounded-md bg-muted/50 hover:bg-muted transition-colors text-left"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {app.jobRequisition?.title || app.jobTitle || "Unknown Job"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Applied{" "}
                        {app.appliedAt
                          ? new Date(app.appliedAt).toLocaleDateString()
                          : "—"}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        app.status === "hired"
                          ? "text-brand-teal border-brand-teal/30"
                          : app.status === "rejected"
                            ? "text-brand-coral border-brand-coral/30"
                            : app.status === "interviewing"
                              ? "text-brand-blue border-brand-blue/30"
                              : "text-brand-amber border-brand-amber/30"
                      }
                    >
                      {app.status || "pending"}
                    </Badge>
                  </button>
                ))
              )}
            </div>
          )}

          {activeTab === "matches" && (
            <div className="space-y-2">
              {isLoadingMatches ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Finding matching jobs...
                </div>
              ) : !candidate.resumeText ? (
                <div className="text-center py-6">
                  <FileText className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                  <p className="text-sm text-muted-foreground">
                    Add a resume to find matching jobs
                  </p>
                  <Button size="sm" variant="outline" className="mt-3" asChild>
                    <Link href={`/candidates/${candidate.candidateId}/edit`}>
                      <Plus className="h-3.5 w-3.5 mr-1.5" />
                      Add Resume
                    </Link>
                  </Button>
                </div>
              ) : matchedJobs.length === 0 ? (
                <div className="text-center py-6">
                  <Sparkles className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                  <p className="text-sm text-muted-foreground">No matching jobs found</p>
                </div>
              ) : (
                matchedJobs.map((job) => {
                  const score = job._score ?? 0;
                  const matchLevel = score >= 0.6 ? "Strong Fit" : score >= 0.35 ? "Good Fit" : "Potential";
                  return (
                  <button
                    key={job.jobReqId}
                    onClick={() => handleSelectMatch(job)}
                    className="w-full flex items-center justify-between p-2 rounded-md bg-muted/50 hover:bg-muted transition-colors text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{job.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {job.department || "No department"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge
                        variant="secondary"
                        className={`text-xs px-1.5 py-0 ${
                          matchLevel === "Strong Fit"
                            ? "bg-brand-teal/10 text-brand-teal"
                            : matchLevel === "Good Fit"
                              ? "bg-brand-amber/10 text-brand-amber"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {matchLevel}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={
                          job.status === "open"
                            ? "text-brand-teal border-brand-teal/30"
                            : job.status === "closed"
                              ? "text-brand-coral border-brand-coral/30"
                              : "text-brand-amber border-brand-amber/30"
                        }
                      >
                        {job.status || "draft"}
                      </Badge>
                    </div>
                  </button>
                  );
                })
              )}
            </div>
          )}

          {activeTab === "activity" && (
            <ActivityTimeline
              entityId={candidate.candidateId}
              entityType="candidate"
              createdAt={candidate.createdAt}
              fetchActivity={getCandidateActivity}
              addNote={addCandidateNote}
            />
          )}
        </div>
      </DetailPanel>

      {/* Application Details Overlay */}
      {matchDrawerJob && (
        <ApplicationDetails
          job={matchDrawerJob}
          candidate={{
            candidateId: candidate.candidateId,
            name: candidate.name,
            email: candidate.email,
            phone: candidate.phone,
            resumeText: candidate.resumeText,
            createdAt: candidate.createdAt,
          }}
          onClose={() => setMatchDrawerJob(null)}
        />
      )}
    </>
  );
}
