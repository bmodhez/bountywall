import { NextRequest, NextResponse } from "next/server";
import { db, isDatabaseConfigured, isTestMode } from "@/lib/db";
import { posters, territories } from "@/db/schema";
import { eq } from "drizzle-orm";
import { readTestStore } from "@/lib/test-store";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (isTestMode()) {
    const store = readTestStore();
    const poster = store.posters.find((p) => p.id === id);
    if (!poster) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const territory = store.territories.find((t) => t.id === poster.territoryId);
    return NextResponse.json({ poster: { ...poster, territory } });
  }

  if (!isDatabaseConfigured) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  const results = await db
    .select()
    .from(posters)
    .innerJoin(territories, eq(posters.territoryId, territories.id))
    .where(eq(posters.id, id))
    .limit(1);

  if (results.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    poster: { ...results[0].posters, territory: results[0].territories },
  });
}
