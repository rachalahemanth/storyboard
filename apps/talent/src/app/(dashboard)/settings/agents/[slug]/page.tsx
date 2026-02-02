"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { use } from "react";
import { DetailPanel } from "@repo/ui/components/layouts/detail-panel";
import { AgentInstructionsForm } from "@repo/ui/components/agents";
import {
  getAgent,
  updateAgentInstructions,
  updateUserAgent,
  resetAgentToDefault,
  deleteUserAgent,
} from "@/actions/agents";
import { Input } from "@repo/ui/components/ui/input";
import { Button } from "@repo/ui/components/ui/button";
import { Badge } from "@repo/ui/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/ui/dialog";
import { Bot, Lock, Settings2, Loader2, RotateCcw, Trash2, X } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import type { ResolvedAgent } from "@repo/core/ai";

interface AgentDetailPageProps {
  params: Promise<{ slug: string }>;
}

function getCategoryIcon(category: ResolvedAgent["category"]) {
  switch (category) {
    case "system_readonly":
      return Lock;
    case "system_tweakable":
      return Settings2;
    case "user":
      return Bot;
  }
}

function getCategoryLabel(category: ResolvedAgent["category"]): string {
  switch (category) {
    case "system_readonly":
      return "System Agent";
    case "system_tweakable":
      return "Customizable Agent";
    case "user":
      return "Custom Assistant";
  }
}

