"use client";

import * as React from "react";
import { Lock, Plus } from "lucide-react";
import { cn } from "../../lib/utils";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { ScrollArea } from "../ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";

export interface AgentListItem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: "system_readonly" | "system_tweakable" | "user";
  isActive: boolean;
  isCustomized: boolean;
}

export interface GroupedAgents {
  readonly: AgentListItem[];
  tweakable: AgentListItem[];
  user: AgentListItem[];
}

export interface AgentListProps {
  agents: GroupedAgents;
  selectedSlug?: string;
  onRowClick?: (slug: string) => void;
  onCreateNew?: () => void;
  className?: string;
}

function getCategoryLabel(category: AgentListItem["category"]): string {
  switch (category) {
    case "system_readonly":
      return "System";
    case "system_tweakable":
      return "Customizable";
    case "user":
      return "Custom";
  }
}

interface AgentSectionProps {
  title: string;
  description: string;
  agents: AgentListItem[];
  selectedSlug?: string;
  onRowClick?: (slug: string) => void;
  action?: React.ReactNode;
  emptyMessage?: string;
}

function AgentSection({
  title,
  description,
  agents,
  selectedSlug,
  onRowClick,
  action,
  emptyMessage,
}: AgentSectionProps) {
  if (agents.length === 0 && !emptyMessage && !action) {
    return null;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        {action}
      </div>

      {agents.length > 0 ? (
        <div className="rounded-md border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Agent</TableHead>
                <TableHead className="hidden md:table-cell">Description</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {agents.map((agent) => {
                const initials = agent.name
                  .split(" ")
                  .map((w) => w[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase();
                const isSelected = selectedSlug === agent.slug;

                return (
                  <TableRow
                    key={agent.id}
                    onClick={() => onRowClick?.(agent.slug)}
                    className={cn(
                      "transition-colors",
                      isSelected
                        ? "bg-primary/10"
                        : onRowClick && "cursor-pointer hover:bg-muted/30"
                    )}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            "h-8 w-8 rounded-md flex items-center justify-center text-white text-xs font-medium shrink-0",
                            agent.category === "system_readonly" && "bg-muted text-muted-foreground",
                            agent.category === "system_tweakable" && "bg-brand-teal",
                            agent.category === "user" && "bg-brand-coral"
                          )}
                        >
                          {agent.category === "system_readonly" ? (
                            <Lock className="h-3.5 w-3.5" />
                          ) : (
                            initials
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm">
                              {agent.name}
                            </span>
                            {agent.isCustomized && (
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0"
                              >
                                Customized
                              </Badge>
                            )}
                            {!agent.isActive && (
                              <Badge
                                variant="secondary"
                                className="text-[10px] px-1.5 py-0"
                              >
                                Inactive
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {getCategoryLabel(agent.category)}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell whitespace-normal">
                      {agent.description ? (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {agent.description}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground italic">
                          No description
                        </p>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="border rounded-lg p-6 text-center text-muted-foreground text-sm">
          {emptyMessage || "No agents"}
        </div>
      )}
    </div>
  );
}

export function AgentList({
  agents,
  selectedSlug,
  onRowClick,
  onCreateNew,
  className,
}: AgentListProps) {
  return (
    <ScrollArea className="flex-1 min-w-0">
      <div className={cn("px-4 py-4 space-y-8", className)}>
        {/* System Agents (readonly) */}
        {agents.readonly.length > 0 && (
          <AgentSection
            title="Core Agents"
            description="Platform agents that power core features. These cannot be modified."
            agents={agents.readonly}
            selectedSlug={selectedSlug}
            onRowClick={onRowClick}
          />
        )}

        {/* Customizable Agents */}
        {agents.tweakable.length > 0 && (
          <AgentSection
            title="Customizable Agents"
            description="System agents whose instructions can be tailored for your organization."
            agents={agents.tweakable}
            selectedSlug={selectedSlug}
            onRowClick={onRowClick}
          />
        )}

        {/* User Agents */}
        <AgentSection
          title="Custom Assistants"
          description="Create your own AI assistants for Ask AI."
          agents={agents.user}
          selectedSlug={selectedSlug}
          onRowClick={onRowClick}
          action={
            onCreateNew && (
              <Button
                size="sm"
                variant="outline"
                className="h-8"
                onClick={onCreateNew}
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                New Assistant
              </Button>
            )
          }
          emptyMessage="No custom assistants yet"
        />
      </div>
    </ScrollArea>
  );
}
