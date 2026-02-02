import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  Workflow,
  Boxes,
  Users,
  Radar,
  MessageSquare,
  CheckCircle2,
  BarChart3,
  HelpCircle,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Badge } from "@repo/ui/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: "AzntAI | Operational AI Solutions for Enterprise Work",
  description:
    "Outcome-driven AI solutions that run real work end-to-end—integrating with your systems, coordinating teams and agents, and delivering governed execution out of the box.",
};

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/80 backdrop-blur">
      {children}
    </span>
  );
}

export default function WebsiteHomePage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="relative mx-auto w-full max-w-7xl px-6 pb-16 pt-12">
        <div className="relative z-10 grid gap-10 md:grid-cols-2 md:items-center">
          <div>
            <div className="flex flex-wrap gap-2">
              <Pill>
                <Workflow className="mr-2 h-3.5 w-3.5" />
                Mission-critical workflows
              </Pill>
              <Pill>
                <Radar className="mr-2 h-3.5 w-3.5" />
                Traceable decisions
              </Pill>
              <Pill>
                <ShieldCheck className="mr-2 h-3.5 w-3.5" />
                Verifiable outcomes
              </Pill>
            </div>

            <h1 className="mt-6 text-balance text-4xl font-semibold tracking-tight md:text-5xl">
              One execution fabric for{" "}
              <span
                className="bg-clip-text text-transparent"
                style={{
                  backgroundImage: `linear-gradient(90deg, ${WEBSITE_PALETTE.teal}, ${WEBSITE_PALETTE.blue}, ${WEBSITE_PALETTE.pink})`,
                }}
              >
                all enterprise work
              </span>
              .
            </h1>

            <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-white/70 md:text-lg">
              AzntAI delivers vertical solution suites that execute work end-to-end—across your existing systems, your teams, and time—under one governed operating model. Less experimentation. More outcomes.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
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
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/resources/whitepapers">Read the position paper</Link>
              </Button>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { k: "Intelligence", v: "Sense-making across systems" },
                { k: "Collaboration", v: "Agents + teams together" },
                { k: "Experience", v: "Deployable UX" },
                { k: "Trust", v: "Governance by default" },
              ].map((x) => (
                <div key={x.k} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <div className="text-sm font-medium">{x.k}</div>
                  <div className="text-xs text-white/60">{x.v}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative">
            <div className="rounded-3xl border border-white/10 bg-gradient-to-b from-white/10 to-white/5 p-6 shadow-[0_30px_100px_rgba(0,0,0,.45)] backdrop-blur">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm font-semibold">Outcome-Driven Solutions</div>
                  <div className="text-xs text-white/60">Enterprise-ready delivery</div>
                </div>
                <Badge className="rounded-full bg-white/10 text-white hover:bg-white/10">Live</Badge>
              </div>

              <div className="mt-6 space-y-3">
                {[
                  {
                    icon: <Boxes className="h-4 w-4" />,
                    title: "Grounded in what exists",
                    desc: "Operates across systems of record, turning them into shared intelligence.",
                    accent: WEBSITE_PALETTE.teal,
                  },
                  {
                    icon: <Users className="h-4 w-4" />,
                    title: "Agents + humans collaborate",
                    desc: "Approvals, escalation, and accountability built in.",
                    accent: WEBSITE_PALETTE.amber,
                  },
                  {
                    icon: <Radar className="h-4 w-4" />,
                    title: "Evidence trails for audit",
                    desc: "Traceable decisions for regulated workflows.",
                    accent: WEBSITE_PALETTE.blue,
                  },
                ].map((s) => (
                  <div
                    key={s.title}
                    className="flex gap-3 rounded-2xl border border-white/10 bg-black/30 p-4"
                  >
                    <div
                      className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-2xl"
                      style={{
                        background: `linear-gradient(135deg, ${s.accent}, rgba(255,255,255,.08))`,
                      }}
                    >
                      {s.icon}
                    </div>
                    <div>
                      <div className="text-sm font-semibold">{s.title}</div>
                      <div className="text-xs leading-relaxed text-white/60">{s.desc}</div>
                    </div>
                  </div>
                ))}
              </div>

              <Separator className="my-6 bg-white/10" />

              <div className="flex flex-wrap gap-2">
                {[
                  "Outcome ownership",
                  "Operational completeness",
                  "Enterprise adoption",
                  "Governed execution",
                ].map((text) => (
                  <Badge key={text} className="rounded-full bg-white/10 text-white hover:bg-white/10">
                    {text}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ICE Gap Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">The ICE Gap: why AI stalls in the enterprise</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
              ICE is Intelligence, Collaboration, and Experience. Enterprises stall when AI lacks judgment and precedent, collaboration is ad-hoc, and experience is fragmented.
            </p>
          </div>
          <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
            <Link href="/resources/whitepapers">Learn about ICE</Link>
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Intelligence stalls",
              icon: <Boxes className="h-4 w-4" />,
              color: WEBSITE_PALETTE.teal,
              body: "Without shared judgment and precedent, AI can't make grounded decisions. Context is learned socially, not stitched mechanically. Integration is required, but it should serve intelligence, not lead it.",
            },
            {
              title: "Collaboration fails",
              icon: <Users className="h-4 w-4" />,
              color: WEBSITE_PALETTE.blue,
              body: "Work needs escalation, authority, and shared workspaces. Without human checkpoints, AI can't move forward safely.",
            },
            {
              title: "Experience fragments",
              icon: <MessageSquare className="h-4 w-4" />,
              color: WEBSITE_PALETTE.pink,
              body: "Users switch between chat, dashboards, queues, and tickets. Mission-control interfaces for non-linear work keep context intact.",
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

      {/* Solution Suites Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div>
            <h3 className="text-2xl font-semibold tracking-tight">Solution suites that own outcomes</h3>
            <p className="mt-2 text-sm leading-relaxed text-white/70">
              AzntAI packages AI into vertical solutions aligned to business owners and measurable KPIs. These solutions are built to execute, not just advise.
            </p>
            <div className="mt-6 space-y-3">
              {[
                { icon: <BarChart3 className="h-4 w-4" />, text: "Outcome ownership: maps to specific KPIs and operational responsibilities" },
                { icon: <Workflow className="h-4 w-4" />, text: "Operational completeness: workflows, controls, and decision points included" },
                { icon: <CheckCircle2 className="h-4 w-4" />, text: "Enterprise adoption: experience and governance designed in, not added later" },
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
              <CardTitle className="text-base text-white">Enterprise trust without slowing teams down</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                Delegation requires control. AzntAI embeds governance into execution so teams can move fast while staying compliant.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Permission-aware access and actions",
                  "Policy-based approvals and escalation",
                  "Evidence trails aligned to audit needs",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <ShieldCheck className="h-4 w-4 text-white/40" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">How it works</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
            From intent to auditable outcome in four steps.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: "1",
              title: "Connect the reality",
              desc: "Systems, policies, and operational data where they already live.",
              color: WEBSITE_PALETTE.teal,
            },
            {
              step: "2",
              title: "Describe outcomes",
              desc: "Teams state what they need, not how to build workflows.",
              color: WEBSITE_PALETTE.blue,
            },
            {
              step: "3",
              title: "Execute with collaboration",
              desc: "Agents run work; humans approve only at meaningful decision points.",
              color: WEBSITE_PALETTE.amber,
            },
            {
              step: "4",
              title: "Deliver evidence-backed outcomes",
              desc: "Results with traceability, ownership, and an auditable record.",
              color: WEBSITE_PALETTE.pink,
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-white/10 bg-white/5 p-5"
            >
              <div
                className="mb-3 flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold"
                style={{ background: item.color }}
              >
                {item.step}
              </div>
              <div className="text-sm font-medium">{item.title}</div>
              <div className="mt-1 text-xs text-white/60">{item.desc}</div>
            </div>
          ))}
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
              q: "Is AzntAI a platform or a set of solutions?",
              a: "AzntAI is delivered as vertical solution suites that own business outcomes. A unified execution foundation enables those solutions, but outcomes—not tooling—are the product.",
            },
            {
              q: "How does AzntAI avoid pilot purgatory?",
              a: "Solutions are packaged with intelligence patterns, collaboration loops, and an execution-aware UX, so teams can deploy repeatable operations rather than building one-off demos.",
            },
            {
              q: "Where does AzntAI fit relative to copilots?",
              a: "Copilots help individuals. Automation tools script tasks. AzntAI solutions run end-to-end operational work with governance, collaboration, and continuity across time.",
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
                Ready to move from AI experiments to AI operations?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                See how AzntAI delivers governed, outcome-driven solutions that operate within your enterprise reality.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/resources/whitepapers">Read the position paper</Link>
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
