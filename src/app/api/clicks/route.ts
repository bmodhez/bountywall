import { NextRequest, NextResponse } from "next/server";
import { db, isDatabaseConfigured, isTestMode } from "@/lib/db";
import { clicks, posters } from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { clickSchema } from "@/lib/validations";
import { invalidateWallCache } from "@/lib/queries";
import { hashIP } from "@/lib/utils";
import { clickRateLimit, checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { readTestStore, writeTestStore } from "@/lib/test-store";
import crypto from "node:crypto";

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    const rate = await checkRateLimit(clickRateLimit, `click:${ip}`, 30, 60_000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "Rate limited" },
        { status: 429, headers: rateLimitHeaders(rate) },
      );
    }

    const body = await request.json();
    const validation = clickSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const { posterId, referrer } = validation.data;
    const ipHash = await hashIP(ip);
    const country = request.headers.get("x-vercel-ip-country") ?? null;
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    if (isTestMode()) {
      const store = readTestStore();
      const duplicate = store.clicks.some(
        (c) =>
          c.posterId === posterId &&
          c.ipHash === ipHash &&
          new Date(c.createdAt) > oneHourAgo,
      );
      if (duplicate) {
        return NextResponse.json({ tracked: false, reason: "duplicate" });
      }
      store.clicks.push({
        id: crypto.randomUUID(),
        posterId,
        ipHash,
        referrer: referrer ?? null,
        country,
        createdAt: new Date().toISOString(),
      });
      const p = store.posters.find((item) => item.id === posterId);
      if (p) p.clickCount += 1;
      writeTestStore(store);
      return NextResponse.json({ tracked: true });
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json({ tracked: false, reason: "no_database" });
    }

    const [existing] = await db
      .select()
      .from(clicks)
      .where(
        and(
          eq(clicks.posterId, posterId),
          eq(clicks.ipHash, ipHash),
          sql`${clicks.createdAt} > ${oneHourAgo}`,
        ),
      )
      .limit(1);

    if (existing) {
      return NextResponse.json({ tracked: false, reason: "duplicate" });
    }

    await db.insert(clicks).values({
      posterId,
      referrer: referrer ?? null,
      country: country?.slice(0, 2) ?? null,
      ipHash,
      userAgent: request.headers.get("user-agent") ?? null,
    });
    await db
      .update(posters)
      .set({ clickCount: sql`${posters.clickCount} + 1` })
      .where(eq(posters.id, posterId));
    invalidateWallCache();

    return NextResponse.json({ tracked: true });
  } catch (error) {
    console.error("[Clicks API]", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
