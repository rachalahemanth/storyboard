"use client";

import { useState, useEffect } from "react";
import { Badge } from "@repo/ui/components/ui/badge";
import { Button } from "@repo/ui/components/ui/button";
import {
  X,
  Loader2,
  Brain,
  CheckCircle,
  AlertCircle,
  HelpCircle,
  MinusCircle,
  GitCompare,
  Star,
  Sparkles,
} from "lucide-react";
import { analyzeComparison, type CompareAnalysis } from "@/actions/analysis";
import { getCandidateNotesForAI, getJobNotesForAI } from "@/actions/context";

export type CompareCandidate = {
  candidateId: number;
  name: string | null;
  email: string | null;
  resumeText: string | null;
};

export type CompareJob = {
  jobReqId: number;
  title: string;
  department: string | null;
  jobText: string | null;
};

type CompareDrawerProps = {
  job: CompareJob;
  candidates: CompareCandidate[];
  onClose: () => void;
};

export function CompareDrawer({ job, candidates, onClose }: CompareDrawerProps) {
  const [analysis, setAnalysis] = useState<CompareAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const runAnalysis = async () => {
      setIsAnalyzing(true);
      setError(null);
      try {
        // Fetch notes for AI context
        const [jobNotes, ...candidateNotesResults] = await Promise.all([
          getJobNotesForAI(job.jobReqId),
          ...candidates.map((c) => getCandidateNotesForAI(c.candidateId)),
        ]);

        const result = await analyzeComparison({
          job: {
            title: job.title,
            department: job.department,
            jobText: job.jobText,
          },
          candidates: candidates.map((c, i) => ({
            candidateId: c.candidateId,
            name: c.name,
            email: c.email,
            resumeText: c.resumeText,
            notes: candidateNotesResults[i],
          })),
          jobNotes,
        });
        setAnalysis(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Analysis failed");
      } finally {
        setIsAnalyzing(false);
      }
    };
    runAnalysis();
  }, [job.jobReqId, candidates.map((c) => c.candidateId).join(",")]);

  // Get sorted candidates by ranking
  const rankedCandidates = analysis
    ? candidates
        .map((c) => ({
          candidate: c,
          evaluation: analysis.evaluations.find((e) => e.candidateId === c.candidateId),
        }))
        .filter((r) => r.evaluation)
        .sort((a, b) => (a.evaluation?.ranking || 99) - (b.evaluation?.ranking || 99))
    : [];

  // Extract criteria from first candidate and group by category
  const firstEvaluation = analysis?.evaluations[0];
  const groupedCriteria =
    firstEvaluation?.criteria.reduce(
      (acc, criterion) => {
        if (!acc[criterion.category]) acc[criterion.category] = [];
        acc[criterion.category]!.push(criterion);
        return acc;
      },
      {} as Record<string, typeof firstEvaluation.criteria>
    ) || {};

  const getRatingIcon = (rating: string) => {
    switch (rating) {
      case "strong":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "partial":
        return <MinusCircle className="h-4 w-4 text-brand-amber" />;
      case "not_met":
        return <X className="h-4 w-4 text-brand-coral" />;
      default:
        return <HelpCircle className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getRatingBg = (rating: string) => {
    switch (rating) {
      case "strong":
        return "bg-green-500/10";
      case "partial":
        return "bg-brand-amber/10";
      case "not_met":
        return "bg-brand-coral/10";
      default:
        return "bg-muted/50";
    }
  };

  const getWeightBadge = (weight: string) => {
    switch (weight) {
      case "critical":
        return (
          <Badge variant="outline" className="text-xs text-brand-coral border-brand-coral/30">
            Critical
          </Badge>
        );
      case "important":
        return (
          <Badge variant="outline" className="text-xs text-brand-amber border-brand-amber/30">
            Important
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-xs">
            Nice to have
          </Badge>
        );
    }
  };

  // Find best candidate for a criterion
  const getBestForCriterion = (criterionName: string): number | null => {
    if (!analysis) return null;

    let bestId: number | null = null;
    let bestRating = -1;

    analysis.evaluations.forEach((evaluation) => {
      const criterionEval = evaluation.criteria.find((c) => c.name === criterionName);
      const rating = criterionEval?.rating;
      const ratingScore = rating === "strong" ? 2 : rating === "partial" ? 1 : 0;
      if (ratingScore > bestRating) {
        bestRating = ratingScore;
        bestId = evaluation.candidateId;
      }
    });

    return bestRating > 0 ? bestId : null;
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm">
      <div className="fixed inset-4 bg-background border rounded-lg shadow-lg flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b shrink-0">
          <div className="flex items-center gap-3">
            <GitCompare className="h-5 w-5 text-brand-teal" />
            <div>
              <h2 className="font-semibold">Candidate Comparison</h2>
              <p className="text-sm text-muted-foreground">
                AI-generated rubric for {job.title}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAnalyzing && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating rubric & analyzing...
              </div>
            )}
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Loading State */}
        {isAnalyzing && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-4">
              <div className="h-12 w-12 rounded-full gradient-teal-blue flex items-center justify-center animate-pulse mx-auto">
                <Brain className="h-6 w-6 text-white" />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium">Analyzing candidates...</p>
                <p className="text-xs text-muted-foreground">
                  Generating evaluation rubric and scoring each candidate
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Error State */}
        {error && !isAnalyzing && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-4">
              <div className="h-12 w-12 rounded-full bg-brand-coral/20 flex items-center justify-center mx-auto">
                <AlertCircle className="h-6 w-6 text-brand-coral" />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium">Analysis failed</p>
                <p className="text-xs text-muted-foreground">{error}</p>
              </div>
              <Button
                size="sm"
                onClick={async () => {
                  setIsAnalyzing(true);
                  setError(null);
                  try {
                    const [jobNotes, ...candidateNotesResults] = await Promise.all([
                      getJobNotesForAI(job.jobReqId),
                      ...candidates.map((c) => getCandidateNotesForAI(c.candidateId)),
                    ]);
                    const result = await analyzeComparison({
                      job: { title: job.title, department: job.department, jobText: job.jobText },
                      candidates: candidates.map((c, i) => ({
                        candidateId: c.candidateId,
                        name: c.name,
                        email: c.email,
                        resumeText: c.resumeText,
                        notes: candidateNotesResults[i],
                      })),
                      jobNotes,
                    });
                    setAnalysis(result);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Analysis failed");
                  } finally {
                    setIsAnalyzing(false);
                  }
                }}
              >
                <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                Retry Analysis
              </Button>
            </div>
          </div>
        )}

        {/* Results */}
        {analysis && !isAnalyzing && (
          <>
            <div className="flex-1 overflow-y-auto">
              <div className="p-4 space-y-6">
                {/* Candidate Rankings */}
                <div
                  className="grid gap-3"
                  style={{ gridTemplateColumns: `180px repeat(${candidates.length}, 1fr)` }}
                >
                  <div className="text-sm font-medium text-muted-foreground">Overall Ranking</div>
                  {rankedCandidates.map(({ candidate, evaluation }) => {
                    const rank = evaluation?.ranking || 99;
                    const score = Math.round(evaluation?.score || 0);
                    const isBest = rank === 1;
                    const initials = (candidate.name || "?")
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase();

                    return (
                      <div
                        key={candidate.candidateId}
                        className={`p-3 rounded-lg border ${isBest ? "border-brand-teal bg-brand-teal/5" : ""}`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold ${
                              rank === 1
                                ? "bg-brand-amber text-white"
                                : rank === 2
                                  ? "bg-zinc-400 text-white"
                                  : rank === 3
                                    ? "bg-amber-700 text-white"
                                    : "bg-muted text-muted-foreground"
                            }`}
                          >
                            #{rank}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{candidate.name}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    score >= 70
                                      ? "bg-brand-teal"
                                      : score >= 50
                                        ? "bg-brand-amber"
                                        : "bg-brand-coral"
                                  }`}
                                  style={{ width: `${score}%` }}
                                />
                              </div>
                              <span className="text-sm font-medium">{score}%</span>
                            </div>
                          </div>
                        </div>
                        {/* Strengths & Gaps */}
                        <div className="mt-3 space-y-2">
                          {evaluation?.strengths && evaluation.strengths.length > 0 && (
                            <div className="space-y-1">
                              <p className="text-xs font-medium text-green-600 uppercase">Strengths</p>
                              {evaluation.strengths.slice(0, 2).map((s, i) => (
                                <p key={i} className="text-xs text-muted-foreground">
                                  • {s}
                                </p>
                              ))}
                            </div>
                          )}
                          {evaluation?.gaps && evaluation.gaps.length > 0 && (
                            <div className="space-y-1">
                              <p className="text-xs font-medium text-brand-coral uppercase">Gaps</p>
                              {evaluation.gaps.slice(0, 2).map((g, i) => (
                                <p key={i} className="text-xs text-muted-foreground">
                                  • {g}
                                </p>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Legend */}
                <div className="flex items-center gap-4 text-xs text-muted-foreground border-t pt-4">
                  <span className="font-medium">Rating:</span>
                  <div className="flex items-center gap-1">
                    <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                    <span>Strong</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <MinusCircle className="h-3.5 w-3.5 text-brand-amber" />
                    <span>Partial</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <X className="h-3.5 w-3.5 text-brand-coral" />
                    <span>Not Met</span>
                  </div>
                  <span className="mx-2">|</span>
                  <Star className="h-3.5 w-3.5 text-brand-amber fill-brand-amber" />
                  <span>Best for criterion</span>
                </div>

                {/* Criteria Sections */}
                {Object.entries(groupedCriteria).map(([category, criteria]) => (
                  <div key={category} className="space-y-2">
                    {/* Category Header */}
                    <div className="flex items-center gap-2 py-2 border-b">
                      <h3 className="text-sm font-semibold">{category}</h3>
                      <Badge variant="secondary" className="text-xs">
                        {criteria.length} criteria
                      </Badge>
                    </div>

                    {/* Criteria Grid */}
                    <div className="space-y-1">
                      {criteria.map((criterion, idx) => {
                        const bestCandidateId = getBestForCriterion(criterion.name);

                        return (
                          <div
                            key={`${criterion.name}-${idx}`}
                            className="grid gap-4 py-3 border-b border-dashed last:border-0"
                            style={{ gridTemplateColumns: `180px repeat(${candidates.length}, 1fr)` }}
                          >
                            {/* Criterion Info */}
                            <div className="space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-sm font-medium">{criterion.name}</span>
                              </div>
                              {getWeightBadge(criterion.weight)}
                              {criterion.description && (
                                <p className="text-xs text-muted-foreground leading-relaxed">
                                  {criterion.description}
                                </p>
                              )}
                            </div>

                            {/* Candidate Ratings */}
                            {candidates.map((candidate) => {
                              const evaluation = analysis.evaluations.find(
                                (e) => e.candidateId === candidate.candidateId
                              );
                              const criterionRating = evaluation?.criteria.find(
                                (c) => c.name === criterion.name
                              );
                              const rating = criterionRating?.rating || "unknown";
                              const evidence = criterionRating?.evidence || "";
                              const isBest = bestCandidateId === candidate.candidateId;

                              return (
                                <div
                                  key={candidate.candidateId}
                                  className={`p-2 rounded-md ${getRatingBg(rating)} ${isBest ? "ring-1 ring-brand-amber" : ""}`}
                                >
                                  <div className="flex items-center gap-2">
                                    {getRatingIcon(rating)}
                                    <span className="text-xs font-medium capitalize">
                                      {rating.replace("_", " ")}
                                    </span>
                                    {isBest && (
                                      <Star className="h-3 w-3 text-brand-amber fill-brand-amber" />
                                    )}
                                  </div>
                                  {evidence && (
                                    <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                                      {evidence}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* AI Recommendation */}
            <div className="border-t p-4 bg-muted/30 shrink-0">
              <div className="flex items-start gap-3">
                <Brain className="h-5 w-5 text-brand-teal shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium mb-1">AI Recommendation</p>
                  <p className="text-sm text-muted-foreground">{analysis.overall_recommendation}</p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
