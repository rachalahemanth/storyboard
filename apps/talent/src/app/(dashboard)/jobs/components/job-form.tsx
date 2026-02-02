"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DetailPanel } from "@repo/ui/components/layouts/detail-panel";
import {
  createJob,
  updateJob,
  generateJobDescription,
} from "@/actions/entities";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import { Textarea } from "@repo/ui/components/ui/textarea";
import { Badge } from "@repo/ui/components/ui/badge";
import {
  Briefcase,
  Pencil,
  Plus,
  Loader2,
  CheckCircle,
  Sparkles,
} from "lucide-react";
import type { Job } from "../types";

interface Props {
  job?: Job;
}

export function JobForm({ job }: Props) {
  const router = useRouter();
  const isEditing = !!job;
  const [isPending, startTransition] = useTransition();
  const [isGenerating, setIsGenerating] = useState(false);

  const [form, setForm] = useState({
    title: job?.title || "",
    department: job?.department || "",
    status: job?.status || "draft",
    jobText: job?.jobText || "",
  });

  useEffect(() => {
    setForm({
      title: job?.title || "",
      department: job?.department || "",
      status: job?.status || "draft",
      jobText: job?.jobText || "",
    });
  }, [job?.jobReqId]);

  const [saveError, setSaveError] = useState<string | null>(null);

  const handleGenerateDescription = async () => {
    if (!form.title.trim()) return;

    setIsGenerating(true);
    try {
      const description = await generateJobDescription({
        title: form.title,
        department: form.department || undefined,
        existingDescription: form.jobText || undefined,
      });
      setForm((prev) => ({ ...prev, jobText: description }));
    } catch (err) {
      console.error("Failed to generate description:", err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = () => {
    if (!form.title.trim()) return;

    setSaveError(null);

    startTransition(async () => {
      try {
        if (isEditing && job) {
          await updateJob(job.jobReqId, {
            title: form.title.trim(),
            department: form.department.trim() || undefined,
            status: form.status,
            jobText: form.jobText.trim() || undefined,
          });
          router.push(`/jobs/${job.jobReqId}`);
        } else {
          const created = await createJob({
            title: form.title.trim(),
            department: form.department.trim() || undefined,
            status: form.status,
            jobText: form.jobText.trim() || undefined,
          });
          if (created) {
            router.push(`/jobs/${created.jobReqId}`);
          }
        }
        router.refresh();
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : "Save failed");
      }
    });
  };

  const isValid = form.title.trim();

  return (
    <DetailPanel
      title={isEditing ? "Edit Job" : "Add Job"}
      closePath={isEditing ? `/jobs/${job?.jobReqId}` : "/jobs"}
      width="xl"
      headerActions={
        isEditing ? (
          <Pencil className="h-4 w-4 text-brand-teal" />
        ) : (
          <Briefcase className="h-4 w-4 text-brand-teal" />
        )
      }
    >
      <div className="p-4 space-y-4">
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="title" className="text-xs">
              Job Title <span className="text-brand-coral">*</span>
            </Label>
            <Input
              id="title"
              placeholder="Senior Software Engineer"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="department" className="text-xs">
              Department
            </Label>
            <Input
              id="department"
              placeholder="Engineering"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="status" className="text-xs">
              Status
            </Label>
            <select
              id="status"
              className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="draft">Draft</option>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="jobText" className="text-xs">
                Job Description
              </Label>
              <Badge
                variant="outline"
                className={`flex items-center gap-1 px-2 py-0.5 bg-brand-teal/10 border-brand-teal/30 text-brand-teal cursor-pointer hover:bg-brand-teal/20 transition-colors ${
                  !form.title.trim() || isGenerating
                    ? "opacity-50 cursor-not-allowed"
                    : ""
                }`}
                onClick={() => {
                  if (form.title.trim() && !isGenerating) {
                    handleGenerateDescription();
                  }
                }}
              >
                {isGenerating ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                <span className="text-xs">
                  {isGenerating
                    ? form.jobText
                      ? "Enriching..."
                      : "Generating..."
                    : form.jobText
                      ? "Enrich with AI"
                      : "Generate with AI"}
                </span>
              </Badge>
            </div>
            <Textarea
              id="jobText"
              placeholder="Enter job description, requirements, and responsibilities..."
              className="min-h-[200px] text-sm"
              value={form.jobText}
              onChange={(e) => setForm({ ...form, jobText: e.target.value })}
            />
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
                Saving...
              </>
            ) : isEditing ? (
              <>
                <CheckCircle className="h-3.5 w-3.5 mr-1.5" />
                Update Job
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Save Job
              </>
            )}
          </Button>
        </div>
      </div>
    </DetailPanel>
  );
}
