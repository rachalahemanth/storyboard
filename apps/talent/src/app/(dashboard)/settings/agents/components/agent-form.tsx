"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DetailPanel } from "@repo/ui/components/layouts/detail-panel";
import { createUserAgent } from "@/actions/agents";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import { Textarea } from "@repo/ui/components/ui/textarea";
import { Bot, Plus, Loader2 } from "lucide-react";

export function AgentForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState({
    name: "",
    description: "",
    instructions: "",
  });

  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSubmit = () => {
    if (!form.name.trim()) return;

    setSaveError(null);

    startTransition(async () => {
      try {
        const created = await createUserAgent({
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          instructions: form.instructions.trim() || undefined,
        });
        if (created) {
          router.push(`/settings/agents/${created.slug}`);
        }
        router.refresh();
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : "Save failed");
      }
    });
  };

  const isValid = form.name.trim();

  return (
    <DetailPanel
      title="New Assistant"
      closePath="/settings/agents"
      width="xl"
      headerActions={<Bot className="h-4 w-4 text-brand-coral" />}
    >
      <div className="p-4 space-y-4">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="name" className="text-xs">
              Name <span className="text-brand-coral">*</span>
            </Label>
            <Input
              id="name"
              placeholder="e.g., Recruiter Coach"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description" className="text-xs">
              Description
              <span className="text-muted-foreground font-normal ml-1">
                (optional)
              </span>
            </Label>
            <Input
              id="description"
              placeholder="A brief description of what this assistant does"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="instructions" className="text-xs">
              Instructions
              <span className="text-muted-foreground font-normal ml-1">
                (optional)
              </span>
            </Label>
            <Textarea
              id="instructions"
              placeholder="Enter instructions for this assistant..."
              className="min-h-[200px] font-mono text-sm"
              value={form.instructions}
              onChange={(e) => setForm({ ...form, instructions: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              Instructions define how the assistant behaves and responds.
            </p>
          </div>

          {saveError && <p className="text-xs text-brand-coral">{saveError}</p>}

          <Button
            className="w-full"
            disabled={!isValid || isPending}
            onClick={handleSubmit}
          >
            {isPending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Create Assistant
              </>
            )}
          </Button>
        </div>
      </div>
    </DetailPanel>
  );
}
