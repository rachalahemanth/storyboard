"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { createApp } from "@/actions/admin";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import { Textarea } from "@repo/ui/components/ui/textarea";

export function CreateAppForm() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleSubmit = (formData: FormData) => {
    const id = formData.get("id") as string;  // id IS the slug
    const name = formData.get("name") as string;
    const description = formData.get("description") as string;

    if (!id || !name) {
      setError("ID and name are required");
      return;
    }

    startTransition(async () => {
      const result = await createApp({ id, name, description });
      if (result.success) {
        setError(null);
        router.refresh();
        // Reset form
        const form = document.getElementById("create-app-form") as HTMLFormElement;
        form?.reset();
      } else {
        setError(result.message || "Failed to create app");
      }
    });
  };

  return (
    <form id="create-app-form" action={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="id">ID (Slug)</Label>
        <Input
          id="id"
          name="id"
          placeholder="e.g., wellness, talent, crm"
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          name="name"
          placeholder="App name"
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          name="description"
          placeholder="Brief description"
          rows={2}
        />
      </div>
      {error && (
        <p className="text-sm text-destructive">{error}</p>
      )}
      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? "Creating..." : "Create App"}
      </Button>
    </form>
  );
}
