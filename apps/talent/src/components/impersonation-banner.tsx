"use client";

import { useState } from "react";
import { Button } from "@repo/ui/components/ui/button";
import { X, ShieldAlert } from "lucide-react";
import { admin } from "@/lib/auth-client";

interface ImpersonationBannerProps {
  impersonatedBy: string;
  userName: string;
}

const ADMIN_APP_URL = process.env.NEXT_PUBLIC_ADMIN_APP_URL || "http://localhost:3002";

export function ImpersonationBanner({ impersonatedBy, userName }: ImpersonationBannerProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleStopImpersonating = async () => {
    setIsLoading(true);
    try {
      await admin.stopImpersonating();
      // Redirect back to admin app
      window.location.href = ADMIN_APP_URL;
    } catch (error) {
      console.error("Failed to stop impersonating:", error);
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-amber-500 text-amber-950 px-4 py-2 flex items-center justify-center gap-3 text-sm font-medium">
      <ShieldAlert className="h-4 w-4" />
      <span>
        You are viewing as <strong>{userName}</strong>
      </span>
      <Button
        variant="secondary"
        size="sm"
        onClick={handleStopImpersonating}
        disabled={isLoading}
        className="h-6 px-2 text-xs bg-amber-100 hover:bg-amber-200 text-amber-950"
      >
        <X className="h-3 w-3 mr-1" />
        {isLoading ? "Stopping..." : "Stop Impersonating"}
      </Button>
    </div>
  );
}
