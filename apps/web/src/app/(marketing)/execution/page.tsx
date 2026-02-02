import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  PlayCircle,
  PauseCircle,
  Timer,
  Layers,
  CheckCircle2,
  RotateCcw,
  Eye,
  FileText,
  ShieldCheck,
  HelpCircle,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Execution | Durable, Observable Work End-to-End",
  description:
    "Execution that enterprises can trust: continuous workflows across interactive decisions, approvals, and autonomous runs—observable and governed from start to finish.",
};

export default function ExecutionPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Trusted execution</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Execution you can trust with real work.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              AzntAI solutions move beyond "AI suggestions." They execute work through a consistent lifecycle—coordinating people and agents with durable progress and full traceability.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Durable progress", desc: "Survives restarts and failures" },
                { label: "Pause/resume", desc: "First-class state" },
                { label: "Scale", desc: "Without losing accountability" },
                { label: "Evidence trails", desc: "Audit and compliance ready" },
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

      {/* Lifecycle Quick Tiles */}
      <section className="mx-auto w-full max-w-7xl px-6 py-10">
        <div className="grid gap-4 md:grid-cols-4">
          {[
            {
              icon: <PlayCircle className="h-4 w-4" />,
              title: "Lifecycle",
              desc: "Plan → Execute → Wait → Resume → Complete",
              color: WEBSITE_PALETTE.teal,
            },
            {
              icon: <Layers className="h-4 w-4" />,
              title: "Continuity",
              desc: "Same run across modes",
              color: WEBSITE_PALETTE.blue,
            },
            {
              icon: <ShieldCheck className="h-4 w-4" />,
              title: "Controls",
              desc: "Policy & permissions enforced",
              color: WEBSITE_PALETTE.amber,
            },
            {
              icon: <Eye className="h-4 w-4" />,
              title: "Visibility",
              desc: "One monitoring surface",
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

      {/* Canonical Lifecycle Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Canonical lifecycle for enterprise work</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              Enterprise work spans time and dependencies. AzntAI treats work as a durable run: each step has an owner, a decision boundary, and a traceable outcome.
            </p>
            <div className="mt-6 space-y-3">
              {[
                { icon: <CheckCircle2 className="h-4 w-4" />, text: "Human review is not a bolt-on." },
                { icon: <Timer className="h-4 w-4" />, text: "External dependencies are not a failure state." },
                { icon: <RotateCcw className="h-4 w-4" />, text: "Resumption is deterministic." },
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
              <CardTitle className="text-base text-white">Continuity across interaction modes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                Work can start in the UI, continue autonomously, pause for review, resume reliably, and scale into batches—without losing context or governance.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Same workflow definition.",
                  "Same state model.",
                  "Same audit trail.",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-white/40" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Recoverability Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Recoverability and correctness</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
            Operational trust requires correctness under failure: idempotency, retries, timeouts, and step-level recovery so outcomes don't depend on perfect infrastructure.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Resume from last completed step",
              icon: <RotateCcw className="h-4 w-4" />,
              color: WEBSITE_PALETTE.teal,
              body: "Workflows persist state so work continues from exactly where it stopped, not from the beginning.",
            },
            {
              title: "Safe retries with clear boundaries",
              icon: <Timer className="h-4 w-4" />,
              color: WEBSITE_PALETTE.blue,
              body: "Idempotent operations and defined timeout semantics prevent duplicate actions and runaway processes.",
            },
            {
              title: "Escalate exceptions rather than hiding them",
              icon: <PauseCircle className="h-4 w-4" />,
              color: WEBSITE_PALETTE.pink,
              body: "When things go wrong, work pauses for human review instead of failing silently or corrupting state.",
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

      {/* Observability Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <Card className="rounded-3xl border-white/10 bg-white/5">
            <CardHeader>
              <CardTitle className="text-base text-white">Observability as a product feature</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                Executives don't want black boxes. AzntAI surfaces what happened, why it happened, and what changed—so organizations can adopt autonomy with confidence.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Run timeline and step outcomes",
                  "Evidence and approvals tied to actions",
                  "Ownership, timestamps, and rationale",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <Eye className="h-4 w-4 text-white/40" />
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
                { step: "1", title: "Define work as a flow", desc: "Clear step outcomes and decision points." },
                { step: "2", title: "Execute steps", desc: "Durable state and safe retries." },
                { step: "3", title: "Pause when needed", desc: "Human judgment required; resume deterministically." },
                { step: "4", title: "Scale through batches", desc: "Parallel execution with aggregated reporting." },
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
              q: "How is this different from job queues or workflow engines?",
              a: "Queues move tasks. Workflow engines coordinate steps. AzntAI solutions add enterprise-grade collaboration, governance, and experience—so work is safe to delegate and adopt.",
            },
            {
              q: "Do humans stay in control?",
              a: "Yes. Approvals, escalation, and overrides are designed into the lifecycle as first-class execution states.",
            },
            {
              q: "Can we monitor outcomes across many runs?",
              a: "Yes. Solutions include run-level and step-level visibility, ownership, and evidence trails for operational oversight.",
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
                Execution that survives real-world enterprise complexity.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Build workflows once and trust them everywhere—with durability, governance, and visibility built in.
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
