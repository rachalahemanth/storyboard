import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileText, Download } from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Whitepapers | Research on Operational AI Solutions",
  description:
    "Flagship research on outcome-driven AI solutions, the ICE framework, and enterprise AI adoption.",
};

const PAPERS = [
  {
    title: "The ICE Gap: Why AI Stalls in the Enterprise",
    body: "How Intelligence, Collaboration, and Experience failures prevent AI from delivering operational outcomes—and what the solution layer must provide.",
    category: "Category definition",
  },
  {
    title: "Outcome-Driven AI Solutions",
    body: "Moving from platform tooling to vertical solutions that own business outcomes with governance built in.",
    category: "Solution framework",
  },
  {
    title: "AI-Native Operations",
    body: "How enterprises move from pilot assistants to autonomous, accountable execution at scale.",
    category: "Enterprise adoption",
  },
  {
    title: "Governance for Autonomous Work",
    body: "Permission boundaries, policy controls, and evidence trails that make delegation safe and auditable.",
    category: "Governance",
  },
];

export default function WhitepapersPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Whitepapers</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Flagship research.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              Deep dives into operational AI solutions, the ICE framework, and the operating model behind AzntAI. Proof and depth for enterprise buyers and technical evaluators.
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
              Request full library <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Papers Grid */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-4 md:grid-cols-2">
          {PAPERS.map((paper) => (
            <Card key={paper.title} className="rounded-3xl border-white/10 bg-white/5">
              <CardHeader>
                <div className="mb-2 flex items-center gap-2">
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/60">
                    {paper.category}
                  </span>
                </div>
                <CardTitle className="flex items-center gap-2 text-base text-white">
                  <FileText className="h-4 w-4" style={{ color: WEBSITE_PALETTE.teal }} />
                  {paper.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-white/70">
                <p>{paper.body}</p>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="h-auto px-0 text-white/60 hover:text-white"
                >
                  <Link href="/company/contact">
                    <Download className="mr-1 h-3 w-3" />
                    Request paper
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-20 pt-10">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 md:p-10">
          <div className="grid gap-8 md:grid-cols-2 md:items-center">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Want the full library?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Request access to our complete research library including detailed architecture briefs and enterprise adoption guides.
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
                  Request full library <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/company/contact">Subscribe for updates</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
