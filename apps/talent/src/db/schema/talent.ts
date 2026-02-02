import {
  pgSchema,
  serial,
  text,
  timestamp,
  integer,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Define talent schema for talent acquisition tables
export const talentSchema = pgSchema("talent");

// =========================
// INTERNAL USERS (RECRUITERS)
// =========================

export const people = talentSchema.table("people", {
  personId: serial("person_id").primaryKey(),
  userId: text("user_id"),  // Links to auth.user.id
  organizationId: text("organization_id"),  // Links to auth.organization.id
  name: text("name").notNull(),
  email: text("email").unique().notNull(),
  roleSummary: text("role_summary"),
  profileText: text("profile_text"),
  createdAt: timestamp("created_at").defaultNow(),
});

// =========================
// CANDIDATES
// =========================

export const candidates = talentSchema.table("candidates", {
  candidateId: serial("candidate_id").primaryKey(),
  organizationId: text("organization_id"),
  name: text("name").notNull(),
  email: text("email").unique().notNull(),
  phone: text("phone"),
  resumeText: text("resume_text"),

  // Audit columns
  createdById: integer("created_by_id").references(() => people.personId),
  createdByName: text("created_by_name"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedById: integer("updated_by_id").references(() => people.personId),
  updatedByName: text("updated_by_name"),
  updatedAt: timestamp("updated_at"),
});

// =========================
// JOB REQUISITIONS
// =========================

export const jobRequisitions = talentSchema.table("job_requisitions", {
  jobReqId: serial("job_req_id").primaryKey(),
  organizationId: text("organization_id"),
  title: text("title").notNull(),
  department: text("department"),
  jobText: text("job_text"),
  status: text("status"),

  // Audit columns
  createdById: integer("created_by_id").references(() => people.personId),
  createdByName: text("created_by_name"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedById: integer("updated_by_id").references(() => people.personId),
  updatedByName: text("updated_by_name"),
  updatedAt: timestamp("updated_at"),
});

// =========================
// APPLICATIONS
// =========================

export const applications = talentSchema.table("applications", {
  applicationId: serial("application_id").primaryKey(),
  organizationId: text("organization_id"),
  candidateId: integer("candidate_id").references(() => candidates.candidateId),
  candidateName: text("candidate_name"),
  candidateEmail: text("candidate_email"),
  jobReqId: integer("job_req_id").references(() => jobRequisitions.jobReqId),
  jobTitle: text("job_title"),
  applicationText: text("application_text"),
  status: text("status"),
  appliedAt: timestamp("applied_at").defaultNow(),

  // Audit columns
  createdById: integer("created_by_id").references(() => people.personId),
  createdByName: text("created_by_name"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedById: integer("updated_by_id").references(() => people.personId),
  updatedByName: text("updated_by_name"),
  updatedAt: timestamp("updated_at"),
});

// =========================
// INTERVIEWS
// =========================

export const interviews = talentSchema.table("interviews", {
  interviewId: serial("interview_id").primaryKey(),
  organizationId: text("organization_id"),
  applicationId: integer("application_id").references(() => applications.applicationId),
  interviewType: text("interview_type"),
  scheduledAt: timestamp("scheduled_at"),
  interviewerNames: text("interviewer_names"),
  interviewText: text("interview_text"),
  status: text("status"),

  // Audit columns
  createdById: integer("created_by_id").references(() => people.personId),
  createdByName: text("created_by_name"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedById: integer("updated_by_id").references(() => people.personId),
  updatedByName: text("updated_by_name"),
  updatedAt: timestamp("updated_at"),
});

// =========================
// EVALUATIONS (SCORECARDS)
// =========================

export const evaluations = talentSchema.table("evaluations", {
  evaluationId: serial("evaluation_id").primaryKey(),
  organizationId: text("organization_id"),
  interviewId: integer("interview_id").references(() => interviews.interviewId),
  evaluatorId: integer("evaluator_id").references(() => people.personId),
  evaluatorName: text("evaluator_name"),
  evaluationText: text("evaluation_text"),
  reviewedById: integer("reviewed_by_id").references(() => people.personId),
  reviewedByName: text("reviewed_by_name"),

  // Audit columns
  createdById: integer("created_by_id").references(() => people.personId),
  createdByName: text("created_by_name"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedById: integer("updated_by_id").references(() => people.personId),
  updatedByName: text("updated_by_name"),
  updatedAt: timestamp("updated_at"),
});

// =========================
// OFFERS
// =========================

export const offers = talentSchema.table("offers", {
  offerId: serial("offer_id").primaryKey(),
  organizationId: text("organization_id"),
  applicationId: integer("application_id").references(() => applications.applicationId),
  candidateName: text("candidate_name"),
  jobTitle: text("job_title"),
  offerText: text("offer_text"),
  status: text("status"),
  extendedById: integer("extended_by_id").references(() => people.personId),
  extendedByName: text("extended_by_name"),
  approvedById: integer("approved_by_id").references(() => people.personId),
  approvedByName: text("approved_by_name"),
  extendedAt: timestamp("extended_at"),
  acceptedAt: timestamp("accepted_at"),

  // Audit columns
  createdById: integer("created_by_id").references(() => people.personId),
  createdByName: text("created_by_name"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedById: integer("updated_by_id").references(() => people.personId),
  updatedByName: text("updated_by_name"),
  updatedAt: timestamp("updated_at"),
});

// =========================
// BACKGROUND CHECKS
// =========================

export const backgroundChecks = talentSchema.table("background_checks", {
  backgroundCheckId: serial("background_check_id").primaryKey(),
  organizationId: text("organization_id"),
  offerId: integer("offer_id").references(() => offers.offerId),
  providerName: text("provider_name"),
  backgroundCheckText: text("background_check_text"),
  status: text("status"),
  requestedAt: timestamp("requested_at").defaultNow(),
  completedAt: timestamp("completed_at"),

  // Audit columns
  createdById: integer("created_by_id").references(() => people.personId),
  createdByName: text("created_by_name"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedById: integer("updated_by_id").references(() => people.personId),
  updatedByName: text("updated_by_name"),
  updatedAt: timestamp("updated_at"),
});

// =========================
// HRIS / ONBOARDING
// =========================

export const hrisOnboarding = talentSchema.table("hris_onboarding", {
  onboardingId: serial("onboarding_id").primaryKey(),
  organizationId: text("organization_id"),
  candidateId: integer("candidate_id").references(() => candidates.candidateId),
  candidateName: text("candidate_name"),
  jobTitle: text("job_title"),
  onboardingText: text("onboarding_text"),
  status: text("status"),
  onboardedAt: timestamp("onboarded_at"),

  // Audit columns
  createdById: integer("created_by_id").references(() => people.personId),
  createdByName: text("created_by_name"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedById: integer("updated_by_id").references(() => people.personId),
  updatedByName: text("updated_by_name"),
  updatedAt: timestamp("updated_at"),
});

// =========================
// JOB BOARD POSTS
// =========================

export const jobBoardPosts = talentSchema.table("job_board_posts", {
  postId: serial("post_id").primaryKey(),
  organizationId: text("organization_id"),
  jobReqId: integer("job_req_id").references(() => jobRequisitions.jobReqId),
  jobTitle: text("job_title"),
  boardName: text("board_name"),
  postText: text("post_text"),
  postedAt: timestamp("posted_at").defaultNow(),

  // Audit columns
  createdById: integer("created_by_id").references(() => people.personId),
  createdByName: text("created_by_name"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedById: integer("updated_by_id").references(() => people.personId),
  updatedByName: text("updated_by_name"),
  updatedAt: timestamp("updated_at"),
});

// =========================
// RELATIONS
// =========================

export const peopleRelations = relations(people, ({ many }) => ({
  createdCandidates: many(candidates, { relationName: "candidateCreatedBy" }),
  createdJobs: many(jobRequisitions, { relationName: "jobCreatedBy" }),
  evaluations: many(evaluations, { relationName: "evaluationEvaluator" }),
}));

export const candidatesRelations = relations(candidates, ({ one, many }) => ({
  applications: many(applications),
  onboarding: many(hrisOnboarding),
  createdBy: one(people, {
    fields: [candidates.createdById],
    references: [people.personId],
    relationName: "candidateCreatedBy",
  }),
  updatedBy: one(people, {
    fields: [candidates.updatedById],
    references: [people.personId],
    relationName: "candidateUpdatedBy",
  }),
}));

export const jobRequisitionsRelations = relations(jobRequisitions, ({ one, many }) => ({
  createdBy: one(people, {
    fields: [jobRequisitions.createdById],
    references: [people.personId],
    relationName: "jobCreatedBy",
  }),
  updatedBy: one(people, {
    fields: [jobRequisitions.updatedById],
    references: [people.personId],
    relationName: "jobUpdatedBy",
  }),
  applications: many(applications),
  jobBoardPosts: many(jobBoardPosts),
}));

export const applicationsRelations = relations(applications, ({ one, many }) => ({
  candidate: one(candidates, {
    fields: [applications.candidateId],
    references: [candidates.candidateId],
  }),
  jobRequisition: one(jobRequisitions, {
    fields: [applications.jobReqId],
    references: [jobRequisitions.jobReqId],
  }),
  interviews: many(interviews),
  offers: many(offers),
  createdBy: one(people, {
    fields: [applications.createdById],
    references: [people.personId],
    relationName: "applicationCreatedBy",
  }),
  updatedBy: one(people, {
    fields: [applications.updatedById],
    references: [people.personId],
    relationName: "applicationUpdatedBy",
  }),
}));

export const interviewsRelations = relations(interviews, ({ one, many }) => ({
  application: one(applications, {
    fields: [interviews.applicationId],
    references: [applications.applicationId],
  }),
  evaluations: many(evaluations),
  createdBy: one(people, {
    fields: [interviews.createdById],
    references: [people.personId],
    relationName: "interviewCreatedBy",
  }),
  updatedBy: one(people, {
    fields: [interviews.updatedById],
    references: [people.personId],
    relationName: "interviewUpdatedBy",
  }),
}));

export const evaluationsRelations = relations(evaluations, ({ one }) => ({
  interview: one(interviews, {
    fields: [evaluations.interviewId],
    references: [interviews.interviewId],
  }),
  evaluator: one(people, {
    fields: [evaluations.evaluatorId],
    references: [people.personId],
    relationName: "evaluationEvaluator",
  }),
  reviewedBy: one(people, {
    fields: [evaluations.reviewedById],
    references: [people.personId],
    relationName: "evaluationReviewedBy",
  }),
  createdBy: one(people, {
    fields: [evaluations.createdById],
    references: [people.personId],
    relationName: "evaluationCreatedBy",
  }),
  updatedBy: one(people, {
    fields: [evaluations.updatedById],
    references: [people.personId],
    relationName: "evaluationUpdatedBy",
  }),
}));

export const offersRelations = relations(offers, ({ one, many }) => ({
  application: one(applications, {
    fields: [offers.applicationId],
    references: [applications.applicationId],
  }),
  backgroundChecks: many(backgroundChecks),
  extendedBy: one(people, {
    fields: [offers.extendedById],
    references: [people.personId],
    relationName: "offerExtendedBy",
  }),
  approvedBy: one(people, {
    fields: [offers.approvedById],
    references: [people.personId],
    relationName: "offerApprovedBy",
  }),
  createdBy: one(people, {
    fields: [offers.createdById],
    references: [people.personId],
    relationName: "offerCreatedBy",
  }),
  updatedBy: one(people, {
    fields: [offers.updatedById],
    references: [people.personId],
    relationName: "offerUpdatedBy",
  }),
}));

export const backgroundChecksRelations = relations(backgroundChecks, ({ one }) => ({
  offer: one(offers, {
    fields: [backgroundChecks.offerId],
    references: [offers.offerId],
  }),
  createdBy: one(people, {
    fields: [backgroundChecks.createdById],
    references: [people.personId],
    relationName: "bgCheckCreatedBy",
  }),
  updatedBy: one(people, {
    fields: [backgroundChecks.updatedById],
    references: [people.personId],
    relationName: "bgCheckUpdatedBy",
  }),
}));

export const hrisOnboardingRelations = relations(hrisOnboarding, ({ one }) => ({
  candidate: one(candidates, {
    fields: [hrisOnboarding.candidateId],
    references: [candidates.candidateId],
  }),
  createdBy: one(people, {
    fields: [hrisOnboarding.createdById],
    references: [people.personId],
    relationName: "onboardingCreatedBy",
  }),
  updatedBy: one(people, {
    fields: [hrisOnboarding.updatedById],
    references: [people.personId],
    relationName: "onboardingUpdatedBy",
  }),
}));

export const jobBoardPostsRelations = relations(jobBoardPosts, ({ one }) => ({
  jobRequisition: one(jobRequisitions, {
    fields: [jobBoardPosts.jobReqId],
    references: [jobRequisitions.jobReqId],
  }),
  createdBy: one(people, {
    fields: [jobBoardPosts.createdById],
    references: [people.personId],
    relationName: "jobPostCreatedBy",
  }),
  updatedBy: one(people, {
    fields: [jobBoardPosts.updatedById],
    references: [people.personId],
    relationName: "jobPostUpdatedBy",
  }),
}));

// =========================
// TYPE EXPORTS
// =========================

export type Person = typeof people.$inferSelect;
export type Candidate = typeof candidates.$inferSelect;
export type JobRequisition = typeof jobRequisitions.$inferSelect;
export type Application = typeof applications.$inferSelect;
export type Interview = typeof interviews.$inferSelect;
export type Evaluation = typeof evaluations.$inferSelect;
export type Offer = typeof offers.$inferSelect;
export type BackgroundCheck = typeof backgroundChecks.$inferSelect;
export type HrisOnboarding = typeof hrisOnboarding.$inferSelect;
export type JobBoardPost = typeof jobBoardPosts.$inferSelect;
