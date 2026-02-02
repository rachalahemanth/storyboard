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

interface BookingConfirmationEmailProps {
  guestName: string;
  hostName: string;
  eventTypeName: string;
  startTime: Date | string;
  endTime: Date | string;
  timezone: string;
  meetingLink?: string;
  meetingProvider?: string;
  cancelUrl: string;
  rescheduleUrl: string;
  location?: string;
  productName?: string;
}

export function BookingConfirmationEmail({
  guestName = "Guest",
  hostName = "Host",
  eventTypeName = "Meeting",
  startTime = new Date(),
  endTime = new Date(),
  timezone = "UTC",
  meetingLink,
  meetingProvider,
  cancelUrl = "#",
  rescheduleUrl = "#",
  location,
  productName = "Aznt.AI",
}: BookingConfirmationEmailProps) {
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

  const previewText = `Your booking with ${hostName} is confirmed for ${formattedDate}`;

  return (
    <Html>
      <Head />
      <Preview>{previewText}</Preview>
      <Tailwind>
        <Body className="bg-gray-100 font-sans py-10">
          <Container className="bg-white max-w-[600px] mx-auto rounded-lg shadow-lg overflow-hidden">
            {/* Header */}
            <Section className="bg-indigo-600 px-8 py-6">
              <Heading className="text-white text-xl font-bold m-0">
                Booking Confirmed
              </Heading>
            </Section>

            {/* Content */}
            <Section className="px-8 py-6">
              <Text className="text-gray-700 text-base leading-relaxed">
                Hi {guestName},
              </Text>

              <Text className="text-gray-700 text-base leading-relaxed">
                Your {eventTypeName} with <strong>{hostName}</strong> has been confirmed.
              </Text>

              {/* Meeting Details Card */}
              <Section className="bg-gray-50 rounded-lg p-6 my-6">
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
                  <Text className="text-gray-700 m-0 mb-2">
                    📍 {location}
                  </Text>
                )}

                {meetingLink && (
                  <Button
                    href={meetingLink}
                    className="bg-indigo-600 text-white text-sm font-medium px-6 py-3 rounded-md mt-4"
                  >
                    Join Meeting
                  </Button>
                )}
              </Section>

              <Hr className="border-gray-200 my-6" />

              {/* Add to Calendar */}
              <Text className="text-gray-700 text-base">
                Add this event to your calendar:
              </Text>
              <Text className="text-gray-500 text-sm">
                You should have received a calendar invite. If not, you can use the
                "Add to Calendar" buttons on your confirmation page.
              </Text>

              <Hr className="border-gray-200 my-6" />

              {/* Actions */}
              <Text className="text-gray-700 text-base">
                Need to make changes?
              </Text>

              <Section className="mt-4">
                <Link
                  href={rescheduleUrl}
                  className="text-indigo-600 text-sm mr-6"
                >
                  Reschedule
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

export default BookingConfirmationEmail;
