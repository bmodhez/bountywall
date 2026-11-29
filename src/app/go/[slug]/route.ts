import { NextRequest, NextResponse } from "next/server";
import { db, isDatabaseConfigured, isTestMode } from "@/lib/db";
import { clicks, posters } from "@/db/schema";
import { eq, and, gt, sql } from "drizzle-orm";
import { getPosterBySlug, invalidateWallCache } from "@/lib/queries";
import { hashIP } from "@/lib/utils";
import { clickRateLimit, checkRateLimit } from "@/lib/rate-limit";
import { readTestStore, writeTestStore } from "@/lib/test-store";
import crypto from "node:crypto";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const poster = await getPosterBySlug(slug);

  if (!poster || poster.status !== "live") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  try {
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    const rate = await checkRateLimit(clickRateLimit, `click:${ip}`, 30, 60_000);

    if (rate.success) {
      const ipHash = await hashIP(ip);
      const referrer = request.headers.get("referer") ?? null;
      const country = request.headers.get("x-vercel-ip-country") ?? null;
      const userAgent = request.headers.get("user-agent") ?? null;
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

      if (isTestMode()) {
        const store = readTestStore();
        const duplicate = store.clicks.some(
          (c) =>
            c.posterId === poster.id &&
            c.ipHash === ipHash &&
            new Date(c.createdAt) > oneHourAgo,
        );
        if (!duplicate) {
          store.clicks.push({
            id: crypto.randomUUID(),
            posterId: poster.id,
            ipHash,
            referrer,
            country,
            createdAt: new Date().toISOString(),
          });
          const p = store.posters.find((item) => item.id === poster.id);
          if (p) p.clickCount += 1;
          writeTestStore(store);
        }
      } else if (isDatabaseConfigured) {
        const [existing] = await db
          .select()
          .from(clicks)
          .where(
            and(
              eq(clicks.posterId, poster.id),
              eq(clicks.ipHash, ipHash),
              gt(clicks.createdAt, oneHourAgo),
            ),
          )
          .limit(1);

        if (!existing) {
          await db.insert(clicks).values({
            posterId: poster.id,
            referrer,
            country: country?.slice(0, 2) ?? null,
            ipHash,
            userAgent,
          });
          await db
            .update(posters)
            .set({ clickCount: sql`${posters.clickCount} + 1` })
            .where(eq(posters.id, poster.id));
          invalidateWallCache();
        }
      }
    }
  } catch (err) {
    console.error("[Go Redirect Click Error]", err);
  }

  return NextResponse.redirect(poster.url, { status: 302 });
}
