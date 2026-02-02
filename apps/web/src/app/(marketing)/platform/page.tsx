import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Database,
  Plug,
  Layers,
  Workflow,
  ShieldCheck,
  Settings,
  Eye,
  Boxes,
  HelpCircle,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Platform | The Foundation for Outcome-Driven AI Solutions",
  description:
    "A unified execution foundation that makes vertical AI solutions deployable: intelligence, collaboration, experience, and governed execution end-to-end.",
};

export default function PlatformPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Execution foundation</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              The foundation beneath every AzntAI solution.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              The execution fabric that standardizes how enterprise work starts, progresses, pauses, resumes, and completes—so solutions deliver outcomes reliably, not just recommendations. AzntAI is not an integration platform; it is an intelligence system that happens to integrate.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Intelligence-first", desc: "Grounded sense-making" },
                { label: "Unified lifecycle", desc: "Durable, resumable" },
                { label: "Governed autonomy", desc: "Policy + permissions" },
                { label: "Operational context", desc: "Grounded decisions" },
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
            <Link href="/resources/architecture">
              View architecture <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Quick Tiles */}
      <section className="mx-auto w-full max-w-7xl px-6 py-10">
        <div className="grid gap-4 md:grid-cols-4">
          {[
            {
              icon: <Workflow className="h-4 w-4" />,
              title: "One execution model",
              desc: "Across all work",
              color: WEBSITE_PALETTE.teal,
            },
            {
              icon: <Database className="h-4 w-4" />,
              title: "Operational context",
              desc: "How your org operates",
              color: WEBSITE_PALETTE.blue,
            },
            {
              icon: <ShieldCheck className="h-4 w-4" />,
              title: "Control systems",
              desc: "For safe autonomy",
              color: WEBSITE_PALETTE.amber,
            },
            {
              icon: <Eye className="h-4 w-4" />,
              title: "Experience surfaces",
              desc: "Tied to execution state",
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

      {/* Intelligence-First Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Intelligence-first by design</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              Enterprises don't need another data silo. They need intelligence that can interpret how work happens: participants, decision surfaces, and precedent. Integration is required, but it should serve intelligence.
            </p>
            <div className="mt-6 space-y-3">
              {[
                { icon: <Workflow className="h-4 w-4" />, text: "Model decision surfaces and who owns them" },
                { icon: <ShieldCheck className="h-4 w-4" />, text: "Learn from precedent and enforce policy" },
                { icon: <Plug className="h-4 w-4" />, text: "Integrate with systems as substrate, not the headline" },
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
              <CardTitle className="text-base text-white">A system of organizational intelligence</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                Operational outcomes depend on context: entities, relationships, policies, historical decisions, and organizational ownership. AzntAI preserves this intelligence so workflows remain grounded and consistent.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Who owns this work?",
                  "What policy applies?",
                  "What decisions were made before?",
                  "What evidence supports the next action?",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <Database className="h-4 w-4 text-white/40" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* One Operating Model Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">One operating model across modes</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
            Interactive work, long-running jobs, approvals, and scaled processing should not require different systems. AzntAI provides one execution model so outcomes remain consistent as scope and scale grow.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Interactive → Background → HITL → Batch",
              icon: <Layers className="h-4 w-4" />,
              color: WEBSITE_PALETTE.teal,
              body: "Work transitions seamlessly between modes without losing context or requiring different tooling.",
            },
            {
              title: "Same run, same semantics, same governance",
              icon: <Workflow className="h-4 w-4" />,
              color: WEBSITE_PALETTE.blue,
              body: "Whether a task takes seconds or days, the execution model and audit trail remain consistent.",
            },
            {
              title: "One monitoring surface end-to-end",
              icon: <Eye className="h-4 w-4" />,
              color: WEBSITE_PALETTE.pink,
              body: "Unified visibility across all work types, teams, and execution states.",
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

      {/* Solution Delivery Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <Card className="rounded-3xl border-white/10 bg-white/5">
            <CardHeader>
              <CardTitle className="text-base text-white">Built for solution delivery (not DIY tooling)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                AzntAI is designed to ship outcomes via solution suites: repeatable operating flows, configurable governance, and execution-aware experiences that teams can deploy with minimal UI engineering.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Solution templates and accelerators",
                  "Governance configuration aligned to enterprise policy",
                  "Operational rollout patterns (pilot → production)",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <Settings className="h-4 w-4 text-white/40" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div>
            <h3 className="text-xl font-semibold tracking-tight">How it works</h3>
            <div className="mt-4 space-y-3">
              {[
                { step: "1", title: "Standardize execution", desc: "Define one lifecycle for work, regardless of mode." },
                { step: "2", title: "Attach governance", desc: "Permissions, policy gates, and approval rules become first-class." },
                { step: "3", title: "Preserve context", desc: "Decisions stay grounded in enterprise reality." },
                { step: "4", title: "Ship solutions", desc: "Vertical suites are deployed with a ready-to-use experience." },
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
              q: "Why not just build this with agent frameworks?",
              a: "Frameworks help you prototype agents. Enterprises need consistent execution, collaboration loops, governance, and a deployable UX to make outcomes repeatable.",
            },
            {
              q: "Does AzntAI replace our systems of record?",
              a: "No. AzntAI solutions operate on top of your existing systems, coordinating work across them while respecting ownership and permissions.",
            },
            {
              q: "Is this a workflow product?",
              a: "It's an outcome system. Workflows are a means; the product is governed execution that delivers results across time and scale.",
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
                Platform architecture built for enterprise trust.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                The execution fabric is opinionated about durability, governance, and observability—so enterprises can adopt without fragility.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/resources/architecture">View architecture</Link>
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
