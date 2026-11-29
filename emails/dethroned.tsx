import { Heading, Text, Button } from "@react-email/components";
import { EmailLayout } from "./layout";

interface DethronedEmailProps {
  posterName: string;
  challengerName: string;
  territoryName: string;
  challengerBountyFormatted: string;
  reclaimAmountFormatted: string;
  reclaimUrl: string;
}

export function DethronedEmail({
  posterName,
  challengerName,
  territoryName,
  challengerBountyFormatted,
  reclaimAmountFormatted,
  reclaimUrl,
}: DethronedEmailProps) {
  return (
    <EmailLayout preview={`DETHRONED! ${challengerName} took #1 in ${territoryName}`}>
      <Heading style={{ color: "#A63A1F", fontSize: "22px", margin: "0 0 12px" }}>
        👑 DETHRONED IN {territoryName.toUpperCase()}!
      </Heading>
      <Text style={{ margin: "0 0 12px" }}>
        <strong>{challengerName}</strong> just posted a bounty of{" "}
        <strong>{challengerBountyFormatted}</strong> and knocked <strong>{posterName}</strong>{" "}
        off the #1 Most Wanted spot in <strong>{territoryName}</strong>.
      </Text>
      <Text style={{ margin: "0 0 16px" }}>
        Want the crown back? Top up your poster so your total hits{" "}
        <strong>{reclaimAmountFormatted}</strong> and reclaim #1!
      </Text>
      <Button
        href={reclaimUrl}
        style={{
          backgroundColor: "#A63A1F",
          color: "#F5EDDA",
          padding: "12px 20px",
          borderRadius: "4px",
          fontWeight: "bold",
          textDecoration: "none",
        }}
      >
        Reclaim #1 Spot
      </Button>
    </EmailLayout>
  );
}
