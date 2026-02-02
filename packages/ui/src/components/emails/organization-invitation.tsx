import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Text,
  Tailwind,
} from "@react-email/components"

interface OrganizationInvitationEmailProps {
  email: string
  invitedByUsername: string
  invitedByEmail: string
  teamName: string
  inviteLink: string

  productName?: string
  expiresAt?: string
  declineLink?: string
  supportEmail?: string 
  companyAddress?: string
}

const EmailLogo = ({ productName = "Aznt.AI" }: { productName?: string }) => {
  return (
    <div className="text-center mb-[20px]">
      <Text
        className="m-0"
        style={{
          fontSize: 28,
          fontWeight: 800,
          color: "#4F46E5", // indigo-600
          margin: 0,
          letterSpacing: -0.4,
        }}
      >
        {productName.toLowerCase()}
      </Text>
      <Text className="sr-only m-0" style={{ margin: 0, fontSize: 0, lineHeight: "0" }}>
        {productName}
      </Text>
    </div>
  )
}

const OrganizationInvitationEmail = (props: OrganizationInvitationEmailProps) => {
  const {
    email,
    invitedByUsername,
    invitedByEmail,
    teamName,
    inviteLink,
    productName = "AzntAI",
    expiresAt,
    declineLink,
    supportEmail,
    companyAddress,
  } = props

  const previewText = `You’ve been invited to join ${teamName} on ${productName}`
  const hasExpiry = Boolean(expiresAt)

  return (
    <Html lang="en" dir="ltr">
      <Tailwind>
        <Head />
        <Preview>{previewText}</Preview>

        <Body className="bg-[#F8FAFC] font-sans py-[40px]">
          <Container className="bg-white max-w-[600px] mx-auto rounded-lg shadow-lg p-[28px]">
            {/* Header */}
            <Section className="text-center mb-[8px]">
              <EmailLogo productName={productName} />
              <div
                style={{
                  display: "inline-block",
                  backgroundColor: "#EEF2FF", // indigo-50
                  color: "#4338CA", // indigo-700
                  borderRadius: 9999,
                  padding: "4px 10px",
                  fontSize: 12,
                  fontWeight: 600,
                }}
                aria-label="Invitation type"
              >
                Team invitation
              </div>
            </Section>

            {/* Title */}
            <Section className="text-center mb-[16px]">
              <Heading className="text-[26px] font-extrabold text-[#0F172A] leading-tight m-0">
                You’re invited to join {teamName}
              </Heading>
              <Text className="text-[15px] text-[#475569] m-0 mt-[6px]">
                Collaborate with your team on {productName}.
              </Text>
            </Section>

            {/* Main Copy */}
            <Section className="mb-[20px]">
              <Text className="text-[15px] text-[#334155] m-0 mb-[12px]">Hi{email ? ` ${email}` : ""},</Text>
              <Text className="text-[15px] text-[#334155] m-0 mb-[12px]">
                <strong>{invitedByUsername}</strong> ({invitedByEmail}) has invited you to join{" "}
                <strong>{teamName}</strong> on {productName}.
              </Text>
              {hasExpiry ? (
                <Text className="text-[14px] text-[#6B7280] m-0 mb-[16px]">
                  This invitation expires on <strong>{expiresAt}</strong>.
                </Text>
              ) : null}
            </Section>

            {/* Benefits (concise, scannable) */}
            <Section className="mb-[24px]">
              <Text className="text-[14px] text-[#475569] m-0 mb-[8px]">Once you accept, you can:</Text>
              <ul
                style={{
                  paddingLeft: 18,
                  margin: 0,
                  color: "#334155",
                  fontSize: 14,
                  lineHeight: "22px",
                }}
              >
                <li>Access shared projects and resources</li>
                <li>Collaborate with teammates in one workspace</li>
                <li>Manage permissions and roles as needed</li>
              </ul>
            </Section>

            {/* CTA */}
            <Section className="text-center mb-[20px]">
              <Button
                href={inviteLink}
                aria-label={`Accept invitation to join ${teamName} on ${productName}`}
                className="no-underline inline-block"
                style={{
                  backgroundColor: "#4F46E5", // indigo-600
                  color: "#FFFFFF",
                  padding: "12px 20px",
                  borderRadius: 8,
                  fontSize: 16,
                  fontWeight: 600,
                  display: "inline-block",
                }}
              >
                Accept Invitation
              </Button>
              {declineLink ? (
                <div className="mt-[12px]">
                  <Link href={declineLink} className="underline" style={{ color: "#64748B", fontSize: 13 }}>
                    Decline invitation
                  </Link>
                </div>
              ) : null}
            </Section>

            {/* Raw Link Fallback */}
            <Section className="mb-[20px]">
              <Text className="text-[13px] text-[#64748B] m-0 mb-[6px]">
                If the button doesn’t work, copy and paste this link into your browser:
              </Text>
              <Text className="text-[13px] m-0 break-all">
                <Link href={inviteLink} className="underline" style={{ color: "#4F46E5" }}>
                  {inviteLink}
                </Link>
              </Text>
            </Section>

            {/* Invitation Details */}
            <Section className="border-t border-[#E2E8F0] pt-[16px] mb-[8px]">
              <Text className="text-[13px] text-[#64748B] m-0 mb-[6px]">
                <strong>Organization:</strong> {teamName}
              </Text>
              <Text className="text-[13px] text-[#64748B] m-0 mb-[6px]">
                <strong>Invited by:</strong> {invitedByUsername} ({invitedByEmail})
              </Text>
              <Text className="text-[13px] text-[#64748B] m-0 mb-[6px]">
                <strong>Your email:</strong> {email}
              </Text>
              {hasExpiry ? (
                <Text className="text-[13px] text-[#64748B] m-0">
                  <strong>Expires:</strong> {expiresAt}
                </Text>
              ) : null}
            </Section>

            {/* Security Tip */}
            <Section className="bg-[#F1F5F9] rounded-md p-[12px] mb-[8px]">
              <Text className="text-[12px] text-[#475569] m-0">
                Security tip: Only accept invitations you’re expecting. If you didn’t request this, you can safely
                ignore this email.
              </Text>
            </Section>

            {/* Footer */}
            <Section className="border-t border-[#E2E8F0] pt-[16px] text-center">
              <Text className="text-[12px] text-[#94A3B8] m-0 mb-[6px]">
                © {new Date().getFullYear()} {productName}. All rights reserved.
              </Text>
              <Text className="text-[12px] text-[#94A3B8] m-0 mb-[6px]">
                Autonomous AI Agents for Enterprise Workflows
              </Text>
              {supportEmail ? (
                <Text className="text-[12px] text-[#94A3B8] m-0">
                  Need help?{" "}
                  <Link href={`mailto:${supportEmail}`} className="underline" style={{ color: "#64748B" }}>
                    {supportEmail}
                  </Link>
                </Text>
              ) : null}
              {companyAddress ? (
                <Text className="text-[11px] text-[#94A3B8] m-0 mt-[8px]">{companyAddress}</Text>
              ) : null}
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}

export default OrganizationInvitationEmail
