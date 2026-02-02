import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileText, Layers, BookOpen, NotebookPen } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Resources | Research, Architecture, and Documentation",
  description:
    "Explore whitepapers, architecture briefs, strategic insights, and developer documentation.",
};

const RESOURCES = [
  {
    title: "Whitepapers",
    href: "/resources/whitepapers",
    icon: <FileText className="h-4 w-4" />,
    color: WEBSITE_PALETTE.teal,
    body: "Flagship research on operational AI solutions, the ICE framework (Intelligence, Collaboration, Experience), and enterprise AI adoption.",
  },
  {
    title: "Architecture",
    href: "/resources/architecture",
    icon: <Layers className="h-4 w-4" />,
    color: WEBSITE_PALETTE.blue,
    body: "Conceptual architecture, execution patterns, and governance models for enterprise deployment.",
  },
  {
    title: "Blog",
    href: "/resources/blog",
    icon: <NotebookPen className="h-4 w-4" />,
    color: WEBSITE_PALETTE.pink,
    body: "Strategic perspectives on enterprise AI, operational outcomes, and the future of work.",
  },
  {
    title: "Documentation",
    href: "/resources/docs",
    icon: <BookOpen className="h-4 w-4" />,
    color: WEBSITE_PALETTE.amber,
    body: "Developer documentation, APIs, and intelligence references for solution implementers.",
  },
];

export default function ResourcesPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Resources</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Proof, depth, and education.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              Explore the thinking behind outcome-driven AI solutions and the practical reference material for implementing them.
            </p>
          </div>
        </div>
      </section>

      {/* Resources Grid */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-20">
        <div className="grid gap-4 md:grid-cols-2">
          {RESOURCES.map((item) => (
            <Link key={item.title} href={item.href} className="group">
              <Card className="h-full rounded-3xl border-white/10 bg-white/5 transition group-hover:border-white/20">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base text-white">
                    <span style={{ color: item.color }}>{item.icon}</span>
                    {item.title}
                    <ArrowRight className="ml-auto h-4 w-4 text-white/50 transition group-hover:text-white" />
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-white/70">{item.body}</CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
