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

interface BookingRescheduledEmailProps {
  guestName: string;
  hostName: string;
  eventTypeName: string;
  previousStartTime: Date | string;
  previousEndTime: Date | string;
  newStartTime: Date | string;
  newEndTime: Date | string;
  timezone: string;
  rescheduledBy: "host" | "guest";
  meetingLink?: string;
  meetingProvider?: string;
  cancelUrl: string;
  rescheduleUrl: string;
  productName?: string;
}

export function BookingRescheduledEmail({
  guestName = "Guest",
  hostName = "Host",
  eventTypeName = "Meeting",
  previousStartTime = new Date(),
  previousEndTime = new Date(),
  newStartTime = new Date(),
  newEndTime = new Date(),
  timezone = "UTC",
  rescheduledBy = "host",
  meetingLink,
  meetingProvider,
  cancelUrl = "#",
  rescheduleUrl = "#",
  productName = "Aznt.AI",
}: BookingRescheduledEmailProps) {
  const prevStart = new Date(previousStartTime);
  const newStart = new Date(newStartTime);
  const newEnd = new Date(newEndTime);

  const formatDateTime = (date: Date) => ({
    date: date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: timezone,
    }),
    time: date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: timezone,
    }),
  });

  const prevFormatted = formatDateTime(prevStart);
  const newStartFormatted = formatDateTime(newStart);
  const newEndFormatted = formatDateTime(newEnd);

  const rescheduledByText = rescheduledBy === "host" ? hostName : "you";
  const previewText = `Your ${eventTypeName} with ${hostName} has been rescheduled to ${newStartFormatted.date}`;

  return (
    <Html>
      <Head />
      <Preview>{previewText}</Preview>
      <Tailwind>
        <Body className="bg-gray-100 font-sans py-10">
          <Container className="bg-white max-w-[600px] mx-auto rounded-lg shadow-lg overflow-hidden">
            {/* Header */}
            <Section className="bg-amber-500 px-8 py-6">
              <Heading className="text-white text-xl font-bold m-0">
                Booking Rescheduled
              </Heading>
            </Section>

            {/* Content */}
            <Section className="px-8 py-6">
              <Text className="text-gray-700 text-base leading-relaxed">
                Hi {guestName},
              </Text>

              <Text className="text-gray-700 text-base leading-relaxed">
                Your {eventTypeName} with <strong>{hostName}</strong> has been
                rescheduled by {rescheduledByText}.
              </Text>

              {/* Time Change Summary */}
              <Section className="my-6">
                {/* Previous Time (Crossed out) */}
                <Section className="bg-gray-50 rounded-lg p-4 mb-3 opacity-60">
                  <Text className="text-xs text-gray-400 uppercase tracking-wide m-0 mb-2">
                    Previous Time
                  </Text>
                  <Text className="text-gray-500 m-0 line-through">
                    {prevFormatted.date} at {prevFormatted.time}
                  </Text>
                </Section>

                {/* Arrow */}
                <Text className="text-center text-2xl text-gray-300 my-2">↓</Text>

                {/* New Time */}
                <Section className="bg-green-50 border border-green-100 rounded-lg p-4">
                  <Text className="text-xs text-green-600 uppercase tracking-wide m-0 mb-2">
                    New Time
                  </Text>
                  <Text className="text-gray-900 font-semibold m-0">
                    {newStartFormatted.date}
                  </Text>
                  <Text className="text-gray-700 m-0">
                    {newStartFormatted.time} - {newEndFormatted.time} ({timezone})
                  </Text>
                </Section>
              </Section>

              {/* Meeting Details Card */}
              <Section className="bg-gray-50 rounded-lg p-6 my-6">
                <Text className="text-sm text-gray-500 uppercase tracking-wide m-0 mb-4">
                  Meeting Details
                </Text>

                <Text className="text-gray-900 text-lg font-semibold m-0 mb-1">
                  {eventTypeName}
                </Text>

                <Text className="text-gray-700 m-0 mb-2">
                  📅 {newStartFormatted.date}
                </Text>

                <Text className="text-gray-700 m-0 mb-2">
                  🕐 {newStartFormatted.time} - {newEndFormatted.time} ({timezone})
                </Text>

                {meetingLink && (
                  <>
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

                    <Button
                      href={meetingLink}
                      className="bg-indigo-600 text-white text-sm font-medium px-6 py-3 rounded-md mt-4"
                    >
                      Join Meeting
                    </Button>
                  </>
                )}
              </Section>

              <Hr className="border-gray-200 my-6" />

              {/* Actions */}
              <Text className="text-gray-700 text-base">
                Need to make more changes?
              </Text>

              <Section className="mt-4">
                <Link
                  href={rescheduleUrl}
                  className="text-indigo-600 text-sm mr-6"
                >
                  Reschedule again
                </Link>
                <Link
                  href={cancelUrl}
                  className="text-gray-500 text-sm"
                >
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

export default BookingRescheduledEmail;
