"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";

interface FullScreenOverlayProps {
  children: React.ReactNode;
  title?: string;
  closePath: string;
  className?: string;
  headerActions?: React.ReactNode;
}

export function FullScreenOverlay({
  children,
  title,
  closePath,
  className,
  headerActions,
}: FullScreenOverlayProps) {
  const router = useRouter();

  const handleClose = React.useCallback(() => {
    router.push(closePath);
  }, [router, closePath]);

  // Escape to close
  React.useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [handleClose]);

  // Prevent body scroll
  React.useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        className={cn(
          "fixed inset-4 bg-background border rounded-lg shadow-lg flex flex-col",
          "animate-in fade-in zoom-in-95 duration-200",
          className
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
          {title && <h2 className="font-semibold">{title}</h2>}
          <div className="flex items-center gap-2 ml-auto">
            {headerActions}
            <Button variant="ghost" size="icon" onClick={handleClose}>
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </Button>
          </div>
        </div>
        <div className="flex-1 overflow-auto">{children}</div>
      </div>
    </div>
  );
}
