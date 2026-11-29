import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Text,
  Hr,
  Link,
} from "@react-email/components";
import type { ReactNode } from "react";

interface EmailLayoutProps {
  preview: string;
  children: ReactNode;
}

export function EmailLayout({ preview, children }: EmailLayoutProps) {
  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <Section style={headerStyle}>
            <Text style={brandStyle}>🤠 BOUNTY WALL</Text>
            <Text style={subBrandStyle}>WANTED POSTER DISPATCH</Text>
          </Section>

          <Section style={contentStyle}>{children}</Section>

          <Hr style={hrStyle} />
          <Section style={footerStyle}>
            <Text style={footerTextStyle}>
              Bounty Wall ·{" "}
              <Link href="https://bountywall.lol" style={linkStyle}>
                bountywall.lol
              </Link>
            </Text>
            <Text style={footerMutedStyle}>
              Bounties are advertising fees paid by product owners. Nothing is paid out to users.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

const bodyStyle = {
  backgroundColor: "#E8D9B5",
  fontFamily: "DM Sans, -apple-system, BlinkMacSystemFont, sans-serif",
  padding: "24px 0",
};

const containerStyle = {
  backgroundColor: "#F5EDDA",
  border: "2px solid #3A2616",
  borderRadius: "4px",
  maxWidth: "560px",
  margin: "0 auto",
  padding: "24px",
};

const headerStyle = {
  textAlign: "center" as const,
  borderBottom: "2px solid #3A2616",
  paddingBottom: "16px",
  marginBottom: "20px",
};

const brandStyle = {
  fontSize: "24px",
  fontWeight: "bold",
  color: "#A63A1F",
  letterSpacing: "2px",
  margin: "0",
};

const subBrandStyle = {
  fontSize: "11px",
  color: "#5A3E26",
  letterSpacing: "3px",
  margin: "4px 0 0",
};

const contentStyle = {
  color: "#2B1B0E",
  fontSize: "15px",
  lineHeight: "24px",
};

const hrStyle = {
  borderColor: "#D4C49E",
  margin: "24px 0 16px",
};

const footerStyle = {
  textAlign: "center" as const,
};

const footerTextStyle = {
  fontSize: "12px",
  color: "#5A3E26",
  margin: "0 0 4px",
};

const footerMutedStyle = {
  fontSize: "11px",
  color: "#7A6248",
  margin: "0",
};

const linkStyle = {
  color: "#A63A1F",
  textDecoration: "underline",
};
