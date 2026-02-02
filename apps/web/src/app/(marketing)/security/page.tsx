import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  Lock,
  Eye,
  FileSearch,
  Fingerprint,
  Settings,
  HelpCircle,
  Server,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Security | Secure-by-Default for Operational AI",
  description:
    "Security foundations for governed AI operations: strong access control, least privilege, auditability, and secure data handling.",
};

export default function SecurityPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Security foundations</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Security foundations for operational AI.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              Operational AI must meet enterprise security expectations. AzntAI is designed around least privilege, controlled access, and auditable execution—so solutions can be trusted in production.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Identity & access", desc: "Scoped and controlled" },
                { label: "Data handling", desc: "Transparent posture" },
                { label: "Audit & monitoring", desc: "Evidence trails" },
                { label: "Security ops", desc: "Operational readiness" },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <div className="text-sm font-medium">{item.label}</div>
                  <div className="text-xs text-white/60">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>
          <Button
            asChild
            className="shrink-0 rounded-2xl"
            style={{
              background: `linear-gradient(135deg, ${WEBSITE_PALETTE.teal}, ${WEBSITE_PALETTE.blue})`,
            }}
          >
            <Link href="/company/contact">
              Contact security <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Quick Tiles */}
      <section className="mx-auto w-full max-w-7xl px-6 py-10">
        <div className="grid gap-4 md:grid-cols-4">
          {[
            {
              icon: <Fingerprint className="h-4 w-4" />,
              title: "Identity & access",
              desc: "Role-aligned boundaries",
              color: WEBSITE_PALETTE.teal,
            },
            {
              icon: <Server className="h-4 w-4" />,
              title: "Data handling",
              desc: "Controlled processing",
              color: WEBSITE_PALETTE.blue,
            },
            {
              icon: <Eye className="h-4 w-4" />,
              title: "Audit & monitoring",
              desc: "Evidence trails",
              color: WEBSITE_PALETTE.amber,
            },
            {
              icon: <ShieldCheck className="h-4 w-4" />,
              title: "Security operations",
              desc: "Documented response",
              color: WEBSITE_PALETTE.pink,
            },
          ].map((item) => (
            <div
              key={item.title}
              className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-4"
            >
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ background: `${item.color}22` }}
              >
                <span style={{ color: item.color }}>{item.icon}</span>
              </div>
              <div>
                <div className="text-sm font-medium">{item.title}</div>
                <div className="text-xs text-white/60">{item.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Identity and Access Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Identity and access controls</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              Security begins with identity. AzntAI aligns with enterprise role models and applies least privilege across solutions, agents, and workflows.
            </p>
            <div className="mt-6 space-y-3">
              {[
                { icon: <Lock className="h-4 w-4" />, text: "Scoped access." },
                { icon: <Fingerprint className="h-4 w-4" />, text: "Role-aligned boundaries." },
                { icon: <Settings className="h-4 w-4" />, text: "Controlled delegation." },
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
              <CardTitle className="text-base text-white">Data handling aligned to enterprise expectations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                Operational AI requires clarity on data access, processing, and retention. AzntAI emphasizes customer-controlled boundaries and transparent handling policies.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Defined retention posture.",
                  "Controlled processing scope.",
                  "No silent data expansion.",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <Server className="h-4 w-4 text-white/40" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Auditability Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Auditability and monitoring</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
            Enterprises need visibility. AzntAI maintains audit-ready evidence trails and operational monitoring surfaces for solutions in production.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Run histories",
              icon: <FileSearch className="h-4 w-4" />,
              color: WEBSITE_PALETTE.teal,
              body: "Complete execution history with step-level detail for every workflow run.",
            },
            {
              title: "Action evidence",
              icon: <Eye className="h-4 w-4" />,
              color: WEBSITE_PALETTE.blue,
              body: "Inputs, outputs, rationale, and approvals linked to every action taken.",
            },
            {
              title: "Ownership and timestamps",
              icon: <Fingerprint className="h-4 w-4" />,
              color: WEBSITE_PALETTE.pink,
              body: "Clear attribution and timing for audit, compliance, and operational review.",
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

      {/* Security Operations Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <Card className="rounded-3xl border-white/10 bg-white/5">
            <CardHeader>
              <CardTitle className="text-base text-white">Security operations posture</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                AzntAI supports an enterprise security posture through secure development practices, vulnerability management, and documented incident response processes.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Operational readiness.",
                  "Documented response.",
                  "Continuous improvement.",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <ShieldCheck className="h-4 w-4 text-white/40" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div>
            <h3 className="text-xl font-semibold tracking-tight">How it works</h3>
            <div className="mt-4 space-y-3">
              {[
                { step: "1", title: "Enforce identity boundaries", desc: "Role boundaries across all actions." },
                { step: "2", title: "Define data handling", desc: "Document retention policies." },
                { step: "3", title: "Capture audit evidence", desc: "Workflows, approvals, and changes." },
                { step: "4", title: "Operate securely", desc: "Align to enterprise requirements." },
              ].map((item) => (
                <div key={item.step} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                  <div
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                    style={{ background: WEBSITE_PALETTE.teal }}
                  >
                    {item.step}
                  </div>
                  <div>
                    <div className="text-sm font-medium">{item.title}</div>
                    <div className="text-xs text-white/60">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Common questions</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              q: "Do you support enterprise security reviews?",
              a: "Yes. We provide security posture documentation and work with customer security teams during evaluation and rollout.",
            },
            {
              q: "How do you handle sensitive data domains?",
              a: "Solutions can be scoped to specific data domains with explicit policies and approval requirements aligned to enterprise governance.",
            },
            {
              q: "Is auditing available for all workflows?",
              a: "Yes. Audit evidence is captured across executions, approvals, and outcomes for operational traceability.",
            },
          ].map((item) => (
            <Card key={item.q} className="rounded-3xl border-white/10 bg-white/5">
              <CardHeader>
                <CardTitle className="flex items-start gap-2 text-sm font-medium text-white">
                  <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-white/40" />
                  {item.q}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-white/70">{item.a}</CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-20 pt-10">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 md:p-10">
          <div className="grid gap-8 md:grid-cols-2 md:items-center">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Security that enables, not blocks.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Enterprise-grade security foundations let teams adopt AI operations with confidence.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="/privacy">Read privacy</Link>
              </Button>
              <Button
                asChild
                className="rounded-2xl"
                style={{
                  background: `linear-gradient(135deg, ${WEBSITE_PALETTE.teal}, ${WEBSITE_PALETTE.blue})`,
                }}
              >
                <Link href="/company/contact">
                  Contact security <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
