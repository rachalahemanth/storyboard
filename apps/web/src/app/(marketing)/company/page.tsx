import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, Users, Briefcase, Handshake, Mail } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Company | Trust, Identity, and Enterprise Credibility",
  description:
    "Learn about the team building outcome-driven AI solutions for enterprise operations.",
};

const COMPANY_LINKS = [
  {
    title: "About",
    href: "/company/about",
    icon: <Building2 className="h-4 w-4" />,
    color: WEBSITE_PALETTE.teal,
    body: "Our mission, why we exist, and the ICE philosophy (Intelligence, Collaboration, Experience) behind outcome-driven AI solutions.",
  },
  {
    title: "Leadership",
    href: "/company/leadership",
    icon: <Users className="h-4 w-4" />,
    color: WEBSITE_PALETTE.blue,
    body: "Enterprise operators with execution credibility and a security-first culture.",
  },
  {
    title: "Careers",
    href: "/company/careers",
    icon: <Briefcase className="h-4 w-4" />,
    color: WEBSITE_PALETTE.pink,
    body: "Join the team defining the solution layer for enterprise AI operations.",
  },
  {
    title: "Partners",
    href: "/company/partners",
    icon: <Handshake className="h-4 w-4" />,
    color: WEBSITE_PALETTE.amber,
    body: "Technology alliances, integrators, and joint solutions for enterprise delivery.",
  },
  {
    title: "Contact",
    href: "/company/contact",
    icon: <Mail className="h-4 w-4" />,
    color: WEBSITE_PALETTE.teal,
    body: "Talk to us about demos, partnerships, or strategic collaboration.",
  },
];

export default function CompanyPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Company</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              The team behind AzntAI.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              AzntAI is built by enterprise operators who understand what it takes to deliver AI solutions that work in production—governed, reliable, and outcome-driven.
            </p>
          </div>
        </div>
      </section>

      {/* Company Links */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-20">
        <div className="grid gap-4 md:grid-cols-2">
          {COMPANY_LINKS.map((item) => (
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
