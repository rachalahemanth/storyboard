"use client"

import * as React from "react"
import { Bell, Mail, AtSign, ChevronDown } from "lucide-react"
import { cn } from "../../lib/utils"
import { Switch } from "../ui/switch"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible"

type NotificationChannel = "in_app" | "email" | "mention"

export interface CategoryPreference {
  category: string
  label: string
  description?: string
  channels: NotificationChannel[]
}

export interface NotificationPreferencesProps {
  preferences: CategoryPreference[]
  availableChannels?: { value: NotificationChannel; label: string; icon?: React.ReactNode }[]
  onPreferenceChange?: (category: string, channels: NotificationChannel[]) => void
  className?: string
}

type ChannelOption = { value: NotificationChannel; label: string; icon?: React.ReactNode }

const DEFAULT_CHANNELS: ChannelOption[] = [
  { value: "in_app", label: "In-App", icon: <Bell className="size-4" /> },
  { value: "email", label: "Email", icon: <Mail className="size-4" /> },
  { value: "mention", label: "Mention", icon: <AtSign className="size-4" /> },
]

export function NotificationPreferences({
  preferences,
  availableChannels,
  onPreferenceChange,
  className,
}: NotificationPreferencesProps) {
  const channels = availableChannels ?? DEFAULT_CHANNELS

  const handleChannelToggle = (category: string, channel: NotificationChannel, enabled: boolean) => {
    const pref = preferences.find((p) => p.category === category)
    if (!pref || !onPreferenceChange) return

    const newChannels = enabled
      ? [...pref.channels, channel]
      : pref.channels.filter((c) => c !== channel)

    onPreferenceChange(category, newChannels)
  }

  // Separate global preference from category-specific
  const globalPref = preferences.find((p) => p.category === "*")
  const categoryPrefs = preferences.filter((p) => p.category !== "*")

  return (
    <div data-slot="notification-preferences" className={cn("space-y-6", className)}>
      {/* Global preferences */}
      {globalPref && (
        <div className="space-y-4">
          <div>
            <h4 className="text-sm font-medium">Global preferences</h4>
            <p className="text-sm text-muted-foreground">
              Default settings for all notification types
            </p>
          </div>
          <div className="space-y-3">
            {channels.map((channel) => (
              <div
                key={channel.value}
                className="flex items-center justify-between py-2"
              >
                <div className="flex items-center gap-3">
                  <div className="text-muted-foreground">{channel.icon}</div>
                  <span className="text-sm">{channel.label}</span>
                </div>
                <Switch
                  checked={globalPref.channels.includes(channel.value)}
                  onCheckedChange={(checked) =>
                    handleChannelToggle("*", channel.value, checked)
                  }
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category-specific preferences */}
      {categoryPrefs.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Category preferences</h4>
          <div className="space-y-1">
            {categoryPrefs.map((pref) => (
              <CategoryPreferenceItem
                key={pref.category}
                preference={pref}
                availableChannels={channels}
                onChannelToggle={(channel, enabled) =>
                  handleChannelToggle(pref.category, channel, enabled)
                }
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

interface CategoryPreferenceItemProps {
  preference: CategoryPreference
  availableChannels: ChannelOption[]
  onChannelToggle: (channel: NotificationChannel, enabled: boolean) => void
}

function CategoryPreferenceItem({
  preference,
  availableChannels,
  onChannelToggle,
}: CategoryPreferenceItemProps) {
  const [isOpen, setIsOpen] = React.useState(false)

  const enabledChannelLabels = availableChannels
    .filter((c) => preference.channels.includes(c.value))
    .map((c) => c.label)
    .join(", ")

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger className="flex items-center justify-between w-full p-3 rounded-lg hover:bg-accent/50 transition-colors">
        <div className="text-left">
          <p className="text-sm font-medium">{preference.label}</p>
          <p className="text-xs text-muted-foreground">
            {enabledChannelLabels || "No channels enabled"}
          </p>
        </div>
        <ChevronDown
          className={cn(
            "size-4 text-muted-foreground transition-transform",
            isOpen && "rotate-180"
          )}
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-3 pb-3 space-y-2">
          {preference.description && (
            <p className="text-xs text-muted-foreground mb-3">
              {preference.description}
            </p>
          )}
          {availableChannels.map((channel) => (
            <div
              key={channel.value}
              className="flex items-center justify-between py-1.5"
            >
              <div className="flex items-center gap-2">
                <div className="text-muted-foreground">{channel.icon}</div>
                <span className="text-sm">{channel.label}</span>
              </div>
              <Switch
                size="sm"
                checked={preference.channels.includes(channel.value)}
                onCheckedChange={(checked) =>
                  onChannelToggle(channel.value, checked)
                }
              />
            </div>
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
