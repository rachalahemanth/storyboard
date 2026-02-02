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

interface ForgotPasswordEmailProps {
  username: string
  resetUrl: string
  userEmail: string
  
  productName?: string // defaults to "Aznt.AI"
  expiresAt?: string // optional expiry display string (e.g., "24 hours")
  supportEmail?: string // optional support email for footer
  companyAddress?: string // optional physical address for compliance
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

const ForgotPasswordEmail = (props: ForgotPasswordEmailProps) => {
  const {
    username,
    resetUrl,
    userEmail,
    productName = "AzntAI",
    expiresAt = "24 hours",
    supportEmail = "support@aznt.ai",
    companyAddress,
  } = props

  const previewText = `Reset your password for ${productName}`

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
                  backgroundColor: "#FEF3C7", // amber-100
                  color: "#92400E", // amber-800
                  borderRadius: 9999,
                  padding: "4px 10px",
                  fontSize: 12,
                  fontWeight: 600,
                }}
                aria-label="Email type"
              >
                Password Reset
              </div>
            </Section>

            {/* Title */}
            <Section className="text-center mb-[16px]">
              <Heading className="text-[26px] font-extrabold text-[#0F172A] leading-tight m-0">
                Reset Your Password
              </Heading>
              <Text className="text-[15px] text-[#475569] m-0 mt-[6px]">
                We received a request to reset your password.
              </Text>
            </Section>

            {/* Main Copy */}
            <Section className="mb-[20px]">
              <Text className="text-[15px] text-[#334155] m-0 mb-[12px]">Hi {username},</Text>
              <Text className="text-[15px] text-[#334155] m-0 mb-[12px]">
                We received a password reset request for your account associated with{" "}
                <strong>{userEmail}</strong>.
              </Text>
              <Text className="text-[15px] text-[#334155] m-0 mb-[12px]">
                Click the button below to create a new password. This link will expire in{" "}
                <strong>{expiresAt}</strong> for security reasons.
              </Text>
            </Section>

            {/* CTA */}
            <Section className="text-center mb-[20px]">
              <Button
                href={resetUrl}
                aria-label={`Reset password for ${productName}`}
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
                Reset Password
              </Button>
            </Section>

            {/* Raw Link Fallback */}
            <Section className="mb-[20px]">
              <Text className="text-[13px] text-[#64748B] m-0 mb-[6px]">
                If the button doesn't work, copy and paste this link into your browser:
              </Text>
              <Text className="text-[13px] m-0 break-all">
                <Link href={resetUrl} className="underline" style={{ color: "#4F46E5" }}>
                  {resetUrl}
                </Link>
              </Text>
            </Section>

            {/* Account Details */}
            <Section className="border-t border-[#E2E8F0] pt-[16px] mb-[8px]">
              <Text className="text-[13px] text-[#64748B] m-0 mb-[6px]">
                <strong>Account:</strong> {userEmail}
              </Text>
              <Text className="text-[13px] text-[#64748B] m-0 mb-[6px]">
                <strong>Username:</strong> {username}
              </Text>
              <Text className="text-[13px] text-[#64748B] m-0">
                <strong>Link expires in:</strong> {expiresAt}
              </Text>
            </Section>

            {/* Security Tip */}
            <Section className="bg-[#F1F5F9] rounded-md p-[12px] mb-[8px]">
              <Text className="text-[12px] text-[#475569] m-0">
                <strong>Security tip:</strong> If you didn't request this password reset, please ignore this
                email. Your password will remain unchanged. Never share this link with anyone.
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

export default ForgotPasswordEmail
