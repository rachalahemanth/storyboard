"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { DetailPanel } from "@repo/ui/components/layouts/detail-panel";
import { useTabState } from "@repo/ui/hooks/use-url-state";
import { getJobCandidateMatches } from "@/actions/search";
import { getCandidate, createApplication } from "@/actions/entities";
import { getJobActivity, addJobNote, getJobNotesForAI } from "@/actions/context";
import {
  generateJobInsights,
  type JobInsights,
} from "@/actions/analysis";
import { ActivityTimeline } from "@/components/activity-timeline";
import { ApplicationDetails } from "@/components/application-details";
import { CompareDrawer } from "@/components/compare-drawer";
import { ResponsiveTabs } from "@/components/responsive-tabs";
import { SocialShareOverlay } from "@/components/social-share-overlay";
import { JobReportOverlay } from "@/components/job-report-overlay";
import { Badge } from "@repo/ui/components/ui/badge";
import { Button } from "@repo/ui/components/ui/button";
import { Checkbox } from "@repo/ui/components/ui/checkbox";
import {
  Users,
  FileText,
  Pencil,
  Plus,
  Loader2,
  Clock,
  Sparkles,
  Lightbulb,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Target,
  GitCompare,
  Copy,
  Check,
  UserPlus,
  Share2,
  FileDown,
  X,
} from "lucide-react";
import type { Job, Application, CandidateMatch } from "../types";

interface Props {
  job: Job;
  applications: Application[];
  initialTab: string;
}

