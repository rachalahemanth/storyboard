"use client"

import * as React from "react"
import { Bell } from "lucide-react"
import { cn } from "../../lib/utils"
import { Button } from "../ui/button"

export interface NotificationBellProps {
  count?: number
  maxCount?: number
  onClick?: () => void
  className?: string
}

export function NotificationBell({
  count = 0,
  maxCount = 99,
  onClick,
  className,
}: NotificationBellProps) {
  const displayCount = count > maxCount ? `${maxCount}+` : count

  return (
    <Button
      data-slot="notification-bell"
      variant="ghost"
      size="icon"
      onClick={onClick}
      className={cn("relative", className)}
      aria-label={count > 0 ? `${count} unread notifications` : "Notifications"}
    >
      <Bell className="size-5" />
      {count > 0 && (
        <span
          data-slot="notification-badge"
          className={cn(
            "absolute -top-0.5 -right-0.5 flex items-center justify-center",
            "min-w-[18px] h-[18px] px-1 rounded-full",
            "bg-destructive text-destructive-foreground",
            "text-[10px] font-medium leading-none"
          )}
        >
          {displayCount}
        </span>
      )}
    </Button>
  )
}
