"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { cn } from "../../lib/utils";

interface MasterDetailLayoutProps {
  children: React.ReactNode;
  master: React.ReactNode;
  basePath: string;
  className?: string;
}

export function MasterDetailLayout({
  children,
  master,
  basePath,
  className,
}: MasterDetailLayoutProps) {
  const pathname = usePathname();

  // Check if we're on a detail route (not just the base path)
  const hasDetailOpen = pathname !== basePath && pathname.startsWith(basePath + "/");

  return (
    <div className={cn("flex h-full w-full overflow-hidden", className)}>
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {master}
      </div>
      {hasDetailOpen && children}
    </div>
  );
}
