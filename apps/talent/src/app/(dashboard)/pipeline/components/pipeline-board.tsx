"use client";

import { useState, useEffect, useTransition } from "react";
import Link from "next/link";
import { getApplications, updateApplication } from "@/actions/entities";
import { searchCandidates, searchJobs } from "@/actions/search";
import { PIPELINE_STAGES, getStageFromStatus, type StageId } from "@/components/application-details";
import { Badge } from "@repo/ui/components/ui/badge";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { ScrollArea } from "@repo/ui/components/ui/scroll-area";
import {
  Brain,
  Briefcase,
  X,
  Loader2,
  Users,
  Clock,
  Plus,
  Sparkles,
} from "lucide-react";
import type { Application } from "../types";

// Generate consistent color for a job based on its ID
const JOB_COLORS = [
  "border-l-blue-500",
  "border-l-emerald-500",
  "border-l-purple-500",
  "border-l-amber-500",
  "border-l-rose-500",
  "border-l-cyan-500",
  "border-l-indigo-500",
  "border-l-orange-500",
  "border-l-teal-500",
  "border-l-pink-500",
];

function getJobColor(jobId: number | undefined | null): string {
  if (!jobId) return "border-l-gray-400";
  const index = Math.abs(jobId) % JOB_COLORS.length;
  return JOB_COLORS[index] ?? "border-l-gray-400";
}

// Candidate card component
function CandidateCard({
  application,
  onDragStart,
}: {
  application: Application;
  onDragStart: (e: React.DragEvent, app: Application) => void;
}) {
  const name = application.candidate?.name || application.candidateName || "Unknown";
  const initials = name
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const jobColor = getJobColor(application.jobReqId);

  return (
    <Link
      href={`/pipeline/${application.applicationId}`}
      className={`block group p-2 rounded-lg border border-l-2 ${jobColor} bg-card cursor-pointer transition-all hover:shadow-md overflow-hidden`}
      draggable
      onDragStart={(e) => onDragStart(e, application)}
    >
      <div className="flex items-start gap-2">
        <div className="h-8 w-8 rounded-full gradient-teal-blue flex items-center justify-center text-white text-xs font-medium shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0 overflow-hidden">
          <p className="text-xs text-muted-foreground truncate">{name}</p>
          <p className="text-sm font-medium truncate">
            {application.jobRequisition?.title || application.jobTitle || "No job"}
          </p>
        </div>
      </div>
    </Link>
  );
}

