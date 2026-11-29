import { Heading, Text, Section, Button } from "@react-email/components";
import { EmailLayout } from "./layout";

interface ReceiptEmailProps {
  posterName: string;
  territoryName: string;
  amountFormatted: string;
  paymentId: string;
  posterUrl: string;
}

export function ReceiptEmail({
  posterName,
  territoryName,
  amountFormatted,
  paymentId,
  posterUrl,
}: ReceiptEmailProps) {
  return (
    <EmailLayout preview={`Payment receipt for ${posterName} (${amountFormatted})`}>
      <Heading style={{ color: "#2B1B0E", fontSize: "20px", margin: "0 0 12px" }}>
        🧾 Bounty Payment Receipt
      </Heading>
      <Text style={{ margin: "0 0 12px" }}>
        Howdy! Your advertising bounty payment for <strong>{posterName}</strong> in{" "}
        <strong>{territoryName}</strong> has been confirmed.
      </Text>
      <Section
        style={{
          backgroundColor: "#E8D9B5",
          border: "1px solid #3A2616",
          padding: "14px",
          borderRadius: "4px",
          marginBottom: "16px",
        }}
      >
        <Text style={{ margin: "0 0 6px" }}>
          <strong>Amount Paid:</strong> {amountFormatted}
        </Text>
        <Text style={{ margin: "0 0 6px" }}>
          <strong>Transaction Ref:</strong> {paymentId}
        </Text>
        <Text style={{ margin: "0" }}>
          <strong>Type:</strong> Advertising Fee (permanent wall placement)
        </Text>
      </Section>
      <Button
        href={posterUrl}
        style={{
          backgroundColor: "#A63A1F",
          color: "#F5EDDA",
          padding: "12px 20px",
          borderRadius: "4px",
          fontWeight: "bold",
          textDecoration: "none",
        }}
      >
        View Your Wanted Poster
      </Button>
    </EmailLayout>
  );
}
