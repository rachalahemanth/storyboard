#!/usr/bin/env tsx
/**
 * Demo Data Seed Script
 *
 * Seeds the TA database with sample data:
 * - Organization with TA app access
 * - Organization admin (who is also a recruiter)
 * - Recruiters as auth users
 * - Candidates with resumes
 * - Job requisitions
 * - Applications in various stages
 *
 * Usage:
 *   pnpm db:seed              # Seed demo data
 *   pnpm db:seed --reset      # Clear and reseed
 */

import "dotenv/config";
import pg from "pg";
import { randomBytes } from "crypto";
import { hashPassword } from "better-auth/crypto";

const { Pool } = pg;

const DATABASE_URL =
  process.env.CORE_DATABASE_URL || "postgres://postgres:password@localhost:5432/azntai";

const pool = new Pool({ connectionString: DATABASE_URL });

function generateId(prefix: string): string {
  return `${prefix}_${randomBytes(8).toString("hex")}`;
}

// ============================================
// Sample Data
// ============================================

const ORGANIZATION = {
  name: "Acme Corporation",
  slug: "acme-corp",
};

// First recruiter is the org admin
const RECRUITERS = [
  { name: "Sarah Chen", email: "sarah.chen@acme.com", roleSummary: "Senior Technical Recruiter", isAdmin: true },
  { name: "Marcus Johnson", email: "marcus.j@acme.com", roleSummary: "Recruiting Manager", isAdmin: false },
  { name: "Emily Rodriguez", email: "emily.r@acme.com", roleSummary: "University Recruiter", isAdmin: false },
];

const DEFAULT_PASSWORD = "demo123!";

