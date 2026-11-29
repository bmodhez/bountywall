import { NextRequest, NextResponse } from "next/server";
import { findLivePosterByUrl } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url") ?? "";
  if (!rawUrl.trim()) {
    return NextResponse.json({ existing: null });
  }

  try {
    const existing = await findLivePosterByUrl(rawUrl);
    return NextResponse.json(
      { existing },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[Lookup API]", error);
    return NextResponse.json({ existing: null });
  }
}
