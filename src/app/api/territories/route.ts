import { NextResponse } from "next/server";
import { getAllTerritories, getTopBountyByTerritorySlug } from "@/lib/queries";

export async function GET() {
  try {
    const [territories, topBounties] = await Promise.all([
      getAllTerritories(),
      getTopBountyByTerritorySlug(),
    ]);
    return NextResponse.json({ territories, topBounties });
  } catch (error) {
    console.error("[Territories API]", error);
    return NextResponse.json({ territories: [], topBounties: {} });
  }
}
