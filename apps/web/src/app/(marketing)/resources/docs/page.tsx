import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Plug, Code2, Workflow, ShieldCheck } from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Documentation | Developer Resources and APIs",
  description:
    "Technical documentation for solution implementers: APIs, intelligence patterns, and execution concepts.",
};

const DOCS = [
  {
    title: "Getting started",
    body: "Quickstart guides, core concepts, and the execution model for solution implementers.",
    icon: <BookOpen className="h-4 w-4" />,
    color: WEBSITE_PALETTE.teal,
  },
  {
    title: "APIs & extensibility",
    body: "Interfaces for workflow definitions, agent configuration, and event-driven integrations.",
    icon: <Code2 className="h-4 w-4" />,
    color: WEBSITE_PALETTE.blue,
  },
  {
    title: "Decision intelligence references",
    body: "Connectors and decision intelligence patterns for systems of record, enterprise applications, and data sources.",
    icon: <Plug className="h-4 w-4" />,
    color: WEBSITE_PALETTE.pink,
  },
];

export default function DocsPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Documentation</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Developer documentation.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              Technical resources for teams building on the AzntAI execution foundation. APIs, intelligence patterns, and implementation guides.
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
              Request developer access <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Docs Grid */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-4 md:grid-cols-3">
          {DOCS.map((doc) => (
            <Card key={doc.title} className="rounded-3xl border-white/10 bg-white/5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-white">
                  <span style={{ color: doc.color }}>{doc.icon}</span>
                  {doc.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-white/70">{doc.body}</CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Documentation Sections */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Documentation coverage</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              Comprehensive technical documentation for solution implementers, covering the execution model, agent patterns, and governance configuration.
            </p>
            <div className="mt-6 space-y-3">
              {[
                { icon: <Workflow className="h-4 w-4" />, text: "Execution concepts and lifecycle" },
                { icon: <Code2 className="h-4 w-4" />, text: "API reference and SDKs" },
                { icon: <Plug className="h-4 w-4" />, text: "Connectors and decision surfaces" },
                { icon: <ShieldCheck className="h-4 w-4" />, text: "Governance configuration" },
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
              <CardTitle className="text-base text-white">Access and support</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                Documentation access is provided to customers and partners. Contact us for developer preview access or implementation support.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Developer preview program",
                  "Implementation support",
                  "Partner certification resources",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <BookOpen className="h-4 w-4 text-white/40" />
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
                Ready to build?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Request developer access to explore the execution foundation and start implementing.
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
                  Request developer access <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/company/contact">Join the preview</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
