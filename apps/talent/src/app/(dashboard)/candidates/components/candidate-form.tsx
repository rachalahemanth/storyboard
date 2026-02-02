"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DetailPanel } from "@repo/ui/components/layouts/detail-panel";
import {
  createCandidate,
  updateCandidate,
  uploadAndQueueExtraction,
  getExtractionJobStatus,
  extractCandidateFromResume,
  type ExtractedCandidate,
} from "@/actions/entities";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import { Textarea } from "@repo/ui/components/ui/textarea";
import {
  UserPlus,
  Pencil,
  Plus,
  Loader2,
  CheckCircle,
  FileText,
  Upload,
  X,
} from "lucide-react";
import type { Candidate } from "../types";

type UploadedFileStatus =
  | "uploading"
  | "extracting"
  | "done"
  | "creating"
  | "created"
  | "error";

interface UploadedFile {
  id: string;
  name: string;
  status: UploadedFileStatus;
  content?: string;
  extracted?: ExtractedCandidate;
  error?: string;
}

const MAX_FILES = 5;

interface Props {
  candidate?: Candidate;
}

export function CandidateForm({ candidate }: Props) {
  const router = useRouter();
  const isEditing = !!candidate;
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState({
    name: candidate?.name || "",
    email: candidate?.email || "",
    phone: candidate?.phone || "",
    resumeText: candidate?.resumeText || "",
  });

  useEffect(() => {
    setForm({
      name: candidate?.name || "",
      email: candidate?.email || "",
      phone: candidate?.phone || "",
      resumeText: candidate?.resumeText || "",
    });
  }, [candidate?.candidateId]);

  const [saveError, setSaveError] = useState<string | null>(null);

  // File upload state (only used in add mode)
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const canAddFiles = files.length < MAX_FILES;

  // Process uploaded files
  const processFiles = (fileList: File[]) => {
    const remainingSlots = MAX_FILES - files.length;
    const filesToAdd = fileList.slice(0, remainingSlots);

    const newFiles = filesToAdd.map((file) => ({
      id: crypto.randomUUID(),
      name: file.name,
      status: "uploading" as const,
    }));
    setFiles((prev) => [...prev, ...newFiles]);

    filesToAdd.forEach((file, index) => {
      const newFile = newFiles[index];
      if (!newFile) return;
      const fileId = newFile.id;

      (async () => {
        try {
          const formData = new FormData();
          formData.append("file", file);

          setFiles((prev) =>
            prev.map((f) =>
              f.id === fileId ? { ...f, status: "extracting" } : f
            )
          );

          const { jobId } = await uploadAndQueueExtraction(formData);

          const pollForCompletion = async (): Promise<string> => {
            const job = await getExtractionJobStatus(jobId);
            if (!job) throw new Error("Job not found");

            if (job.status === "completed") {
              const result = job.result as { text: string } | null;
              return result?.text || "";
            } else if (job.status === "failed") {
              throw new Error(job.error || "Extraction failed");
            }

            await new Promise((r) => setTimeout(r, 1000));
            return pollForCompletion();
          };

          const content = await pollForCompletion();

          setFiles((prev) =>
            prev.map((f) =>
              f.id === fileId ? { ...f, status: "done", content } : f
            )
          );
        } catch (err) {
          setFiles((prev) =>
            prev.map((f) =>
              f.id === fileId
                ? {
                  ...f,
                  status: "error",
                  error: err instanceof Error ? err.message : "Upload failed",
                }
                : f
            )
          );
        }
      })();
    });
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    processFiles(selectedFiles);
    e.target.value = "";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (canAddFiles) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (!canAddFiles) return;

    const droppedFiles = Array.from(e.dataTransfer.files).filter((file) => {
      const ext = file.name.split(".").pop()?.toLowerCase();
      return ["pdf", "doc", "docx", "txt", "rtf", "md", "html"].includes(
        ext || ""
      );
    });

    if (droppedFiles.length > 0) {
      processFiles(droppedFiles);
    }
  };

  const removeFile = (fileId: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
  };

  const handleCreateFromResumes = async () => {
    const doneFiles = files.filter((f) => f.status === "done" && f.content);
    if (doneFiles.length === 0) return;

    setIsCreating(true);
    setCreateError(null);

    setFiles((prev) =>
      prev.map((f) => (f.status === "done" ? { ...f, status: "creating" } : f))
    );

    await Promise.all(
      doneFiles.map(async (file) => {
        try {
          const extracted = await extractCandidateFromResume(file.content!);
          const result = await createCandidate({
            name: extracted.name,
            email: extracted.email || `${Date.now()}@placeholder.com`,
            phone: extracted.phone || undefined,
            resumeText: extracted.resumeMarkdown,
          });

          if (result.error) {
            setFiles((prev) =>
              prev.map((f) =>
                f.id === file.id ? { ...f, status: "error", error: result.error } : f
              )
            );
            return;
          }

          setFiles((prev) =>
            prev.map((f) =>
              f.id === file.id ? { ...f, status: "created", extracted } : f
            )
          );
        } catch (err) {
          setFiles((prev) =>
            prev.map((f) =>
              f.id === file.id
                ? {
                    ...f,
                    status: "error",
                    error: err instanceof Error ? err.message : "Failed",
                  }
                : f
            )
          );
        }
      })
    );

    // Refresh the list and clear created files so user can add more
    router.refresh();
    setFiles((prev) => prev.filter((f) => f.status !== "created"));
    setIsCreating(false);
  };

  const handleSubmit = () => {
    if (!form.name.trim() || !form.email.trim()) return;

    setSaveError(null);

    startTransition(async () => {
      try {
        if (isEditing && candidate) {
          await updateCandidate(candidate.candidateId, {
            name: form.name.trim(),
            email: form.email.trim(),
            phone: form.phone.trim() || undefined,
            resumeText: form.resumeText.trim() || undefined,
          });
          router.push(`/candidates/${candidate.candidateId}`);
        } else {
          const result = await createCandidate({
            name: form.name.trim(),
            email: form.email.trim(),
            phone: form.phone.trim() || undefined,
            resumeText: form.resumeText.trim() || undefined,
          });
          if (result.error) {
            setSaveError(result.error);
            return;
          }

          if (result.candidate) {
            router.push(`/candidates/${result.candidate.candidateId}`);
          }
        }
        router.refresh();
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : "Save failed");
      }
    });
  };

  const isValid = form.name.trim() && form.email.trim();
  const hasDoneFiles = files.some((f) => f.status === "done");

  return (
    <DetailPanel
      title={isEditing ? "Edit Candidate" : "Add Candidate"}
      closePath={
        isEditing ? `/candidates/${candidate?.candidateId}` : "/candidates"
      }
      width="xl"
      headerActions={
        isEditing ? (
          <Pencil className="h-4 w-4 text-brand-teal" />
        ) : (
          <UserPlus className="h-4 w-4 text-brand-teal" />
        )
      }
    >
      <div className="p-4 space-y-4">
        {/* Manual Form Entry Section */}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="name" className="text-xs">
              Full Name <span className="text-brand-coral">*</span>
            </Label>
            <Input
              id="name"
              placeholder="John Smith"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs">
              Email <span className="text-brand-coral">*</span>
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="john@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone" className="text-xs">
              Phone
            </Label>
            <Input
              id="phone"
              placeholder="+1 (555) 123-4567"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="resumeText" className="text-xs">
              Resume / Notes
            </Label>
            <Textarea
              id="resumeText"
              placeholder="Paste resume content or add notes about the candidate..."
              className="min-h-[120px] text-sm"
              value={form.resumeText}
              onChange={(e) => setForm({ ...form, resumeText: e.target.value })}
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
                Update Candidate
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Save Candidate
              </>
            )}
          </Button>
        </div>

        {/* Resume Upload Section - Only in Add mode */}
        {!isEditing && (
          <div className="border-t pt-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Or Upload Resumes
              </p>
              <span className="text-xs text-muted-foreground">
                {files.length}/{MAX_FILES} files
              </span>
            </div>

            {canAddFiles && (
              <label
                className="block"
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.doc,.docx,.txt,.rtf,.md,.html"
                  multiple
                  onChange={handleFileSelect}
                />
                <div
                  className={`border-2 border-dashed rounded-md p-4 text-center transition-colors cursor-pointer ${isDragOver
                    ? "border-brand-teal bg-brand-teal/5"
                    : "hover:border-brand-teal/50"
                    }`}
                >
                  <Upload className="h-6 w-6 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">
                    Drag & drop or click to upload
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    PDF, DOC, DOCX, TXT up to 10MB
                  </p>
                </div>
              </label>
            )}

            {files.length > 0 && (
              <div className="space-y-2 mt-3">
                {files.map((file) => (
                  <div
                    key={file.id}
                    className={`flex items-center gap-2 p-2 rounded-md ${file.status === "created"
                        ? "bg-brand-teal/10"
                        : file.status === "error"
                          ? "bg-brand-coral/10"
                          : "bg-muted/50"
                      }`}
                  >
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm truncate">{file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {file.status === "uploading" && "Uploading..."}
                        {file.status === "extracting" && "Extracting text..."}
                        {file.status === "done" && "Ready"}
                        {file.status === "creating" && "Creating candidate..."}
                        {file.status === "created" && (
                          <span className="text-brand-teal">
                            Created: {file.extracted?.name}
                          </span>
                        )}
                        {file.status === "error" && (
                          <span className="text-brand-coral">{file.error}</span>
                        )}
                      </p>
                    </div>
                    {(file.status === "uploading" ||
                      file.status === "extracting" ||
                      file.status === "creating") && (
                        <Loader2 className="h-4 w-4 animate-spin text-brand-teal shrink-0" />
                      )}
                    {file.status === "done" && (
                      <div className="h-4 w-4 rounded-full bg-brand-teal/20 flex items-center justify-center shrink-0">
                        <div className="h-2 w-2 rounded-full bg-brand-teal" />
                      </div>
                    )}
                    {file.status === "created" && (
                      <CheckCircle className="h-4 w-4 text-brand-teal shrink-0" />
                    )}
                    {(file.status === "done" || file.status === "error") && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 shrink-0"
                        onClick={() => removeFile(file.id)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {hasDoneFiles && (
              <div className="mt-3 space-y-2">
                {createError && (
                  <p className="text-xs text-brand-coral">{createError}</p>
                )}
                <Button
                  className="w-full"
                  disabled={isCreating}
                  onClick={handleCreateFromResumes}
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                      Creating Candidates...
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-3.5 w-3.5 mr-1.5" />
                      Create from Resumes
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </DetailPanel>
  );
}