const CANDIDATES = [
  {
    name: "Alex Thompson",
    email: "alex.thompson@email.com",
    phone: "+1 (555) 123-4567",
    resumeText: `Senior Software Engineer with 8 years of experience in full-stack development.

SKILLS: TypeScript, React, Node.js, PostgreSQL, AWS, Docker, Kubernetes

EXPERIENCE:
- Tech Lead at StartupCo (2021-Present): Led team of 6 engineers building SaaS platform
- Senior Engineer at BigTech Inc (2018-2021): Built microservices handling 10M+ daily requests
- Software Engineer at WebAgency (2016-2018): Full-stack development for enterprise clients

EDUCATION: BS Computer Science, Stanford University`,
  },
  {
    name: "Jordan Lee",
    email: "jordan.lee@email.com",
    phone: "+1 (555) 234-5678",
    resumeText: `Product Manager with 5 years of experience driving product strategy and execution.

SKILLS: Product Strategy, Agile, SQL, Figma, Data Analysis, A/B Testing

EXPERIENCE:
- Product Manager at SaaS Corp (2022-Present): Launched 3 major features increasing MRR by 40%
- Associate PM at E-commerce Giant (2019-2022): Managed checkout optimization, +15% conversion
- Business Analyst at Consulting Firm (2018-2019): Client-facing analytics projects

EDUCATION: MBA, Wharton; BA Economics, UCLA`,
  },
  {
    name: "Sam Rivera",
    email: "sam.rivera@email.com",
    phone: "+1 (555) 345-6789",
    resumeText: `Data Scientist specializing in machine learning and predictive analytics.

SKILLS: Python, TensorFlow, PyTorch, SQL, Spark, MLOps, Statistical Modeling

EXPERIENCE:
- Senior Data Scientist at AI Startup (2021-Present): Built recommendation engine, +25% engagement
- Data Scientist at FinTech Co (2019-2021): Credit risk models serving $500M+ decisions
- ML Engineer Intern at Research Lab (2018-2019): NLP research, 2 published papers

EDUCATION: MS Machine Learning, Carnegie Mellon; BS Mathematics, MIT`,
  },
  {
    name: "Casey Morgan",
    email: "casey.morgan@email.com",
    phone: "+1 (555) 456-7890",
    resumeText: `UX Designer with 6 years creating user-centered digital experiences.

SKILLS: Figma, User Research, Prototyping, Design Systems, Accessibility, HTML/CSS

EXPERIENCE:
- Lead Designer at Design Agency (2021-Present): Led redesign increasing NPS from 32 to 67
- Senior UX Designer at Tech Startup (2019-2021): Built design system used across 5 products
- UX Designer at Digital Agency (2018-2019): E-commerce and SaaS product design

EDUCATION: MFA Interaction Design, SVA; BFA Graphic Design, RISD`,
  },
  {
    name: "Taylor Kim",
    email: "taylor.kim@email.com",
    phone: "+1 (555) 567-8901",
    resumeText: `DevOps Engineer focused on cloud infrastructure and CI/CD automation.

SKILLS: AWS, Terraform, Kubernetes, Docker, GitHub Actions, Python, Go

EXPERIENCE:
- Senior DevOps at Cloud Native Co (2020-Present): Reduced deployment time from 2hrs to 10min
- DevOps Engineer at SaaS Platform (2018-2020): Migrated monolith to microservices on K8s
- Systems Admin at Enterprise Corp (2016-2018): Linux administration, monitoring setup

EDUCATION: BS Computer Engineering, Georgia Tech`,
  },
  {
    name: "Morgan Blake",
    email: "morgan.blake@email.com",
    phone: "+1 (555) 678-9012",
    resumeText: `Marketing Manager with expertise in B2B SaaS growth and demand generation.

SKILLS: SEO/SEM, Content Marketing, HubSpot, Google Analytics, Marketing Automation

EXPERIENCE:
- Marketing Manager at GrowthCo (2021-Present): 3x pipeline growth through content strategy
- Digital Marketing Lead at B2B SaaS (2019-2021): Built marketing ops from scratch
- Marketing Coordinator at Agency (2017-2019): Multi-client campaign management

EDUCATION: BS Marketing, Northwestern University`,
  },
  {
    name: "Riley Chen",
    email: "riley.chen@email.com",
    phone: "+1 (555) 789-0123",
    resumeText: `Frontend Engineer specializing in React and modern web technologies.

SKILLS: React, TypeScript, Next.js, GraphQL, CSS-in-JS, Testing, Performance

EXPERIENCE:
- Frontend Engineer at E-commerce (2021-Present): Built checkout flow handling $10M+ daily
- Web Developer at Digital Agency (2019-2021): React applications for Fortune 500 clients
- Junior Developer at Startup (2018-2019): Full-stack development, rapid prototyping

EDUCATION: BS Computer Science, University of Washington`,
  },
  {
    name: "Jamie Santos",
    email: "jamie.santos@email.com",
    phone: "+1 (555) 890-1234",
    resumeText: `Sales Development Representative with strong tech industry background.

SKILLS: Salesforce, Outreach, Cold Calling, LinkedIn Sales Navigator, CRM

EXPERIENCE:
- SDR at Enterprise SaaS (2022-Present): 150% quota attainment, top performer Q2-Q4
- BDR at Tech Startup (2021-2022): Generated $2M pipeline in first year
- Customer Success at SaaS Co (2020-2021): Managed 50+ accounts, 95% retention

EDUCATION: BA Communications, Boston University`,
  },
];

