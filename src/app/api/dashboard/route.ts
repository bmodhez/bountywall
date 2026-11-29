import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { getUserPosters, getPosterClicksOverTime } from "@/lib/queries";

export async function GET() {
  try {
    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userPosters = await getUserPosters(profile.id);

    const enriched = await Promise.all(
      userPosters.map(async (p) => ({
        ...p,
        clicksOverTime: await getPosterClicksOverTime(p.id, 7),
      })),
    );

    return NextResponse.json({ posters: enriched, role: profile.role });
  } catch (error) {
    console.error("[Dashboard API]", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
