import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  Briefcase,
  Users,
  Target,
  Code2,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Leadership | Enterprise Operators with Execution Credibility",
  description:
    "A leadership team that combines enterprise execution experience with deep technical credibility.",
};

export default function LeadershipPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Leadership</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Enterprise operators, not just builders.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              AzntAI is led by a team that has delivered mission-critical systems inside large enterprises. We understand what it takes to ship solutions that work in production.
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
              Connect with us <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Leadership Principles */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Leadership principles</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Enterprise operators",
              icon: <Briefcase className="h-4 w-4" />,
              color: WEBSITE_PALETTE.teal,
              body: "Leaders who have delivered mission-critical systems inside large enterprises and understand the realities of production operations.",
            },
            {
              title: "Security-first culture",
              icon: <ShieldCheck className="h-4 w-4" />,
              color: WEBSITE_PALETTE.blue,
              body: "Trust, compliance, and risk management are first principles—not afterthoughts. Governance is built into how we think and build.",
            },
            {
              title: "Collaborative builders",
              icon: <Users className="h-4 w-4" />,
              color: WEBSITE_PALETTE.pink,
              body: "Cross-functional leadership with a bias toward durable, scalable execution. We build together and ship together.",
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

      {/* Team Culture */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">What drives us</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              We believe enterprise AI should deliver outcomes, not experiments. Our team is committed to building solutions that work at scale, in production, with governance built in.
            </p>
            <div className="mt-6 space-y-3">
              {[
                { icon: <Target className="h-4 w-4" />, text: "Outcome obsession over feature chasing" },
                { icon: <ShieldCheck className="h-4 w-4" />, text: "Trust and control as enablers, not blockers" },
                { icon: <Code2 className="h-4 w-4" />, text: "Deep technical credibility in execution systems" },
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
              <CardTitle className="text-base text-white">How we operate</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                We run AzntAI the way we build it: with clarity on outcomes, accountability for execution, and a relentless focus on delivering value to customers.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Small team, high impact",
                  "Customer-obsessed execution",
                  "Transparent and accountable",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <Users className="h-4 w-4 text-white/40" />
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
                Want to join the team?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                We're hiring builders who want to define the solution layer for enterprise AI.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/company/careers">View careers</Link>
              </Button>
              <Button
                asChild
                className="rounded-2xl"
                style={{
                  background: `linear-gradient(135deg, ${WEBSITE_PALETTE.teal}, ${WEBSITE_PALETTE.blue})`,
                }}
              >
                <Link href="/company/contact">
                  Connect with us <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
