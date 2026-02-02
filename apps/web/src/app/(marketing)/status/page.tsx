import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  Bell,
  Clock,
  Server,
  Plug,
  MessageSquare,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { Separator } from "@repo/ui/components/ui/separator";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Status | Service Availability and Incidents",
  description:
    "Real-time service status, incident updates, and maintenance notifications.",
};

export default function StatusPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Service status</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Service status and transparency.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              View current availability, incident history, and planned maintenance. Subscribe for updates.
            </p>
          </div>
          <Button
            variant="outline"
            className="shrink-0 rounded-2xl border-white/15 bg-white/5"
          >
            <Bell className="mr-2 h-4 w-4" />
            Subscribe to updates
          </Button>
        </div>
      </section>

      {/* Current Status */}
      <section className="mx-auto w-full max-w-7xl px-6 py-10">
        <Card className="rounded-3xl border-white/10 bg-white/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-white">
              <Activity className="h-4 w-4" style={{ color: WEBSITE_PALETTE.teal }} />
              All systems operational
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { name: "Platform UI", status: "Operational" },
                { name: "Execution API", status: "Operational" },
                { name: "Agent Workers", status: "Operational" },
                { name: "Connectors", status: "Operational" },
                { name: "Notifications", status: "Operational" },
              ].map((item) => (
                <div
                  key={item.name}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2"
                >
                  <CheckCircle2 className="h-4 w-4" style={{ color: WEBSITE_PALETTE.teal }} />
                  <div>
                    <div className="text-sm font-medium">{item.name}</div>
                    <div className="text-xs text-white/60">{item.status}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-white/50">
              <Clock className="h-3 w-3" />
              Last updated: Just now
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Component Status */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Component status</h2>
        </div>

        <div className="space-y-3">
          {[
            {
              name: "Execution engine",
              desc: "Core workflow processing and durable state management",
              icon: <Server className="h-4 w-4" />,
              status: "Operational",
            },
            {
              name: "Agent collaboration services",
              desc: "Multi-agent coordination, handoffs, and approval routing",
              icon: <MessageSquare className="h-4 w-4" />,
              status: "Operational",
            },
            {
              name: "Connector services",
              desc: "Connections to enterprise systems and data sources",
              icon: <Plug className="h-4 w-4" />,
              status: "Operational",
            },
            {
              name: "Governance and audit logging",
              desc: "Policy enforcement, evidence capture, and audit trails",
              icon: <CheckCircle2 className="h-4 w-4" />,
              status: "Operational",
            },
          ].map((item) => (
            <div
              key={item.name}
              className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-4"
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{ background: `${WEBSITE_PALETTE.teal}22` }}
                >
                  <span style={{ color: WEBSITE_PALETTE.teal }}>{item.icon}</span>
                </div>
                <div>
                  <div className="text-sm font-medium">{item.name}</div>
                  <div className="text-xs text-white/60">{item.desc}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" style={{ color: WEBSITE_PALETTE.teal }} />
                <span className="text-sm text-white/70">{item.status}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Incident History */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Recent incidents</h2>
          <p className="mt-2 text-sm text-white/70">
            No incidents reported in the last 90 days.
          </p>
        </div>

        <Card className="rounded-3xl border-white/10 bg-white/5">
          <CardContent className="py-8 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8" style={{ color: WEBSITE_PALETTE.teal }} />
            <p className="mt-3 text-sm text-white/70">All systems have been operating normally.</p>
          </CardContent>
        </Card>
      </section>

      {/* Subscribe Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-20 pt-10">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 md:p-10">
          <div className="grid gap-8 md:grid-cols-2 md:items-center">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight md:text-3xl">
                Stay informed.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Subscribe to receive notifications about service status changes, incidents, and scheduled maintenance.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Bell className="mr-2 h-4 w-4" />
                Subscribe to updates
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
