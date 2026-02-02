import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Sparkles,
  Target,
  Compass,
  Boxes,
  Users,
  MessageSquare,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI About | Mission, Vision, and ICE Philosophy",
  description:
    "Why AzntAI exists: solving the ICE gap between AI promise and operational reality.",
};

export default function AboutPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">About AzntAI</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Why AzntAI exists.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              AI promises transformation. Enterprises get stalled pilots. The gap isn't intelligence—it's operationalization. AzntAI closes that gap.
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
              Talk to us <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Mission and Vision */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <Card className="rounded-3xl border-white/10 bg-white/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-white">
                <Target className="h-4 w-4" style={{ color: WEBSITE_PALETTE.teal }} />
                Mission
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-white/70">
              <p className="text-lg font-medium text-white">
                Turn intent into durable, governed execution for every enterprise team.
              </p>
              <Separator className="my-4 bg-white/10" />
              <p>
                We build outcome-driven AI solutions that run real operational work—integrating with existing systems, coordinating teams and agents, and delivering results with enterprise control built in.
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-white/10 bg-white/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-white">
                <Sparkles className="h-4 w-4" style={{ color: WEBSITE_PALETTE.blue }} />
                Vision
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-white/70">
              <p className="text-lg font-medium text-white">
                A world where AI becomes a trusted operator across every workflow.
              </p>
              <Separator className="my-4 bg-white/10" />
              <p>
                Not assistants. Not advisors. Agents that execute work with the same governance, accountability, and reliability that enterprises expect from their teams.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* ICE Philosophy */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">The ICE philosophy</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
              AI doesn't fail on intelligence. It fails because work isn't operationalized. ICE means Intelligence, Collaboration, and Experience: sense-making, shared authority, and mission-control UX.
            </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Intelligence",
              icon: <Boxes className="h-4 w-4" />,
              color: WEBSITE_PALETTE.teal,
              body: "Sense-making that learns precedent and judgment across an organization. Integration is required, but it is subsumed by intelligence.",
            },
            {
              title: "Collaboration",
              icon: <Users className="h-4 w-4" />,
              color: WEBSITE_PALETTE.blue,
              body: "Operational outcomes require humans and agents working together. Escalation, authority, and shared workspaces must be first-class.",
            },
            {
              title: "Experience",
              icon: <MessageSquare className="h-4 w-4" />,
              color: WEBSITE_PALETTE.pink,
              body: "Users need mission-control surfaces for non-linear work. Fragmented UX creates friction. Execution-aware experience drives adoption.",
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

      {/* Position */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <Card className="rounded-3xl border-white/10 bg-white/5 p-6">
          <div className="flex items-start gap-3">
            <Compass className="mt-1 h-5 w-5" style={{ color: WEBSITE_PALETTE.amber }} />
            <div>
              <h3 className="text-lg font-semibold">Not model providers. Not infrastructure. Not integration platforms. Not low-code tooling.</h3>
              <p className="mt-2 text-sm text-white/70">
                AzntAI is the solution layer: vertical solution suites that own business outcomes, delivered on a unified execution foundation. Less experimentation, more operations.
              </p>
            </div>
          </div>
        </Card>
      </section>

      {/* CTA */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-20 pt-10">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 md:p-10">
          <div className="grid gap-8 md:grid-cols-2 md:items-center">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight md:text-3xl">
                See how AzntAI delivers.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Talk to our team about your operational challenges and how outcome-driven solutions can help.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/company/leadership">Meet leadership</Link>
              </Button>
              <Button
                asChild
                className="rounded-2xl"
                style={{
                  background: `linear-gradient(135deg, ${WEBSITE_PALETTE.teal}, ${WEBSITE_PALETTE.blue})`,
                }}
              >
                <Link href="/company/contact">
                  Contact us <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
