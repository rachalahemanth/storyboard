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
import { Checkbox } from "../ui/checkbox";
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
import { formatTimeSlot } from "../../lib/scheduling-utils";
import type { CustomField, TimeSlot, BookingFormData } from "@repo/core/scheduling/types";

interface BookingFormProps {
  /** Event type name */
  eventTypeName: string;
  /** Selected time slot */
  selectedSlot: TimeSlot;
  /** Timezone for display */
  timezone: string;
  /** Custom fields from event type */
  customFields?: CustomField[] | null;
  /** Callback when form is submitted */
  onSubmit: (data: BookingFormData) => Promise<void>;
  /** Callback to go back to slot selection */
  onBack?: () => void;
  /** Initial form values (for rescheduling) */
  initialValues?: Partial<BookingFormData>;
  /** Loading state */
  loading?: boolean;
  /** Submit button text */
  submitLabel?: string;
  /** Custom class name */
  className?: string;
}

// Static schema for the base form
const formSchema = z.object({
  guestName: z.string().min(2, "Name must be at least 2 characters"),
  guestEmail: z.string().email("Please enter a valid email address"),
  guestPhone: z.string().optional(),
  guestTimezone: z.string(),
  guestNotes: z.string().optional(),
  customFieldResponses: z.record(z.string(), z.union([z.string(), z.boolean()])).optional(),
});

type FormValues = z.infer<typeof formSchema>;

