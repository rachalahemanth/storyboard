import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Mail,
  MapPin,
  MessageSquare,
  Briefcase,
  Handshake,
} from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/ui/card";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const metadata: Metadata = {
  title: "AzntAI Contact | Demos, Partnerships, and Inquiries",
  description:
    "Connect with the AzntAI team to discuss demos, partnerships, or strategic collaboration.",
};

export default function ContactPage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-12 pt-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Contact</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">
              Let's talk outcomes.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/70">
              Connect with our team to discuss how AzntAI can help your organization move from AI experiments to AI operations.
            </p>
          </div>
          <Button
            asChild
            className="shrink-0 rounded-2xl"
            style={{
              background: `linear-gradient(135deg, ${WEBSITE_PALETTE.teal}, ${WEBSITE_PALETTE.blue})`,
            }}
          >
            <Link href="mailto:hello@azntai.com">
              Email us <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Contact Options */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">How can we help?</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Demo request",
              icon: <MessageSquare className="h-4 w-4" />,
              color: WEBSITE_PALETTE.teal,
              body: "See how AzntAI solutions work in production. We'll walk through your use case and show how outcomes are delivered.",
            },
            {
              title: "Partnership inquiry",
              icon: <Handshake className="h-4 w-4" />,
              color: WEBSITE_PALETTE.blue,
              body: "Technology alliances, system integrators, and joint solutions. Let's explore how we can work together.",
            },
            {
              title: "Careers",
              icon: <Briefcase className="h-4 w-4" />,
              color: WEBSITE_PALETTE.pink,
              body: "Interested in joining the team? Send your profile and tell us what excites you about operational AI.",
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

      {/* Contact Info */}
      <section className="mx-auto w-full max-w-7xl px-6 py-14">
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="rounded-3xl border-white/10 bg-white/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-white">
                <Mail className="h-4 w-4" style={{ color: WEBSITE_PALETTE.teal }} />
                Email
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-white/70">
              <a href="mailto:hello@azntai.com" className="hover:text-white">
                hello@azntai.com
              </a>
              <p className="mt-2 text-xs text-white/50">
                For demos, partnerships, or general inquiries
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-white/10 bg-white/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-white">
                <MapPin className="h-4 w-4" style={{ color: WEBSITE_PALETTE.blue }} />
                Headquarters
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-white/70">
              San Francisco, CA
              <p className="mt-2 text-xs text-white/50">
                With team members distributed globally
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto w-full max-w-7xl px-6 pb-20 pt-10">
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 md:p-10">
          <div className="grid gap-6 md:grid-cols-2 md:items-center">
            <div>
              <h3 className="text-2xl font-semibold tracking-tight">Request a conversation</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                Tell us what operational challenge you're solving and we'll respond quickly.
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
                <Link href="mailto:hello@azntai.com">
                  Request a demo <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-2xl border-white/15 bg-white/5">
                <Link href="mailto:hello@azntai.com">Email us</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
