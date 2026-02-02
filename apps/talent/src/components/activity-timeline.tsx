"use client";

import { useState, useEffect, useTransition } from "react";
import { Loader2, FileEdit, Trash2, FilePlus, MessageSquare, Send } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Textarea } from "@repo/ui/components/ui/textarea";
import { formatFieldName } from "@repo/core/audit";
import type { UnifiedActivityEntry } from "@repo/core/activity";

interface ActivityTimelineProps {
  entityId: number;
  entityType: "job" | "candidate" | "application";
  createdAt?: Date | null;
  fetchActivity: (id: number) => Promise<UnifiedActivityEntry[]>;
  addNote?: (id: number, content: string) => Promise<unknown>;
}

export function ActivityTimeline({
  entityId,
  entityType,
  createdAt,
  fetchActivity,
  addNote,
}: ActivityTimelineProps) {
  const [entries, setEntries] = useState<UnifiedActivityEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newNote, setNewNote] = useState("");
  const [isAddingNote, startAddNote] = useTransition();

  const loadActivity = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchActivity(entityId);
      setEntries(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load activity");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadActivity();
  }, [entityId]);

  const handleAddNote = () => {
    if (!addNote || !newNote.trim()) return;

    startAddNote(async () => {
      try {
        await addNote(entityId, newNote.trim());
        setNewNote("");
        await loadActivity(); // Refresh the timeline
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to add note");
      }
    });
  };

  const entityLabel = entityType === "job" ? "Requisition" : entityType === "candidate" ? "Profile" : "Application";

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading activity...
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-sm text-muted-foreground py-4">
        <p className="text-destructive">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Add note input */}
      {addNote && (
        <div className="space-y-2">
          <Textarea
            placeholder="Add a note..."
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            className="min-h-[60px] text-sm resize-none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                handleAddNote();
              }
            }}
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={handleAddNote}
              disabled={!newNote.trim() || isAddingNote}
              className="h-7 text-xs"
            >
              {isAddingNote ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : (
                <Send className="h-3 w-3 mr-1" />
              )}
              Add Note
            </Button>
          </div>
        </div>
      )}

      {/* Timeline header */}
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Timeline</p>
      </div>

      {/* Timeline entries */}
      <div className="space-y-3">
        {entries.length === 0 ? (
          <div className="flex items-start gap-3">
            <span className="text-xs text-muted-foreground w-16">
              {createdAt ? new Date(createdAt).toLocaleDateString() : "—"}
            </span>
            <div className="h-2 w-2 rounded-full bg-brand-teal mt-1.5" />
            <span className="text-sm">{entityLabel} created</span>
          </div>
        ) : (
          entries.map((entry) => (
            <ActivityEntry key={entry.id} entry={entry} entityLabel={entityLabel} />
          ))
        )}
      </div>
    </div>
  );
}

function ActivityEntry({ entry, entityLabel }: { entry: UnifiedActivityEntry; entityLabel: string }) {
  if (entry.type === "note") {
    return <NoteEntry entry={entry} />;
  }
  return <AuditEntry entry={entry} entityLabel={entityLabel} />;
}

function NoteEntry({ entry }: { entry: UnifiedActivityEntry }) {
  return (
    <div className="flex items-start gap-3">
      <span className="text-xs text-muted-foreground w-16 shrink-0">
        {new Date(entry.ts).toLocaleDateString()}
      </span>
      <div className="h-2 w-2 rounded-full bg-brand-amber mt-1.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-2">
          <MessageSquare className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm whitespace-pre-wrap">{entry.content}</p>
            {entry.userName && (
              <p className="text-xs text-muted-foreground mt-1">— {entry.userName}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function AuditEntry({ entry, entityLabel }: { entry: UnifiedActivityEntry; entityLabel: string }) {
  const Icon = entry.op === "INSERT" ? FilePlus : entry.op === "DELETE" ? Trash2 : FileEdit;
  const color = entry.op === "INSERT" ? "bg-brand-teal" : entry.op === "DELETE" ? "bg-brand-coral" : "bg-brand-blue";

  const description = getAuditDescription(entry, entityLabel);

  return (
    <div className="flex items-start gap-3">
      <span className="text-xs text-muted-foreground w-16 shrink-0">
        {new Date(entry.ts).toLocaleDateString()}
      </span>
      <div className={`h-2 w-2 rounded-full ${color} mt-1.5 shrink-0`} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="text-sm">{description}</span>
        </div>
        {entry.userName && (
          <p className="text-xs text-muted-foreground mt-0.5">by {entry.userName}</p>
        )}
        {entry.changes && Object.keys(entry.changes).length > 0 && (
          <div className="mt-1.5 text-xs text-muted-foreground space-y-0.5">
            {Object.entries(entry.changes).slice(0, 3).map(([field, change]) => (
              <div key={field} className="flex items-center gap-1 flex-wrap">
                <span className="font-medium">{formatFieldName(field)}:</span>
                <span className="text-brand-coral line-through truncate max-w-[100px]">
                  {formatValue(change.old)}
                </span>
                <span className="text-muted-foreground">→</span>
                <span className="text-brand-teal truncate max-w-[100px]">
                  {formatValue(change.new)}
                </span>
              </div>
            ))}
            {Object.keys(entry.changes).length > 3 && (
              <span className="text-muted-foreground">
                +{Object.keys(entry.changes).length - 3} more changes
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function getAuditDescription(entry: UnifiedActivityEntry, entityLabel: string): string {
  switch (entry.op) {
    case "INSERT":
      return `${entityLabel} created`;
    case "DELETE":
      return `${entityLabel} deleted`;
    case "UPDATE":
      if (entry.changes) {
        const changedFields = Object.keys(entry.changes);
        if (changedFields.length === 1) {
          return `Updated ${formatFieldName(changedFields[0]!).toLowerCase()}`;
        }
        return `Updated ${changedFields.length} fields`;
      }
      return `${entityLabel} updated`;
    default:
      return entry.op || "Unknown action";
  }
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") {
    if (value.length > 30) return value.slice(0, 30) + "...";
    return value;
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}
