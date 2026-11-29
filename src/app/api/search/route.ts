import { NextRequest, NextResponse } from "next/server";
import { searchWall } from "@/lib/queries";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";
  if (!q.trim()) {
    return NextResponse.json({ territories: [], posters: [] });
  }

  try {
    const results = await searchWall(q);
    return NextResponse.json(results);
  } catch (error) {
    console.error("[Search API]", error);
    return NextResponse.json({ territories: [], posters: [] }, { status: 500 });
  }
}
