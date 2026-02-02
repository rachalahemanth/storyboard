import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  MessageSquare,
  Table2,
  Inbox,
  Wand2,
  LayoutPanelTop,
  Eye,
  CheckCircle2,
  HelpCircle,
  Users,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Experience | Out-of-the-Box Operational UX",
  description:
    "Execution-aware experiences that reduce context switching: mission-control UI, approvals, forms, and outputs—ready to deploy without months of UI engineering.",
};

export default function ExperiencePage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Deployable UX</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              An execution-aware experience, ready to deploy.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              AzntAI solutions ship with an operational UX: a mission-control UI for non-linear work, a unified inbox for approvals, and contextual views for evidence.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Mission control", desc: "Non-linear work handling" },
                { label: "Generated UI", desc: "Forms, tables, dashboards" },
                { label: "Clear ownership", desc: "Rationale and evidence" },
                { label: "Low friction", desc: "Reduced training time" },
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
            <Link href="/company/contact">
              Watch a walkthrough <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Quick Tiles */}
      <section className="mx-auto w-full max-w-7xl px-6 py-10">
        <div className="grid gap-4 md:grid-cols-4">
          {[
            {
              icon: <Inbox className="h-4 w-4" />,
              title: "Unified inbox",
              desc: "All work in one place",
              color: WEBSITE_PALETTE.teal,
            },
            {
              icon: <CheckCircle2 className="h-4 w-4" />,
              title: "Approval handling",
              desc: "And exception management",
              color: WEBSITE_PALETTE.blue,
            },
            {
              icon: <LayoutPanelTop className="h-4 w-4" />,
              title: "Mission control UI",
              desc: "Non-linear interfaces",
              color: WEBSITE_PALETTE.amber,
            },
            {
              icon: <Eye className="h-4 w-4" />,
              title: "Evidence views",
              desc: "Rationale attached",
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

      {/* Experience from Execution State */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Experience emerges from execution state</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              Instead of building bespoke UI for every workflow, AzntAI presents the right interface based on what the workflow needs now—task, approval, exception, or output.
            </p>
            <div className="mt-6 space-y-3">
              {[
                { icon: <LayoutPanelTop className="h-4 w-4" />, text: "Less UI sprawl." },
                { icon: <CheckCircle2 className="h-4 w-4" />, text: "More consistency." },
                { icon: <Users className="h-4 w-4" />, text: "Faster adoption." },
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
              <CardTitle className="text-base text-white">Unified inbox for operational work</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                Teams need one place where work arrives with context and clear next actions. AzntAI unifies tasks, approvals, escalations, and summaries in a single operational surface.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Route work to the right owner.",
                  "Approve with context, not guesswork.",
                  "Escalate with evidence.",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <Inbox className="h-4 w-4 text-white/40" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Evidence and Explainability */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Evidence and explainability that leaders can trust</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
            Adoption depends on trust. AzntAI attaches rationale, inputs, approvals, and step outcomes to results—so stakeholders can verify decisions without slowing operations.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          {[
            { q: "Why this action?", color: WEBSITE_PALETTE.teal },
            { q: "What data supported it?", color: WEBSITE_PALETTE.blue },
            { q: "Who approved it?", color: WEBSITE_PALETTE.amber },
            { q: "What changed?", color: WEBSITE_PALETTE.pink },
          ].map((item) => (
            <div
              key={item.q}
              className="rounded-2xl border border-white/10 bg-white/5 p-4"
            >
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4" style={{ color: item.color }} />
                <span className="text-sm font-medium">{item.q}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Out-of-the-Box Readiness */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <Card className="rounded-3xl border-white/10 bg-white/5">
            <CardHeader>
              <CardTitle className="text-base text-white">Execution UX snapshot</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <div className="space-y-3">
                {[
                  { title: "Initiate work from one interface", icon: <Wand2 className="h-4 w-4" /> },
                  { title: "Receive tasks with context", icon: <Inbox className="h-4 w-4" /> },
                  { title: "Review evidence where decisions required", icon: <Eye className="h-4 w-4" /> },
                  { title: "Track progress in run timeline", icon: <LayoutPanelTop className="h-4 w-4" /> },
                ].map((item) => (
                  <div key={item.title} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/30 p-4">
                    <div className="flex h-9 w-9 items-center justify-center rounded-2xl" style={{ background: `${WEBSITE_PALETTE.blue}22` }}>
                      {item.icon}
                    </div>
                    <div className="text-sm font-medium text-white">{item.title}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div>
            <h3 className="text-xl font-semibold tracking-tight">Out-of-the-box readiness</h3>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              Solutions should arrive deployable. AzntAI prioritizes enterprise-ready patterns: consistent interaction models, minimal training overhead, and clear accountability.
            </p>
            <div className="mt-4 space-y-3">
              {[
                "Onboarding and role-based views",
                "Standard approval flows",
                "Operational reporting",
              ].map((text) => (
                <div key={text} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 text-white/60" />
                  <span className="text-sm text-white/70">{text}</span>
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
              q: "Do we need to build custom UIs for every process?",
              a: "No. AzntAI solutions generate common operational surfaces from execution state—tasks, approvals, exceptions, and outputs—reducing bespoke UI work.",
            },
            {
              q: "How do users know what to do next?",
              a: "Work arrives as actionable items in the inbox with clear ownership, context, and next actions.",
            },
            {
              q: "Can we brand or tailor the experience to roles?",
              a: "Yes. Solutions support role-based views and configurable presentation while maintaining consistent operational patterns.",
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
                UX that scales with execution.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Deliver intuitive entry points while keeping every decision anchored to a durable workflow.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/company/contact">Watch a walkthrough</Link>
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
