import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Layers,
  Network,
  ShieldCheck,
  Database,
  Eye,
  Workflow,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Architecture | Execution Foundation and Governance Models",
  description:
    "Conceptual architecture of the execution foundation: unified lifecycle, governance controls, and intelligence patterns.",
};

const TOPICS = [
  {
    title: "Execution foundation overview",
    body: "The unified execution model that makes solutions deployable: durable state, lifecycle semantics, and governance controls.",
    icon: <Layers className="h-4 w-4" />,
    color: WEBSITE_PALETTE.teal,
  },
  {
    title: "Agent coordination patterns",
    body: "How specialist agents collaborate within shared workflows: handoffs, approvals, and structured context transfer.",
    icon: <Network className="h-4 w-4" />,
    color: WEBSITE_PALETTE.blue,
  },
  {
    title: "Governance architecture",
    body: "Policy-aware controls, permission boundaries, and evidence capture embedded in execution flows.",
    icon: <ShieldCheck className="h-4 w-4" />,
    color: WEBSITE_PALETTE.pink,
  },
];

export default function ArchitecturePage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Architecture</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Conceptual system view.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              A high-level view of how the execution foundation layers intelligence, execution, collaboration, and governance into deployable solutions.
            </p>
          </div>
          <Button
            asChild
            className="shrink-0 rounded-2xl"
            style={{
              background: `linear-gradient(135deg, ${WEBSITE_PALETTE.teal}, ${WEBSITE_PALETTE.blue})`,
            }}
          >
            <Link href="/company/contact">
              Request architecture brief <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Architecture Topics */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-4 md:grid-cols-3">
          {TOPICS.map((topic) => (
            <Card key={topic.title} className="rounded-3xl border-white/10 bg-white/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-white">
                  <span style={{ color: topic.color }}>{topic.icon}</span>
                  {topic.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-white/70">{topic.body}</CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Architecture Layers */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Architecture layers</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              The execution foundation provides consistent semantics across all solution suites, enabling enterprise-grade delivery without per-solution infrastructure.
            </p>
            <div className="mt-6 space-y-3">
              {[
                { icon: <Database className="h-4 w-4" />, text: "Intelligence layer: participants, decision surfaces, precedent" },
                { icon: <Workflow className="h-4 w-4" />, text: "Execution layer: durable, resumable workflows" },
                { icon: <Network className="h-4 w-4" />, text: "Collaboration layer: agents and teams together" },
                { icon: <Eye className="h-4 w-4" />, text: "Experience layer: execution-aware UX surfaces" },
                { icon: <ShieldCheck className="h-4 w-4" />, text: "Governance layer: permissions, policies, evidence" },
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
              <CardTitle className="text-base text-white">Design principles</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                The architecture is designed around enterprise requirements: durability, governance, observability, and intelligence-first connectivity.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "One execution model across all interaction modes",
                  "Governance as a first-class execution dimension",
                  "Observability designed in, not bolted on",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <Layers className="h-4 w-4 text-white/40" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-20 pt-10">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 md:p-10">
          <div className="grid gap-8 md:grid-cols-2 md:items-center">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Want to go deeper?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Request a detailed architecture brief or speak with our solutions team about your deployment context.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button
                asChild
                className="rounded-2xl"
                style={{
                  background: `linear-gradient(135deg, ${WEBSITE_PALETTE.teal}, ${WEBSITE_PALETTE.blue})`,
                }}
              >
                <Link href="/company/contact">
                  Request architecture brief <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/company/contact">Talk to an architect</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