// Pipeline column component
function PipelineColumn({
  stage,
  applications,
  onDrop,
  isDragOver,
  onDragOver,
  onDragLeave,
  onDragStart,
}: {
  stage: (typeof PIPELINE_STAGES)[number];
  applications: Application[];
  onDrop: (stageId: StageId) => void;
  isDragOver: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDragStart: (e: React.DragEvent, app: Application) => void;
}) {
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    onDrop(stage.id);
  };

  return (
    <div
      className={`flex flex-col w-[280px] shrink-0 rounded-lg border overflow-hidden transition-colors ${isDragOver ? "border-brand-teal bg-brand-teal/5" : "bg-muted/30"
        }`}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={handleDrop}
    >
      <div className="flex items-center justify-between p-3 border-b shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-medium truncate">{stage.label}</span>
          <Badge variant="secondary" className="text-xs px-1.5 py-0 shrink-0">
            {applications.length}
          </Badge>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-2">
          {applications.map((app) => (
            <CandidateCard
              key={app.applicationId}
              application={app}
              onDragStart={onDragStart}
            />
          ))}
          {applications.length === 0 && (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
              <Users className="h-8 w-8 mb-2 opacity-30" />
              <p className="text-xs">No candidates</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

export function PipelineBoard() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dragOverStage, setDragOverStage] = useState<StageId | null>(null);
  const [draggedApplication, setDraggedApplication] = useState<Application | null>(null);
  const [isPending, startTransition] = useTransition();

  // Search state
  const [allApplications, setAllApplications] = useState<Application[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isShowingResults, setIsShowingResults] = useState(false);

  // Load applications
  useEffect(() => {
    getApplications().then((data) => {
      setApplications(data as Application[]);
      setAllApplications(data as Application[]);
      setIsLoading(false);
    });
  }, []);

  // Search handler
  const handleSearch = async () => {
    if (!search.trim()) {
      setApplications(allApplications);
      setSearchError(null);
      setIsShowingResults(false);
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    try {
      const [matchingCandidates, matchingJobs] = await Promise.all([
        searchCandidates(search, 50),
        searchJobs(search, 50),
      ]);

      const RELEVANCE_THRESHOLD = 0.15;
      const relevantCandidates = matchingCandidates.filter((c: any) => c._score >= RELEVANCE_THRESHOLD);
      const relevantJobs = matchingJobs.filter((j: any) => j._score >= RELEVANCE_THRESHOLD);

      const candidateIds = new Set(relevantCandidates.map((c: any) => c.candidateId));
      const jobIds = new Set(relevantJobs.map((j: any) => j.jobReqId));

      const filtered = allApplications.filter((app) =>
        (app.candidateId && candidateIds.has(app.candidateId)) ||
        (app.jobReqId && jobIds.has(app.jobReqId))
      );
      setApplications(filtered);
      setIsShowingResults(true);
    } catch (err) {
      console.error("Search error:", err);
      setSearchError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setIsSearching(false);
    }
  };

  const handleClearSearch = () => {
    setSearch("");
    setSearchError(null);
    setIsShowingResults(false);
    setApplications(allApplications);
  };

  // Group applications by stage
  const applicationsByStage = PIPELINE_STAGES.reduce(
    (acc, stage) => {
      acc[stage.id] = applications.filter((app) => getStageFromStatus(app.status) === stage.id);
      return acc;
    },
    {} as Record<StageId, Application[]>
  );

  // Handle stage change
  const handleStageChange = async (applicationId: number, newStage: StageId) => {
    const statusMap: Record<StageId, string> = {
      new: "active",
      screening: "screening",
      interviewing: "interviewing",
      offer: "offer",
      hired: "hired",
      rejected: "rejected",
    };

    startTransition(async () => {
      await updateApplication(applicationId, { status: statusMap[newStage] });
      const data = await getApplications();
      setAllApplications(data as Application[]);
      if (isShowingResults) {
        const currentAppIds = new Set(applications.map(a => a.applicationId));
        const filtered = (data as Application[]).filter(app =>
          currentAppIds.has(app.applicationId)
        );
        setApplications(filtered);
      } else {
        setApplications(data as Application[]);
      }
    });
  };

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, app: Application) => {
    setDraggedApplication(app);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, stageId: StageId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverStage(stageId);
  };

  const handleDragLeave = () => {
    setDragOverStage(null);
  };

  const handleDrop = (stageId: StageId) => {
    if (draggedApplication && getStageFromStatus(draggedApplication.status) !== stageId) {
      handleStageChange(draggedApplication.applicationId, stageId);
    }
    setDraggedApplication(null);
    setDragOverStage(null);
  };

  // Stats
  const totalApplications = applications.length;
  const activeApplications = applications.filter(
    (a) => !["rejected", "hired"].includes(getStageFromStatus(a.status))
  ).length;

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="h-12 w-12 rounded-full gradient-teal-blue flex items-center justify-center animate-pulse mx-auto">
            <Brain className="h-6 w-6 text-white" />
          </div>
          <p className="text-sm text-muted-foreground">Loading pipeline...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-w-0">
      <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4" />
            <h1 className="text-base font-semibold">Pipeline</h1>
          </div>

          <div className="relative flex items-center">
            {isSearching ? (
              <Loader2 className="absolute left-2.5 h-3.5 w-3.5 text-brand-teal animate-spin z-10" />
            ) : (
              <Sparkles className="absolute left-2.5 h-3.5 w-3.5 text-brand-teal z-10" />
            )}
            {isShowingResults && !isSearching ? (
              <div className="flex items-center w-64 h-9 rounded-md border border-input bg-background px-2 pl-8 gap-2">
                <input
                  placeholder="Refine search..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSearch();
                  }}
                  className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
                <Badge variant="secondary" className="flex items-center gap-1 px-2 py-0.5 bg-brand-teal/10 shrink-0">
                  <Sparkles className="h-3 w-3 text-brand-teal" />
                  <span className="text-xs text-brand-teal">{totalApplications}</span>
                  <button
                    onClick={handleClearSearch}
                    className="ml-0.5 hover:bg-brand-teal/20 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3 text-brand-teal" />
                  </button>
                </Badge>
              </div>
            ) : (
              <>
                <Input
                  placeholder="Search pipeline..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSearch();
                  }}
                  className="w-64 pl-8 h-9 text-sm"
                />
                {search && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 h-7 w-7"
                    onClick={handleClearSearch}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4 text-sm">
          {isPending && <Loader2 className="h-4 w-4 animate-spin text-brand-teal" />}
          {searchError && (
            <span className="text-brand-coral text-xs">{searchError}</span>
          )}
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span>
              <span className="font-medium">{totalApplications}</span>{" "}
              <span className="text-muted-foreground">total</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-brand-teal" />
            <span>
              <span className="font-medium text-brand-teal">{activeApplications}</span>{" "}
              <span className="text-muted-foreground">active</span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto p-4">
        <div className="flex gap-4 h-full min-w-max">
          {PIPELINE_STAGES.map((stage) => (
            <PipelineColumn
              key={stage.id}
              stage={stage}
              applications={applicationsByStage[stage.id] || []}
              onDrop={handleDrop}
              isDragOver={dragOverStage === stage.id}
              onDragOver={(e) => handleDragOver(e, stage.id)}
              onDragLeave={handleDragLeave}
              onDragStart={handleDragStart}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
