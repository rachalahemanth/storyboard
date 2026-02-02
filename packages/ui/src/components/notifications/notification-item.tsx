"use client"

import * as React from "react"
import { cn } from "../../lib/utils"
import { formatDistanceToNow } from "../../lib/date"

export interface NotificationRowProps {
  id: string
  title: string
  body?: string | null
  category: string
  actionUrl?: string | null
  channel: "in_app" | "email" | "mention"
  readAt?: string | null
  createdAt: string
  onMarkAsRead?: (id: string) => void
  onClick?: (id: string) => void
}

export function NotificationRow({
  id,
  title,
  body,
  category,
  actionUrl,
  channel,
  readAt,
  createdAt,
  onMarkAsRead,
  onClick,
}: NotificationRowProps) {
  const isUnread = !readAt

  const handleClick = () => {
    if (isUnread && onMarkAsRead) {
      onMarkAsRead(id)
    }
    if (onClick) {
      onClick(id)
    }
    if (actionUrl) {
      window.location.href = actionUrl
    }
  }

  return (
    <div
      data-slot="notification-item"
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          handleClick()
        }
      }}
      className={cn(
        "relative flex gap-3 p-3 cursor-pointer transition-colors",
        "hover:bg-accent/50",
        isUnread && "bg-accent/30"
      )}
    >
      {/* Unread indicator */}
      {isUnread && (
        <div className="absolute right-3 top-3">
          <div className="size-2 rounded-full bg-primary" />
        </div>
      )}

      {/* Icon based on channel/category */}
      <div className="flex-shrink-0 mt-0.5">
        <div
          className={cn(
            "size-8 rounded-full flex items-center justify-center text-sm",
            channel === "mention" ? "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" :
            category === "system" ? "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400" :
            "bg-primary/10 text-primary"
          )}
        >
          {channel === "mention" ? "@" : category.charAt(0).toUpperCase()}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 pr-4">
        <p className={cn(
          "text-sm leading-tight",
          isUnread ? "font-medium text-foreground" : "text-foreground/80"
        )}>
          {title}
        </p>
        {body && (
          <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">
            {body}
          </p>
        )}
        <p className="text-xs text-muted-foreground mt-1">
          {formatDistanceToNow(new Date(createdAt))}
        </p>
      </div>
    </div>
  )
}
