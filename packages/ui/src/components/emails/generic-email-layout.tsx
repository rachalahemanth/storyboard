import {
  Body,
  Container,
  Head,
  Html,
  Preview,
  Section,
  Text,
  Tailwind,
} from "@react-email/components";

interface GenericEmailLayoutProps {
  previewText?: string;
  children: React.ReactNode;
  productName?: string;
  supportEmail?: string;
  showFooter?: boolean;
}

const EmailLogo = ({ productName = "Aznt.AI" }: { productName?: string }) => {
  return (
    <div className="text-center mb-[20px]">
      <Text
        className="m-0"
        style={{
          fontSize: 28,
          fontWeight: 800,
          color: "#4F46E5",
          margin: 0,
          letterSpacing: -0.4,
        }}
      >
        {productName.toLowerCase()}
      </Text>
    </div>
  );
};

/**
 * Generic Email Layout Component
 *
 * Provides consistent branding, responsive design, and professional styling
 * for any email content loaded from the database.
 *
 * Usage:
 *   <GenericEmailLayout previewText="...">
 *     {database template content as HTML/JSX}
 *   </GenericEmailLayout>
 */
const GenericEmailLayout = (props: GenericEmailLayoutProps) => {
  const {
    previewText = "",
    children,
    productName = "Aznt.AI",
    supportEmail = "support@aznt.ai",
    showFooter = true,
  } = props;

  return (
    <Html lang="en" dir="ltr">
      <Tailwind>
        <Head />
        {previewText && <Preview>{previewText}</Preview>}

        <Body className="bg-[#F8FAFC] font-sans py-[40px]">
          <Container className="bg-white max-w-[600px] mx-auto rounded-lg shadow-lg p-[28px]">
            {/* Header */}
            <Section className="text-center mb-[24px]">
              <EmailLogo productName={productName} />
            </Section>

            {/* Main Content (from database) */}
            <Section className="mb-[20px]">
              {children}
            </Section>

            {/* Footer */}
            {showFooter && (
              <Section className="border-t border-[#E2E8F0] pt-[16px] text-center mt-[32px]">
                <Text className="text-[12px] text-[#94A3B8] m-0 mb-[6px]">
                  © {new Date().getFullYear()} {productName}. All rights reserved.
                </Text>
                <Text className="text-[12px] text-[#94A3B8] m-0 mb-[6px]">
                  Unleashing Human Potential, Amplifying Enterprise Impact
                </Text>
                {supportEmail && (
                  <Text className="text-[12px] text-[#94A3B8] m-0">
                    Need help? <span style={{ color: "#64748B" }}>{supportEmail}</span>
                  </Text>
                )}
              </Section>
            )}
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default GenericEmailLayout;
