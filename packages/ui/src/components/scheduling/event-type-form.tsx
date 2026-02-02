"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { z } from "zod/v4";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "../ui/form";
import { generateSlug, EVENT_TYPE_COLORS, getRandomEventColor } from "../../lib/scheduling-utils";
import type { CreateEventTypeInput, UpdateEventTypeInput, EventType } from "@repo/core/scheduling/types";

interface EventTypeFormProps {
  /** Existing event type (for edit mode) */
  eventType?: EventType;
  /** Callback when form is submitted */
  onSubmit: (data: CreateEventTypeInput | UpdateEventTypeInput) => Promise<void>;
  /** Callback to cancel */
  onCancel?: () => void;
  /** Loading state */
  loading?: boolean;
  /** Custom class name */
  className?: string;
}

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  slug: z.string().min(2, "Slug must be at least 2 characters").regex(
    /^[a-z0-9-]+$/,
    "Slug can only contain lowercase letters, numbers, and hyphens"
  ),
  description: z.string().optional(),
  durationInMinutes: z.coerce.number().min(5).max(480),
  bufferBeforeMinutes: z.coerce.number().min(0).max(120),
  bufferAfterMinutes: z.coerce.number().min(0).max(120),
  color: z.string(),
  minNoticeMinutes: z.coerce.number().min(0),
  maxAdvanceDays: z.coerce.number().min(1).max(365),
  maxBookingsPerDay: z.coerce.number().min(0).nullable(),
});

type FormValues = z.infer<typeof formSchema>;

const DURATION_OPTIONS = [
  { value: "15", label: "15 minutes" },
  { value: "30", label: "30 minutes" },
  { value: "45", label: "45 minutes" },
  { value: "60", label: "1 hour" },
  { value: "90", label: "1.5 hours" },
  { value: "120", label: "2 hours" },
];

const BUFFER_OPTIONS = [
  { value: "0", label: "No buffer" },
  { value: "5", label: "5 minutes" },
  { value: "10", label: "10 minutes" },
  { value: "15", label: "15 minutes" },
  { value: "30", label: "30 minutes" },
];

const MIN_NOTICE_OPTIONS = [
  { value: "0", label: "No minimum" },
  { value: "60", label: "1 hour" },
  { value: "120", label: "2 hours" },
  { value: "240", label: "4 hours" },
  { value: "1440", label: "1 day" },
  { value: "2880", label: "2 days" },
];

const MAX_ADVANCE_OPTIONS = [
  { value: "7", label: "1 week" },
  { value: "14", label: "2 weeks" },
  { value: "30", label: "1 month" },
  { value: "60", label: "2 months" },
  { value: "90", label: "3 months" },
  { value: "180", label: "6 months" },
  { value: "365", label: "1 year" },
];

export function EventTypeForm({
  eventType,
  onSubmit,
  onCancel,
  loading = false,
  className,
}: EventTypeFormProps) {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const isEditing = !!eventType;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: eventType?.name || "",
      slug: eventType?.slug || "",
      description: eventType?.description || "",
      durationInMinutes: eventType?.durationInMinutes || 30,
      bufferBeforeMinutes: eventType?.bufferBeforeMinutes || 0,
      bufferAfterMinutes: eventType?.bufferAfterMinutes || 0,
      color: eventType?.color || getRandomEventColor(),
      minNoticeMinutes: eventType?.minNoticeMinutes || 60,
      maxAdvanceDays: eventType?.maxAdvanceDays || 60,
      maxBookingsPerDay: eventType?.maxBookingsPerDay ?? null,
    },
  });

  // Auto-generate slug from name
  const name = form.watch("name");
  React.useEffect(() => {
    if (!isEditing && name) {
      const slug = generateSlug(name);
      form.setValue("slug", slug);
    }
  }, [name, isEditing, form]);

  const handleSubmit = async (values: FormValues) => {
    setIsSubmitting(true);
    try {
      await onSubmit({
        ...values,
        maxBookingsPerDay: values.maxBookingsPerDay || undefined,
      });
    } catch (error) {
      console.error("Form submission error:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleSubmit)}
        className={cn("space-y-6", className)}
      >
        {/* Basic Info */}
        <div className="space-y-4">
          <h3 className="text-sm font-medium">Basic Information</h3>

          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Event name</FormLabel>
                <FormControl>
                  <Input placeholder="e.g., 30 Minute Meeting" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="slug"
            render={({ field }) => (
              <FormItem>
                <FormLabel>URL slug</FormLabel>
                <FormControl>
                  <Input placeholder="e.g., 30-min" {...field} />
                </FormControl>
                <FormDescription>
                  This will be used in your booking link: /book/you/{field.value || "slug"}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Brief description of this event type..."
                    rows={3}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="color"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Color</FormLabel>
                <div className="flex items-center gap-2 flex-wrap">
                  {EVENT_TYPE_COLORS.map((color) => (
                    <button
                      key={color.value}
                      type="button"
                      onClick={() => field.onChange(color.value)}
                      className={cn(
                        "size-8 rounded-full transition-all",
                        field.value === color.value
                          ? "ring-2 ring-offset-2 ring-primary"
                          : "hover:scale-110"
                      )}
                      style={{ backgroundColor: color.value }}
                      title={color.label}
                    />
                  ))}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Duration & Buffers */}
        <div className="space-y-4">
          <h3 className="text-sm font-medium">Duration & Buffers</h3>

          <FormField
            control={form.control}
            name="durationInMinutes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Duration</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  value={String(field.value)}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select duration" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {DURATION_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="bufferBeforeMinutes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Buffer before</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={String(field.value)}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {BUFFER_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="bufferAfterMinutes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Buffer after</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={String(field.value)}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {BUFFER_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        {/* Booking Limits */}
        <div className="space-y-4">
          <h3 className="text-sm font-medium">Booking Limits</h3>

          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="minNoticeMinutes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Minimum notice</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={String(field.value)}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {MIN_NOTICE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    How much notice do you need?
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="maxAdvanceDays"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Scheduling window</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={String(field.value)}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {MAX_ADVANCE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    How far in advance can people book?
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="maxBookingsPerDay"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Max bookings per day</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="0"
                    placeholder="Unlimited"
                    {...field}
                    value={field.value ?? ""}
                    onChange={(e) =>
                      field.onChange(
                        e.target.value ? parseInt(e.target.value) : null
                      )
                    }
                  />
                </FormControl>
                <FormDescription>
                  Leave empty for unlimited bookings
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 pt-2">
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isSubmitting || loading}
            >
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            className="flex-1"
            disabled={isSubmitting || loading}
          >
            {isSubmitting || loading ? (
              <>
                <Loader2Icon className="size-4 animate-spin mr-2" />
                Saving...
              </>
            ) : isEditing ? (
              "Save changes"
            ) : (
              "Create event type"
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}

export default EventTypeForm;
