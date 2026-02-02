"use client";

import { useState, useEffect, useTransition, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@repo/ui/components/ui/badge";
import { Button } from "@repo/ui/components/ui/button";
import {
  X,
  Mail,
  Phone,
  FileText,
  Clock,
  Plus,
  Briefcase,
  ArrowRight,
  XCircle,
  Sparkles,
  Loader2,
  CheckCircle,
  AlertCircle,
  HelpCircle,
  MinusCircle,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  Target,
  AlertTriangle,
  Send,
  Copy,
  Check,
} from "lucide-react";
import { Textarea } from "@repo/ui/components/ui/textarea";
import { MessageResponse } from "@repo/ui/components/ai-elements/message";
import {
  analyzeMatch,
  generateCandidateQuestions,
  generateOutreachContent,
  type MatchAnalysis,
  type CandidateQuestions,
  type OutreachContent,
} from "@/actions/analysis";
import { getApplicationActivity, addApplicationNote, getCandidateNotesForAI, getJobNotesForAI, getApplicationNotesForAI } from "@/actions/context";
import { updateApplication } from "@/actions/entities";
import { ActivityTimeline } from "@/components/activity-timeline";
import { ResponsiveTabs } from "@/components/responsive-tabs";

// Pipeline stages configuration
export const PIPELINE_STAGES = [
  { id: "new", label: "New", color: "bg-brand-blue", textColor: "text-brand-blue" },
  { id: "screening", label: "Screening", color: "bg-brand-amber", textColor: "text-brand-amber" },
  { id: "interviewing", label: "Interviewing", color: "bg-brand-teal", textColor: "text-brand-teal" },
  { id: "offer", label: "Offer", color: "bg-brand-coral", textColor: "text-brand-coral" },
  { id: "hired", label: "Hired", color: "bg-green-500", textColor: "text-green-500" },
  { id: "rejected", label: "Rejected", color: "bg-muted-foreground", textColor: "text-muted-foreground" },
] as const;

export type StageId = (typeof PIPELINE_STAGES)[number]["id"];

export function getStageFromStatus(status: string | null): StageId {
  const normalized = status?.toLowerCase() || "new";
  switch (normalized) {
    case "active":
    case "pending":
    case "new":
    case "applied":
      return "new";
    case "screening":
    case "screen":
    case "phone_screen":
      return "screening";
    case "interviewing":
    case "interview":
    case "onsite":
    case "technical":
      return "interviewing";
    case "offer":
    case "offer_extended":
    case "offer_pending":
      return "offer";
    case "hired":
    case "accepted":
    case "onboarding":
      return "hired";
    case "rejected":
    case "declined":
    case "withdrawn":
      return "rejected";
    default:
      return "new";
  }
}

export type Candidate = {
  candidateId: number;
  name: string | null;
  email: string | null;
  phone?: string | null;
  resumeText: string | null;
  createdAt?: Date | null;
};

export type Job = {
  jobReqId: number;
  title: string;
  department: string | null;
  jobText: string | null;
  status?: string | null;
};

export type Application = {
  applicationId: number;
  status: string | null;
  appliedAt: Date | null;
  applicationText?: string | null;
};

type ApplicationDetailsProps = {
  candidate: Candidate;
  job: Job;
  application?: Application | null;
  matchScore?: number;
  /** Callback for closing (used when rendered as overlay) */
  onClose?: () => void;
  /** Path to navigate to on close (alternative to onClose) */
  closePath?: string;
  onCreateApplication?: () => void;
  onStageChange?: (newStage: StageId) => void;
  /** If true, uses server action to update application status directly */
  useServerAction?: boolean;
};

type TabId = "analysis" | "questions" | "details" | "resume" | "job" | "activity" | "engage";

export function ApplicationDetails({
  candidate,
  job,
  application,
  matchScore,
  onClose,
  closePath,
  onCreateApplication,
  onStageChange,
  useServerAction = false,
}: ApplicationDetailsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<TabId>("analysis");

  // Analysis state
  const [analysis, setAnalysis] = useState<MatchAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Questions state
  const [questions, setQuestions] = useState<CandidateQuestions | null>(null);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [questionsError, setQuestionsError] = useState<string | null>(null);
  const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(new Set());

  // Engage tab state
  const [engageMode, setEngageMode] = useState<"email" | "call">("email");
  const [engageIntent, setEngageIntent] = useState("");
  const [outreachContent, setOutreachContent] = useState<OutreachContent | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isOutreachCopied, setIsOutreachCopied] = useState(false);

  const name = candidate.name || "Unknown";
  const initials = name
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const currentStage = application ? getStageFromStatus(application.status) : null;
  const currentStageIndex = currentStage ? PIPELINE_STAGES.findIndex((s) => s.id === currentStage) : -1;
  const currentStageConfig = currentStage ? PIPELINE_STAGES.find((s) => s.id === currentStage) : null;

  const handleClose = useCallback(() => {
    if (onClose) {
      onClose();
    } else if (closePath) {
      router.push(closePath);
    }
  }, [onClose, closePath, router]);

  // Escape to close
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [handleClose]);

  // Prevent body scroll
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // Auto-load analysis on mount if we have both candidate and job data
  useEffect(() => {
    if (candidate.resumeText && job.jobText && !analysis && !isAnalyzing) {
      loadAnalysis();
    }
  }, [candidate.candidateId, job.jobReqId]);

  const loadAnalysis = async () => {
    if (!candidate.resumeText || !job.jobText) return;

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      // Fetch notes for AI context
      const [candidateNotes, jobNotes] = await Promise.all([
        getCandidateNotesForAI(candidate.candidateId),
        getJobNotesForAI(job.jobReqId),
      ]);

      const result = await analyzeMatch({
        candidate: {
          name: candidate.name,
          email: candidate.email,
          resumeText: candidate.resumeText,
        },
        job: {
          title: job.title,
          department: job.department,
          jobText: job.jobText,
        },
        candidateNotes,
        jobNotes,
      });
      setAnalysis(result);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : "Analysis failed");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Load questions when tab is selected
  useEffect(() => {
    if (activeTab === "questions" && !questions && !isLoadingQuestions && candidate.resumeText && job.jobText) {
      setIsLoadingQuestions(true);
      setQuestionsError(null);

      const loadQuestions = async () => {
        // Fetch notes for AI context
        const [candidateNotes, applicationNotes] = await Promise.all([
          getCandidateNotesForAI(candidate.candidateId),
          application ? getApplicationNotesForAI(application.applicationId) : Promise.resolve(null),
        ]);

        return generateCandidateQuestions({
          candidate: {
            name: candidate.name,
            resumeText: candidate.resumeText,
          },
          job: {
            title: job.title,
            department: job.department,
            jobText: job.jobText,
          },
          matchScore,
          candidateNotes,
          applicationNotes,
        });
      };

      loadQuestions()
        .then(setQuestions)
        .catch((err) => setQuestionsError(err instanceof Error ? err.message : "Failed to generate questions"))
        .finally(() => setIsLoadingQuestions(false));
    }
  }, [activeTab, questions, isLoadingQuestions, candidate, job, matchScore, application]);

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

  const handleStageChange = async (newStage: StageId) => {
    if (onStageChange) {
      onStageChange(newStage);
      return;
    }

    if (useServerAction && application) {
      const statusMap: Record<StageId, string> = {
        new: "active",
        screening: "screening",
        interviewing: "interviewing",
        offer: "offer",
        hired: "hired",
        rejected: "rejected",
      };

      startTransition(async () => {
        await updateApplication(application.applicationId, { status: statusMap[newStage] });
        router.refresh();
      });
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return "text-brand-teal";
    if (score >= 50) return "text-brand-amber";
    return "text-brand-coral";
  };

  const ratingIcon = {
    strong: <CheckCircle className="h-4 w-4 text-green-500" />,
    partial: <MinusCircle className="h-4 w-4 text-brand-amber" />,
    not_met: <XCircle className="h-4 w-4 text-brand-coral" />,
    unknown: <HelpCircle className="h-4 w-4 text-muted-foreground" />,
  };

  const ratingColor = {
    strong: "text-green-500",
    partial: "text-brand-amber",
    not_met: "text-brand-coral",
    unknown: "text-muted-foreground",
  };

  const categoryColors: Record<string, string> = {
    clarification: "text-brand-blue border-brand-blue/30",
    experience: "text-brand-teal border-brand-teal/30",
    gap_probe: "text-brand-amber border-brand-amber/30",
    strength_validation: "text-green-500 border-green-500/30",
  };

  const handleGenerateOutreach = async () => {
    if (!engageIntent.trim()) return;
    setIsGenerating(true);
    setOutreachContent(null);
    try {
      const content = await generateOutreachContent({
        mode: engageMode,
        intent: engageIntent,
        candidate: {
          candidateId: candidate.candidateId,
          name: candidate.name,
          email: candidate.email,
          phone: candidate.phone ?? null,
          resumeText: candidate.resumeText,
        },
        job: {
          jobReqId: job.jobReqId,
          title: job.title,
          department: job.department,
          jobText: job.jobText,
        },
        application: application ? {
          applicationId: application.applicationId,
          status: application.status,
        } : null,
      });
      setOutreachContent(content);
    } catch (error) {
      console.error("Failed to generate outreach:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyOutreach = () => {
    if (!outreachContent) return;
    const text = outreachContent.subject
      ? `Subject: ${outreachContent.subject}\n\n${outreachContent.content}`
      : outreachContent.content;
    navigator.clipboard.writeText(text);
    setIsOutreachCopied(true);
    setTimeout(() => setIsOutreachCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm" onClick={handleClose}>
      <div
        className="fixed inset-4 bg-background border rounded-lg shadow-lg flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-brand-coral flex items-center justify-center text-white text-sm font-medium shrink-0">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold">{job.title}</h2>
              {job.department && <p className="text-sm text-muted-foreground">{job.department}</p>}
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={handleClose}>
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </Button>
        </div>

        {/* Content */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left: Sidebar */}
          <div className="w-72 border-r p-4 space-y-4 shrink-0 overflow-y-auto">
            {/* Candidate Info */}
            <div className="space-y-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Candidate</p>
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-full gradient-teal-blue flex items-center justify-center text-white text-sm font-medium shrink-0">
                  {initials}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{name}</p>
                  {candidate.email && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-1">
                      <Mail className="h-3.5 w-3.5" />
                      {candidate.email}
                    </p>
                  )}
                  {candidate.phone && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5" />
                      {candidate.phone}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Stage Progress (only if application exists) */}
            {application && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Stage</p>
                  {currentStageConfig && (
                    <Badge variant="outline" className={currentStageConfig.textColor}>
                      {currentStageConfig.label}
                    </Badge>
                  )}
                </div>
                {/* Progress bar */}
                <div className="flex items-center gap-1">
                  {PIPELINE_STAGES.slice(0, -1).map((stage, idx) => {
                    if (stage.id === "rejected") return null;
                    const isActive = idx <= currentStageIndex;
                    return (
                      <button
                        key={stage.id}
                        className={`flex-1 h-2 rounded-full transition-colors ${isActive ? stage.color : "bg-muted"}`}
                        onClick={() => handleStageChange(stage.id)}
                        title={`Move to ${stage.label}`}
                        disabled={isPending}
                      />
                    );
                  })}
                </div>
                {/* Stage buttons */}
                <div className="flex flex-wrap gap-1.5">
                  {PIPELINE_STAGES.map((stage) => (
                    <Button
                      key={stage.id}
                      variant={currentStage === stage.id ? "default" : "outline"}
                      size="sm"
                      className={`h-7 text-xs ${currentStage === stage.id ? stage.color : ""}`}
                      onClick={() => handleStageChange(stage.id)}
                      disabled={isPending}
                    >
                      {stage.label}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Applied Date */}
            {application?.appliedAt && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                Applied {new Date(application.appliedAt).toLocaleDateString()}
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-2 pt-2 border-t">
              {!application && onCreateApplication && (
                <Button size="sm" className="w-full" onClick={onCreateApplication}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  Create Application
                </Button>
              )}
              {application && (
                <>
                  {currentStageIndex >= 0 && currentStageIndex < PIPELINE_STAGES.length - 2 && (
                    <Button
                      size="sm"
                      className="w-full"
                      onClick={() => handleStageChange(PIPELINE_STAGES[currentStageIndex + 1]!.id)}
                      disabled={isPending}
                    >
                      <ArrowRight className="h-4 w-4 mr-1.5" />
                      Advance to {PIPELINE_STAGES[currentStageIndex + 1]?.label}
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-brand-coral hover:text-brand-coral"
                    onClick={() => handleStageChange("rejected")}
                    disabled={isPending}
                  >
                    <XCircle className="h-4 w-4 mr-1.5" />
                    Reject
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Right: Tabs Content */}
          <div className="flex-1 flex flex-col min-w-0 p-4">
            <ResponsiveTabs
              tabs={[
                { id: "analysis", label: "Analysis", icon: Sparkles },
                { id: "questions", label: "Questions", icon: MessageSquare },
                { id: "engage", label: "Engage", icon: Send },
                { id: "resume", label: "Resume", icon: FileText },
                { id: "job", label: "Job Description", icon: Briefcase },
                { id: "activity", label: "Activity", icon: Clock },
              ]}
              activeTab={activeTab}
              onTabChange={(id) => setActiveTab(id as TabId)}
            />

            <div className="flex-1 overflow-auto mt-4">
              {/* Analysis Tab */}
              {activeTab === "analysis" && (
                <div className="space-y-6">
                  {!candidate.resumeText || !job.jobText ? (
                    <div className="text-center py-8">
                      <AlertTriangle className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                      <p className="text-sm text-muted-foreground">
                        {!candidate.resumeText ? "No resume available" : "No job description available"}
                      </p>
                    </div>
                  ) : isAnalyzing ? (
                    <div className="flex flex-col items-center justify-center py-12">
                      <Loader2 className="h-8 w-8 animate-spin text-brand-teal mb-3" />
                      <p className="text-sm text-muted-foreground">Analyzing match...</p>
                    </div>
                  ) : analysisError ? (
                    <div className="flex flex-col items-center justify-center py-12">
                      <AlertCircle className="h-8 w-8 text-brand-coral mb-3" />
                      <p className="text-sm text-muted-foreground">{analysisError}</p>
                      <Button variant="outline" size="sm" className="mt-4" onClick={loadAnalysis}>
                        Retry Analysis
                      </Button>
                    </div>
                  ) : analysis ? (
                    <>
                      {/* Overall Score */}
                      <div className="flex items-center gap-4 p-4 rounded-lg border bg-muted/30">
                        <div className="flex flex-col items-center">
                          <div className={`text-3xl font-bold ${getScoreColor(analysis.score)}`}>
                            {Math.round(analysis.score)}%
                          </div>
                          <div className="text-xs text-muted-foreground">Match Score</div>
                        </div>
                        <div className="flex-1">
                          <p className="text-sm">{analysis.overall_summary}</p>
                        </div>
                      </div>

                      {/* Strengths & Gaps */}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-brand-teal flex items-center gap-1">
                            <Target className="h-3.5 w-3.5" /> Strengths
                          </p>
                          <ul className="space-y-1">
                            {analysis.strengths.map((s: string, i: number) => (
                              <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                                <CheckCircle className="h-3 w-3 text-brand-teal shrink-0 mt-0.5" />
                                {s}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-brand-coral flex items-center gap-1">
                            <AlertTriangle className="h-3.5 w-3.5" /> Gaps
                          </p>
                          <ul className="space-y-1">
                            {analysis.gaps.length > 0 ? (
                              analysis.gaps.map((g: string, i: number) => (
                                <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                                  <MinusCircle className="h-3 w-3 text-brand-coral shrink-0 mt-0.5" />
                                  {g}
                                </li>
                              ))
                            ) : (
                              <li className="text-xs text-muted-foreground">No significant gaps identified</li>
                            )}
                          </ul>
                        </div>
                      </div>

                      {/* Recommendation */}
                      <div className="p-3 rounded-lg border bg-brand-teal/5 border-brand-teal/20">
                        <p className="text-xs font-medium text-brand-teal uppercase tracking-wide mb-1">
                          Recommendation
                        </p>
                        <p className="text-sm">{analysis.recommendation}</p>
                      </div>

                      {/* Detailed Criteria */}
                      <div className="space-y-3">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                          Evaluation Criteria
                        </p>
                        <div className="space-y-2">
                          {analysis.criteria.map((criterion, idx) => (
                            <div key={idx} className="p-3 rounded-lg border bg-muted/20">
                              <div className="flex items-start justify-between gap-2 mb-1">
                                <div className="flex items-center gap-2">
                                  {ratingIcon[criterion.rating]}
                                  <span className="text-sm font-medium">{criterion.name}</span>
                                </div>
                                <Badge
                                  variant="outline"
                                  className={`text-xs ${
                                    criterion.weight === "critical"
                                      ? "text-brand-coral border-brand-coral/30"
                                      : criterion.weight === "important"
                                        ? "text-brand-amber border-brand-amber/30"
                                        : "text-muted-foreground"
                                  }`}
                                >
                                  {criterion.weight.replace("_", " ")}
                                </Badge>
                              </div>
                              <p className="text-xs text-muted-foreground mb-2">{criterion.description}</p>
                              <div className="flex items-start gap-2">
                                <span className={`text-xs font-medium capitalize ${ratingColor[criterion.rating]}`}>
                                  {criterion.rating.replace("_", " ")}:
                                </span>
                                <span className="text-xs text-muted-foreground">{criterion.evidence}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : (
                    <Button variant="outline" onClick={loadAnalysis}>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Analyze Match
                    </Button>
                  )}
                </div>
              )}

              {/* Questions Tab */}
              {activeTab === "questions" && (
                <div className="space-y-6">
                  {!candidate.resumeText || !job.jobText ? (
                    <div className="text-center py-8">
                      <MessageSquare className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                      <p className="text-sm text-muted-foreground">
                        Resume and job description needed to generate questions
                      </p>
                    </div>
                  ) : isLoadingQuestions ? (
                    <div className="flex flex-col items-center justify-center py-12">
                      <Loader2 className="h-8 w-8 animate-spin text-brand-teal mb-3" />
                      <p className="text-sm text-muted-foreground">Generating interview questions...</p>
                    </div>
                  ) : questionsError ? (
                    <div className="flex flex-col items-center justify-center py-12">
                      <AlertCircle className="h-8 w-8 text-brand-coral mb-3" />
                      <p className="text-sm text-muted-foreground">{questionsError}</p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-4"
                        onClick={async () => {
                          setIsLoadingQuestions(true);
                          setQuestionsError(null);
                          try {
                            const [candidateNotes, applicationNotes] = await Promise.all([
                              getCandidateNotesForAI(candidate.candidateId),
                              application ? getApplicationNotesForAI(application.applicationId) : Promise.resolve(null),
                            ]);
                            const result = await generateCandidateQuestions({
                              job: { title: job.title, department: job.department, jobText: job.jobText },
                              candidate: { name: candidate.name, resumeText: candidate.resumeText },
                              matchScore,
                              candidateNotes,
                              applicationNotes,
                            });
                            setQuestions(result);
                          } catch (err) {
                            setQuestionsError(err instanceof Error ? err.message : "Failed");
                          } finally {
                            setIsLoadingQuestions(false);
                          }
                        }}
                      >
                        Retry
                      </Button>
                    </div>
                  ) : questions ? (
                    <>
                      {/* Next Best Action */}
                      <div className="p-4 rounded-lg border bg-brand-teal/5 border-brand-teal/20">
                        <div className="flex items-center gap-2 mb-2">
                          <Target className="h-4 w-4 text-brand-teal" />
                          <p className="text-sm font-medium text-brand-teal">Next Best Action</p>
                        </div>
                        <p className="text-sm">{questions.nextBestAction}</p>
                      </div>

                      {/* Suggested Questions */}
                      <div className="space-y-3">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                          Suggested Interview Questions
                        </p>
                        <div className="space-y-2">
                          {questions.questions.map((q) => {
                            const isExpanded = expandedQuestions.has(q.id);
                            return (
                              <div key={q.id} className="rounded-lg border bg-muted/20">
                                <button
                                  className="w-full flex items-start gap-3 p-3 text-left"
                                  onClick={() => toggleQuestion(q.id)}
                                >
                                  <Badge
                                    variant="outline"
                                    className={`text-xs shrink-0 mt-0.5 ${categoryColors[q.category] || "text-muted-foreground"}`}
                                  >
                                    {q.category.replace("_", " ")}
                                  </Badge>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium">{q.question}</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">{q.context}</p>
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
                                    {q.redFlags.length > 0 && (
                                      <div>
                                        <p className="text-xs font-medium text-brand-coral mb-1 flex items-center gap-1">
                                          <AlertTriangle className="h-3 w-3" />
                                          Red Flags to Watch
                                        </p>
                                        <ul className="text-xs text-muted-foreground space-y-1">
                                          {q.redFlags.map((rf, i) => (
                                            <li key={i} className="flex items-start gap-1.5">
                                              <span className="text-brand-coral">•</span>
                                              {rf}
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

              {/* Engage Tab */}
              {activeTab === "engage" && (
                <div className="max-w-xl space-y-4">
                  {/* Mode Toggle */}
                  <div className="inline-flex rounded-lg border p-0.5">
                    <button
                      onClick={() => {
                        setEngageMode("email");
                        setOutreachContent(null);
                      }}
                      className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                        engageMode === "email"
                          ? "bg-brand-teal text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Mail className="h-4 w-4" />
                      Email
                    </button>
                    <button
                      onClick={() => {
                        setEngageMode("call");
                        setOutreachContent(null);
                      }}
                      className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                        engageMode === "call"
                          ? "bg-brand-teal text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Phone className="h-4 w-4" />
                      Call
                    </button>
                  </div>

                  {/* Intent Input with Generate Button */}
                  <div className="relative">
                    <Textarea
                      placeholder={
                        engageMode === "email"
                          ? "What's the purpose of this email? e.g., Schedule an interview, request availability..."
                          : "What do you want to discuss? e.g., Role requirements, phone screen, negotiate offer..."
                      }
                      value={engageIntent}
                      onChange={(e) => setEngageIntent(e.target.value)}
                      className="min-h-[100px] resize-none pr-4 pb-12"
                    />
                    <Button
                      onClick={handleGenerateOutreach}
                      disabled={!engageIntent.trim() || isGenerating}
                      size="sm"
                      className="absolute bottom-2 right-2"
                    >
                      {isGenerating ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4 mr-1.5" />
                          Generate
                        </>
                      )}
                    </Button>
                  </div>

                  {/* Generated Content */}
                  {outreachContent && (
                    <div className="space-y-3 pt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">
                          {engageMode === "email" ? "Generated Email" : "Call Plan"}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleCopyOutreach}
                          className="h-8 px-2"
                        >
                          {isOutreachCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 mr-1.5 text-brand-teal" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 mr-1.5" />
                              Copy
                            </>
                          )}
                        </Button>
                      </div>

                      <div className="p-4 rounded-lg border bg-muted/30 space-y-3">
                        {outreachContent.subject && (
                          <div>
                            <span className="text-xs font-medium text-muted-foreground">Subject</span>
                            <p className="text-sm font-medium">{outreachContent.subject}</p>
                          </div>
                        )}
                        <div className="text-sm whitespace-pre-wrap">
                          <MessageResponse>{outreachContent.content}</MessageResponse>
                        </div>
                        {engageMode === "call" && outreachContent.talkingPoints.length > 0 && (
                          <div className="pt-2 border-t">
                            <span className="text-xs font-medium text-muted-foreground">Key Talking Points</span>
                            <ul className="mt-1 space-y-1">
                              {outreachContent.talkingPoints.map((point, i) => (
                                <li key={i} className="text-sm flex items-start gap-2">
                                  <span className="text-brand-teal mt-1">•</span>
                                  {point}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      <p className="text-xs text-muted-foreground">
                        Suggested tone: {outreachContent.suggestedTone}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Resume Tab */}
              {activeTab === "resume" && (
                <div className="space-y-4">
                  {candidate.resumeText ? (
                    <>
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                          Resume Content
                        </p>
                        <Button variant="outline" size="sm">
                          <FileText className="h-4 w-4 mr-1.5" />
                          View Full Resume
                        </Button>
                      </div>
                      <div className="p-4 rounded-lg border bg-muted/30 text-sm whitespace-pre-wrap">
                        {candidate.resumeText}
                      </div>
                    </>
                  ) : (
                    <div className="text-center py-8">
                      <FileText className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                      <p className="text-sm text-muted-foreground">No resume available</p>
                    </div>
                  )}
                </div>
              )}

              {/* Job Description Tab */}
              {activeTab === "job" && (
                <div className="space-y-4">
                  {job.jobText ? (
                    <>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium">{job.title}</p>
                          {job.department && <p className="text-xs text-muted-foreground">{job.department}</p>}
                        </div>
                      </div>
                      <div className="p-4 rounded-lg border bg-muted/30 text-sm whitespace-pre-wrap">{job.jobText}</div>
                    </>
                  ) : (
                    <div className="text-center py-8">
                      <Briefcase className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                      <p className="text-sm text-muted-foreground">No job description available</p>
                    </div>
                  )}
                </div>
              )}

              {/* Activity Tab */}
              {activeTab === "activity" && (
                <div className="space-y-4">
                  {application ? (
                    <ActivityTimeline
                      entityId={application.applicationId}
                      entityType="application"
                      createdAt={application.appliedAt}
                      fetchActivity={getApplicationActivity}
                      addNote={addApplicationNote}
                    />
                  ) : (
                    <div className="text-center py-8">
                      <Clock className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                      <p className="text-sm text-muted-foreground">Create an application to track activity</p>
                      {onCreateApplication && (
                        <Button size="sm" variant="outline" className="mt-3" onClick={onCreateApplication}>
                          <Plus className="h-3.5 w-3.5 mr-1.5" />
                          Create Application
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
