"use client";

import { useCallback } from "react";
import {
  CommandPalette as BaseCommandPalette,
  type QuickAction,
  type AskAISuggestion,
} from "@repo/ui/components/command-palette";
import type { RoutePattern } from "@repo/ui/hooks/use-recents";
import {
  UserPlus,
  Briefcase,
  Sparkles,
  Users,
  GitCompare,
  TrendingUp,
} from "lucide-react";
import { searchAll } from "@/actions/command";
import { getCandidate, getJob } from "@/actions/entities";

// TA-specific entity types
type TAEntityType = "candidate" | "job";

// Route patterns for automatic tracking
const routePatterns: RoutePattern<TAEntityType>[] = [
  { type: "candidate", pattern: /^\/candidates\/(\d+)$/ },
  { type: "job", pattern: /^\/jobs\/(\d+)$/ },
];

// Ask AI suggestions for TA
const askAISuggestions: AskAISuggestion[] = [
  {
    text: "Which candidates are best suited for the Platform Engineer role?",
    description: "AI-powered candidate matching",
    icon: Users,
  },
  {
    text: "Compare the top 3 candidates for the DevOps position",
    description: "Side-by-side candidate analysis",
    icon: GitCompare,
  },
  {
    text: "What's the current state of our hiring pipeline?",
    description: "Pipeline overview and insights",
    icon: TrendingUp,
  },
  {
    text: "Summarize Sarah Chen's qualifications and experience",
    description: "Candidate profile analysis",
    icon: Sparkles,
  },
];

// Quick actions for TA
const quickActions: QuickAction[] = [
  {
    id: "add-candidate",
    label: "Add new candidate",
    description: "Create a candidate profile",
    path: "/candidates/new",
    icon: UserPlus,
    shortcut: "C",
  },
  {
    id: "create-job",
    label: "Create job requisition",
    description: "Post a new job opening",
    path: "/jobs/new",
    icon: Briefcase,
    shortcut: "J",
  },
  {
    id: "view-pipeline",
    label: "View pipeline",
    description: "See all applications",
    path: "/pipeline",
    icon: Briefcase,
    shortcut: "P",
  },
  {
    id: "ask-ai",
    label: "Ask AI",
    description: "Get AI-powered insights",
    path: "/ask",
    icon: Sparkles,
    shortcut: "A",
  },
];

// Route mapping for TA entities
function getResultRoute(result: { type: TAEntityType; id: number | string }) {
  return result.type === "candidate"
    ? `/candidates/${result.id}`
    : `/jobs/${result.id}`;
}

// Type badge renderer
function renderTypeBadge(type: TAEntityType) {
  return (
    <span
      className={`text-xs px-1.5 py-0.5 rounded-full ${
        type === "candidate"
          ? "bg-brand-teal/10 text-brand-teal"
          : "bg-brand-coral/10 text-brand-coral"
      }`}
    >
      {type === "candidate" ? "Candidate" : "Job"}
    </span>
  );
}

// Color mapping for entity types
function getTypeColor(type: TAEntityType) {
  return type === "candidate"
    ? "gradient-teal-blue text-white"
    : "bg-brand-coral text-white";
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  // Fetch entity details for route tracking
  const fetchEntity = useCallback(async (type: TAEntityType, id: string) => {
    try {
      if (type === "candidate") {
        const candidate = await getCandidate(parseInt(id, 10));
        if (candidate) {
          return {
            title: candidate.name || "Unknown",
            subtitle: candidate.email || "",
          };
        }
      } else {
        const job = await getJob(parseInt(id, 10));
        if (job) {
          return {
            title: job.title || "Untitled",
            subtitle: job.department || "",
          };
        }
      }
    } catch {
      // Ignore errors
    }
    return null;
  }, []);

  return (
    <BaseCommandPalette<TAEntityType>
      open={open}
      onClose={onClose}
      searchFn={searchAll}
      quickActions={quickActions}
      askAISuggestions={askAISuggestions}
      getResultRoute={getResultRoute}
      renderTypeBadge={renderTypeBadge}
      getTypeColor={getTypeColor}
      recentsStorageKey="ta-command-palette-recents"
      routePatterns={routePatterns}
      fetchEntity={fetchEntity}
    />
  );
}
