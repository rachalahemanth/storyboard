import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Handshake,
  Puzzle,
  Globe,
  Building2,
  ShieldCheck,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Partners | Technology Alliances and System Integrators",
  description:
    "Join the ecosystem delivering outcome-driven AI solutions to enterprises.",
};

export default function PartnersPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Partners</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Ecosystem collaboration.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              AzntAI works with technology partners and system integrators who share our vision for governed, outcome-driven AI operations in the enterprise.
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
              Partner inquiry <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Partner Types */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Partner programs</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Technology alliances",
              icon: <Puzzle className="h-4 w-4" />,
              color: WEBSITE_PALETTE.teal,
              body: "Cloud platforms, data providers, and workflow vendors aligned with the execution foundation model. Build together, go-to-market together.",
            },
            {
              title: "System integrators",
              icon: <Globe className="h-4 w-4" />,
              color: WEBSITE_PALETTE.blue,
              body: "Partners who deploy and operationalize solutions in complex enterprise environments. Implementation expertise and industry depth.",
            },
            {
              title: "Joint solutions",
              icon: <Handshake className="h-4 w-4" />,
              color: WEBSITE_PALETTE.pink,
              body: "Co-developed solutions for regulated industries, mission-critical workflows, and specialized operational domains.",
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

      {/* Why Partner */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Why partner with AzntAI</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              Enterprises are moving from AI experiments to AI operations. Partners who can help deliver governed, outcome-driven solutions will lead this transformation.
            </p>
            <div className="mt-6 space-y-3">
              {[
                { icon: <Building2 className="h-4 w-4" />, text: "Enterprise-grade foundation for AI operations" },
                { icon: <ShieldCheck className="h-4 w-4" />, text: "Governance and trust built in, not bolted on" },
                { icon: <Handshake className="h-4 w-4" />, text: "Shared commitment to customer outcomes" },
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
              <CardTitle className="text-base text-white">Partner benefits</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                We invest in partners who share our vision. Program benefits include technical enablement, go-to-market support, and access to enterprise opportunities.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Technical enablement and certification",
                  "Joint marketing and demand generation",
                  "Access to enterprise pipeline",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <Handshake className="h-4 w-4 text-white/40" />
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
              <h3 className="text-2xl font-semibold tracking-tight">Partner with us</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                We're assembling a network of partners who share the vision for governed AI execution. Let's explore how we can work together.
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
                  Partner inquiry <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/company/contact">View guidelines</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