export default function AgentDetailPage({ params }: AgentDetailPageProps) {
  const { slug } = use(params);
  const router = useRouter();
  const [agent, setAgent] = useState<ResolvedAgent | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // User agent edit state
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [isEditingMeta, setIsEditingMeta] = useState(false);

  const loadAgent = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getAgent(slug);
      setAgent(data);
      if (data?.category === "user") {
        setEditName(data.name);
        setEditDescription(data.description || "");
      }
    } finally {
      setIsLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadAgent();
  }, [loadAgent]);

  const handleSaveInstructions = async (instructions: string) => {
    if (!agent) return;

    if (agent.category === "user") {
      await updateUserAgent(slug, { instructions });
    } else {
      await updateAgentInstructions(slug, instructions);
    }
    loadAgent();
  };

  const handleReset = async () => {
    if (!agent || isProcessing) return;
    setIsProcessing(true);
    try {
      await resetAgentToDefault(slug);
      setShowResetDialog(false);
      loadAgent();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDelete = async () => {
    if (!agent || isProcessing) return;
    setIsProcessing(true);
    try {
      await deleteUserAgent(slug);
      router.push("/settings/agents");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveUserMeta = async () => {
    if (!agent || agent.category !== "user" || isEditingMeta) return;
    setIsEditingMeta(true);
    try {
      await updateUserAgent(slug, {
        name: editName,
        description: editDescription || undefined,
      });
      loadAgent();
    } finally {
      setIsEditingMeta(false);
    }
  };

  if (isLoading) {
    return (
      <DetailPanel closePath="/settings/agents" width="xl">
        <div className="p-4 space-y-6">
          <div className="flex items-start gap-4">
            <div className="h-8 w-8 bg-muted animate-pulse rounded" />
            <div className="h-12 w-12 bg-muted animate-pulse rounded-md" />
            <div className="space-y-2 flex-1">
              <div className="h-6 w-48 bg-muted animate-pulse rounded" />
              <div className="h-4 w-32 bg-muted animate-pulse rounded" />
            </div>
          </div>
          <div className="h-64 bg-muted animate-pulse rounded-lg" />
        </div>
      </DetailPanel>
    );
  }

  if (!agent) {
    return (
      <DetailPanel closePath="/settings/agents" width="xl">
        <div className="p-4">
          <div className="flex justify-end mb-4">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => router.push("/settings/agents")}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex-1 flex items-center justify-center text-muted-foreground py-12">
            <div className="text-center">
              <Bot className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-sm">Agent not found</p>
            </div>
          </div>
        </div>
      </DetailPanel>
    );
  }

  const initials = agent.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <DetailPanel
        closePath="/settings/agents"
        width="xl"
      >
        <div className="p-4 space-y-6">
          {/* Header */}
          <div className="flex items-start gap-4">
            <div
              className={cn(
                "h-12 w-12 rounded-md flex items-center justify-center text-white text-sm font-medium shrink-0",
                agent.category === "system_readonly" && "bg-muted text-muted-foreground",
                agent.category === "system_tweakable" && "bg-brand-teal",
                agent.category === "user" && "bg-brand-coral"
              )}
            >
              {agent.category === "system_readonly" ? (
                <Lock className="h-5 w-5" />
              ) : (
                initials
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold">{agent.name}</h2>
                {agent.isCustomized && (
                  <Badge variant="outline" className="text-xs">
                    Customized
                  </Badge>
                )}
                {!agent.isActive && (
                  <Badge variant="secondary" className="text-xs">
                    Inactive
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {getCategoryLabel(agent.category)}
              </p>
              {agent.description && (
                <p className="text-sm text-muted-foreground mt-1">
                  {agent.description}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {agent.category === "system_tweakable" && agent.isCustomized && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setShowResetDialog(true)}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              )}
              {agent.category === "user" && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive"
                  onClick={() => setShowDeleteDialog(true)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => router.push("/settings/agents")}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Readonly notice for system_readonly */}
          {agent.category === "system_readonly" && (
            <div className="rounded-lg border bg-muted/50 p-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Lock className="h-4 w-4" />
                <span>
                  This is a core system agent and cannot be modified. It powers
                  essential platform features.
                </span>
              </div>
            </div>
          )}

          {/* Base instructions comparison for customized agents */}
          {agent.category === "system_tweakable" && agent.isCustomized && agent.baseSystemPrompt && (
            <div className="rounded-lg border p-4 space-y-2">
              <h4 className="text-xs font-medium text-muted-foreground">
                Original Instructions (for reference)
              </h4>
              <details className="group">
                <summary className="text-xs text-brand-teal cursor-pointer hover:underline">
                  Click to view default instructions
                </summary>
                <pre className="mt-2 text-xs text-muted-foreground whitespace-pre-wrap font-mono bg-muted/30 rounded p-3 max-h-40 overflow-auto">
                  {agent.baseSystemPrompt}
                </pre>
              </details>
            </div>
          )}

          {/* User agent: editable name and description */}
          {agent.category === "user" && (
            <div className="space-y-4 border rounded-lg p-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Name</label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Assistant name"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Description
                  <span className="text-muted-foreground font-normal ml-1">
                    (optional)
                  </span>
                </label>
                <Input
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="A brief description"
                />
              </div>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  onClick={handleSaveUserMeta}
                  disabled={
                    isEditingMeta ||
                    (editName === agent.name &&
                      editDescription === (agent.description || ""))
                  }
                >
                  {isEditingMeta && (
                    <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  )}
                  Save Details
                </Button>
              </div>
            </div>
          )}

          {/* Instructions form for tweakable and user agents */}
          {(agent.category === "system_tweakable" ||
            agent.category === "user") && (
            <AgentInstructionsForm
              initialInstructions={agent.systemPrompt || ""}
              onSave={handleSaveInstructions}
            />
          )}
        </div>
      </DetailPanel>

      {/* Reset Confirmation Dialog */}
      <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset to Default</DialogTitle>
            <DialogDescription>
              This will remove your customizations and restore the original
              instructions for this agent. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowResetDialog(false)}
              disabled={isProcessing}
            >
              Cancel
            </Button>
            <Button onClick={handleReset} disabled={isProcessing}>
              {isProcessing ? "Resetting..." : "Reset"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Assistant</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this custom assistant? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteDialog(false)}
              disabled={isProcessing}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isProcessing}
            >
              {isProcessing ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
