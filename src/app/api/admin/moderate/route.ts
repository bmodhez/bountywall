import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { db, isDatabaseConfigured, isTestMode } from "@/lib/db";
import { posters, bountyPayments, events } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { getCurrentProfile } from "@/lib/auth";
import {
  getProviderByName,
  getRefundSettlementAmount,
} from "@/lib/payments";
import { readTestStore, writeTestStore } from "@/lib/test-store";
import { invalidateWallCache } from "@/lib/queries";
import { z } from "zod";

const moderateSchema = z.object({
  posterId: z.string().uuid(),
  action: z.enum(["approve", "reject", "toggle_sheriff_pick"]),
});

export async function POST(request: NextRequest) {
  try {
    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (profile.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const validation = moderateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const { posterId, action } = validation.data;
    const now = new Date();

    if (isTestMode()) {
      const store = readTestStore();
      const poster = store.posters.find((p) => p.id === posterId);
      if (!poster) {
        return NextResponse.json({ error: "Poster not found" }, { status: 404 });
      }

      if (action === "toggle_sheriff_pick") {
        poster.isSheriffPick = !poster.isSheriffPick;
        poster.updatedAt = now;
        writeTestStore(store);
        return NextResponse.json({ success: true, isSheriffPick: poster.isSheriffPick });
      }

      if (action === "approve") {
        poster.status = "live";
        poster.liveAt = poster.liveAt ?? now;
        poster.expiresAt = null;
        poster.updatedAt = now;
      } else {
        poster.status = "rejected";
        poster.updatedAt = now;
        const paid = store.payments.filter(
          (p) => p.posterId === poster.id && p.status === "paid",
        );
        for (const p of paid) {
          await getProviderByName(p.provider).refundPayment(
            p.providerPaymentId ?? p.providerOrderId ?? p.id,
            getRefundSettlementAmount(p.provider, p.metadata, p.amountCents),
            "Rejected by Bounty Wall moderation",
          );
          p.status = "refunded";
        }
        store.events.push({
          id: crypto.randomUUID(),
          type: "rejected",
          posterId: poster.id,
          territoryId: poster.territoryId,
          meta: { posterName: poster.name, reason: "admin_moderation", refunded: paid.length > 0 },
          createdAt: now,
        });
      }

      writeTestStore(store);
      return NextResponse.json({ success: true });
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json({ error: "Database not configured" }, { status: 503 });
    }

    const [poster] = await db
      .select()
      .from(posters)
      .where(eq(posters.id, posterId))
      .limit(1);

    if (!poster) {
      return NextResponse.json({ error: "Poster not found" }, { status: 404 });
    }

    if (action === "toggle_sheriff_pick") {
      const nextPick = !poster.isSheriffPick;
      await db
        .update(posters)
        .set({ isSheriffPick: nextPick, updatedAt: now })
        .where(eq(posters.id, posterId));
      invalidateWallCache();
      return NextResponse.json({ success: true, isSheriffPick: nextPick });
    }

    if (action === "approve") {
      await db
        .update(posters)
        .set({
          status: "live",
          liveAt: poster.liveAt ?? now,
          expiresAt: null,
          updatedAt: now,
        })
        .where(eq(posters.id, posterId));
      invalidateWallCache();
      return NextResponse.json({ success: true });
    }

    // Reject & trigger refund on paid payments
    const paidPayments = await db
      .select()
      .from(bountyPayments)
      .where(
        and(
          eq(bountyPayments.posterId, posterId),
          eq(bountyPayments.status, "paid"),
        ),
      )
      .orderBy(desc(bountyPayments.createdAt));

    let refundResult = null;
    for (const payment of paidPayments) {
      refundResult = await getProviderByName(payment.provider).refundPayment(
        payment.providerPaymentId ?? payment.providerOrderId ?? payment.id,
        getRefundSettlementAmount(payment.provider, payment.metadata, payment.amountCents),
        "Listing rejected by Bounty Wall moderation",
      );
      await db
        .update(bountyPayments)
        .set({
          status: "refunded",
          metadata: {
            ...(typeof payment.metadata === "object" && payment.metadata !== null
              ? payment.metadata
              : {}),
            refundResult,
          },
        })
        .where(eq(bountyPayments.id, payment.id));
    }

    await db
      .update(posters)
      .set({ status: "rejected", updatedAt: now })
      .where(eq(posters.id, posterId));

    await db.insert(events).values({
      type: "rejected",
      posterId,
      territoryId: poster.territoryId,
      meta: {
        posterName: poster.name,
        reason: "admin_moderation",
        refundedCount: paidPayments.length,
      },
    });

    invalidateWallCache();
    return NextResponse.json({
      success: true,
      refundedCount: paidPayments.length,
      manualRefundRequired: refundResult?.manualRequired ?? false,
    });
  } catch (error) {
    console.error("[Admin Moderate]", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
