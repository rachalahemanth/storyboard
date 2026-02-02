import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
  Tailwind,
} from "@react-email/components";

interface BookingReminderEmailProps {
  guestName: string;
  hostName: string;
  eventTypeName: string;
  startTime: Date | string;
  endTime: Date | string;
  timezone: string;
  reminderType: "24h" | "1h" | "15m";
  meetingLink?: string;
  meetingProvider?: string;
  cancelUrl: string;
  rescheduleUrl: string;
  location?: string;
  guestNotes?: string;
  productName?: string;
}

export function BookingReminderEmail({
  guestName = "Guest",
  hostName = "Host",
  eventTypeName = "Meeting",
  startTime = new Date(),
  endTime = new Date(),
  timezone = "UTC",
  reminderType = "24h",
  meetingLink,
  meetingProvider,
  cancelUrl = "#",
  rescheduleUrl = "#",
  location,
  guestNotes,
  productName = "Aznt.AI",
}: BookingReminderEmailProps) {
  const start = new Date(startTime);
  const end = new Date(endTime);

  const formattedDate = start.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: timezone,
  });

  const formattedTime = `${start.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: timezone,
  })} - ${end.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: timezone,
  })}`;

  const reminderText = {
    "24h": "tomorrow",
    "1h": "in 1 hour",
    "15m": "in 15 minutes",
  }[reminderType];

  const isUrgent = reminderType === "1h" || reminderType === "15m";

  const previewText = `Reminder: Your ${eventTypeName} with ${hostName} is ${reminderText}`;

  return (
    <Html>
      <Head />
      <Preview>{previewText}</Preview>
      <Tailwind>
        <Body className="bg-gray-100 font-sans py-10">
          <Container className="bg-white max-w-[600px] mx-auto rounded-lg shadow-lg overflow-hidden">
            {/* Header */}
            <Section
              className={`${
                isUrgent ? "bg-amber-500" : "bg-indigo-600"
              } px-8 py-6`}
            >
              <Heading className="text-white text-xl font-bold m-0">
                {isUrgent ? "⏰ " : ""}Meeting Reminder
              </Heading>
            </Section>

            {/* Content */}
            <Section className="px-8 py-6">
              <Text className="text-gray-700 text-base leading-relaxed">
                Hi {guestName},
              </Text>

              <Text className="text-gray-700 text-base leading-relaxed">
                This is a friendly reminder that your {eventTypeName} with{" "}
                <strong>{hostName}</strong> is coming up{" "}
                <strong>{reminderText}</strong>.
              </Text>

              {/* Meeting Details Card */}
              <Section
                className={`${
                  isUrgent
                    ? "bg-amber-50 border border-amber-100"
                    : "bg-gray-50"
                } rounded-lg p-6 my-6`}
              >
                <Text className="text-sm text-gray-500 uppercase tracking-wide m-0 mb-4">
                  Meeting Details
                </Text>

                <Text className="text-gray-900 text-lg font-semibold m-0 mb-1">
                  {eventTypeName}
                </Text>

                <Text className="text-gray-700 m-0 mb-2">
                  📅 {formattedDate}
                </Text>

                <Text className="text-gray-700 m-0 mb-2">
                  🕐 {formattedTime} ({timezone})
                </Text>

                {meetingLink && (
                  <Text className="text-gray-700 m-0 mb-2">
                    📹{" "}
                    {meetingProvider === "google_meet"
                      ? "Google Meet"
                      : meetingProvider === "zoom"
                      ? "Zoom"
                      : meetingProvider === "teams"
                      ? "Microsoft Teams"
                      : "Video Call"}
                  </Text>
                )}

                {location && (
                  <Text className="text-gray-700 m-0 mb-2">📍 {location}</Text>
                )}

                {meetingLink && (
                  <Button
                    href={meetingLink}
                    className={`${
                      isUrgent ? "bg-amber-600" : "bg-indigo-600"
                    } text-white text-sm font-medium px-6 py-3 rounded-md mt-4`}
                  >
                    {isUrgent ? "Join Now" : "Join Meeting"}
                  </Button>
                )}
              </Section>

              {/* Notes reminder if provided */}
              {guestNotes && (
                <Section className="bg-blue-50 border border-blue-100 rounded-lg p-4 my-6">
                  <Text className="text-sm text-blue-600 m-0 mb-1">
                    Your notes:
                  </Text>
                  <Text className="text-gray-700 m-0 italic">
                    "{guestNotes}"
                  </Text>
                </Section>
              )}

              {/* Quick tip for urgent reminders */}
              {isUrgent && (
                <Section className="bg-gray-50 rounded-lg p-4 my-6">
                  <Text className="text-sm text-gray-600 m-0">
                    💡 <strong>Tip:</strong> Make sure you're in a quiet space
                    with a stable internet connection before the meeting starts.
                  </Text>
                </Section>
              )}

              <Hr className="border-gray-200 my-6" />

              {/* Actions */}
              <Text className="text-gray-700 text-base">
                Can't make it anymore?
              </Text>

              <Section className="mt-4">
                <Link
                  href={rescheduleUrl}
                  className="text-indigo-600 text-sm mr-6"
                >
                  Reschedule
                </Link>
                <Link href={cancelUrl} className="text-gray-500 text-sm">
                  Cancel booking
                </Link>
              </Section>
            </Section>

            {/* Footer */}
            <Section className="bg-gray-50 px-8 py-6 border-t border-gray-200">
              <Text className="text-gray-500 text-xs text-center m-0">
                This email was sent by {productName} on behalf of {hostName}.
              </Text>
              <Text className="text-gray-500 text-xs text-center m-0 mt-2">
                © {new Date().getFullYear()} {productName}. All rights reserved.
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default BookingReminderEmail;