const JOBS = [
  {
    title: "Senior Software Engineer",
    department: "Engineering",
    status: "open",
    jobText: `We're looking for a Senior Software Engineer to join our growing engineering team.

RESPONSIBILITIES:
- Design and implement scalable backend services
- Mentor junior engineers and conduct code reviews
- Collaborate with product and design teams
- Contribute to technical architecture decisions

REQUIREMENTS:
- 5+ years of software engineering experience
- Strong proficiency in TypeScript/JavaScript and Node.js
- Experience with PostgreSQL or similar databases
- Knowledge of cloud platforms (AWS preferred)

NICE TO HAVE:
- Experience with React and modern frontend frameworks
- Kubernetes and containerization experience
- Open source contributions`,
  },
  {
    title: "Product Manager",
    department: "Product",
    status: "open",
    jobText: `Join our product team to drive the roadmap for our core platform.

RESPONSIBILITIES:
- Define product strategy and roadmap
- Gather and prioritize requirements from stakeholders
- Work closely with engineering to deliver features
- Analyze metrics and make data-driven decisions

REQUIREMENTS:
- 3+ years of product management experience
- Strong analytical and communication skills
- Experience with agile development methodologies
- Technical background or ability to work closely with engineers

NICE TO HAVE:
- Experience in B2B SaaS
- SQL proficiency
- Previous startup experience`,
  },
  {
    title: "UX Designer",
    department: "Design",
    status: "open",
    jobText: `We need a talented UX Designer to create exceptional user experiences.

RESPONSIBILITIES:
- Conduct user research and usability testing
- Create wireframes, prototypes, and high-fidelity designs
- Maintain and evolve our design system
- Collaborate with product and engineering teams

REQUIREMENTS:
- 4+ years of UX design experience
- Strong portfolio demonstrating user-centered design process
- Proficiency in Figma or similar design tools
- Experience with design systems

NICE TO HAVE:
- Basic HTML/CSS knowledge
- Experience with accessibility standards
- Motion design skills`,
  },
  {
    title: "DevOps Engineer",
    department: "Engineering",
    status: "open",
    jobText: `Help us build and maintain our cloud infrastructure.

RESPONSIBILITIES:
- Manage AWS infrastructure using Infrastructure as Code
- Improve CI/CD pipelines and deployment processes
- Monitor system health and respond to incidents
- Implement security best practices

REQUIREMENTS:
- 3+ years of DevOps/SRE experience
- Strong AWS experience (EC2, ECS, RDS, etc.)
- Proficiency with Terraform or CloudFormation
- Experience with containerization (Docker, Kubernetes)

NICE TO HAVE:
- Programming experience (Python, Go)
- Experience with observability tools
- Security certifications`,
  },
  {
    title: "Marketing Manager",
    department: "Marketing",
    status: "draft",
    jobText: `Lead our marketing efforts to drive growth and brand awareness.

RESPONSIBILITIES:
- Develop and execute marketing strategies
- Manage content marketing and SEO initiatives
- Run demand generation campaigns
- Analyze marketing metrics and optimize spend

REQUIREMENTS:
- 4+ years of B2B marketing experience
- Experience with marketing automation tools
- Strong analytical and project management skills
- Excellent written and verbal communication

NICE TO HAVE:
- SaaS marketing experience
- Technical product marketing background
- Team management experience`,
  },
  {
    title: "Frontend Engineer",
    department: "Engineering",
    status: "closed",
    jobText: `Build beautiful, performant user interfaces for our platform.

RESPONSIBILITIES:
- Develop React components and features
- Optimize application performance
- Write unit and integration tests
- Collaborate with designers on implementation

REQUIREMENTS:
- 3+ years of frontend development experience
- Expert-level React and TypeScript skills
- Understanding of web performance optimization
- Experience with testing frameworks

NICE TO HAVE:
- Next.js experience
- GraphQL knowledge
- Accessibility expertise`,
  },
];

// Application statuses for the pipeline
const APPLICATION_STATUSES = ["active", "screening", "interviewing", "offer", "hired", "rejected"];

// ============================================
// Seed Functions
// ============================================

