import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@repo/ui/components/ui/button";
import { WEBSITE_PALETTE } from "@/app/(marketing)/_components/palette";

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: "AzntAI",
  description:
    "AzntAI is a unified execution fabric for enterprise work: integrating systems, coordinating agents, and governing outcomes.",
};

const NAV_LINKS = [
  { href: "/platform", label: "Platform" },
  { href: "/execution", label: "Execution" },
  { href: "/agents", label: "Agents" },
  { href: "/experience", label: "Experience" },
  { href: "/governance", label: "Governance" },
  { href: "/resources", label: "Resources" },
  { href: "/company", label: "Company" },
];

export default function WebsiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen bg-[#070A0F] text-white">
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-3">
          <img src="/logo.svg" alt="AzntAI" className="h-10 w-10" />
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-wide">AzntAI</div>
            <div className="text-xs text-white/60">Unified Execution Fabric</div>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-white/70 transition hover:text-white"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Button
            className="rounded-2xl"
            style={{
              background: `linear-gradient(135deg, ${WEBSITE_PALETTE.teal}, ${WEBSITE_PALETTE.blue})`,
            }}
          >
            Request a demo <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </header>

      <main className="relative z-10 spacious">{children}</main>

      <footer className="relative z-10 mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 px-6 pb-10 text-xs text-white/45 md:flex-row">
        <div>© {new Date().getFullYear()} AzntAI</div>
        <div className="flex items-center gap-4">
          <Link className="hover:text-white/70" href="/security">
            Security
          </Link>
          <Link className="hover:text-white/70" href="/privacy">
            Privacy
          </Link>
          <Link className="hover:text-white/70" href="/terms">
            Terms
          </Link>
          <Link className="hover:text-white/70" href="/status">
            Status
          </Link>
        </div>
      </footer>
    </div>
  );
}
