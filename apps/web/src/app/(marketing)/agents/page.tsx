import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Users,
  ShieldCheck,
  Split,
  ClipboardCheck,
  UserCheck,
  Settings,
  Eye,
  HelpCircle,
  Workflow,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Agents | Coordinated Intelligence with Accountability",
  description:
    "Specialized agents that collaborate with teams under policy and permissions—designed to execute real operational work, not just answer questions.",
};

export default function AgentsPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Governed collaborators</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Agents that operate as part of your organization.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              AzntAI agents are governed collaborators—specialized by function, coordinated through shared workspaces, and accountable to human teams and enterprise policy.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Specialization", desc: "By function, not generic" },
                { label: "Escalation paths", desc: "Authority preserved" },
                { label: "Human checkpoints", desc: "Judgment & accountability" },
                { label: "Governance controls", desc: "Safe scaling" },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <div className="text-sm font-medium">{item.label}</div>
                  <div className="text-xs text-white/60">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>
          <Button
            asChild
            className="shrink-0 rounded-2xl"
            style={{
              background: `linear-gradient(135deg, ${WEBSITE_PALETTE.teal}, ${WEBSITE_PALETTE.blue})`,
            }}
          >
            <Link href="/governance">
              Explore governance <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Quick Tiles */}
      <section className="mx-auto w-full max-w-7xl px-6 py-10">
        <div className="grid gap-4 md:grid-cols-4">
          {[
            {
              icon: <Users className="h-4 w-4" />,
              title: "Specialist agents",
              desc: "HR, Finance, Risk, Ops",
              color: WEBSITE_PALETTE.teal,
            },
            {
              icon: <Split className="h-4 w-4" />,
              title: "Agent handoffs",
              desc: "Shared workspaces",
              color: WEBSITE_PALETTE.blue,
            },
            {
              icon: <ClipboardCheck className="h-4 w-4" />,
              title: "Approvals",
              desc: "Authority enforced",
              color: WEBSITE_PALETTE.amber,
            },
            {
              icon: <Eye className="h-4 w-4" />,
              title: "Oversight",
              desc: "And guardrails",
              color: WEBSITE_PALETTE.pink,
            },
          ].map((item) => (
            <div
              key={item.title}
              className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4"
            >
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ background: `${item.color}22` }}
              >
                <span style={{ color: item.color }}>{item.icon}</span>
              </div>
              <div>
                <div className="text-sm font-medium">{item.title}</div>
                <div className="text-xs text-white/60">{item.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Specialist Agents Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Specialist agents, coordinated by execution</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              Enterprises don't operate with one generalist. AzntAI uses specialist agents that collaborate within a shared workflow—each agent contributing where it has the right context and responsibility.
            </p>
            <div className="mt-6 space-y-3">
              {[
                { icon: <Users className="h-4 w-4" />, text: "Role clarity over agent sprawl." },
                { icon: <Split className="h-4 w-4" />, text: "Structured handoffs over ad-hoc messages." },
                { icon: <Workflow className="h-4 w-4" />, text: "Parallel contribution without fragmented ownership." },
              ].map((item) => (
                <div key={item.text} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <span className="mt-0.5 text-white/60">{item.icon}</span>
                  <span className="text-sm text-white/70">{item.text}</span>
                </div>
              ))}
            </div>
          </div>

          <Card className="rounded-3xl border-white/10 bg-white/5">
            <CardHeader>
              <CardTitle className="text-base text-white">Collaboration with teams is designed in</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                Work is inherently collaborative. AzntAI agents coordinate with teams through approvals, review tasks, and escalations—so delegation stays safe and adoptable.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Approvals when policy requires it.",
                  "Escalation when thresholds are exceeded.",
                  "Overrides with evidence preserved.",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <UserCheck className="h-4 w-4 text-white/40" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Governed Autonomy Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Governed autonomy</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
            Autonomy scales only when boundaries are explicit. AzntAI includes controls for agent scope, sharing, and allowed actions—so organizations can expand autonomy responsibly.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Define what agents can do",
              icon: <Settings className="h-4 w-4" />,
              color: WEBSITE_PALETTE.teal,
              body: "Explicit scope boundaries prevent agents from exceeding their responsibilities or accessing unauthorized data.",
            },
            {
              title: "Enforce who can run them",
              icon: <ShieldCheck className="h-4 w-4" />,
              color: WEBSITE_PALETTE.blue,
              body: "Permission-aware execution ensures agents operate within the same authorization boundaries as your teams.",
            },
            {
              title: "Audit what they changed",
              icon: <Eye className="h-4 w-4" />,
              color: WEBSITE_PALETTE.pink,
              body: "Complete visibility into agent actions, decisions, and outcomes for compliance and operational oversight.",
            },
          ].map((item) => (
            <Card key={item.title} className="rounded-3xl border-white/10 bg-white/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-white">
                  <span style={{ color: item.color }}>{item.icon}</span>
                  {item.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-white/70">{item.body}</CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Collaborative Workflow Example */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <Card className="rounded-3xl border-white/10 bg-white/5">
            <CardHeader>
              <CardTitle className="text-base text-white">Collaborative workflow snapshot</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <div className="space-y-3">
                {[
                  { title: "Finance agent validates revenue", icon: <ClipboardCheck className="h-4 w-4" /> },
                  { title: "Risk agent flags anomalies", icon: <ShieldCheck className="h-4 w-4" /> },
                  { title: "Human approver signs off", icon: <UserCheck className="h-4 w-4" /> },
                ].map((item) => (
                  <div key={item.title} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/30 p-4">
                    <div className="flex h-9 w-9 items-center justify-center rounded-2xl" style={{ background: `${WEBSITE_PALETTE.teal}22` }}>
                      {item.icon}
                    </div>
                    <div className="text-sm font-medium text-white">{item.title}</div>
                  </div>
                ))}
              </div>

              <Separator className="bg-white/10" />

              <p>
                Every participant shares the same execution context, so collaboration is visible, auditable, and resilient.
              </p>
            </CardContent>
          </Card>

          <div>
            <h3 className="text-xl font-semibold tracking-tight">How it works</h3>
            <div className="mt-4 space-y-3">
              {[
                { step: "1", title: "Assign specialist agents", desc: "Defined responsibilities per role." },
                { step: "2", title: "Execute within shared workflows", desc: "Structured handoffs maintain context." },
                { step: "3", title: "Insert human review", desc: "Only at meaningful decision points." },
                { step: "4", title: "Apply governance", desc: "Permissions, policy gates, and auditing." },
              ].map((item) => (
                <div key={item.step} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <div
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                    style={{ background: WEBSITE_PALETTE.teal }}
                  >
                    {item.step}
                  </div>
                  <div>
                    <div className="text-sm font-medium">{item.title}</div>
                    <div className="text-xs text-white/60">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Common questions</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              q: "Can teams build or customize agents?",
              a: "Yes—within governance boundaries. Organizations can define templates, scopes, and sharing controls so teams scale safely.",
            },
            {
              q: "How do you prevent agent sprawl?",
              a: "Solutions use role-based templates and centralized governance so agents remain discoverable, controlled, and accountable.",
            },
            {
              q: "Do agents act autonomously by default?",
              a: "No. Autonomy is earned and policy-driven. Teams can start with approvals and progressively delegate as trust grows.",
            },
          ].map((item) => (
            <Card key={item.q} className="rounded-3xl border-white/10 bg-white/5">
              <CardHeader>
                <CardTitle className="flex items-start gap-2 text-sm font-medium text-white">
                  <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-white/40" />
                  {item.q}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-white/70">{item.a}</CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-20 pt-10">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 md:p-10">
          <div className="grid gap-8 md:grid-cols-2 md:items-center">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Trust agents with real work, safely.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                AzntAI makes agent collaboration governable, auditable, and compatible with enterprise control.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/governance">Explore governance</Link>
              </Button>
              <Button
                asChild
                className="rounded-2xl"
                style={{
                  background: `linear-gradient(135deg, ${WEBSITE_PALETTE.teal}, ${WEBSITE_PALETTE.blue})`,
                }}
              >
                <Link href="/company/contact">
                  Request a demo <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
