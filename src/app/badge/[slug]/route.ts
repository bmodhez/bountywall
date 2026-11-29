import { NextRequest, NextResponse } from "next/server";
import { getPosterBySlug, getPosterRank } from "@/lib/queries";
import { formatBounty } from "@/lib/ranking";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const cleanSlug = slug.replace(/\.svg$/i, "");
  const poster = await getPosterBySlug(cleanSlug);
  if (!poster || poster.status !== "live") {
    return new NextResponse("Not found", { status: 404 });
  }

  const rank = await getPosterRank(poster);
  const bounty = escapeXml(formatBounty(poster.currentBountyCents));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="40" viewBox="0 0 280 40" role="img" aria-label="Ranked #${rank} on Bounty Wall">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#E8D9B5"/>
      <stop offset="100%" stop-color="#D4C49E"/>
    </linearGradient>
  </defs>
  <rect width="280" height="40" rx="4" fill="url(#bg)" stroke="#3A2616" stroke-width="1.5"/>
  <text x="10" y="15" font-family="Georgia, serif" font-size="10" fill="#A63A1F" font-weight="bold" letter-spacing="1">WANTED</text>
  <text x="10" y="30" font-family="sans-serif" font-size="11" fill="#2B1B0E" font-weight="600">Ranked #${rank} on Bounty Wall</text>
  <text x="270" y="25" font-family="Georgia, serif" font-size="13" fill="#8A5E0B" text-anchor="end" font-weight="bold">${bounty}</text>
</svg>`;

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
