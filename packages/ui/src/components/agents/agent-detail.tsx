"use client";

import * as React from "react";
import { Bot, Lock, Settings2, ArrowLeft, RotateCcw, Trash2 } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";

export interface AgentDetailProps {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: "system_readonly" | "system_tweakable" | "user";
  isActive: boolean;
  isCustomized: boolean;
  instructions: string | null;
  baseInstructions?: string | null;
  onBack?: () => void;
  onReset?: () => void;
  onDelete?: () => void;
  children?: React.ReactNode;
  className?: string;
}

function getCategoryLabel(category: AgentDetailProps["category"]): string {
  switch (category) {
    case "system_readonly":
      return "System Agent";
    case "system_tweakable":
      return "Customizable Agent";
    case "user":
      return "Custom Assistant";
  }
}

function getCategoryIcon(category: AgentDetailProps["category"]) {
  switch (category) {
    case "system_readonly":
      return Lock;
    case "system_tweakable":
      return Settings2;
    case "user":
      return Bot;
  }
}

export function AgentDetail({
  name,
  description,
  category,
  isActive,
  isCustomized,
  instructions,
  baseInstructions,
  onBack,
  onReset,
  onDelete,
  children,
  className,
}: AgentDetailProps) {
  const CategoryIcon = getCategoryIcon(category);

  return (
    <div className={cn("space-y-6", className)}>
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-4">
          {onBack && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={onBack}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}

          <div
            className={cn(
              "h-12 w-12 rounded-xl flex items-center justify-center shrink-0",
              category === "system_readonly" && "bg-muted",
              category === "system_tweakable" && "bg-brand-teal/10",
              category === "user" && "bg-brand-coral/10"
            )}
          >
            <CategoryIcon
              className={cn(
                "h-6 w-6",
                category === "system_readonly" && "text-muted-foreground",
                category === "system_tweakable" && "text-brand-teal",
                category === "user" && "text-brand-coral"
              )}
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold">{name}</h1>
              {isCustomized && (
                <Badge variant="outline" className="text-xs">
                  Customized
                </Badge>
              )}
              {!isActive && (
                <Badge variant="secondary" className="text-xs">
                  Inactive
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {getCategoryLabel(category)}
            </p>
            {description && (
              <p className="text-sm text-muted-foreground max-w-2xl">
                {description}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {category === "system_tweakable" && isCustomized && onReset && (
            <Button
              variant="outline"
              size="sm"
              onClick={onReset}
            >
              <RotateCcw className="h-3.5 w-3.5 mr-1" />
              Reset to Default
            </Button>
          )}
          {category === "user" && onDelete && (
            <Button
              variant="outline"
              size="sm"
              className="text-destructive border-destructive/30 hover:bg-destructive/10"
              onClick={onDelete}
            >
              <Trash2 className="h-3.5 w-3.5 mr-1" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* Readonly notice for system_readonly */}
      {category === "system_readonly" && (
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

      {/* Instructions display for readonly */}
      {category === "system_readonly" && instructions && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Instructions</h3>
          <div className="rounded-lg border bg-muted/30 p-4">
            <pre className="text-sm text-muted-foreground whitespace-pre-wrap font-mono">
              {instructions}
            </pre>
          </div>
        </div>
      )}

      {/* Base instructions comparison for customized agents */}
      {category === "system_tweakable" && isCustomized && baseInstructions && (
        <div className="rounded-lg border p-4 space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground">
            Original Instructions (for reference)
          </h4>
          <details className="group">
            <summary className="text-xs text-brand-teal cursor-pointer hover:underline">
              Click to view default instructions
            </summary>
            <pre className="mt-2 text-xs text-muted-foreground whitespace-pre-wrap font-mono bg-muted/30 rounded p-3 max-h-40 overflow-auto">
              {baseInstructions}
            </pre>
          </details>
        </div>
      )}

      {/* Slot for form or other content */}
      {children}
    </div>
  );
}
