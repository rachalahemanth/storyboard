import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, NotebookPen, Clock } from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Blog | Strategic Perspectives on Enterprise AI",
  description:
    "Insights on operational AI, enterprise outcomes, and the future of governed execution.",
};

const POSTS = [
  {
    title: "From assistants to operators",
    body: "Why durable execution is the missing layer between AI reasoning and enterprise work. The gap isn't intelligence—it's operationalization.",
    category: "Category definition",
  },
  {
    title: "The ICE framework explained",
    body: "Intelligence, Collaboration, Experience as structural design principles for AI solutions that deliver outcomes, not experiments.",
    category: "Framework",
  },
  {
    title: "Building trust in autonomous workflows",
    body: "Governance semantics that make AI execution safe for regulated teams. Delegation requires control.",
    category: "Governance",
  },
  {
    title: "Why solutions beat platforms",
    body: "Enterprises don't need another toolkit. They need outcome-driven solutions that work in production.",
    category: "Category definition",
  },
];

export default function BlogPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Blog</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Strategic perspectives.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              Insights on enterprise AI, operational outcomes, and the future of governed execution from the AzntAI team.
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
              Subscribe to insights <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Posts Grid */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-4 md:grid-cols-2">
          {POSTS.map((post) => (
            <Card key={post.title} className="rounded-3xl border-white/10 bg-white/5">
              <CardHeader>
                <div className="mb-2 flex items-center gap-2">
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/60">
                    {post.category}
                  </span>
                </div>
                <CardTitle className="flex items-center gap-2 text-base text-white">
                  <NotebookPen className="h-4 w-4" style={{ color: WEBSITE_PALETTE.pink }} />
                  {post.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-white/70">{post.body}</CardContent>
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
                Stay informed.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Subscribe to receive strategic insights on enterprise AI and operational outcomes.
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
                  Subscribe to insights <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/resources/whitepapers">Read whitepapers</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
