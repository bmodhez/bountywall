import { ImageResponse } from "@vercel/og";
import { NextRequest } from "next/server";
import { getPosterBySlug, getPosterRank } from "@/lib/queries";
import { formatBounty } from "@/lib/ranking";
import { getAppUrl } from "@/lib/utils";

// Node runtime allows querying Postgres/Drizzle directly for dynamic OG generation
export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const poster = await getPosterBySlug(slug);

  if (!poster || poster.status !== "live") {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#E8D9B5",
            fontFamily: "serif",
            color: "#2B1B0E",
          }}
        >
          <div style={{ display: "flex", fontSize: 60 }}>
            WANTED — Poster Not Found
          </div>
        </div>
      ),
      { width: 1200, height: 630 },
    );
  }

  const rank = await getPosterRank(poster);
  const rankLabel = `RANK #${rank} IN ${poster.territory.name.toUpperCase()}`;
  const bountyLabel = `${formatBounty(poster.currentBountyCents)} BOUNTY`;
  const host = new URL(getAppUrl()).host;
  const urlLabel = `${host}/poster/${poster.slug}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#E8D9B5",
          fontFamily: "serif",
          color: "#2B1B0E",
          padding: 48,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            border: "6px solid #3A2616",
            backgroundColor: "#F5EDDA",
            padding: "36px 56px",
            width: "94%",
            height: "88%",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 68,
              color: "#A63A1F",
              letterSpacing: "0.18em",
              fontWeight: 900,
              marginBottom: 8,
            }}
          >
            WANTED
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 22,
              color: "#3A2616",
              marginBottom: 20,
              fontWeight: 700,
            }}
          >
            {rankLabel}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 52,
              color: "#2B1B0E",
              fontWeight: 800,
              marginBottom: 10,
              textAlign: "center",
            }}
          >
            {poster.name}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 24,
              color: "#5A3E26",
              marginBottom: 28,
              textAlign: "center",
            }}
          >
            {poster.tagline}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 56,
              color: "#C9962B",
              fontWeight: 900,
              marginBottom: 8,
            }}
          >
            {bountyLabel}
          </div>
          <div style={{ display: "flex", fontSize: 18, color: "#5A3E26" }}>
            {urlLabel}
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
