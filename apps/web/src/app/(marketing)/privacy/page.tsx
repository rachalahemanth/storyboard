import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  FileText,
  Database,
  Clock,
  Server,
  Mail,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Privacy | Customer Data Boundaries and Transparency",
  description:
    "How AzntAI handles personal data and customer information: collection, processing, retention, security, and your choices.",
};

export default function PrivacyPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Privacy</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Privacy that respects enterprise boundaries.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              AzntAI is designed to operate within customer-controlled policies and permissions. This policy describes what data we collect, how we use it, and how we protect it.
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
              Contact privacy <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Data We Collect Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Data we collect</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Account and contact information",
              icon: <Mail className="h-4 w-4" />,
              color: WEBSITE_PALETTE.teal,
              body: "Information required for service delivery, support, and communication about your account.",
            },
            {
              title: "Operational telemetry",
              icon: <Server className="h-4 w-4" />,
              color: WEBSITE_PALETTE.blue,
              body: "Technical data to improve reliability, performance, and security of the platform.",
            },
            {
              title: "Customer-provided content",
              icon: <Database className="h-4 w-4" />,
              color: WEBSITE_PALETTE.pink,
              body: "Data and content you provide as required to deliver the functionality you request.",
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

      {/* How We Use Data Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">How we use data</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              We use data only to provide, improve, and secure our services—never for purposes beyond what you expect.
            </p>
            <div className="mt-6 space-y-3">
              {[
                { icon: <ShieldCheck className="h-4 w-4" />, text: "Provide and improve services" },
                { icon: <Server className="h-4 w-4" />, text: "Maintain security and prevent abuse" },
                { icon: <Mail className="h-4 w-4" />, text: "Communicate service updates and support" },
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
              <CardTitle className="text-base text-white">Retention and deletion</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                We retain data only as long as necessary to provide services and meet legal obligations. You can request deletion according to our data retention policies.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Clear retention periods",
                  "Defined deletion workflows",
                  "Customer control options",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <Clock className="h-4 w-4 text-white/40" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Subprocessors Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="rounded-3xl border-white/10 bg-white/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-white">
                <FileText className="h-4 w-4" style={{ color: WEBSITE_PALETTE.blue }} />
                Subprocessors and transfers
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-white/70">
              We work with trusted subprocessors to deliver our services. Information about subprocessors and data transfer mechanisms is available upon request. Contact our privacy team for details.
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-white/10 bg-white/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-white">
                <ShieldCheck className="h-4 w-4" style={{ color: WEBSITE_PALETTE.teal }} />
                Your choices
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-white/70">
              You have rights regarding your data including access, correction, deletion, and portability. Contact us to exercise these rights or for any privacy-related inquiries.
            </CardContent>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-20 pt-10">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 md:p-10">
          <div className="grid gap-8 md:grid-cols-2 md:items-center">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Questions about privacy?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Contact our privacy team for inquiries, data requests, or to learn more about our data practices.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/security">View security</Link>
              </Button>
              <Button
                asChild
                className="rounded-2xl"
                style={{
                  background: `linear-gradient(135deg, ${WEBSITE_PALETTE.teal}, ${WEBSITE_PALETTE.blue})`,
                }}
              >
                <Link href="/company/contact">
                  Contact privacy <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