async function clearData(client: pg.PoolClient) {
  console.log("→ Clearing existing data...");

  // Clear TA data
  await client.query("DELETE FROM talent.job_board_posts");
  await client.query("DELETE FROM talent.hris_onboarding");
  await client.query("DELETE FROM talent.background_checks");
  await client.query("DELETE FROM talent.offers");
  await client.query("DELETE FROM talent.evaluations");
  await client.query("DELETE FROM talent.interviews");
  await client.query("DELETE FROM talent.applications");
  await client.query("DELETE FROM talent.job_requisitions");
  await client.query("DELETE FROM talent.candidates");
  await client.query("DELETE FROM talent.people");

  // Clear auth data for seeded org (keep platform admin)
  await client.query(`
    DELETE FROM auth.member WHERE organization_id IN (
      SELECT id FROM auth.organization WHERE slug = $1
    )
  `, [ORGANIZATION.slug]);
  await client.query(`
    DELETE FROM auth.account WHERE "userId" IN (
      SELECT id FROM auth."user" WHERE email LIKE '%@acme.com'
    )
  `);
  await client.query(`DELETE FROM auth."user" WHERE email LIKE '%@acme.com'`);
  await client.query(`DELETE FROM platform.subscriptions WHERE organization_id IN (
    SELECT id FROM auth.organization WHERE slug = $1
  )`, [ORGANIZATION.slug]);
  await client.query(`DELETE FROM auth.organization WHERE slug = $1`, [ORGANIZATION.slug]);

  console.log("✓ Data cleared");
}

async function seedOrganization(client: pg.PoolClient): Promise<string> {
  console.log("→ Seeding organization...");

  const orgId = generateId("org");

  await client.query(`
    INSERT INTO auth.organization (id, name, slug, created_at, updated_at)
    VALUES ($1, $2, $3, NOW(), NOW())
  `, [orgId, ORGANIZATION.name, ORGANIZATION.slug]);

  console.log(`✓ Created organization: ${ORGANIZATION.name}`);
  return orgId;
}

async function grantAppAccess(client: pg.PoolClient, organizationId: string): Promise<void> {
  console.log("→ Granting TA app access...");

  // Check if TA app exists
  const appResult = await client.query(
    `SELECT id FROM platform.apps WHERE id = 'talent'`
  );

  if (appResult.rows.length === 0) {
    console.log("  ⚠ TA app not found. Run 'pnpm db:setup' first.");
    return;
  }

  const subscriptionId = generateId("sub");

  await client.query(`
    INSERT INTO platform.subscriptions (id, organization_id, app_id, status, created_at, updated_at)
    VALUES ($1, $2, 'talent', 'active', NOW(), NOW())
  `, [subscriptionId, organizationId]);

  console.log("✓ Granted TA access to organization");
}

interface RecruiterRecord {
  personId: number;
  userId: string;
  name: string;
  email: string;
}

async function seedRecruiters(
  client: pg.PoolClient,
  organizationId: string
): Promise<RecruiterRecord[]> {
  console.log("→ Seeding recruiters (as auth users)...");

  const recruiters: RecruiterRecord[] = [];
  const hashedPassword = await hashPassword(DEFAULT_PASSWORD);

  for (const recruiter of RECRUITERS) {
    const userId = generateId("user");
    const accountId = generateId("acc");
    const memberId = generateId("mem");

    // Create auth user
    await client.query(`
      INSERT INTO auth."user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
      VALUES ($1, $2, $3, true, NOW(), NOW())
    `, [userId, recruiter.name, recruiter.email]);

    // Create account with password
    await client.query(`
      INSERT INTO auth.account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
      VALUES ($1, $2, 'credential', $3, $4, NOW(), NOW())
    `, [accountId, userId, userId, hashedPassword]);

    // Create organization membership
    const role = recruiter.isAdmin ? 'OWNER' : 'MEMBER';
    await client.query(`
      INSERT INTO auth.member (id, organization_id, user_id, role, created_at)
      VALUES ($1, $2, $3, $4, NOW())
    `, [memberId, organizationId, userId, role]);

    // Create people record linked to auth user
    const personResult = await client.query(`
      INSERT INTO talent.people (user_id, organization_id, name, email, role_summary)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING person_id
    `, [userId, organizationId, recruiter.name, recruiter.email, recruiter.roleSummary]);

    recruiters.push({
      personId: personResult.rows[0].person_id,
      userId,
      name: recruiter.name,
      email: recruiter.email,
    });

    const roleLabel = recruiter.isAdmin ? "(Org Admin)" : "";
    console.log(`  ✓ ${recruiter.name} ${roleLabel}`);
  }

  console.log(`✓ Created ${recruiters.length} recruiters`);
  console.log(`  Default password: ${DEFAULT_PASSWORD}`);

  return recruiters;
}

