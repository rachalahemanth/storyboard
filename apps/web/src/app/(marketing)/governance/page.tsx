import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ShieldCheck,
  Fingerprint,
  Lock,
  FileSearch,
  Scale,
  Eye,
  CheckCircle2,
  HelpCircle,
  Settings,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Governance | Enterprise Control for Operational AI",
  description:
    "Governance that scales with autonomy: permission boundaries, policy controls, approvals, auditability, and visibility—built into execution.",
};

export default function GovernancePage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Enterprise control</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Governance that scales with autonomy.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              Enterprises can delegate work only when control is inherent. AzntAI embeds governance into execution: permissions, policy gates, approvals, and audit-ready evidence by design.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Permissions", desc: "Access and actions" },
                { label: "Policies", desc: "Approvals and escalation" },
                { label: "Evidence", desc: "Beyond logging" },
                { label: "Oversight", desc: "Without slowing teams" },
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
            <Link href="/security">
              Talk to security <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Quick Tiles */}
      <section className="mx-auto w-full max-w-7xl px-6 py-10">
        <div className="grid gap-4 md:grid-cols-4">
          {[
            {
              icon: <Lock className="h-4 w-4" />,
              title: "Permissions",
              desc: "Least privilege enforced",
              color: WEBSITE_PALETTE.teal,
            },
            {
              icon: <Scale className="h-4 w-4" />,
              title: "Policies",
              desc: "Define what's delegated",
              color: WEBSITE_PALETTE.blue,
            },
            {
              icon: <CheckCircle2 className="h-4 w-4" />,
              title: "Approvals",
              desc: "Policy-driven gates",
              color: WEBSITE_PALETTE.amber,
            },
            {
              icon: <FileSearch className="h-4 w-4" />,
              title: "Evidence",
              desc: "Audit-ready trails",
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

      {/* Permission-Aware Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Permission-aware by default</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              Agents and workflows operate within the same authorization boundaries as your teams. If a user cannot access data or take an action, neither can the system on their behalf.
            </p>
            <div className="mt-6 space-y-3">
              {[
                { icon: <Lock className="h-4 w-4" />, text: "Least privilege." },
                { icon: <ShieldCheck className="h-4 w-4" />, text: "No silent privilege expansion." },
                { icon: <Settings className="h-4 w-4" />, text: "Clear scope boundaries." },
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
              <CardTitle className="text-base text-white">Policies define what can be delegated</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <p>
                Organizations decide where autonomy is allowed and where human judgment is required. AzntAI enforces these boundaries consistently across solutions.
              </p>
              <Separator className="bg-white/10" />
              <div className="space-y-2">
                {[
                  "Approval thresholds.",
                  "Risk-based escalation.",
                  "Controlled automation.",
                ].map((text) => (
                  <div key={text} className="flex items-center gap-2 text-sm">
                    <Scale className="h-4 w-4 text-white/40" />
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Evidence Trails Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Evidence trails for enterprise trust</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
            Governance isn't just about logs—it's about evidence. AzntAI links actions to inputs, rationale, and approvals so audits and reviews are straightforward.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          {[
            { q: "What changed", icon: <FileSearch className="h-4 w-4" />, color: WEBSITE_PALETTE.teal },
            { q: "Why it changed", icon: <Eye className="h-4 w-4" />, color: WEBSITE_PALETTE.blue },
            { q: "Who approved it", icon: <Fingerprint className="h-4 w-4" />, color: WEBSITE_PALETTE.amber },
            { q: "What data was used", icon: <Settings className="h-4 w-4" />, color: WEBSITE_PALETTE.pink },
          ].map((item) => (
            <div
              key={item.q}
              className="rounded-2xl border border-white/10 bg-white/5 p-4"
            >
              <div className="flex items-center gap-2">
                <span style={{ color: item.color }}>{item.icon}</span>
                <span className="text-sm font-medium">{item.q}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Scale Autonomy Section */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <Card className="rounded-3xl border-white/10 bg-white/5">
            <CardHeader>
              <CardTitle className="text-base text-white">Governance snapshot</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-white/70">
              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/30 p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl" style={{ background: `${WEBSITE_PALETTE.teal}22` }}>
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-white">Policy gate</div>
                  <div className="text-xs text-white/60">Escalate approvals to compliance lead</div>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/30 p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl" style={{ background: `${WEBSITE_PALETTE.blue}22` }}>
                  <Fingerprint className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-white">Audit trail</div>
                  <div className="text-xs text-white/60">Evidence captured on every step</div>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/30 p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl" style={{ background: `${WEBSITE_PALETTE.pink}22` }}>
                  <Eye className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-white">Central visibility</div>
                  <div className="text-xs text-white/60">Leaders see adoption and outcomes</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div>
            <h3 className="text-xl font-semibold tracking-tight">Scale autonomy responsibly</h3>
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              Start with human approvals; expand autonomy as trust grows. AzntAI provides governance controls that keep scaling safe as more teams adopt solutions.
            </p>
            <div className="mt-4 space-y-3">
              {[
                { step: "1", title: "Set permission boundaries", desc: "Aligned to enterprise identity and roles." },
                { step: "2", title: "Define policy gates", desc: "Approval vs. autonomous execution." },
                { step: "3", title: "Capture evidence", desc: "Inputs, rationale, approvals, outcomes." },
                { step: "4", title: "Monitor and expand", desc: "Expand autonomy where safe." },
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
              q: "Can we require approvals for certain actions?",
              a: "Yes. Policies can require approvals based on risk, thresholds, confidence, data domain, or business rules.",
            },
            {
              q: "How do we ensure agents don't exceed scope?",
              a: "AzntAI enforces explicit scopes and permissions, and provides visibility into agent actions and changes.",
            },
            {
              q: "Is governance only for regulated industries?",
              a: "No. Any enterprise delegating operational work to AI needs control, accountability, and evidence—even outside strict regulation.",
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
                Build trust into every workflow.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Governance becomes a first-class execution dimension, so enterprise adoption is safe by default.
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
                  Talk to security <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
