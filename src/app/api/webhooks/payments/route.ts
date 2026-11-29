import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { db, isDatabaseConfigured, isTestMode } from "@/lib/db";
import { posters, bountyPayments, events, profiles, territories } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import {
  getProviderByName,
  getRefundSettlementAmount,
  getWebhookProvider,
} from "@/lib/payments";
import {
  MIN_BOUNTY_CENTS,
  wouldDethrone,
} from "@/lib/ranking";
import {
  sendReceiptEmail,
  sendPosterLiveEmail,
  sendDethronedEmail,
} from "@/lib/email";
import { readTestStore, writeTestStore } from "@/lib/test-store";
import { getSettlementPaiseFromMetadata } from "@/lib/fx";
import { invalidateWallCache } from "@/lib/queries";

const PAID_WEBHOOK_EVENTS = new Set([
  "RECONCILED",
  "SUCCESS",
  "PAYMENT.SUCCEEDED",
]);

const FAILED_WEBHOOK_EVENTS = new Set([
  "FAILED",
  "EXPIRED",
  "CANCELLED",
  "PAYMENT.FAILED",
  "PAYMENT.CANCELLED",
]);

function isPaidAmountMatching(
  payload: Record<string, unknown>,
  metadata: unknown,
  fallbackUsdCents: number,
): boolean {
  // Dodo Payments webhook shape: { type: "payment.succeeded", data: { total_amount: 1700, currency: "USD" } }
  if (payload.data && typeof payload.data === "object") {
    const data = payload.data as Record<string, unknown>;
    if (data.total_amount !== undefined && data.total_amount !== null) {
      const totalSmallestUnit = Number(data.total_amount);
      if (!Number.isFinite(totalSmallestUnit) || totalSmallestUnit <= 0) {
        return false;
      }
      if (String(data.currency ?? "USD").toUpperCase() === "USD") {
        return Math.abs(totalSmallestUnit - fallbackUsdCents) <= 1;
      }
      // Localized adaptive currency on Dodo: non-zero positive charge validated by Standard Webhooks HMAC
      return true;
    }
  }

  // YouPI-PG webhook shape: { amount: 860 } in INR rupees
  const payloadAmount = payload.amount;
  if (payloadAmount === undefined || payloadAmount === null) return true;
  const paidRupees = Number(payloadAmount);
  if (!Number.isFinite(paidRupees) || paidRupees <= 0) return false;
  if (metadata && typeof metadata === "object") {
    const rec = metadata as Record<string, unknown>;
    if (rec.inrRupees !== undefined || rec.inrPaise !== undefined) {
      const expectedRupees =
        getSettlementPaiseFromMetadata(metadata, fallbackUsdCents) / 100;
      return Math.abs(paidRupees - expectedRupees) <= 1;
    }
  }
  return true;
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const headers: Record<string, string> = {};
    request.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });

    const provider = getWebhookProvider(headers);
    const verification = await provider.verifyWebhook(rawBody, headers);
    if (!verification.valid) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const { eventType, providerOrderId, providerPaymentId, payload } = verification;
    const normalizedEvent = eventType.toUpperCase();

    // ─── Test Mode Path ──────────────────────────────────
    if (isTestMode()) {
      const store = readTestStore();

      if (providerPaymentId) {
        const dup = store.payments.find(
          (p) => p.providerPaymentId === providerPaymentId && p.status === "paid",
        );
        if (dup) {
          return NextResponse.json({ received: true, duplicate: true });
        }
      }

      const payment = store.payments.find(
        (p) => p.providerOrderId === providerOrderId,
      );
      if (!payment) {
        return NextResponse.json({ error: "Payment not found" }, { status: 404 });
      }
      if (payment.status === "paid") {
        return NextResponse.json({ received: true, duplicate: true });
      }

      const poster = store.posters.find((p) => p.id === payment.posterId);
      if (!poster) {
        return NextResponse.json({ error: "Poster not found" }, { status: 404 });
      }

      if (PAID_WEBHOOK_EVENTS.has(normalizedEvent)) {
        const now = new Date();
        const isTopUp = payment.paymentType === "topup" || payment.paymentType === "renew";
        const effectiveBounty = isTopUp
          ? poster.currentBountyCents + payment.amountCents
          : poster.currentBountyCents;

        // Server-side race validation at webhook time
        const currentTop = store.posters
          .filter(
            (p) =>
              p.territoryId === poster.territoryId &&
              p.status === "live" &&
              p.id !== poster.id,
          )
          .sort((a, b) => b.currentBountyCents - a.currentBountyCents)[0];

        if (
          !isPaidAmountMatching(
            payload,
            payment.metadata,
            payment.amountCents,
          )
        ) {
          payment.status = "failed";
          if (!isTopUp) poster.status = "rejected";
          writeTestStore(store);
          return NextResponse.json(
            { error: "Settlement amount mismatch" },
            { status: 400 },
          );
        }

        if (
          !isTopUp &&
          effectiveBounty < MIN_BOUNTY_CENTS
        ) {
          payment.status = "refunded";
          poster.status = "rejected";
          await getProviderByName(payment.provider).refundPayment(
            providerPaymentId ?? providerOrderId,
            getRefundSettlementAmount(payment.provider, payment.metadata, payment.amountCents),
            "Below minimum bounty",
          );
          writeTestStore(store);
          return NextResponse.json({ received: true, status: "race_rejected" });
        }

        if (
          payment.targetRank === 1 &&
          currentTop &&
          effectiveBounty <= currentTop.currentBountyCents
        ) {
          payment.status = "refunded";
          if (!isTopUp) poster.status = "rejected";
          await getProviderByName(payment.provider).refundPayment(
            providerPaymentId ?? providerOrderId,
            getRefundSettlementAmount(payment.provider, payment.metadata, payment.amountCents),
            "Outbid before confirmation",
          );
          writeTestStore(store);
          return NextResponse.json({ received: true, status: "race_rejected" });
        }

        payment.status = "paid";
        payment.providerPaymentId = providerPaymentId ?? null;
        payment.metadata = {
          ...(payment.metadata ?? {}),
          ...payload,
        };

        const dethroned = wouldDethrone(
          effectiveBounty,
          currentTop?.currentBountyCents ?? null,
        );
        const becameTopOne = !currentTop || dethroned;

        poster.currentBountyCents = effectiveBounty;
        poster.totalPaidCents += payment.amountCents;
        poster.status = "live";
        if (!poster.liveAt) poster.liveAt = now;
        poster.expiresAt = null;
        poster.expiryReminderSentAt = null;
        if (becameTopOne) poster.wasTopOne = true;
        poster.updatedAt = now;

        store.events.push({
          id: crypto.randomUUID(),
          type: isTopUp ? (payment.paymentType === "renew" ? "renewed" : "topped_up") : "claimed",
          posterId: poster.id,
          territoryId: poster.territoryId,
          meta: {
            posterName: poster.name,
            bountyCents: effectiveBounty,
          },
          createdAt: now,
        });

        if (dethroned && currentTop) {
          store.events.push({
            id: crypto.randomUUID(),
            type: "dethroned",
            posterId: poster.id,
            territoryId: poster.territoryId,
            meta: {
              posterName: poster.name,
              bountyCents: effectiveBounty,
              dethronedPosterId: currentTop.id,
              dethronedPosterName: currentTop.name,
            },
            createdAt: now,
          });
        }

        writeTestStore(store);
        return NextResponse.json({ received: true, status: "paid" });
      }

      if (FAILED_WEBHOOK_EVENTS.has(normalizedEvent)) {
        payment.status = "failed";
        if (poster.status === "pending") poster.status = "rejected";
        writeTestStore(store);
        return NextResponse.json({ received: true, status: "failed" });
      }

      return NextResponse.json({ received: true, status: "pending" });
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json({ error: "Database not configured" }, { status: 503 });
    }

    // ─── Production Postgres Path ────────────────────────
    if (providerPaymentId) {
      const [existing] = await db
        .select()
        .from(bountyPayments)
        .where(eq(bountyPayments.providerPaymentId, providerPaymentId))
        .limit(1);

      if (existing && existing.status === "paid") {
        return NextResponse.json({ received: true, duplicate: true });
      }
    }

    const [payment] = await db
      .select()
      .from(bountyPayments)
      .where(eq(bountyPayments.providerOrderId, providerOrderId))
      .limit(1);

    if (!payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    if (payment.status === "paid") {
      return NextResponse.json({ received: true, duplicate: true });
    }

    // YouPI-PG OBSERVED_SUCCESS is NOT reconciled yet — log observation only
    if (normalizedEvent === "OBSERVED_SUCCESS" || normalizedEvent === "MANUAL_REVIEW") {
      await db
        .update(bountyPayments)
        .set({
          providerPaymentId: providerPaymentId ?? payment.providerPaymentId,
          metadata: payload,
        })
        .where(eq(bountyPayments.id, payment.id));

      return NextResponse.json({
        received: true,
        status: normalizedEvent.toLowerCase(),
      });
    }

    if (PAID_WEBHOOK_EVENTS.has(normalizedEvent)) {
      const now = new Date();
      const [poster] = await db
        .select()
        .from(posters)
        .where(eq(posters.id, payment.posterId))
        .limit(1);

      if (!poster) {
        return NextResponse.json({ error: "Poster not found" }, { status: 404 });
      }

      const isTopUp =
        payment.paymentType === "topup" || payment.paymentType === "renew";
      const effectiveBounty = isTopUp
        ? poster.currentBountyCents + payment.amountCents
        : poster.currentBountyCents;

      // Re-validate rank & minimum bounty server-side at webhook time to reject races
      const [currentTop] = await db
        .select()
        .from(posters)
        .where(
          and(
            eq(posters.territoryId, poster.territoryId),
            eq(posters.status, "live"),
          ),
        )
        .orderBy(desc(posters.currentBountyCents), posters.liveAt)
        .limit(1);

      const outbidRace =
        payment.targetRank === 1 &&
        currentTop &&
        currentTop.id !== poster.id &&
        effectiveBounty <= currentTop.currentBountyCents;

      if (
        !isPaidAmountMatching(
          payload,
          payment.metadata,
          payment.amountCents,
        )
      ) {
        await db
          .update(bountyPayments)
          .set({ status: "failed", metadata: { ...((typeof payment.metadata === "object" && payment.metadata !== null) ? payment.metadata : {}), ...payload, amountMismatch: true } })
          .where(eq(bountyPayments.id, payment.id));

        return NextResponse.json(
          { error: "Settlement amount mismatch" },
          { status: 400 },
        );
      }

      if ((!isTopUp && effectiveBounty < MIN_BOUNTY_CENTS) || outbidRace) {
        await getProviderByName(payment.provider).refundPayment(
          providerPaymentId ?? providerOrderId,
          getRefundSettlementAmount(payment.provider, payment.metadata, payment.amountCents),
          outbidRace
            ? "Another poster took #1 while payment was processing"
            : "Below minimum bounty",
        );

        await db
          .update(bountyPayments)
          .set({
            status: "refunded",
            providerPaymentId: providerPaymentId ?? null,
            metadata: {
              ...(typeof payment.metadata === "object" && payment.metadata !== null
                ? payment.metadata
                : {}),
              ...payload,
              raceRejected: true,
            },
          })
          .where(eq(bountyPayments.id, payment.id));

        if (!isTopUp) {
          await db
            .update(posters)
            .set({ status: "rejected", updatedAt: now })
            .where(eq(posters.id, poster.id));
        }

        return NextResponse.json({ received: true, status: "race_rejected" });
      }

      const isDethronement =
        currentTop &&
        currentTop.id !== poster.id &&
        wouldDethrone(effectiveBounty, currentTop.currentBountyCents);
      const becameTopOne = !currentTop || currentTop.id === poster.id || isDethronement;

      await db
        .update(bountyPayments)
        .set({
          status: "paid",
          providerPaymentId: providerPaymentId ?? null,
          metadata: {
            ...(typeof payment.metadata === "object" && payment.metadata !== null
              ? payment.metadata
              : {}),
            ...payload,
          },
        })
        .where(eq(bountyPayments.id, payment.id));

      await db
        .update(posters)
        .set({
          status: "live",
          currentBountyCents: effectiveBounty,
          totalPaidCents: poster.totalPaidCents + payment.amountCents,
          liveAt: poster.liveAt ?? now,
          expiresAt: null,
          expiryReminderSentAt: null,
          wasTopOne: poster.wasTopOne || becameTopOne,
          updatedAt: now,
        })
        .where(eq(posters.id, poster.id));

      await db.insert(events).values({
        type: isTopUp
          ? payment.paymentType === "renew"
            ? "renewed"
            : "topped_up"
          : "claimed",
        posterId: poster.id,
        territoryId: poster.territoryId,
        meta: {
          posterName: poster.name,
          bountyCents: effectiveBounty,
        },
      });

      if (isDethronement && currentTop) {
        await db.insert(events).values({
          type: "dethroned",
          posterId: poster.id,
          territoryId: poster.territoryId,
          meta: {
            posterName: poster.name,
            bountyCents: effectiveBounty,
            dethronedPosterId: currentTop.id,
            dethronedPosterName: currentTop.name,
          },
        });
      }

      // Send notification emails (non-blocking errors)
      const [owner] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.id, poster.ownerId))
        .limit(1);
      const [territory] = await db
        .select()
        .from(territories)
        .where(eq(territories.id, poster.territoryId))
        .limit(1);

      if (owner?.email && territory) {
        await Promise.allSettled([
          sendReceiptEmail({
            to: owner.email,
            posterName: poster.name,
            posterSlug: poster.slug,
            territoryName: territory.name,
            amountCents: payment.amountCents,
            paymentId: providerPaymentId ?? providerOrderId,
          }),
          sendPosterLiveEmail({
            to: owner.email,
            posterName: poster.name,
            posterSlug: poster.slug,
            territoryName: territory.name,
            rank: becameTopOne ? 1 : 2,
            bountyCents: effectiveBounty,
          }),
        ]);
      }

      if (isDethronement && currentTop && territory) {
        const [dethronedOwner] = await db
          .select()
          .from(profiles)
          .where(eq(profiles.id, currentTop.ownerId))
          .limit(1);

        if (dethronedOwner?.email && dethronedOwner.id !== owner?.id) {
          await sendDethronedEmail({
            to: dethronedOwner.email,
            posterId: currentTop.id,
            posterName: currentTop.name,
            challengerName: poster.name,
            territoryName: territory.name,
            challengerBountyCents: effectiveBounty,
          });
        }
      }

      invalidateWallCache();
      return NextResponse.json({ received: true, status: "paid" });
    }

    if (FAILED_WEBHOOK_EVENTS.has(normalizedEvent)) {
      await db
        .update(bountyPayments)
        .set({ status: "failed", metadata: payload })
        .where(eq(bountyPayments.id, payment.id));

      await db
        .update(posters)
        .set({ status: "rejected" })
        .where(
          and(
            eq(posters.id, payment.posterId),
            eq(posters.status, "pending"),
          ),
        );

      invalidateWallCache();
      return NextResponse.json({ received: true, status: "failed" });
    }

    return NextResponse.json({ received: true, status: "ignored" });
  } catch (error) {
    console.error("[Webhook Error]", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
