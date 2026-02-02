"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { grantAccess } from "@/actions/admin";
import { Button } from "@repo/ui/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { useState } from "react";

interface GrantAccessFormProps {
  organizationId: string;
  apps: { id: string; name: string }[];
}

export function GrantAccessForm({ organizationId, apps }: GrantAccessFormProps) {
  const [selectedApp, setSelectedApp] = useState<string>("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleGrant = () => {
    if (!selectedApp) return;

    startTransition(async () => {
      const result = await grantAccess(organizationId, selectedApp);
      if (result.success) {
        setSelectedApp("");
        router.refresh();
      }
    });
  };

  return (
    <div className="flex gap-2">
      <Select value={selectedApp} onValueChange={setSelectedApp}>
        <SelectTrigger className="w-[200px]">
          <SelectValue placeholder="Select app" />
        </SelectTrigger>
        <SelectContent>
          {apps.map((app) => (
            <SelectItem key={app.id} value={app.id}>
              {app.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        onClick={handleGrant}
        disabled={!selectedApp || isPending}
      >
        {isPending ? "Granting..." : "Grant Access"}
      </Button>
    </div>
  );
}
