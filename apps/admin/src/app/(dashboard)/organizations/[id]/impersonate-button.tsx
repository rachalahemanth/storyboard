"use client";

import { useState } from "react";
import { Button } from "@repo/ui/components/ui/button";
import { UserCheck, Loader2 } from "lucide-react";
import { admin } from "@/lib/auth-client";

interface ImpersonateButtonProps {
  userId: string;
  userName: string;
}

const TA_APP_URL = process.env.NEXT_PUBLIC_TA_APP_URL || "http://localhost:3001";

export function ImpersonateButton({ userId, userName }: ImpersonateButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleImpersonate = async () => {
    setIsLoading(true);
    try {
      const result = await admin.impersonateUser({ userId });
      if (result.error) {
        console.error("Failed to impersonate:", result.error);
        setIsLoading(false);
        return;
      }
      // Redirect to TA app
      window.location.href = TA_APP_URL;
    } catch (error) {
      console.error("Failed to impersonate:", error);
      setIsLoading(false);
    }
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleImpersonate}
      disabled={isLoading}
      title={`Impersonate ${userName}`}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <UserCheck className="h-4 w-4" />
      )}
    </Button>
  );
}
