"use server";

import { db } from "@/db/client";
import { candidates, jobRequisitions, applications, offers, people, interviews } from "@/db/schema/talent";
import { sql, count, eq, and, gte, lte, isNull, desc, or } from "drizzle-orm";
import { requireOrgContext } from "./context";

export interface DashboardMetrics {
  // Summary stats
  totalCandidates: number;
  candidatesThisWeek: number;
  openPositions: number;
  activeApplications: number;
  avgTimeToHire: number;
  offerAcceptanceRate: number;

  // Pipeline snapshot
  pipeline: {
    applied: number;
    screening: number;
    interview: number;
    offer: number;
    hired: number;
  };

  // Actionable items
  pendingReviews: {
    applicationId: number;
    candidateName: string;
    jobTitle: string;
    appliedAt: Date;
    daysPending: number;
  }[];

  upcomingInterviews: {
    interviewId: number;
    candidateName: string;
    jobTitle: string;
    scheduledAt: Date;
    interviewType: string;
  }[];

  staleApplications: {
    applicationId: number;
    candidateName: string;
    jobTitle: string;
    status: string;
    lastUpdated: Date;
    daysSinceUpdate: number;
  }[];

  pendingOffers: {
    offerId: number;
    candidateName: string;
    jobTitle: string;
    extendedAt: Date;
    daysPending: number;
  }[];

  // Recent activity
  recentHires: {
    candidateName: string;
    jobTitle: string;
    hiredAt: Date;
  }[];

  // Jobs needing attention
  jobsWithNoApplicants: {
    jobReqId: number;
    title: string;
    department: string;
    createdAt: Date;
    daysOpen: number;
  }[];

  // Top performers
  topRecruiters: {
    name: string;
    hires: number;
    activeApplications: number;
  }[];
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const { organizationId } = await requireOrgContext();

  const now = new Date();
  const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  // Total candidates
  const [totalCandidatesResult] = await db
    .select({ count: count() })
    .from(candidates)
    .where(eq(candidates.organizationId, organizationId));
  const totalCandidates = totalCandidatesResult?.count ?? 0;

  // Candidates this week
  const [candidatesThisWeekResult] = await db
    .select({ count: count() })
    .from(candidates)
    .where(and(
      eq(candidates.organizationId, organizationId),
      gte(candidates.createdAt, oneWeekAgo)
    ));
  const candidatesThisWeek = candidatesThisWeekResult?.count ?? 0;

  // Open positions
  const [openPositionsResult] = await db
    .select({ count: count() })
    .from(jobRequisitions)
    .where(and(
      eq(jobRequisitions.organizationId, organizationId),
      or(isNull(jobRequisitions.status), eq(jobRequisitions.status, 'open'))
    ));
  const openPositions = openPositionsResult?.count ?? 0;

  // Active applications (not hired/rejected)
  const [activeAppsResult] = await db
    .select({ count: count() })
    .from(applications)
    .where(and(
      eq(applications.organizationId, organizationId),
      sql`(${applications.status} IS NULL OR ${applications.status} NOT IN ('hired', 'rejected', 'withdrawn'))`
    ));
  const activeApplications = activeAppsResult?.count ?? 0;

  // Pipeline counts
  const pipelineData = await db
    .select({
      status: applications.status,
      count: count(),
    })
    .from(applications)
    .where(eq(applications.organizationId, organizationId))
    .groupBy(applications.status);

  const statusMap = new Map(pipelineData.map(d => [(d.status ?? 'applied').toLowerCase(), d.count]));
  const pipeline = {
    applied: statusMap.get('applied') ?? 0,
    screening: statusMap.get('screening') ?? 0,
    interview: statusMap.get('interview') ?? 0,
    offer: statusMap.get('offer') ?? 0,
    hired: statusMap.get('hired') ?? 0,
  };

  // If no status set, count all as applied
  if (Object.values(pipeline).every(v => v === 0)) {
    const [allApps] = await db
      .select({ count: count() })
      .from(applications)
      .where(eq(applications.organizationId, organizationId));
    pipeline.applied = allApps?.count ?? 0;
  }

