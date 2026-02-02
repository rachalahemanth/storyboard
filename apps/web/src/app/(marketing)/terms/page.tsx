import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  FileText,
  ShieldCheck,
  Lock,
  Scale,
  Mail,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Terms | Service Terms and Conditions",
  description:
    "Terms of service governing the use of AzntAI products and services.",
};

export default function TermsPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Legal</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Terms of service.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              These terms govern the use of AzntAI services. Please review with your legal team.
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
              Contact legal <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Terms Sections */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Key terms</h2>
          <p className="mt-2 text-sm text-white/70">
            The following outlines key areas covered by our terms of service.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {[
            {
              title: "Account responsibilities",
              icon: <FileText className="h-4 w-4" />,
              color: WEBSITE_PALETTE.teal,
              body: "Your obligations for account security, authorized use, and compliance with applicable laws.",
            },
            {
              title: "Acceptable use",
              icon: <ShieldCheck className="h-4 w-4" />,
              color: WEBSITE_PALETTE.blue,
              body: "Guidelines for appropriate use of AzntAI services, including prohibited activities and content.",
            },
            {
              title: "Customer content and IP",
              icon: <Lock className="h-4 w-4" />,
              color: WEBSITE_PALETTE.amber,
              body: "Ownership rights for content you provide and intellectual property considerations.",
            },
            {
              title: "Confidentiality",
              icon: <Scale className="h-4 w-4" />,
              color: WEBSITE_PALETTE.pink,
              body: "Mutual confidentiality obligations for proprietary and sensitive information.",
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

      {/* Additional Sections */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Additional provisions</h2>
        </div>

        <div className="space-y-3">
          {[
            { title: "Definitions", desc: "Key terms and their meanings as used throughout the agreement." },
            { title: "Security and privacy references", desc: "Links to our security practices and privacy policy." },
            { title: "Warranties and disclaimers", desc: "Service warranties and limitation of liability provisions." },
            { title: "Termination", desc: "Conditions under which either party may terminate the agreement." },
            { title: "Governing law", desc: "Jurisdiction and legal framework governing these terms." },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4"
            >
              <div className="text-sm font-medium">{item.title}</div>
              <div className="mt-1 text-xs text-white/60">{item.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-20 pt-10">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 md:p-10">
          <div className="grid gap-8 md:grid-cols-2 md:items-center">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Need the full agreement?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Contact our team to receive the complete terms of service and discuss enterprise agreements.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/privacy">View privacy</Link>
              </Button>
              <Button
                asChild
                className="rounded-2xl"
                style={{
                  background: `linear-gradient(135deg, ${WEBSITE_PALETTE.teal}, ${WEBSITE_PALETTE.blue})`,
                }}
              >
                <Link href="/company/contact">
                  Contact legal <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
