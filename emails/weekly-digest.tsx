import { Heading, Text, Section, Link, Button } from "@react-email/components";
import { EmailLayout } from "./layout";

export interface DigestTerritoryGroup {
  territoryName: string;
  territoryIcon: string;
  territorySlug: string;
  topPosters: Array<{
    rank: number;
    name: string;
    bountyFormatted: string;
    url: string;
  }>;
}

interface WeeklyDigestEmailProps {
  groups: DigestTerritoryGroup[];
  appUrl: string;
}

export function WeeklyDigestEmail({ groups, appUrl }: WeeklyDigestEmailProps) {
  return (
    <EmailLayout preview="This week's Most Wanted Top 3 across Bounty Wall territories">
      <Heading style={{ color: "#2B1B0E", fontSize: "20px", margin: "0 0 12px" }}>
        🤠 Weekly Bounty Wall Roundup
      </Heading>
      <Text style={{ margin: "0 0 16px" }}>
        Here are the Top 3 Most Wanted products across active territories this week:
      </Text>

      {groups.map((group) => (
        <Section
          key={group.territorySlug}
          style={{
            backgroundColor: "#E8D9B5",
            border: "1px solid #3A2616",
            borderRadius: "4px",
            padding: "12px 14px",
            marginBottom: "12px",
          }}
        >
          <Text style={{ fontWeight: "bold", margin: "0 0 8px", color: "#A63A1F" }}>
            {group.territoryIcon} {group.territoryName}
          </Text>
          {group.topPosters.map((p) => (
            <Text key={p.name} style={{ margin: "0 0 4px", fontSize: "13px" }}>
              #{p.rank}{" "}
              <Link href={p.url} style={{ color: "#2B1B0E", fontWeight: "bold" }}>
                {p.name}
              </Link>{" "}
              — <strong style={{ color: "#A63A1F" }}>{p.bountyFormatted}</strong>
            </Text>
          ))}
        </Section>
      ))}

      <Button
        href={appUrl}
        style={{
          backgroundColor: "#A63A1F",
          color: "#F5EDDA",
          padding: "12px 20px",
          borderRadius: "4px",
          fontWeight: "bold",
          textDecoration: "none",
          marginTop: "8px",
        }}
      >
        Explore the Full Wall
      </Button>
    </EmailLayout>
  );
}
