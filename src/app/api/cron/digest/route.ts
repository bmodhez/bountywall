import { NextRequest, NextResponse } from "next/server";
import { db, isDatabaseConfigured } from "@/lib/db";
import { posters, profiles, territories } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { formatBounty } from "@/lib/ranking";
import { sendWeeklyDigestEmail } from "@/lib/email";
import { getAppUrl } from "@/lib/utils";
import type { DigestTerritoryGroup } from "@/emails/weekly-digest";

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  const requireAuth = Boolean(secret) || process.env.NODE_ENV === "production";
  if (requireAuth && (!secret || authHeader !== `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isDatabaseConfigured) {
    return NextResponse.json({ sent: 0, message: "Database not configured" });
  }

  try {
    const appUrl = getAppUrl();
    const allTerritories = await db
      .select()
      .from(territories)
      .orderBy(territories.sortOrder);

    const groups: DigestTerritoryGroup[] = [];
    for (const t of allTerritories) {
      const topThree = await db
        .select()
        .from(posters)
        .where(
          and(
            eq(posters.territoryId, t.id),
            eq(posters.status, "live"),
          ),
        )
        .orderBy(desc(posters.currentBountyCents), posters.liveAt)
        .limit(3);

      if (topThree.length > 0) {
        groups.push({
          territoryName: t.name,
          territoryIcon: t.icon,
          territorySlug: t.slug,
          topPosters: topThree.map((p, idx) => ({
            rank: idx + 1,
            name: p.name,
            bountyFormatted: formatBounty(p.currentBountyCents),
            url: `${appUrl}/poster/${p.slug}`,
          })),
        });
      }
    }

    if (groups.length === 0) {
      return NextResponse.json({ sent: 0, message: "No active posters for digest" });
    }

    const recipients = await db.select({ email: profiles.email }).from(profiles);
    const uniqueEmails = Array.from(
      new Set(recipients.map((r) => r.email).filter((e) => e && e.includes("@"))),
    );

    let sent = 0;
    for (const email of uniqueEmails) {
      const ok = await sendWeeklyDigestEmail({ to: email, groups });
      if (ok) sent += 1;
    }

    return NextResponse.json({ sent, territoriesIncluded: groups.length });
  } catch (error) {
    console.error("[Cron: Digest]", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
