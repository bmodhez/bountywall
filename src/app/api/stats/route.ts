import { NextResponse } from "next/server";
import { isTestMode } from "@/lib/db";
import { getGlobalStats } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const stats = await getGlobalStats();
    return NextResponse.json(stats, {
      headers: isTestMode()
        ? { "Cache-Control": "no-store" }
        : { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=60" },
    });
  } catch (error) {
    console.error("[Stats API]", error);
    return NextResponse.json({
      totalPosters: 0,
      totalBountyCents: 0,
      totalClicks: 0,
      totalVisitors: 0,
    });
  }
}