async function seedCandidates(client: pg.PoolClient, organizationId: string, recruiters: RecruiterRecord[]): Promise<number[]> {
  console.log("→ Seeding candidates...");
  const ids: number[] = [];
  for (let i = 0; i < CANDIDATES.length; i++) {
    const candidate = CANDIDATES[i];
    const recruiter = recruiters[i % recruiters.length];
    if (!candidate || !recruiter) continue;
    const result = await client.query(
      `INSERT INTO talent.candidates (organization_id, name, email, phone, resume_text, created_by_id, created_by_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING candidate_id`,
      [organizationId, candidate.name, candidate.email, candidate.phone, candidate.resumeText, recruiter.personId, recruiter.name]
    );
    ids.push(result.rows[0].candidate_id);
  }
  console.log(`✓ Created ${ids.length} candidates`);
  return ids;
}

async function seedJobs(client: pg.PoolClient, organizationId: string, recruiters: RecruiterRecord[]): Promise<number[]> {
  console.log("→ Seeding jobs...");
  const ids: number[] = [];
  for (let i = 0; i < JOBS.length; i++) {
    const job = JOBS[i];
    const recruiter = recruiters[i % recruiters.length];
    if (!job || !recruiter) continue;
    const result = await client.query(
      `INSERT INTO talent.job_requisitions (organization_id, title, department, job_text, status, created_by_id, created_by_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING job_req_id`,
      [organizationId, job.title, job.department, job.jobText, job.status, recruiter.personId, recruiter.name]
    );
    ids.push(result.rows[0].job_req_id);
  }
  console.log(`✓ Created ${ids.length} jobs`);
  return ids;
}

async function setupEmbeddingSync(client: pg.PoolClient, organizationId: string, createdByUserId: string): Promise<void> {
  console.log("→ Setting up embedding sync...");

  // Create data source for job_requisitions
  await client.query(`
    INSERT INTO data.data_sources (id, organization_id, app_id, name, type, config, status, created_by)
    VALUES (
      'a0000000-0000-0000-0000-000000000001',
      $1,
      'talent',
      'Job Requisitions',
      'database',
      '{"tableName": "talent.job_requisitions", "idColumn": "job_req_id", "contentColumns": ["title", "department", "job_text"]}'::jsonb,
      'active',
      $2
    )
    ON CONFLICT (id) DO UPDATE SET
      organization_id = $1,
      app_id = 'talent',
      config = EXCLUDED.config,
      status = 'active'
  `, [organizationId, createdByUserId]);

  // Create data source for candidates
  await client.query(`
    INSERT INTO data.data_sources (id, organization_id, app_id, name, type, config, status, created_by)
    VALUES (
      'a0000000-0000-0000-0000-000000000002',
      $1,
      'talent',
      'Candidates',
      'database',
      '{"tableName": "talent.candidates", "idColumn": "candidate_id", "contentColumns": ["name", "email", "resume_text"]}'::jsonb,
      'active',
      $2
    )
    ON CONFLICT (id) DO UPDATE SET
      organization_id = $1,
      app_id = 'talent',
      config = EXCLUDED.config,
      status = 'active'
  `, [organizationId, createdByUserId]);

  // Enable triggers on tables
  await client.query(`SELECT data.enable_embedding_sync('talent', 'job_requisitions')`);
  await client.query(`SELECT data.enable_embedding_sync('talent', 'candidates')`);

  console.log("✓ Embedding sync configured for job_requisitions and candidates");
}

