"use client"

import * as React from "react"
import { Send, Users, X } from "lucide-react"
import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
import { Input } from "../ui/input"
import { Textarea } from "../ui/textarea"
import { Label } from "../ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select"
import { Badge } from "../ui/badge"

export interface NotificationRecipient {
  id: string
  name: string
  email?: string
}

export interface NotificationComposeProps {
  categories?: { value: string; label: string }[]
  onSend?: (data: {
    title: string
    body: string
    category: string
    actionUrl?: string
    recipientIds: string[]
  }) => void
  onSearchRecipients?: (query: string) => Promise<NotificationRecipient[]>
  isSending?: boolean
  className?: string
}

export function NotificationCompose({
  categories = [
    { value: "system", label: "System" },
    { value: "update", label: "Update" },
    { value: "announcement", label: "Announcement" },
  ],
  onSend,
  onSearchRecipients,
  isSending = false,
  className,
}: NotificationComposeProps) {
  const [title, setTitle] = React.useState("")
  const [body, setBody] = React.useState("")
  const [category, setCategory] = React.useState(categories[0]?.value ?? "system")
  const [actionUrl, setActionUrl] = React.useState("")
  const [recipients, setRecipients] = React.useState<NotificationRecipient[]>([])
  const [recipientSearch, setRecipientSearch] = React.useState("")
  const [searchResults, setSearchResults] = React.useState<NotificationRecipient[]>([])
  const [isSearching, setIsSearching] = React.useState(false)
  const searchTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleRecipientSearch = React.useCallback(
    async (query: string) => {
      setRecipientSearch(query)

      if (!onSearchRecipients || query.length < 2) {
        setSearchResults([])
        return
      }

      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current)
      }

      searchTimeoutRef.current = setTimeout(async () => {
        setIsSearching(true)
        try {
          const results = await onSearchRecipients(query)
          // Filter out already selected recipients
          setSearchResults(
            results.filter((r) => !recipients.some((selected) => selected.id === r.id))
          )
        } finally {
          setIsSearching(false)
        }
      }, 300)
    },
    [onSearchRecipients, recipients]
  )

  const addRecipient = (recipient: NotificationRecipient) => {
    setRecipients((prev) => [...prev, recipient])
    setRecipientSearch("")
    setSearchResults([])
  }

  const removeRecipient = (id: string) => {
    setRecipients((prev) => prev.filter((r) => r.id !== id))
  }

  const handleSend = () => {
    if (!onSend || !title.trim() || recipients.length === 0) return

    onSend({
      title: title.trim(),
      body: body.trim(),
      category,
      actionUrl: actionUrl.trim() || undefined,
      recipientIds: recipients.map((r) => r.id),
    })
  }

  const canSend = title.trim() && recipients.length > 0 && !isSending

  return (
    <div data-slot="notification-compose" className={cn("space-y-4", className)}>
      {/* Recipients */}
      <div className="space-y-2">
        <Label htmlFor="recipients">Recipients</Label>
        <div className="relative">
          <div
            className={cn(
              "flex flex-wrap gap-1.5 p-2 min-h-[42px] rounded-md border bg-background",
              "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2"
            )}
          >
            {recipients.map((recipient) => (
              <Badge key={recipient.id} variant="secondary" className="gap-1 pr-1">
                {recipient.name}
                <button
                  type="button"
                  onClick={() => removeRecipient(recipient.id)}
                  className="rounded-full hover:bg-muted-foreground/20 p-0.5"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
            <input
              id="recipients"
              type="text"
              value={recipientSearch}
              onChange={(e) => handleRecipientSearch(e.target.value)}
              placeholder={recipients.length === 0 ? "Search users..." : ""}
              className="flex-1 min-w-[120px] bg-transparent border-0 outline-none text-sm placeholder:text-muted-foreground"
            />
          </div>

          {/* Search results dropdown */}
          {(searchResults.length > 0 || isSearching) && (
            <div className="absolute top-full left-0 right-0 mt-1 z-10 bg-popover border rounded-md shadow-md">
              {isSearching ? (
                <div className="p-3 text-sm text-muted-foreground text-center">
                  Searching...
                </div>
              ) : (
                <div className="py-1">
                  {searchResults.map((result) => (
                    <button
                      key={result.id}
                      type="button"
                      onClick={() => addRecipient(result)}
                      className="w-full px-3 py-2 text-left text-sm hover:bg-accent flex items-center gap-2"
                    >
                      <Users className="size-4 text-muted-foreground" />
                      <span>{result.name}</span>
                      {result.email && (
                        <span className="text-muted-foreground">({result.email})</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Title */}
      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Notification title"
        />
      </div>

      {/* Body */}
      <div className="space-y-2">
        <Label htmlFor="body">Message (optional)</Label>
        <Textarea
          id="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Additional details..."
          rows={3}
        />
      </div>

      {/* Category & Action URL */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="category">Category</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger id="category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat.value} value={cat.value}>
                  {cat.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="actionUrl">Action URL (optional)</Label>
          <Input
            id="actionUrl"
            value={actionUrl}
            onChange={(e) => setActionUrl(e.target.value)}
            placeholder="/path/to/resource"
          />
        </div>
      </div>

      {/* Send button */}
      <div className="flex justify-end pt-2">
        <Button onClick={handleSend} disabled={!canSend}>
          <Send className="size-4 mr-2" />
          {isSending ? "Sending..." : "Send Notification"}
        </Button>
      </div>
    </div>
  )
}
