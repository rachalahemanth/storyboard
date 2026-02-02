"use client";

import { useState, useEffect, useCallback } from "react";
import { Badge } from "@repo/ui/components/ui/badge";
import { Button } from "@repo/ui/components/ui/button";
import {
  X,
  Loader2,
  AlertCircle,
  Printer,
  CheckCircle,
  AlertTriangle,
  Clock,
  Users,
  TrendingUp,
  Target,
  ArrowRight,
} from "lucide-react";
import { generateJobStatusReport, type JobStatusReport } from "@/actions/analysis";

type Job = {
  jobReqId: number;
  title: string;
  department: string | null;
  jobText: string | null;
  createdAt: Date | null;
};

type Application = {
  applicationId: number;
  candidateId: number | null;
  candidateName: string | null;
  candidateEmail: string | null;
  status: string | null;
  appliedAt: Date | null;
  candidate?: {
    name: string;
    email: string;
    phone?: string | null;
    resumeText?: string | null;
  } | null;
};

type JobReportOverlayProps = {
  job: Job;
  applications: Application[];
  onClose: () => void;
};

const healthColors = {
  healthy: "text-green-500 bg-green-500/10 border-green-500/30",
  needs_attention: "text-brand-amber bg-brand-amber/10 border-brand-amber/30",
  critical: "text-brand-coral bg-brand-coral/10 border-brand-coral/30",
};

const priorityColors = {
  high: "text-brand-coral border-brand-coral/30",
  medium: "text-brand-amber border-brand-amber/30",
  low: "text-muted-foreground border-muted-foreground/30",
};