async function seedApplications(
  client: pg.PoolClient,
  organizationId: string,
  candidateIds: number[],
  jobIds: number[],
  recruiters: RecruiterRecord[]
): Promise<void> {
  console.log("→ Seeding applications...");
  let count = 0;

  // Create applications - distribute candidates across jobs with various statuses
  for (let i = 0; i < candidateIds.length; i++) {
    const candidateId = candidateIds[i];
    const candidate = CANDIDATES[i];
    if (candidateId === undefined || !candidate) continue;

    // Each candidate applies to 1-3 jobs
    const numApplications = 1 + (i % 3);
    const appliedJobs = new Set<number>();

    for (let j = 0; j < numApplications && j < jobIds.length; j++) {
      const jobIndex = (i + j) % jobIds.length;
      const jobId = jobIds[jobIndex];
      const job = JOBS[jobIndex];
      const status = APPLICATION_STATUSES[(i + j) % APPLICATION_STATUSES.length];
      const recruiter = recruiters[(i + j) % recruiters.length];

      if (jobId === undefined || !job || !status || !recruiter) continue;
      if (appliedJobs.has(jobId)) continue;
      appliedJobs.add(jobId);

      await client.query(
        `INSERT INTO talent.applications (organization_id, candidate_id, candidate_name, candidate_email, job_req_id, job_title, status, application_text, created_by_id, created_by_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          organizationId,
          candidateId,
          candidate.name,
          candidate.email,
          jobId,
          job.title,
          status,
          `Application for ${job.title} position. ${candidate.resumeText?.slice(0, 200)}...`,
          recruiter.personId,
          recruiter.name,
        ]
      );
      count++;
    }
  }

  console.log(`✓ Created ${count} applications`);
}

// ============================================
// Main
// ============================================

async function main() {
  const args = process.argv.slice(2);
  const reset = args.includes("--reset");

  console.log("═══════════════════════════════════════════");
  console.log("           TA DEMO DATA SEED");
  if (reset) console.log("           ⚠ RESET MODE ⚠");
  console.log("═══════════════════════════════════════════");

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    if (reset) {
      await clearData(client);
    }

    // Check if data already exists
    const existingOrg = await client.query(
      "SELECT id FROM auth.organization WHERE slug = $1",
      [ORGANIZATION.slug]
    );
    if (existingOrg.rows.length > 0 && !reset) {
      console.log("\n⚠ Demo data already exists. Use --reset to clear and reseed.\n");
      await client.query("ROLLBACK");
      return;
    }

    // Create organization
    const organizationId = await seedOrganization(client);

    // Grant TA app access
    await grantAppAccess(client, organizationId);

    // Seed auth users (recruiters) - need org admin first for embedding sync
    const recruiters = await seedRecruiters(client, organizationId);

    // Setup embedding sync with the new organization (use org admin as creator)
    const orgAdmin = recruiters[0];
    if (!orgAdmin) throw new Error("No recruiters were created - cannot proceed with seed");
    await setupEmbeddingSync(client, organizationId, orgAdmin.userId);

    // Seed demo data
    const candidateIds = await seedCandidates(client, organizationId, recruiters);
    const jobIds = await seedJobs(client, organizationId, recruiters);
    await seedApplications(client, organizationId, candidateIds, jobIds, recruiters);

    await client.query("COMMIT");

    console.log("\n═══════════════════════════════════════════");
    console.log("           SEED COMPLETE");
    console.log("═══════════════════════════════════════════");
    console.log("\nOrganization:");
    console.log(`  Name: ${ORGANIZATION.name}`);
    console.log(`  Slug: ${ORGANIZATION.slug}`);
    console.log("\nLogin Credentials:");
    console.log(`  Org Admin: ${RECRUITERS[0]?.email ?? "N/A"}`);
    console.log(`  Password:  ${DEFAULT_PASSWORD}`);
    console.log("\nOther Recruiters:");
    for (const r of RECRUITERS.slice(1)) {
      console.log(`  - ${r.email}`);
    }
    console.log(`\nAll recruiters use password: ${DEFAULT_PASSWORD}`);
    console.log("\nRun 'pnpm dev' to start the app\n");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("\nSeed failed:", error.message);
  process.exit(1);
});
