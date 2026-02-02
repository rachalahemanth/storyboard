"use client"

import * as React from "react"
import { Settings, Check, Loader2, Bell } from "lucide-react"
import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs"
import { ScrollArea } from "../ui/scroll-area"
import { NotificationBell } from "./notification-bell"
import { NotificationRow, type NotificationRowProps } from "./notification-item"

export interface NotificationInboxProps {
  notifications: Omit<NotificationRowProps, "onMarkAsRead" | "onClick">[]
  unreadCount?: number
  isLoading?: boolean
  onMarkAsRead?: (id: string) => void
  onMarkAllAsRead?: () => void
  onNotificationClick?: (id: string) => void
  onSettingsClick?: () => void
  onLoadMore?: () => void
  hasMore?: boolean
  categories?: { value: string; label: string }[]
  className?: string
}

export function NotificationInbox({
  notifications,
  unreadCount = 0,
  isLoading = false,
  onMarkAsRead,
  onMarkAllAsRead,
  onNotificationClick,
  onSettingsClick,
  onLoadMore,
  hasMore = false,
  categories = [
    { value: "all", label: "All" },
  ],
  className,
}: NotificationInboxProps) {
  const [open, setOpen] = React.useState(false)
  const [activeTab, setActiveTab] = React.useState("all")

  const filteredNotifications = React.useMemo(() => {
    if (activeTab === "all") return notifications
    return notifications.filter((n) => n.category === activeTab)
  }, [notifications, activeTab])

  const unreadInTab = React.useMemo(() => {
    return filteredNotifications.filter((n) => !n.readAt).length
  }, [filteredNotifications])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <NotificationBell count={unreadCount} className={className} />
      </PopoverTrigger>
      <PopoverContent
        data-slot="notification-inbox"
        align="end"
        className="w-[380px] p-0"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h3 className="font-semibold">Inbox</h3>
          <div className="flex items-center gap-1">
            {onMarkAllAsRead && unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onMarkAllAsRead}
                className="h-8 text-xs"
              >
                <Check className="size-3.5 mr-1" />
                Mark all read
              </Button>
            )}
            {onSettingsClick && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={onSettingsClick}
              >
                <Settings className="size-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Tabs */}
        {categories.length > 1 && (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <div className="px-4 pt-2">
              <TabsList variant="line" className="w-full justify-start">
                {categories.map((cat) => (
                  <TabsTrigger key={cat.value} value={cat.value} className="text-xs">
                    {cat.label}
                    {cat.value === "all" && unreadCount > 0 && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px]">
                        {unreadCount}
                      </span>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
          </Tabs>
        )}

        {/* Notification List */}
        <ScrollArea className="h-[400px]">
          {isLoading && notifications.length === 0 ? (
            <div className="flex items-center justify-center h-32">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-muted-foreground">
              <Bell className="size-8 mb-2 opacity-50" />
              <p className="text-sm">No notifications</p>
            </div>
          ) : (
            <div className="divide-y">
              {filteredNotifications.map((notification) => (
                <NotificationRow
                  key={notification.id}
                  {...notification}
                  onMarkAsRead={onMarkAsRead}
                  onClick={(id) => {
                    onNotificationClick?.(id)
                    setOpen(false)
                  }}
                />
              ))}
              {hasMore && (
                <div className="p-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onLoadMore}
                    disabled={isLoading}
                    className="w-full"
                  >
                    {isLoading ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      "Load more"
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}
