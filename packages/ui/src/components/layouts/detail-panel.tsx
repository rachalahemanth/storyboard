"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { ScrollArea } from "../ui/scroll-area";

interface DetailPanelProps {
  children: React.ReactNode;
  title?: string;
  closePath: string;
  width?: "md" | "lg" | "xl";
  className?: string;
  headerActions?: React.ReactNode;
}

export function DetailPanel({
  children,
  title,
  closePath,
  width = "md",
  className,
  headerActions,
}: DetailPanelProps) {
  const router = useRouter();

  // Handle escape key to close
  React.useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        router.push(closePath);
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [router, closePath]);

  const showHeader = title || headerActions;

  return (
    <div
      className={cn(
        "h-full border-l bg-background flex flex-col z-10 shrink-0",
        "animate-in slide-in-from-right-2 duration-200",
        width === "md" && "w-[400px]",
        width === "lg" && "w-[500px]",
        width === "xl" && "w-[650px]",
        className
      )}
    >
      {showHeader && (
        <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {title && (
              <h2 className="font-semibold truncate">{title}</h2>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {headerActions}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push(closePath)}
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </Button>
          </div>
        </div>
      )}
      <ScrollArea className="flex-1 min-h-0">{children}</ScrollArea>
    </div>
  );
}