export function JobDetailClient({
  job,
  applications,
  initialTab,
}: Props) {
  const [activeTab, setActiveTab] = useTabState(initialTab);
  const [matches, setMatches] = useState<CandidateMatch[]>([]);
  const [isLoadingMatches, setIsLoadingMatches] = useState(false);
  const [selectedForCompare, setSelectedForCompare] = useState<number[]>([]);

  // Insights state
  const [insights, setInsights] = useState<JobInsights | null>(null);
  const [isLoadingInsights, setIsLoadingInsights] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(new Set());
  const [isQuestionsCopied, setIsQuestionsCopied] = useState(false);

  // Drawer state
  const [matchDrawerCandidate, setMatchDrawerCandidate] = useState<CandidateMatch | null>(null);
  const [compareCandidates, setCompareCandidates] = useState<CandidateMatch[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  // Add to pipeline state
  const [isAddingToPipeline, setIsAddingToPipeline] = useState(false);

  // Social share state
  const [showSocialShare, setShowSocialShare] = useState(false);

  // Job report state
  const [showJobReport, setShowJobReport] = useState(false);

  // Load matches when tab is selected
  useEffect(() => {
    if (activeTab === "matches" && matches.length === 0 && !isLoadingMatches) {
      setIsLoadingMatches(true);
      getJobCandidateMatches(job.jobReqId, 10, 0.15)
        .then((data) => setMatches(data as CandidateMatch[]))
        .catch((err) => console.error("Failed to load matches:", err))
        .finally(() => setIsLoadingMatches(false));
    }
  }, [activeTab, job.jobReqId, matches.length, isLoadingMatches]);

  // Load insights when tab is selected
  useEffect(() => {
    if (activeTab === "insights" && !insights && !isLoadingInsights && job.jobText) {
      setIsLoadingInsights(true);
      setInsightsError(null);

      const loadInsights = async () => {
        const jobNotes = await getJobNotesForAI(job.jobReqId);
        return generateJobInsights({
          title: job.title,
          department: job.department,
          jobText: job.jobText,
          jobNotes,
        });
      };

      loadInsights()
        .then(setInsights)
        .catch((err) =>
          setInsightsError(err instanceof Error ? err.message : "Failed to generate insights")
        )
        .finally(() => setIsLoadingInsights(false));
    }
  }, [activeTab, insights, isLoadingInsights, job.jobReqId, job.title, job.department, job.jobText]);

  // Reset state when job changes
  useEffect(() => {
    setMatches([]);
    setInsights(null);
    setSelectedForCompare([]);
  }, [job.jobReqId]);

  const toggleQuestion = (id: string) => {
    setExpandedQuestions((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleCompareSelect = (candidateId: number) => {
    setSelectedForCompare((prev) =>
      prev.includes(candidateId)
        ? prev.filter((id) => id !== candidateId)
        : prev.length < 4
          ? [...prev, candidateId]
          : prev
    );
  };

  const handleCompare = () => {
    const fromMatches = matches.filter((m) => selectedForCompare.includes(m.candidateId));
    const fromApplications = applications
      .filter((a) => a.candidateId && selectedForCompare.includes(a.candidateId))
      .map((a) => ({
        candidateId: a.candidateId!,
        name: a.candidate?.name || a.candidateName,
        email: a.candidate?.email || a.candidateEmail,
        phone: a.candidate?.phone || null,
        resumeText: a.candidate?.resumeText || null,
        createdAt: null,
        _score: 0,
      }));

    const matchIds = new Set(fromMatches.map((m) => m.candidateId));
    const combined = [
      ...fromMatches,
      ...fromApplications.filter((a) => !matchIds.has(a.candidateId)),
    ];

    setCompareCandidates(combined);
    setShowCompare(true);
  };

  const handleAddToPipeline = async () => {
    const selectedMatches = matches.filter((m) => selectedForCompare.includes(m.candidateId));
    if (selectedMatches.length === 0) return;

    setIsAddingToPipeline(true);
    try {
      await Promise.all(
        selectedMatches.map((match) =>
          createApplication({
            candidateId: match.candidateId,
            candidateName: match.name ?? undefined,
            candidateEmail: match.email ?? undefined,
            jobReqId: job.jobReqId,
            jobTitle: job.title,
            status: "new",
          })
        )
      );
      setSelectedForCompare([]);
      router.push("/pipeline");
    } catch (err) {
      console.error("Failed to add to pipeline:", err);
    } finally {
      setIsAddingToPipeline(false);
    }
  };

  const router = useRouter();

  const handleSelectApplicant = (app: Application) => {
    router.push(`/pipeline/${app.applicationId}`);
  };

  const initials = (job.title || "?")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <DetailPanel
        closePath="/jobs"
        width="xl"
      >
        <div className="p-4 space-y-4">
          {/* Header */}
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-md bg-brand-coral flex items-center justify-center text-white text-sm font-medium shrink-0">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-semibold">{job.title || "Untitled Position"}</h2>
              <div className="flex items-center gap-2 mt-1">
                {job.department && (
                  <span className="text-sm text-muted-foreground">{job.department}</span>
                )}
                <Badge
                  variant="outline"
                  className={`text-xs ${
                    job.status === "open" || job.status === "Open"
                      ? "text-brand-teal border-brand-teal/30"
                      : job.status === "closed" || job.status === "Closed"
                        ? "text-muted-foreground"
                        : "text-brand-amber border-brand-amber/30"
                  }`}
                >
                  {job.status || "draft"}
                </Badge>
              </div>
            </div>
            {/* Action buttons */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Button group: Share, Download, Edit */}
              <div className="flex items-center border rounded-md">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-r-none border-r"
                  onClick={() => setShowSocialShare(true)}
                  title="Share on social media"
                >
                  <Share2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-none border-r"
                  onClick={() => setShowJobReport(true)}
                  title="Download status report"
                >
                  <FileDown className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-l-none"
                  asChild
                  title="Edit job"
                >
                  <Link href={`/jobs/${job.jobReqId}/edit`}>
                    <Pencil className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
              {/* Close button */}
              <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                <Link href="/jobs">
                  <X className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>

          {/* Tabs */}
          <ResponsiveTabs
            tabs={[
              { id: "description", label: "Description", icon: FileText },
              { id: "insights", label: "Insights", icon: Lightbulb },
              { id: "applicants", label: "Applicants", icon: Users, count: applications.length },
              { id: "matches", label: "Matches", icon: Sparkles, count: matches.length > 0 ? matches.length : undefined },
              { id: "activity", label: "Activity", icon: Clock },
            ]}
            activeTab={activeTab}
            onTabChange={setActiveTab}
          />

          {/* Description Tab */}
          {activeTab === "description" && (
            <div className="space-y-4">
              {job.jobText ? (
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{job.jobText}</p>
              ) : (
                <div className="text-center py-6">
                  <FileText className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                  <p className="text-sm text-muted-foreground">No description</p>
                  <Button size="sm" variant="outline" className="mt-3" asChild>
                    <Link href={`/jobs/${job.jobReqId}/edit`}>
                      <Plus className="h-3.5 w-3.5 mr-1.5" />
                      Add Description
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Insights Tab */}
          {activeTab === "insights" && (
            <div className="space-y-6">
              {!job.jobText ? (
                <div className="text-center py-6">
                  <Lightbulb className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                  <p className="text-sm text-muted-foreground">Add a job description to generate insights</p>
                  <Button size="sm" variant="outline" className="mt-3" asChild>
                    <Link href={`/jobs/${job.jobReqId}/edit`}>
                      <Plus className="h-3.5 w-3.5 mr-1.5" />
                      Add Description
                    </Link>
                  </Button>
                </div>
              ) : isLoadingInsights ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-brand-teal mb-3" />
                  <p className="text-sm text-muted-foreground">Generating insights...</p>
                </div>
              ) : insightsError ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <AlertCircle className="h-8 w-8 text-brand-coral mb-3" />
                  <p className="text-sm text-muted-foreground">{insightsError}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={async () => {
                      setIsLoadingInsights(true);
                      setInsightsError(null);
                      try {
                        const jobNotes = await getJobNotesForAI(job.jobReqId);
                        const result = await generateJobInsights({
                          title: job.title,
                          department: job.department,
                          jobText: job.jobText,
                          jobNotes,
                        });
                        setInsights(result);
                      } catch (err) {
                        setInsightsError(err instanceof Error ? err.message : "Failed");
                      } finally {
                        setIsLoadingInsights(false);
                      }
                    }}
                  >
                    Retry
                  </Button>
                </div>
              ) : insights ? (
                <>
                  {/* Keywords Section */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Target className="h-4 w-4 text-brand-teal" />
                      <p className="text-sm font-medium">Key Requirements</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {insights.keywords.map((kw, i) => (
                        <Badge
                          key={i}
                          variant="outline"
                          className={`text-xs ${
                            kw.importance === "critical"
                              ? "bg-brand-coral/10 text-brand-coral border-brand-coral/30"
                              : kw.importance === "important"
                                ? "bg-brand-amber/10 text-brand-amber border-brand-amber/30"
                                : "bg-muted text-muted-foreground"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                              kw.category === "skill"
                                ? "bg-brand-teal"
                                : kw.category === "experience"
                                  ? "bg-brand-blue"
                                  : kw.category === "qualification"
                                    ? "bg-brand-coral"
                                    : "bg-brand-amber"
                            }`}
                          />
                          {kw.term}
                        </Badge>
                      ))}
                    </div>
                    <div className="flex gap-4 text-xs text-muted-foreground mt-2">
                      <span className="flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-teal" /> Skills
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-blue" /> Experience
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-coral" /> Qualifications
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-amber" /> Traits
                      </span>
                    </div>
                  </div>

                  {/* Interview Questions Section */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-brand-teal" />
                        <p className="text-sm font-medium">Interview Questions</p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className={`h-7 text-xs transition-colors ${isQuestionsCopied ? "text-brand-teal border-brand-teal bg-brand-teal/5" : ""}`}
                        onClick={() => {
                          const text = insights.interviewQuestions
                            .map(
                              (q) => `
Interview Question: ${q.question}
Evaluation Focus: ${q.purpose}
Skill Category: ${q.category}
Scoring Guidelines: ${q.idealResponse}${q.followUpQuestions.length > 0 ? `\nFollow-up Questions:\n${q.followUpQuestions.map(fq => `  • ${fq}`).join('\n')}` : ''}
-----------------------------------`
                            )
                            .join("\n");
                          navigator.clipboard.writeText(text);
                          setIsQuestionsCopied(true);
                          setTimeout(() => setIsQuestionsCopied(false), 2000);
                        }}
                      >
                        {isQuestionsCopied ? (
                          <>
                            <Check className="h-3 w-3 mr-1.5" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3 mr-1.5" />
                            Copy All
                          </>
                        )}
                      </Button>
                    </div>
                    <div className="space-y-2">
                      {insights.interviewQuestions.map((q) => {
                        const isExpanded = expandedQuestions.has(q.id);
                        return (
                          <div key={q.id} className="rounded-lg border bg-muted/20">
                            <button
                              className="w-full flex items-start gap-3 p-3 text-left"
                              onClick={() => toggleQuestion(q.id)}
                            >
                              <Badge
                                variant="outline"
                                className={`text-xs shrink-0 mt-0.5 ${
                                  q.category === "technical"
                                    ? "text-brand-teal border-brand-teal/30"
                                    : q.category === "behavioral"
                                      ? "text-brand-blue border-brand-blue/30"
                                      : q.category === "situational"
                                        ? "text-brand-amber border-brand-amber/30"
                                        : "text-brand-coral border-brand-coral/30"
                                }`}
                              >
                                {q.category.replace("_", " ")}
                              </Badge>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium">{q.question}</p>
                                <p className="text-xs text-muted-foreground mt-0.5">{q.purpose}</p>
                              </div>
                              {isExpanded ? (
                                <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                              )}
                            </button>
                            {isExpanded && (
                              <div className="px-3 pb-3 space-y-3 border-t mx-3 pt-3">
                                <div>
                                  <p className="text-xs font-medium text-brand-teal mb-1">Ideal Response</p>
                                  <p className="text-xs text-muted-foreground">{q.idealResponse}</p>
                                </div>
                                {q.followUpQuestions.length > 0 && (
                                  <div>
                                    <p className="text-xs font-medium text-muted-foreground mb-1">Follow-up Questions</p>
                                    <ul className="text-xs text-muted-foreground space-y-1">
                                      {q.followUpQuestions.map((fq, i) => (
                                        <li key={i} className="flex items-start gap-1.5">
                                          <span className="text-brand-teal">•</span>
                                          {fq}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          )}

          {/* Applicants Tab */}
          {activeTab === "applicants" && (
            <div className="space-y-3">
              {applications.length === 0 ? (
                <div className="text-center py-6">
                  <Users className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                  <p className="text-sm text-muted-foreground">No applicants yet</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{applications.length}</span> applicants
                    </p>
                    {selectedForCompare.length >= 2 && (
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={handleCompare}>
                        <GitCompare className="h-3 w-3 mr-1.5" />
                        Compare ({selectedForCompare.length})
                      </Button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {applications.map((app) => {
                      const candidateId = app.candidateId || 0;
                      const name = app.candidate?.name || app.candidateName || "Unknown";
                      const appInitials = name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .slice(0, 2);
                      const isSelected = selectedForCompare.includes(candidateId);
                      return (
                        <div
                          key={app.applicationId}
                          className={`flex items-center gap-2 p-2 rounded-md transition-colors ${
                            isSelected ? "border border-brand-teal bg-brand-teal/5" : "bg-muted/50"
                          }`}
                        >
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleCompareSelect(candidateId)}
                            disabled={!isSelected && selectedForCompare.length >= 4}
                          />
                          <div
                            className="flex items-center justify-between flex-1 cursor-pointer hover:opacity-80"
                            onClick={() => handleSelectApplicant(app)}
                          >
                            <div className="flex items-center gap-2">
                              <div className="h-8 w-8 rounded-full gradient-teal-blue flex items-center justify-center text-white text-xs font-medium">
                                {appInitials}
                              </div>
                              <div>
                                <p className="text-sm font-medium">{name}</p>
                                <p className="text-xs text-muted-foreground">
                                  Applied {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : "—"}
                                </p>
                              </div>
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
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Matches Tab */}
          {activeTab === "matches" && (
            <div className="space-y-3">
              {isLoadingMatches ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Finding matches...
                </div>
              ) : matches.length === 0 ? (
                <div className="text-center py-6">
                  <Sparkles className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                  <p className="text-sm text-muted-foreground">No matching candidates found</p>
                  <p className="text-xs text-muted-foreground mt-1">Candidates need at least 15% match score</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{matches.length}</span> candidates ranked by fit
                    </p>
                    <div className="flex items-center gap-2">
                      {selectedForCompare.length >= 1 && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs"
                          onClick={handleAddToPipeline}
                          disabled={isAddingToPipeline}
                        >
                          {isAddingToPipeline ? (
                            <Loader2 className="h-3 w-3 mr-1.5 animate-spin" />
                          ) : (
                            <UserPlus className="h-3 w-3 mr-1.5" />
                          )}
                          Add to Pipeline ({selectedForCompare.length})
                        </Button>
                      )}
                      {selectedForCompare.length >= 2 && (
                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={handleCompare}>
                          <GitCompare className="h-3 w-3 mr-1.5" />
                          Compare ({selectedForCompare.length})
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {matches.map((match, index) => {
                      const name = match.name || "Unknown";
                      const matchInitials = name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .slice(0, 2);
                      const isSelected = selectedForCompare.includes(match.candidateId);
                      const isTopMatch = index === 0;
                      const score = match._score ?? 0;
                      const matchLevel = score >= 0.5 ? "Strong Fit" : score >= 0.4 ? "Good Fit" : "Potential";
                      return (
                        <div
                          key={match.candidateId}
                          className={`flex items-center gap-2 p-2 rounded-md transition-colors ${
                            isSelected
                              ? "border border-brand-teal bg-brand-teal/5"
                              : isTopMatch
                                ? "bg-brand-teal/5 border border-brand-teal/20"
                                : "bg-muted/50"
                          }`}
                        >
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleCompareSelect(match.candidateId)}
                            disabled={!isSelected && selectedForCompare.length >= 4}
                          />
                          <div
                            className="flex items-center justify-between flex-1 cursor-pointer hover:opacity-80"
                            onClick={() => setMatchDrawerCandidate(match)}
                          >
                            <div className="flex items-center gap-2">
                              <div className="h-8 w-8 rounded-full gradient-teal-blue flex items-center justify-center text-white text-xs font-medium">
                                {matchInitials}
                              </div>
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <p className="text-sm font-medium">{name}</p>
                                  {isTopMatch && (
                                    <Badge variant="outline" className="text-[10px] px-1 py-0 text-brand-teal border-brand-teal/30">
                                      Top Match
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground">{match.email || "No email"}</p>
                              </div>
                            </div>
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
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Activity Tab */}
          {activeTab === "activity" && (
            <ActivityTimeline
              entityId={job.jobReqId}
              entityType="job"
              createdAt={job.createdAt}
              fetchActivity={getJobActivity}
              addNote={addJobNote}
            />
          )}
        </div>
      </DetailPanel>

      {/* Application Details Overlay */}
      {matchDrawerCandidate && (
        <ApplicationDetails
          candidate={{
            candidateId: matchDrawerCandidate.candidateId,
            name: matchDrawerCandidate.name,
            email: matchDrawerCandidate.email,
            phone: matchDrawerCandidate.phone,
            resumeText: matchDrawerCandidate.resumeText,
            createdAt: matchDrawerCandidate.createdAt,
          }}
          job={{
            jobReqId: job.jobReqId,
            title: job.title,
            department: job.department,
            jobText: job.jobText,
          }}
          matchScore={matchDrawerCandidate._score}
          onClose={() => setMatchDrawerCandidate(null)}
        />
      )}

      {/* Compare Drawer */}
      {showCompare && compareCandidates.length >= 2 && (
        <CompareDrawer
          job={{
            jobReqId: job.jobReqId,
            title: job.title,
            department: job.department,
            jobText: job.jobText,
          }}
          candidates={compareCandidates.map((c) => ({
            candidateId: c.candidateId,
            name: c.name,
            email: c.email,
            resumeText: c.resumeText,
          }))}
          onClose={() => {
            setShowCompare(false);
            setCompareCandidates([]);
          }}
        />
      )}

      {/* Social Share Overlay */}
      {showSocialShare && (
        <SocialShareOverlay
          job={{
            jobReqId: job.jobReqId,
            title: job.title,
            department: job.department,
            jobText: job.jobText,
          }}
          onClose={() => setShowSocialShare(false)}
        />
      )}

      {/* Job Report Overlay */}
      {showJobReport && (
        <JobReportOverlay
          job={{
            jobReqId: job.jobReqId,
            title: job.title,
            department: job.department,
            jobText: job.jobText,
            createdAt: job.createdAt,
          }}
          applications={applications}
          onClose={() => setShowJobReport(false)}
        />
      )}
    </>
  );
}
