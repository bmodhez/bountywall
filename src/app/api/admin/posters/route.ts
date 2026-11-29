import { NextResponse } from "next/server";
import { db, isDatabaseConfigured, isTestMode } from "@/lib/db";
import { posters, territories, profiles } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getCurrentProfile } from "@/lib/auth";
import { readTestStore } from "@/lib/test-store";

export async function GET() {
  try {
    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (profile.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (isTestMode()) {
      const store = readTestStore();
      const tMap = new Map(store.territories.map((t) => [t.id, t]));
      const pMap = new Map(store.profiles.map((p) => [p.id, p]));
      const formatted = store.posters
        .slice()
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((p) => ({
          ...p,
          territory: tMap.get(p.territoryId),
          owner: { email: pMap.get(p.ownerId)?.email ?? "unknown" },
        }));
      return NextResponse.json({ posters: formatted });
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json({ posters: [] });
    }

    const results = await db
      .select()
      .from(posters)
      .innerJoin(territories, eq(posters.territoryId, territories.id))
      .innerJoin(profiles, eq(posters.ownerId, profiles.id))
      .orderBy(desc(posters.createdAt));

    return NextResponse.json({
      posters: results.map((r) => ({
        ...r.posters,
        territory: r.territories,
        owner: { email: r.profiles.email },
      })),
    });
  } catch (error) {
    console.error("[Admin API]", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
