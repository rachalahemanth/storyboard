"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, Users, Settings } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";

const tabs = [
  { id: "agents", label: "Agents", href: "/settings/agents", icon: Bot },
  { id: "members", label: "Members", href: "/settings/members", icon: Users },
];

export function SettingsHeader() {
  const pathname = usePathname();

  const activeTab = tabs.find((tab) => pathname.startsWith(tab.href))?.id || "agents";

  return (
    <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
      <div className="flex items-center gap-2 h-9">
        <Settings className="h-4 w-4" />
        <h1 className="text-base font-semibold">Settings</h1>
      </div>
      <div className="flex items-center h-9">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              className={cn(
                "relative px-3 h-full flex items-center gap-1.5 text-sm font-medium transition-colors",
                isActive
                  ? "text-brand-teal"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="mr-1.5">{tab.label}</span>
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-teal translate-y-3" />
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
