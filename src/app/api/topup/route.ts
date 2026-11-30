import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { db, isDatabaseConfigured, isTestMode } from "@/lib/db";
import { posters, bountyPayments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { topUpSchema } from "@/lib/validations";
import { getCurrentProfile } from "@/lib/auth";
import {
  createGatewayCheckout,
  extractDataFastMetadata,
  type RequestedPaymentMethod,
} from "@/lib/payments";
import { getTopPosterInTerritory } from "@/lib/queries";
import { getMinTakeoverBounty } from "@/lib/ranking";
import { claimRateLimit, checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { readTestStore, writeTestStore } from "@/lib/test-store";

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    const rate = await checkRateLimit(claimRateLimit, `topup:${ip}`, 10, 3600_000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "Too many top-up attempts. Please try again later." },
        { status: 429, headers: rateLimitHeaders(rate) },
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }

    const body = await request.json();
    const validation = topUpSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const { posterId, amountCents, customerPhone } = validation.data;
    const takeTop = Boolean(body.takeTop);
    const paymentMethod = (
      typeof body.paymentMethod === "string" ? body.paymentMethod : undefined
    ) as RequestedPaymentMethod | undefined;

    let poster = null;
    if (isTestMode()) {
      poster = readTestStore().posters.find((p) => p.id === posterId) ?? null;
    } else if (isDatabaseConfigured) {
      const [found] = await db
        .select()
        .from(posters)
        .where(eq(posters.id, posterId))
        .limit(1);
      poster = found ?? null;
    }

    if (!poster) {
      return NextResponse.json({ error: "Poster not found" }, { status: 404 });
    }

    if (poster.ownerId !== profile.id && profile.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (poster.status === "rejected") {
      return NextResponse.json(
        { error: "Rejected posters cannot be topped up" },
        { status: 400 },
      );
    }

    const newTotalCents = poster.currentBountyCents + amountCents;
    const currentTop = await getTopPosterInTerritory(poster.territoryId);
    const minForTop = getMinTakeoverBounty(currentTop?.currentBountyCents ?? null);

    if (takeTop && currentTop?.id !== poster.id && newTotalCents < minForTop) {
      return NextResponse.json(
        {
          error: `Taking #1 requires total bounty of at least $${(minForTop / 100).toFixed(0)}.`,
        },
        { status: 409 },
      );
    }

    const host = request.headers.get("host");
    const proto = request.headers.get("x-forwarded-proto") ?? "http";
    const appUrl = host
      ? `${proto}://${host}`
      : request.nextUrl.origin ||
        process.env.NEXT_PUBLIC_APP_URL ||
        "http://localhost:3000";
    const paymentType = "topup";

    const { provider, checkout, settlement } = await createGatewayCheckout(
      {
        referenceId: `${poster.id}-${Date.now()}`,
        amountCents,
        customerEmail: profile.email,
        customerPhone: customerPhone ?? "",
        customerName: profile.name ?? "",
        returnUrl: `${appUrl}/poster/${poster.slug}?payment=success`,
        metadata: {
          posterId: poster.id,
          posterSlug: poster.slug,
          paymentType,
          takeTop: String(takeTop),
          ...extractDataFastMetadata(request.cookies),
        },
      },
      paymentMethod,
    );

    if (!checkout.success) {
      return NextResponse.json(
        { error: checkout.error ?? "Failed to create checkout" },
        { status: 500 },
      );
    }

    const paymentMetadata = {
      takeTop,
      ...settlement,
    };

    if (isTestMode()) {
      const store = readTestStore();
      store.payments.push({
        id: crypto.randomUUID(),
        posterId: poster.id,
        amountCents,
        currency: "USD",
        provider: provider.name,
        providerPaymentId: null,
        providerOrderId: checkout.providerOrderId,
        paymentType,
        targetRank: takeTop ? 1 : null,
        expectedMinCents: takeTop ? minForTop : 100,
        status: "pending",
        metadata: paymentMetadata,
        createdAt: new Date(),
      });
      writeTestStore(store);
    } else {
      await db.insert(bountyPayments).values({
        posterId: poster.id,
        amountCents,
        currency: "USD",
        provider: provider.name,
        providerOrderId: checkout.providerOrderId,
        paymentType,
        targetRank: takeTop ? 1 : null,
        expectedMinCents: takeTop ? minForTop : 100,
        status: "pending",
        metadata: paymentMetadata,
      });
    }

    return NextResponse.json({
      success: true,
      provider: provider.name,
      checkoutUrl: checkout.checkoutUrl,
      providerOrderId: checkout.providerOrderId,
      ...settlement,
    });
  } catch (error) {
    console.error("[TopUp API]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
