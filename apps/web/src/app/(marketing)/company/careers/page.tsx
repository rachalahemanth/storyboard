import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  Code2,
  ShieldCheck,
  Users,
  Target,
  Sparkles,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Careers | Build the Solution Layer for Enterprise AI",
  description:
    "Join the team defining a new category in enterprise AI operations. High-bar talent, real-world impact.",
};

export default function CareersPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Careers</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Build foundational infrastructure.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              We're hiring builders who want to define a new category in enterprise AI operations. This is foundational work with real-world impact—not incremental improvements to existing tooling.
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
              View openings <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Teams */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Teams we're building</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Platform engineering",
              icon: <Code2 className="h-4 w-4" />,
              color: WEBSITE_PALETTE.teal,
              body: "Build durable execution systems, workflow semantics, and observability layers that enterprises can trust with production work.",
            },
            {
              title: "Enterprise go-to-market",
              icon: <Briefcase className="h-4 w-4" />,
              color: WEBSITE_PALETTE.blue,
              body: "Partner with operators to deliver real transformation for enterprise teams. Sales, solutions engineering, and customer success.",
            },
            {
              title: "Governance & trust",
              icon: <ShieldCheck className="h-4 w-4" />,
              color: WEBSITE_PALETTE.pink,
              body: "Design policy-aware execution and security-by-default workflows. Build the control systems that enable safe autonomy at scale.",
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

      {/* Why Join */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Why join AzntAI</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              We're not building another AI feature. We're building the solution layer that makes enterprise AI operations possible. If you want foundational impact, this is the place.
            </p>
            <div className="mt-6 space-y-3">
              {[
                { icon: <Target className="h-4 w-4" />, text: "Define a new category, not iterate on existing products" },
                { icon: <Users className="h-4 w-4" />, text: "Small team, high ownership, direct customer impact" },
                { icon: <Sparkles className="h-4 w-4" />, text: "Work with enterprise operators who ship production systems" },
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
              <CardTitle className="text-base text-white">What we look for</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                High-bar talent with bias toward execution. We value people who ship, iterate, and take ownership of outcomes—not just inputs.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Deep expertise in your craft",
                  "Comfort with ambiguity and fast iteration",
                  "Enterprise-grade thinking about trust and reliability",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <Sparkles className="h-4 w-4 text-white/40" />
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
          <div className="grid gap-6 md:grid-cols-2 md:items-center">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight">Open roles</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                We're always looking for exceptional engineers, product leaders, and execution specialists. Even if you don't see a perfect match, reach out.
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
                  View openings <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/company/contact">Send your profile</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