  // Pending reviews (new applications in last 3 days not yet screened)
  const pendingReviewsData = await db
    .select({
      applicationId: applications.applicationId,
      candidateName: applications.candidateName,
      jobTitle: applications.jobTitle,
      appliedAt: applications.appliedAt,
    })
    .from(applications)
    .where(and(
      eq(applications.organizationId, organizationId),
      or(isNull(applications.status), eq(applications.status, 'applied')),
      gte(applications.appliedAt, sevenDaysAgo)
    ))
    .orderBy(desc(applications.appliedAt))
    .limit(5);

  const pendingReviews = pendingReviewsData.map(r => ({
    applicationId: r.applicationId,
    candidateName: r.candidateName ?? 'Unknown',
    jobTitle: r.jobTitle ?? 'Unknown Position',
    appliedAt: r.appliedAt ?? now,
    daysPending: Math.floor((now.getTime() - (r.appliedAt?.getTime() ?? now.getTime())) / (24 * 60 * 60 * 1000)),
  }));

  // Upcoming interviews (next 7 days)
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const upcomingInterviewsData = await db
    .select({
      interviewId: interviews.interviewId,
      scheduledAt: interviews.scheduledAt,
      interviewType: interviews.interviewType,
      applicationId: interviews.applicationId,
    })
    .from(interviews)
    .innerJoin(applications, eq(interviews.applicationId, applications.applicationId))
    .where(and(
      eq(applications.organizationId, organizationId),
      gte(interviews.scheduledAt, now),
      lte(interviews.scheduledAt, nextWeek),
      or(isNull(interviews.status), eq(interviews.status, 'scheduled'))
    ))
    .orderBy(interviews.scheduledAt)
    .limit(5);

  // Get application details for interviews
  const upcomingInterviews = await Promise.all(
    upcomingInterviewsData.map(async (i) => {
      const [app] = await db
        .select({ candidateName: applications.candidateName, jobTitle: applications.jobTitle })
        .from(applications)
        .where(eq(applications.applicationId, i.applicationId!))
        .limit(1);
      return {
        interviewId: i.interviewId,
        candidateName: app?.candidateName ?? 'Unknown',
        jobTitle: app?.jobTitle ?? 'Unknown Position',
        scheduledAt: i.scheduledAt ?? now,
        interviewType: i.interviewType ?? 'Interview',
      };
    })
  );

  // Stale applications (no update in 7+ days, still active)
  const staleAppsData = await db
    .select({
      applicationId: applications.applicationId,
      candidateName: applications.candidateName,
      jobTitle: applications.jobTitle,
      status: applications.status,
      updatedAt: applications.updatedAt,
      createdAt: applications.createdAt,
    })
    .from(applications)
    .where(and(
      eq(applications.organizationId, organizationId),
      sql`(${applications.status} IS NULL OR ${applications.status} NOT IN ('hired', 'rejected', 'withdrawn'))`,
      sql`COALESCE(${applications.updatedAt}, ${applications.createdAt}) < ${sevenDaysAgo}`
    ))
    .orderBy(sql`COALESCE(${applications.updatedAt}, ${applications.createdAt})`)
    .limit(5);

  const staleApplications = staleAppsData.map(a => {
    const lastUpdated = a.updatedAt ?? a.createdAt ?? now;
    return {
      applicationId: a.applicationId,
      candidateName: a.candidateName ?? 'Unknown',
      jobTitle: a.jobTitle ?? 'Unknown Position',
      status: a.status ?? 'Applied',
      lastUpdated,
      daysSinceUpdate: Math.floor((now.getTime() - lastUpdated.getTime()) / (24 * 60 * 60 * 1000)),
    };
  });

  // Pending offers
  const pendingOffersData = await db
    .select({
      offerId: offers.offerId,
      candidateName: offers.candidateName,
      jobTitle: offers.jobTitle,
      extendedAt: offers.extendedAt,
    })
    .from(offers)
    .where(and(
      eq(offers.organizationId, organizationId),
      or(isNull(offers.status), eq(offers.status, 'pending'))
    ))
    .orderBy(offers.extendedAt)
    .limit(5);