export function BookingForm({
  eventTypeName,
  selectedSlot,
  timezone,
  customFields,
  onSubmit,
  onBack,
  initialValues,
  loading = false,
  submitLabel = "Confirm Booking",
  className,
}: BookingFormProps) {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [customFieldErrors, setCustomFieldErrors] = React.useState<Record<string, string>>({});

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      guestName: initialValues?.guestName || "",
      guestEmail: initialValues?.guestEmail || "",
      guestPhone: initialValues?.guestPhone || "",
      guestTimezone: timezone,
      guestNotes: initialValues?.guestNotes || "",
      customFieldResponses: initialValues?.customFieldResponses || {},
    },
  });

  // Validate custom fields manually
  const validateCustomFields = (responses: Record<string, string | boolean> = {}): boolean => {
    const errors: Record<string, string> = {};
    let isValid = true;

    if (customFields) {
      for (const field of customFields) {
        const value = responses[field.id];

        if (field.required) {
          if (field.type === "checkbox") {
            if (value !== true) {
              errors[field.id] = "This field is required";
              isValid = false;
            }
          } else {
            if (!value || (typeof value === "string" && value.trim() === "")) {
              errors[field.id] = "This field is required";
              isValid = false;
            }
          }
        }

        // Type-specific validation
        if (value && typeof value === "string" && value.trim()) {
          if (field.type === "email") {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
              errors[field.id] = "Please enter a valid email";
              isValid = false;
            }
          }
          if (field.type === "phone") {
            const phoneRegex = /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]*$/;
            if (value.length < 7 || !phoneRegex.test(value)) {
              errors[field.id] = "Please enter a valid phone number";
              isValid = false;
            }
          }
        }
      }
    }

    setCustomFieldErrors(errors);
    return isValid;
  };

  const handleSubmit = async (values: FormValues) => {
    // Validate custom fields
    if (!validateCustomFields(values.customFieldResponses as Record<string, string | boolean>)) {
      return;
    }

    setIsSubmitting(true);
    try {
      // Convert to BookingFormData type
      const formData: BookingFormData = {
        guestName: values.guestName,
        guestEmail: values.guestEmail,
        guestPhone: values.guestPhone,
        guestTimezone: values.guestTimezone,
        guestNotes: values.guestNotes,
        customFieldResponses: values.customFieldResponses as Record<string, string> | undefined,
      };
      await onSubmit(formData);
    } catch (error) {
      console.error("Form submission error:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const customFieldValues = form.watch("customFieldResponses") || {};

  const updateCustomFieldValue = (fieldId: string, value: string | boolean) => {
    const current = form.getValues("customFieldResponses") || {};
    form.setValue("customFieldResponses", { ...current, [fieldId]: value });
    // Clear error when user types
    if (customFieldErrors[fieldId]) {
      setCustomFieldErrors((prev) => {
        const next = { ...prev };
        delete next[fieldId];
        return next;
      });
    }
  };

  const renderCustomField = (field: CustomField) => {
    const value = customFieldValues[field.id];
    const error = customFieldErrors[field.id];

    switch (field.type) {
      case "text":
      case "email":
      case "phone":
        return (
          <div key={field.id} className="space-y-2">
            <FormLabel>
              {field.label}
              {field.required && <span className="text-destructive ml-1">*</span>}
            </FormLabel>
            <Input
              type={field.type === "email" ? "email" : field.type === "phone" ? "tel" : "text"}
              placeholder={field.placeholder}
              value={(value as string) || ""}
              onChange={(e) => updateCustomFieldValue(field.id, e.target.value)}
            />
            {error && <p className="text-[0.8rem] font-medium text-destructive">{error}</p>}
          </div>
        );

      case "textarea":
        return (
          <div key={field.id} className="space-y-2">
            <FormLabel>
              {field.label}
              {field.required && <span className="text-destructive ml-1">*</span>}
            </FormLabel>
            <Textarea
              placeholder={field.placeholder}
              value={(value as string) || ""}
              onChange={(e) => updateCustomFieldValue(field.id, e.target.value)}
            />
            {error && <p className="text-[0.8rem] font-medium text-destructive">{error}</p>}
          </div>
        );

      case "select":
        return (
          <div key={field.id} className="space-y-2">
            <FormLabel>
              {field.label}
              {field.required && <span className="text-destructive ml-1">*</span>}
            </FormLabel>
            <Select
              value={(value as string) || ""}
              onValueChange={(v) => updateCustomFieldValue(field.id, v)}
            >
              <SelectTrigger>
                <SelectValue placeholder={field.placeholder || "Select an option"} />
              </SelectTrigger>
              <SelectContent>
                {field.options?.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {error && <p className="text-[0.8rem] font-medium text-destructive">{error}</p>}
          </div>
        );

      case "checkbox":
        return (
          <div key={field.id} className="space-y-2">
            <div className="flex flex-row items-start space-x-3 space-y-0">
              <Checkbox
                checked={(value as boolean) || false}
                onCheckedChange={(checked) => updateCustomFieldValue(field.id, !!checked)}
              />
              <div className="space-y-1 leading-none">
                <FormLabel className="font-normal">
                  {field.label}
                  {field.required && <span className="text-destructive ml-1">*</span>}
                </FormLabel>
              </div>
            </div>
            {error && <p className="text-[0.8rem] font-medium text-destructive">{error}</p>}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className={cn("space-y-6", className)}>
      {/* Selected time summary */}
      <div className="rounded-lg border bg-muted/30 p-4">
        <h3 className="text-sm font-medium mb-1">{eventTypeName}</h3>
        <p className="text-sm text-muted-foreground">
          {formatTimeSlot(selectedSlot, timezone, { includeDate: true })}
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
          {/* Name field */}
          <FormField
            control={form.control}
            name="guestName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Your name <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input placeholder="John Smith" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Email field */}
          <FormField
            control={form.control}
            name="guestEmail"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Email address <span className="text-destructive">*</span>
                </FormLabel>
                <FormControl>
                  <Input type="email" placeholder="john@example.com" {...field} />
                </FormControl>
                <FormDescription>
                  Confirmation will be sent to this email
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Phone field (optional) */}
          <FormField
            control={form.control}
            name="guestPhone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone number</FormLabel>
                <FormControl>
                  <Input type="tel" placeholder="+1 (555) 000-0000" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Custom fields */}
          {customFields && customFields.length > 0 && (
            <div className="space-y-4 pt-2">
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Additional Information
              </div>
              {customFields.map(renderCustomField)}
            </div>
          )}

          {/* Notes field */}
          <FormField
            control={form.control}
            name="guestNotes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Additional notes</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Anything you'd like the host to know..."
                    rows={3}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Action buttons */}
          <div className="flex items-center gap-3 pt-2">
            {onBack && (
              <Button
                type="button"
                variant="outline"
                onClick={onBack}
                disabled={isSubmitting || loading}
              >
                Back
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
                  Booking...
                </>
              ) : (
                submitLabel
              )}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}

export default BookingForm;