export function JobReportOverlay({
  job,
  applications,
  onClose,
}: JobReportOverlayProps) {
  const [report, setReport] = useState<JobStatusReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Escape to close
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  // Prevent body scroll
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  // Load report on mount
  useEffect(() => {
    if (!report && !isLoading) {
      loadReport();
    }
  }, []);

  const loadReport = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await generateJobStatusReport({
        job: {
          jobReqId: job.jobReqId,
          title: job.title,
          department: job.department,
          jobText: job.jobText,
          createdAt: job.createdAt,
        },
        applications: applications.map((a) => ({
          applicationId: a.applicationId,
          candidateId: a.candidateId,
          candidateName: a.candidate?.name || a.candidateName,
          status: a.status,
          appliedAt: a.appliedAt,
          resumeText: a.candidate?.resumeText || undefined,
        })),
      });
      setReport(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate report");
    } finally {
      setIsLoading(false);
    }
  }, [job, applications]);

  const handlePrint = () => {
    if (!report) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const htmlContent = generatePrintableReport(job, report);
    printWindow.document.write(htmlContent);
    printWindow.document.close();

    // Wait for content to load, then print
    printWindow.onload = () => {
      printWindow.print();
    };
  };

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div
        className="fixed inset-4 bg-background border rounded-lg shadow-lg flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
          <div>
            <h2 className="font-semibold">Job Status Report</h2>
            <p className="text-sm text-muted-foreground">{job.title}</p>
          </div>
          <div className="flex items-center gap-2">
            {report && (
              <Button variant="outline" size="sm" onClick={handlePrint}>
                <Printer className="h-4 w-4 mr-1.5" />
                Print / Save PDF
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-4">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-full">
              <Loader2 className="h-8 w-8 animate-spin text-brand-teal mb-3" />
              <p className="text-sm text-muted-foreground">Generating comprehensive report...</p>
              <p className="text-xs text-muted-foreground mt-1">This may take a moment</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-full">
              <AlertCircle className="h-8 w-8 text-brand-coral mb-3" />
              <p className="text-sm text-muted-foreground">{error}</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={loadReport}>
                Retry
              </Button>
            </div>
          ) : report ? (
            <div className="space-y-6 max-w-4xl mx-auto">
              {/* Summary Section */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-lg border bg-muted/30">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <Users className="h-4 w-4" />
                    <span className="text-xs">Total Candidates</span>
                  </div>
                  <p className="text-2xl font-bold">{report.summary.totalCandidates}</p>
                </div>
                <div className="p-4 rounded-lg border bg-muted/30">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <TrendingUp className="h-4 w-4" />
                    <span className="text-xs">Conversion Rate</span>
                  </div>
                  <p className="text-2xl font-bold">{report.summary.conversionRate}</p>
                </div>
                <div className="p-4 rounded-lg border bg-muted/30">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <Clock className="h-4 w-4" />
                    <span className="text-xs">Avg. Time in Pipeline</span>
                  </div>
                  <p className="text-2xl font-bold">{report.summary.averageTimeInPipeline}</p>
                </div>
                <div className={`p-4 rounded-lg border ${healthColors[report.pipelineHealth.status]}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <Target className="h-4 w-4" />
                    <span className="text-xs">Pipeline Health</span>
                  </div>
                  <p className="text-lg font-bold capitalize">
                    {report.pipelineHealth.status.replace("_", " ")}
                  </p>
                </div>
              </div>

              {/* Stage Breakdown */}
              <div className="space-y-3">
                <h3 className="text-sm font-medium">Pipeline Breakdown</h3>
                <div className="flex gap-2 flex-wrap">
                  {report.summary.byStage.map((stage) => (
                    <div
                      key={stage.stage}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg border bg-muted/30"
                    >
                      <span className="text-sm font-medium capitalize">{stage.stage}</span>
                      <Badge variant="secondary">{stage.count}</Badge>
                      <span className="text-xs text-muted-foreground">({stage.percentage}%)</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pipeline Health Insights */}
              <div className="space-y-3">
                <h3 className="text-sm font-medium">Insights & Recommendations</h3>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Insights
                    </p>
                    <ul className="space-y-1">
                      {report.pipelineHealth.insights.map((insight, i) => (
                        <li key={i} className="text-sm flex items-start gap-2">
                          <CheckCircle className="h-4 w-4 text-brand-teal shrink-0 mt-0.5" />
                          {insight}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Recommendations
                    </p>
                    <ul className="space-y-1">
                      {report.pipelineHealth.recommendations.map((rec, i) => (
                        <li key={i} className="text-sm flex items-start gap-2">
                          <ArrowRight className="h-4 w-4 text-brand-amber shrink-0 mt-0.5" />
                          {rec}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Candidate Analysis */}
              {report.candidateAnalysis.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-medium">Candidate Analysis</h3>
                  <div className="space-y-3">
                    {report.candidateAnalysis.map((candidate) => (
                      <div key={candidate.candidateId} className="p-4 rounded-lg border bg-muted/20">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <p className="font-medium">{candidate.name}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="outline" className="text-xs capitalize">
                                {candidate.currentStage}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                {candidate.daysInPipeline} days in pipeline
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="grid md:grid-cols-2 gap-3 mt-3">
                          <div>
                            <p className="text-xs font-medium text-brand-teal mb-1">Strengths</p>
                            <ul className="text-xs text-muted-foreground space-y-0.5">
                              {candidate.strengths.map((s, i) => (
                                <li key={i}>• {s}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-brand-coral mb-1">Concerns</p>
                            <ul className="text-xs text-muted-foreground space-y-0.5">
                              {candidate.concerns.length > 0 ? (
                                candidate.concerns.map((c, i) => <li key={i}>• {c}</li>)
                              ) : (
                                <li>No major concerns</li>
                              )}
                            </ul>
                          </div>
                        </div>
                        <div className="mt-3 p-2 rounded bg-muted/50">
                          <p className="text-xs">
                            <span className="font-medium">Recommendation:</span> {candidate.recommendation}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Stale Candidates */}
              {report.activitySummary.staleCandidates.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-medium flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-brand-amber" />
                    Candidates Needing Attention
                  </h3>
                  <div className="space-y-2">
                    {report.activitySummary.staleCandidates.map((candidate, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-3 rounded-lg border border-brand-amber/30 bg-brand-amber/5"
                      >
                        <div>
                          <p className="text-sm font-medium">{candidate.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {candidate.daysSinceLastActivity} days since last activity
                          </p>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {candidate.suggestedAction}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Next Steps */}
              <div className="space-y-3">
                <h3 className="text-sm font-medium">Recommended Next Steps</h3>
                <div className="space-y-2">
                  {report.nextSteps.map((step, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-lg border bg-muted/20">
                      <Badge variant="outline" className={`text-xs shrink-0 ${priorityColors[step.priority]}`}>
                        {step.priority}
                      </Badge>
                      <div>
                        <p className="text-sm font-medium">{step.action}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{step.rationale}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Generated timestamp */}
              <p className="text-xs text-muted-foreground text-center pt-4 border-t">
                Report generated on {report.generatedAt}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function generatePrintableReport(job: { title: string; department: string | null }, report: JobStatusReport): string {
  const priorityColors = {
    high: "#ef4444",
    medium: "#f59e0b",
    low: "#6b7280",
  };

  const healthColors = {
    healthy: "#22c55e",
    needs_attention: "#f59e0b",
    critical: "#ef4444",
  };

  return `<!DOCTYPE html>
<html>
<head>
  <title>Job Status Report - ${job.title}</title>
  <style>
    @media print {
      @page {
        margin: 0.75in;
        size: A4;
      }
      body {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 11px;
      line-height: 1.5;
      color: #1f2937;
      padding: 20px;
    }

    h1 {
      font-size: 20px;
      margin-bottom: 4px;
      color: #111827;
    }

    h2 {
      font-size: 14px;
      margin-top: 20px;
      margin-bottom: 10px;
      padding-bottom: 4px;
      border-bottom: 2px solid #14b8a6;
      color: #111827;
    }

    h3 {
      font-size: 12px;
      margin-top: 12px;
      margin-bottom: 6px;
      color: #374151;
    }

    .header {
      margin-bottom: 20px;
      padding-bottom: 12px;
      border-bottom: 1px solid #e5e7eb;
    }

    .subtitle {
      color: #6b7280;
      font-size: 12px;
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 20px;
    }

    .stat-card {
      padding: 12px;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      background: #f9fafb;
    }

    .stat-label {
      font-size: 10px;
      color: #6b7280;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .stat-value {
      font-size: 18px;
      font-weight: 700;
      color: #111827;
      margin-top: 4px;
    }

    .health-badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
    }

    .stage-breakdown {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }

    .stage-item {
      padding: 6px 10px;
      border: 1px solid #e5e7eb;
      border-radius: 4px;
      font-size: 11px;
    }

    .stage-count {
      font-weight: 600;
      margin-left: 4px;
    }

    .two-column {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }

    ul {
      padding-left: 16px;
    }

    li {
      margin-bottom: 4px;
    }

    .candidate-card {
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 12px;
      margin-bottom: 12px;
      page-break-inside: avoid;
    }

    .candidate-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }

    .candidate-name {
      font-weight: 600;
      font-size: 12px;
    }

    .candidate-meta {
      font-size: 10px;
      color: #6b7280;
    }

    .badge {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 9px;
      font-weight: 500;
      text-transform: capitalize;
      background: #f3f4f6;
      border: 1px solid #e5e7eb;
    }

    .recommendation-box {
      background: #f0fdfa;
      border: 1px solid #99f6e4;
      border-radius: 4px;
      padding: 8px;
      margin-top: 8px;
      font-size: 10px;
    }

    .alert-card {
      border: 1px solid #fcd34d;
      background: #fffbeb;
      border-radius: 6px;
      padding: 10px;
      margin-bottom: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .next-step {
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 10px;
      margin-bottom: 8px;
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }

    .priority-badge {
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 9px;
      font-weight: 600;
      text-transform: uppercase;
      color: white;
    }

    .footer {
      margin-top: 24px;
      padding-top: 12px;
      border-top: 1px solid #e5e7eb;
      text-align: center;
      font-size: 10px;
      color: #9ca3af;
    }

    .section-label {
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 4px;
    }

    .strength { color: #14b8a6; }
    .concern { color: #ef4444; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Job Status Report: ${job.title}</h1>
    ${job.department ? `<div class="subtitle">${job.department}</div>` : ""}
    <div class="subtitle">Generated: ${report.generatedAt}</div>
  </div>

  <div class="stats-grid">
    <div class="stat-card">
      <div class="stat-label">Total Candidates</div>
      <div class="stat-value">${report.summary.totalCandidates}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Conversion Rate</div>
      <div class="stat-value">${report.summary.conversionRate}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Avg. Time in Pipeline</div>
      <div class="stat-value">${report.summary.averageTimeInPipeline}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Pipeline Health</div>
      <div class="stat-value">
        <span class="health-badge" style="background: ${healthColors[report.pipelineHealth.status]}20; color: ${healthColors[report.pipelineHealth.status]}">
          ${report.pipelineHealth.status.replace("_", " ")}
        </span>
      </div>
    </div>
  </div>

  <h2>Pipeline Breakdown</h2>
  <div class="stage-breakdown">
    ${report.summary.byStage.map((s) => `
      <div class="stage-item">
        ${s.stage}<span class="stage-count">${s.count}</span>
        <span style="color: #9ca3af;">(${s.percentage}%)</span>
      </div>
    `).join("")}
  </div>

  <h2>Insights & Recommendations</h2>
  <div class="two-column">
    <div>
      <div class="section-label strength">Insights</div>
      <ul>
        ${report.pipelineHealth.insights.map((i) => `<li>${i}</li>`).join("")}
      </ul>
    </div>
    <div>
      <div class="section-label" style="color: #f59e0b;">Recommendations</div>
      <ul>
        ${report.pipelineHealth.recommendations.map((r) => `<li>${r}</li>`).join("")}
      </ul>
    </div>
  </div>

  ${report.candidateAnalysis.length > 0 ? `
    <h2>Candidate Analysis</h2>
    ${report.candidateAnalysis.map((c) => `
      <div class="candidate-card">
        <div class="candidate-header">
          <div>
            <div class="candidate-name">${c.name}</div>
            <div class="candidate-meta">${c.daysInPipeline} days in pipeline</div>
          </div>
          <span class="badge">${c.currentStage}</span>
        </div>
        <div class="two-column" style="margin-top: 8px;">
          <div>
            <div class="section-label strength">Strengths</div>
            <ul style="font-size: 10px;">
              ${c.strengths.map((s) => `<li>${s}</li>`).join("")}
            </ul>
          </div>
          <div>
            <div class="section-label concern">Concerns</div>
            <ul style="font-size: 10px;">
              ${c.concerns.length > 0 ? c.concerns.map((con) => `<li>${con}</li>`).join("") : "<li>No major concerns</li>"}
            </ul>
          </div>
        </div>
        <div class="recommendation-box">
          <strong>Recommendation:</strong> ${c.recommendation}
        </div>
      </div>
    `).join("")}
  ` : ""}

  ${report.activitySummary.staleCandidates.length > 0 ? `
    <h2>Candidates Needing Attention</h2>
    ${report.activitySummary.staleCandidates.map((c) => `
      <div class="alert-card">
        <div>
          <div style="font-weight: 600;">${c.name}</div>
          <div style="font-size: 10px; color: #6b7280;">${c.daysSinceLastActivity} days since last activity</div>
        </div>
        <span class="badge">${c.suggestedAction}</span>
      </div>
    `).join("")}
  ` : ""}

  <h2>Recommended Next Steps</h2>
  ${report.nextSteps.map((s) => `
    <div class="next-step">
      <span class="priority-badge" style="background: ${priorityColors[s.priority]};">${s.priority}</span>
      <div>
        <div style="font-weight: 600;">${s.action}</div>
        <div style="font-size: 10px; color: #6b7280; margin-top: 2px;">${s.rationale}</div>
      </div>
    </div>
  `).join("")}

  <div class="footer">
    Report generated on ${report.generatedAt}
  </div>
</body>
</html>`;
}
