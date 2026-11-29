import { Heading, Text, Section, Button } from "@react-email/components";
import { EmailLayout } from "./layout";

interface PosterLiveEmailProps {
  posterName: string;
  territoryName: string;
  rank: number;
  bountyFormatted: string;
  posterUrl: string;
  badgeUrl: string;
}

export function PosterLiveEmail({
  posterName,
  territoryName,
  rank,
  bountyFormatted,
  posterUrl,
  badgeUrl,
}: PosterLiveEmailProps) {
  return (
    <EmailLayout preview={`${posterName} is LIVE at #${rank} in ${territoryName}!`}>
      <Heading style={{ color: "#A63A1F", fontSize: "22px", margin: "0 0 12px" }}>
        🎯 WANTED POSTER IS LIVE!
      </Heading>
      <Text style={{ margin: "0 0 12px" }}>
        <strong>{posterName}</strong> is now pinned to the <strong>{territoryName}</strong> wall
        at <strong>#{rank}</strong> with a bounty of <strong>{bountyFormatted}</strong>.
      </Text>
      <Text style={{ margin: "0 0 16px" }}>
        Your listing is permanently pinned on the wall and ranked by bounty. Share your poster or embed your badge on your site to drive more traffic!
      </Text>
      <Section style={{ marginBottom: "16px" }}>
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
          See Your Poster on the Wall
        </Button>
      </Section>
      <Text style={{ fontSize: "12px", color: "#5A3E26", margin: "0" }}>
        Embeddable badge URL: {badgeUrl}
      </Text>
    </EmailLayout>
  );
}
