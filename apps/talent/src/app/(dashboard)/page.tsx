import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Button } from "@repo/ui/components/ui/button";
import { Badge } from "@repo/ui/components/ui/badge";
import {
  Users,
  Briefcase,
  Clock,
  AlertCircle,
  Calendar,
  ChevronRight,
  FileText,
  UserCheck,
  TrendingUp,
  ArrowRight,
  LayoutDashboard,
} from "lucide-react";
import { getDashboardMetrics } from "@/actions/dashboard";

export const dynamic = "force-dynamic";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date);
}

function formatTime(date: Date) {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(date);
}

export default async function DashboardPage() {
  const metrics = await getDashboardMetrics();

  const totalPipeline = Object.values(metrics.pipeline).reduce((a, b) => a + b, 0);
  const hasActions = metrics.pendingReviews.length > 0 ||
    metrics.staleApplications.length > 0 ||
    metrics.pendingOffers.length > 0 ||
    metrics.jobsWithNoApplicants.length > 0;

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
        <div className="flex items-center gap-2">
          <LayoutDashboard className="h-4 w-4" />
          <h1 className="text-base font-semibold">Dashboard</h1>
        </div>
        <div className="flex items-center gap-4 text-sm min-h-9">
          <div className="flex items-center gap-1.5">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">{metrics.totalCandidates}</span>
            <span className="text-muted-foreground">candidates</span>
            {metrics.candidatesThisWeek > 0 && (
              <Badge variant="secondary" className="text-xs ml-1 py-0">+{metrics.candidatesThisWeek} this week</Badge>
            )}
          </div>
          <div className="h-4 w-px bg-border" />
          <div className="flex items-center gap-1.5">
            <Briefcase className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">{metrics.openPositions}</span>
            <span className="text-muted-foreground">open positions</span>
          </div>
          <div className="h-4 w-px bg-border" />
          <div className="flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">{metrics.avgTimeToHire}d</span>
            <span className="text-muted-foreground">avg time to hire</span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-4">
        {/* Pipeline summary */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Pipeline</CardTitle>
              <Link href="/pipeline" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
                View all <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {totalPipeline > 0 ? (
              <div className="flex items-center gap-1">
                {Object.entries(metrics.pipeline).map(([stage, count]) => {
                  const width = totalPipeline > 0 ? (count / totalPipeline) * 100 : 0;
                  const labels: Record<string, string> = {
                    applied: "Applied",
                    screening: "Screening",
                    interview: "Interview",
                    offer: "Offer",
                    hired: "Hired",
                  };
                  if (count === 0) return null;
                  return (
                    <div
                      key={stage}
                      className="relative group"
                      style={{ width: `${Math.max(width, 8)}%` }}
                    >
                      <div className={`h-8 rounded-sm bg-muted hover:bg-muted/80 transition-colors flex items-center justify-center`}>
                        <span className="text-xs font-medium">{count}</span>
                      </div>
                      <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[10px] text-muted-foreground whitespace-nowrap">
                        {labels[stage]}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No applications yet</p>
            )}
            <div className="h-4" />
          </CardContent>
        </Card>

        {/* Actions needed */}
        {hasActions && (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {/* Pending Reviews */}
            {metrics.pendingReviews.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Pending Reviews
                    <Badge variant="secondary" className="ml-auto">{metrics.pendingReviews.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {metrics.pendingReviews.slice(0, 3).map((app) => (
                    <Link
                      key={app.applicationId}
                      href={`/pipeline/${app.applicationId}`}
                      className="block p-2 -mx-2 rounded hover:bg-muted transition-colors"
                    >
                      <div className="text-sm font-medium truncate">{app.candidateName}</div>
                      <div className="text-xs text-muted-foreground flex items-center justify-between">
                        <span className="truncate">{app.jobTitle}</span>
                        <span>{app.daysPending}d ago</span>
                      </div>
                    </Link>
                  ))}
                  {metrics.pendingReviews.length > 3 && (
                    <Link href="/pipeline?status=applied" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
                      +{metrics.pendingReviews.length - 3} more <ArrowRight className="h-3 w-3" />
                    </Link>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Stale Applications */}
            {metrics.staleApplications.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-amber-500" />
                    Needs Attention
                    <Badge variant="secondary" className="ml-auto">{metrics.staleApplications.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {metrics.staleApplications.slice(0, 3).map((app) => (
                    <Link
                      key={app.applicationId}
                      href={`/pipeline/${app.applicationId}`}
                      className="block p-2 -mx-2 rounded hover:bg-muted transition-colors"
                    >
                      <div className="text-sm font-medium truncate">{app.candidateName}</div>
                      <div className="text-xs text-muted-foreground flex items-center justify-between">
                        <span className="truncate">{app.status}</span>
                        <span className="text-amber-600">{app.daysSinceUpdate}d stale</span>
                      </div>
                    </Link>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Pending Offers */}
            {metrics.pendingOffers.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" />
                    Pending Offers
                    <Badge variant="secondary" className="ml-auto">{metrics.pendingOffers.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {metrics.pendingOffers.slice(0, 3).map((offer) => (
                    <div key={offer.offerId} className="p-2 -mx-2">
                      <div className="text-sm font-medium truncate">{offer.candidateName}</div>
                      <div className="text-xs text-muted-foreground flex items-center justify-between">
                        <span className="truncate">{offer.jobTitle}</span>
                        <span>{offer.daysPending}d pending</span>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Jobs without applicants */}
            {metrics.jobsWithNoApplicants.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Briefcase className="h-4 w-4" />
                    No Applicants
                    <Badge variant="secondary" className="ml-auto">{metrics.jobsWithNoApplicants.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {metrics.jobsWithNoApplicants.slice(0, 3).map((job) => (
                    <Link
                      key={job.jobReqId}
                      href={`/jobs/${job.jobReqId}`}
                      className="block p-2 -mx-2 rounded hover:bg-muted transition-colors"
                    >
                      <div className="text-sm font-medium truncate">{job.title}</div>
                      <div className="text-xs text-muted-foreground flex items-center justify-between">
                        <span>{job.department}</span>
                        <span>{job.daysOpen}d open</span>
                      </div>
                    </Link>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Two column layout */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Upcoming Interviews */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Upcoming Interviews
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {metrics.upcomingInterviews.length > 0 ? (
                <div className="space-y-2">
                  {metrics.upcomingInterviews.map((interview) => (
                    <div key={interview.interviewId} className="flex items-center gap-3 p-2 -mx-2 rounded hover:bg-muted transition-colors">
                      <div className="text-center min-w-[3rem]">
                        <div className="text-xs text-muted-foreground">{formatDate(interview.scheduledAt)}</div>
                        <div className="text-sm font-medium">{formatTime(interview.scheduledAt)}</div>
                      </div>
                      <div className="h-8 w-px bg-border" />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{interview.candidateName}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {interview.jobTitle} · {interview.interviewType}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground py-4 text-center">No upcoming interviews</p>
              )}
            </CardContent>
          </Card>

          {/* Recent Hires */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <UserCheck className="h-4 w-4" />
                Recent Hires
              </CardTitle>
            </CardHeader>
            <CardContent>
              {metrics.recentHires.length > 0 ? (
                <div className="space-y-2">
                  {metrics.recentHires.map((hire, index) => (
                    <div key={index} className="flex items-center gap-3 p-2 -mx-2">
                      <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs font-medium">
                        {hire.candidateName.split(' ').map(n => n[0]).join('').slice(0, 2)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{hire.candidateName}</div>
                        <div className="text-xs text-muted-foreground truncate">{hire.jobTitle}</div>
                      </div>
                      <div className="text-xs text-muted-foreground">{formatDate(hire.hiredAt)}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground py-4 text-center">No recent hires</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Empty state */}
        {!hasActions && metrics.totalCandidates === 0 && (
          <Card className="p-8">
            <div className="text-center">
              <Users className="h-10 w-10 mx-auto mb-3 text-muted-foreground/50" />
              <h3 className="font-medium mb-1">Get started</h3>
              <p className="text-sm text-muted-foreground mb-4">Add candidates and job requisitions to start tracking your pipeline.</p>
              <div className="flex items-center justify-center gap-2">
                <Button asChild size="sm">
                  <Link href="/candidates/new">Add Candidate</Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/jobs/new">Create Job</Link>
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
