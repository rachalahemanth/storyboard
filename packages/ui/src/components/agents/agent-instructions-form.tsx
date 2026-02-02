"use client";

import * as React from "react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { Loader2 } from "lucide-react";

export interface AgentInstructionsFormProps {
  initialInstructions: string;
  onSave: (instructions: string) => Promise<void>;
  disabled?: boolean;
  className?: string;
}

export function AgentInstructionsForm({
  initialInstructions,
  onSave,
  disabled = false,
  className,
}: AgentInstructionsFormProps) {
  const [instructions, setInstructions] = React.useState(initialInstructions);
  const [isSaving, setIsSaving] = React.useState(false);
  const [hasChanges, setHasChanges] = React.useState(false);

  // Track changes
  React.useEffect(() => {
    setHasChanges(instructions !== initialInstructions);
  }, [instructions, initialInstructions]);

  // Reset when initial changes
  React.useEffect(() => {
    setInstructions(initialInstructions);
  }, [initialInstructions]);

  const handleSave = async () => {
    if (!hasChanges || disabled) return;

    setIsSaving(true);
    try {
      await onSave(instructions);
      setHasChanges(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={cn("space-y-4", className)}>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium">Instructions</label>
          <span className="text-xs text-muted-foreground">
            Customize how this agent responds and behaves
          </span>
        </div>
        <Textarea
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="Enter instructions for this agent..."
          className="min-h-[300px] font-mono text-sm"
          disabled={disabled || isSaving}
        />
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {hasChanges
            ? "You have unsaved changes"
            : "No changes"}
        </p>
        <Button
          onClick={handleSave}
          disabled={!hasChanges || disabled || isSaving}
          size="sm"
        >
          {isSaving && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
          Save Changes
        </Button>
      </div>
    </div>
  );
}