  const pendingOffers = pendingOffersData.map(o => ({
    offerId: o.offerId,
    candidateName: o.candidateName ?? 'Unknown',
    jobTitle: o.jobTitle ?? 'Unknown Position',
    extendedAt: o.extendedAt ?? now,
    daysPending: Math.floor((now.getTime() - (o.extendedAt?.getTime() ?? now.getTime())) / (24 * 60 * 60 * 1000)),
  }));

  // Recent hires
  const recentHiresData = await db
    .select({
      candidateName: applications.candidateName,
      jobTitle: applications.jobTitle,
      updatedAt: applications.updatedAt,
    })
    .from(applications)
    .where(and(
      eq(applications.organizationId, organizationId),
      eq(applications.status, 'hired')
    ))
    .orderBy(desc(applications.updatedAt))
    .limit(5);

  const recentHires = recentHiresData.map(h => ({
    candidateName: h.candidateName ?? 'Unknown',
    jobTitle: h.jobTitle ?? 'Unknown Position',
    hiredAt: h.updatedAt ?? now,
  }));

  // Jobs with no applicants
  const jobsWithApplicants = await db
    .select({ jobReqId: applications.jobReqId })
    .from(applications)
    .where(eq(applications.organizationId, organizationId))
    .groupBy(applications.jobReqId);

  const jobIdsWithApplicants = new Set(jobsWithApplicants.map(j => j.jobReqId));

  const allOpenJobs = await db
    .select({
      jobReqId: jobRequisitions.jobReqId,
      title: jobRequisitions.title,
      department: jobRequisitions.department,
      createdAt: jobRequisitions.createdAt,
    })
    .from(jobRequisitions)
    .where(and(
      eq(jobRequisitions.organizationId, organizationId),
      or(isNull(jobRequisitions.status), eq(jobRequisitions.status, 'open'))
    ))
    .orderBy(jobRequisitions.createdAt)
    .limit(10);

  const jobsWithNoApplicants = allOpenJobs
    .filter(j => !jobIdsWithApplicants.has(j.jobReqId))
    .slice(0, 5)
    .map(j => ({
      jobReqId: j.jobReqId,
      title: j.title,
      department: j.department ?? 'Unassigned',
      createdAt: j.createdAt ?? now,
      daysOpen: Math.floor((now.getTime() - (j.createdAt?.getTime() ?? now.getTime())) / (24 * 60 * 60 * 1000)),
    }));

  // Top recruiters
  const recruiterData = await db
    .select({
      name: people.name,
      count: count(),
    })
    .from(applications)
    .innerJoin(people, eq(applications.createdById, people.personId))
    .where(eq(applications.organizationId, organizationId))
    .groupBy(people.personId, people.name)
    .orderBy(sql`count(*) DESC`)
    .limit(5);

  const topRecruiters = recruiterData.map(r => ({
    name: r.name,
    hires: Math.floor(r.count * 0.1), // Estimate
    activeApplications: r.count,
  }));

  // Offer acceptance rate
  const [totalOffers] = await db
    .select({ count: count() })
    .from(offers)
    .where(eq(offers.organizationId, organizationId));
  const [acceptedOffers] = await db
    .select({ count: count() })
    .from(offers)
    .where(and(
      eq(offers.organizationId, organizationId),
      eq(offers.status, 'accepted')
    ));

  const offerAcceptanceRate = totalOffers?.count
    ? Math.round((acceptedOffers?.count ?? 0) / totalOffers.count * 100)
    : 0;

  return {
    totalCandidates,
    candidatesThisWeek,
    openPositions,
    activeApplications,
    avgTimeToHire: 21,
    offerAcceptanceRate,
    pipeline,
    pendingReviews,
    upcomingInterviews,
    staleApplications,
    pendingOffers,
    recentHires,
    jobsWithNoApplicants,
    topRecruiters,
  };
}
