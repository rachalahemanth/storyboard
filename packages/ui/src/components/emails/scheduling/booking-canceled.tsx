import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
  Tailwind,
} from "@react-email/components";

interface BookingCanceledEmailProps {
  guestName: string;
  hostName: string;
  eventTypeName: string;
  startTime: Date | string;
  endTime: Date | string;
  timezone: string;
  canceledBy: "host" | "guest";
  cancellationReason?: string;
  rebookUrl?: string;
  productName?: string;
}

export function BookingCanceledEmail({
  guestName = "Guest",
  hostName = "Host",
  eventTypeName = "Meeting",
  startTime = new Date(),
  endTime = new Date(),
  timezone = "UTC",
  canceledBy = "host",
  cancellationReason,
  rebookUrl,
  productName = "Aznt.AI",
}: BookingCanceledEmailProps) {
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

  const canceledByText = canceledBy === "host" ? hostName : "you";
  const previewText = `Your ${eventTypeName} with ${hostName} has been canceled`;

  return (
    <Html>
      <Head />
      <Preview>{previewText}</Preview>
      <Tailwind>
        <Body className="bg-gray-100 font-sans py-10">
          <Container className="bg-white max-w-[600px] mx-auto rounded-lg shadow-lg overflow-hidden">
            {/* Header */}
            <Section className="bg-red-600 px-8 py-6">
              <Heading className="text-white text-xl font-bold m-0">
                Booking Canceled
              </Heading>
            </Section>

            {/* Content */}
            <Section className="px-8 py-6">
              <Text className="text-gray-700 text-base leading-relaxed">
                Hi {guestName},
              </Text>

              <Text className="text-gray-700 text-base leading-relaxed">
                Your {eventTypeName} with <strong>{hostName}</strong> has been
                canceled by {canceledByText}.
              </Text>

              {/* Canceled Meeting Details */}
              <Section className="bg-red-50 border border-red-100 rounded-lg p-6 my-6">
                <Text className="text-sm text-red-600 uppercase tracking-wide m-0 mb-4">
                  Canceled Meeting
                </Text>

                <Text className="text-gray-900 text-lg font-semibold m-0 mb-1 line-through opacity-60">
                  {eventTypeName}
                </Text>

                <Text className="text-gray-500 m-0 mb-2 line-through">
                  📅 {formattedDate}
                </Text>

                <Text className="text-gray-500 m-0 mb-2 line-through">
                  🕐 {formattedTime} ({timezone})
                </Text>

                {cancellationReason && (
                  <Section className="mt-4 pt-4 border-t border-red-100">
                    <Text className="text-sm text-gray-500 m-0 mb-1">
                      Reason:
                    </Text>
                    <Text className="text-gray-700 m-0 italic">
                      "{cancellationReason}"
                    </Text>
                  </Section>
                )}
              </Section>

              {/* Rebook CTA */}
              {rebookUrl && canceledBy === "host" && (
                <>
                  <Hr className="border-gray-200 my-6" />

                  <Text className="text-gray-700 text-base">
                    Would you like to schedule a new time?
                  </Text>

                  <Button
                    href={rebookUrl}
                    className="bg-indigo-600 text-white text-sm font-medium px-6 py-3 rounded-md mt-4"
                  >
                    Book a New Time
                  </Button>
                </>
              )}

              {canceledBy === "guest" && (
                <>
                  <Hr className="border-gray-200 my-6" />

                  <Text className="text-gray-700 text-base">
                    If you canceled by mistake, you can book a new time with {hostName}.
                  </Text>

                  {rebookUrl && (
                    <Button
                      href={rebookUrl}
                      className="bg-indigo-600 text-white text-sm font-medium px-6 py-3 rounded-md mt-4"
                    >
                      Book Again
                    </Button>
                  )}
                </>
              )}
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

export default BookingCanceledEmail;
