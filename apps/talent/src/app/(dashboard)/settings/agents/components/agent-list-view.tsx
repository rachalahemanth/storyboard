"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { AgentList, type GroupedAgents } from "@repo/ui/components/agents";
import { listAgents } from "@/actions/agents";
import { SettingsHeader } from "../../components/settings-header";
import { Bot } from "lucide-react";

export function AgentListView() {
  const router = useRouter();
  const pathname = usePathname();
  const [agents, setAgents] = useState<GroupedAgents | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Extract selected agent slug from pathname
  const selectedSlug = pathname.match(/\/settings\/agents\/([^/]+)/)?.[1];

  const loadAgents = useCallback(async () => {
    try {
      const data = await listAgents();
      setAgents(data);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAgents();
  }, [loadAgents]);

  const handleRowClick = (slug: string) => {
    router.push(`/settings/agents/${slug}`);
  };

  const handleCreateNew = () => {
    router.push("/settings/agents/new");
  };

  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <SettingsHeader />
        {/* Table skeleton */}
        <div className="px-4 py-4 space-y-4">
          <div className="space-y-3">
            <div className="h-4 w-32 bg-muted animate-pulse rounded" />
            <div className="rounded-md border">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 p-4 border-b last:border-b-0">
                  <div className="h-8 w-8 bg-muted animate-pulse rounded-md" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-40 bg-muted animate-pulse rounded" />
                    <div className="h-3 w-24 bg-muted animate-pulse rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!agents) {
    return (
      <div className="flex flex-col h-full">
        <SettingsHeader />
        <div className="flex-1 flex items-center justify-center text-muted-foreground">
          <div className="text-center">
            <Bot className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-sm">Failed to load agents</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-w-0 overflow-hidden">
      <SettingsHeader />

      <AgentList
        agents={agents}
        selectedSlug={selectedSlug}
        onRowClick={handleRowClick}
        onCreateNew={handleCreateNew}
      />
    </div>
  );
}
