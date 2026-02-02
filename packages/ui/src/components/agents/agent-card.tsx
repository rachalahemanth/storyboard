"use client";

import * as React from "react";
import { Bot, Pencil, RotateCcw, Trash2, Lock, Settings2 } from "lucide-react";
import { cn } from "../../lib/utils";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardAction,
} from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";

export interface AgentCardProps {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: "system_readonly" | "system_tweakable" | "user";
  isActive: boolean;
  isCustomized: boolean;
  onCustomize?: (slug: string) => void;
  onReset?: (slug: string) => void;
  onEdit?: (slug: string) => void;
  onDelete?: (slug: string) => void;
  className?: string;
}

function getCategoryLabel(category: AgentCardProps["category"]): string {
  switch (category) {
    case "system_readonly":
      return "System";
    case "system_tweakable":
      return "Customizable";
    case "user":
      return "Custom";
  }
}

function getCategoryIcon(category: AgentCardProps["category"]) {
  switch (category) {
    case "system_readonly":
      return Lock;
    case "system_tweakable":
      return Settings2;
    case "user":
      return Bot;
  }
}

export function AgentCard({
  slug,
  name,
  description,
  category,
  isActive,
  isCustomized,
  onCustomize,
  onReset,
  onEdit,
  onDelete,
  className,
}: AgentCardProps) {
  const CategoryIcon = getCategoryIcon(category);

  return (
    <Card className={cn("py-4", className)}>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              "h-8 w-8 rounded-lg flex items-center justify-center",
              category === "system_readonly" && "bg-muted",
              category === "system_tweakable" && "bg-brand-teal/10",
              category === "user" && "bg-brand-coral/10"
            )}
          >
            <CategoryIcon
              className={cn(
                "h-4 w-4",
                category === "system_readonly" && "text-muted-foreground",
                category === "system_tweakable" && "text-brand-teal",
                category === "user" && "text-brand-coral"
              )}
            />
          </div>
          <div className="flex-1 min-w-0">
            <CardTitle className="text-sm truncate">{name}</CardTitle>
          </div>
        </div>
        <CardAction>
          <div className="flex items-center gap-1">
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
        </CardAction>
      </CardHeader>

      {description && (
        <div className="px-6 pb-3">
          <CardDescription className="line-clamp-2 text-xs">
            {description}
          </CardDescription>
        </div>
      )}

      <div className="px-6 flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {getCategoryLabel(category)}
        </span>

        <div className="flex items-center gap-1">
          {/* System readonly: no actions */}
          {category === "system_readonly" && (
            <span className="text-xs text-muted-foreground">View only</span>
          )}

          {/* System tweakable: customize and reset */}
          {category === "system_tweakable" && (
            <>
              {onCustomize && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => onCustomize(slug)}
                >
                  <Pencil className="h-3 w-3 mr-1" />
                  Customize
                </Button>
              )}
              {isCustomized && onReset && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-muted-foreground"
                  onClick={() => onReset(slug)}
                >
                  <RotateCcw className="h-3 w-3 mr-1" />
                  Reset
                </Button>
              )}
            </>
          )}

          {/* User agents: edit and delete */}
          {category === "user" && (
            <>
              {onEdit && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => onEdit(slug)}
                >
                  <Pencil className="h-3 w-3 mr-1" />
                  Edit
                </Button>
              )}
              {onDelete && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-destructive"
                  onClick={() => onDelete(slug)}
                >
                  <Trash2 className="h-3 w-3 mr-1" />
                  Delete
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
