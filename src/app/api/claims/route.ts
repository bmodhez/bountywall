import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { db, isDatabaseConfigured, isTestMode } from "@/lib/db";
import { posters, bountyPayments, territories } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  deriveListingDefaults,
  normalizeProductInputUrl,
  posterFormSchema,
  validateImage,
} from "@/lib/validations";
import { sanitizeText, uniqueSlug } from "@/lib/utils";
import {
  createGatewayCheckout,
  extractDataFastMetadata,
  type RequestedPaymentMethod,
} from "@/lib/payments";
import { getOrCreateClaimProfile } from "@/lib/auth";
import { findLivePosterByUrl, getTopPosterInTerritory } from "@/lib/queries";
import {
  getMinTakeoverBounty,
  MIN_TAKEOVER_INCREMENT_CENTS,
} from "@/lib/ranking";
import { claimRateLimit, checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { verifyTurnstile } from "@/lib/turnstile";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readTestStore, writeTestStore } from "@/lib/test-store";

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    const rate = await checkRateLimit(claimRateLimit, `claim:${ip}`, 5, 3600_000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "Too many claim attempts. Please try again later." },
        { status: 429, headers: rateLimitHeaders(rate) },
      );
    }

    const formData = await request.formData();
    const rawName = (formData.get("name") as string) ?? "";
    const rawTagline = (formData.get("tagline") as string) ?? "";
    const rawDescription = (formData.get("description") as string) ?? "";
    const url = normalizeProductInputUrl((formData.get("url") as string) ?? "");
    const territorySlug = ((formData.get("territory") as string) ?? "").trim();
    const bountyCents = Number(formData.get("bountyCents"));
    const phone = ((formData.get("phone") as string) ?? "").trim();
    const turnstileToken = (formData.get("turnstileToken") as string) ?? "";
    const takeTop = formData.get("takeTop") === "true";
    const quickClaim = formData.get("quickClaim") === "true";
    const paymentMethod = (
      (formData.get("paymentMethod") as string) || undefined
    ) as RequestedPaymentMethod | undefined;
    const logo = formData.get("logo") as File | null;

    // Sanitize user text (or derive defaults for 1-click Hero modal quick-claims)
    const defaults = quickClaim ? deriveListingDefaults(url) : null;
    const name = sanitizeText(rawName) || defaults?.name || "";
    const tagline = sanitizeText(rawTagline) || defaults?.tagline || "";
    const description = sanitizeText(rawDescription);

    // Verify Turnstile spam protection
    const turnstileOk = await verifyTurnstile(turnstileToken);
    if (!turnstileOk) {
      return NextResponse.json(
        { error: "Spam verification failed. Please complete Turnstile." },
        { status: 400 },
      );
    }

    // Validate image if provided
    if (logo && logo.size > 0) {
      const imgCheck = validateImage(logo);
      if (!imgCheck.valid) {
        return NextResponse.json({ error: imgCheck.error }, { status: 400 });
      }
    }

    // Resolve authenticated user or shared public guest profile (no sign-in required)
    const profile = await getOrCreateClaimProfile();
    if (!profile) {
      return NextResponse.json(
        { error: "Database is not configured. Set DATABASE_URL or enable BOUNTYWALL_TEST_MODE=true." },
        { status: 503 },
      );
    }

    // Look up territory
    let territoryId = "";
    if (isTestMode()) {
      const store = readTestStore();
      const found = store.territories.find((t) => t.slug === territorySlug);
      if (!found) {
        return NextResponse.json({ error: "Invalid territory" }, { status: 400 });
      }
      territoryId = found.id;
    } else if (isDatabaseConfigured) {
      const [territory] = await db
        .select()
        .from(territories)
        .where(eq(territories.slug, territorySlug))
        .limit(1);
      if (!territory) {
        return NextResponse.json({ error: "Invalid territory" }, { status: 400 });
      }
      territoryId = territory.id;
    } else {
      return NextResponse.json(
        { error: "Database is not configured. Set DATABASE_URL or enable BOUNTYWALL_TEST_MODE=true." },
        { status: 503 },
      );
    }

    // Validate form schema
    const validation = posterFormSchema.safeParse({
      name,
      tagline,
      description: description || undefined,
      url,
      territoryId,
      bountyCents,
      customerPhone: phone || undefined,
    });

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    // Check if this product URL is already live -> charge only the upgrade difference!
    const existingLive = await findLivePosterByUrl(url);
    if (existingLive) {
      if (
        bountyCents <
        existingLive.currentBountyCents + MIN_TAKEOVER_INCREMENT_CENTS
      ) {
        const minNext = existingLive.currentBountyCents + MIN_TAKEOVER_INCREMENT_CENTS;
        return NextResponse.json(
          {
            error: `${existingLive.name} is already backed with $${(existingLive.currentBountyCents / 100).toFixed(0)}. Choose at least $${(minNext / 100).toFixed(0)} to raise your rank — checkout only charges the difference.`,
          },
          { status: 400 },
        );
      }

      const deltaCents = bountyCents - existingLive.currentBountyCents;
      const upgradeCurrentTop = await getTopPosterInTerritory(
        existingLive.territoryId,
      );
      const upgradeMinTop = getMinTakeoverBounty(
        upgradeCurrentTop?.currentBountyCents ?? null,
      );
      if (
        takeTop &&
        upgradeCurrentTop?.id !== existingLive.id &&
        bountyCents < upgradeMinTop
      ) {
        return NextResponse.json(
          {
            error: `Taking #1 requires total bounty of at least $${(upgradeMinTop / 100).toFixed(0)}. Someone outbid you!`,
            minTakeoverCents: upgradeMinTop,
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

      const { provider, checkout, settlement } = await createGatewayCheckout(
        {
          referenceId: `${existingLive.id}-${Date.now()}`,
          amountCents: deltaCents,
          customerEmail: profile.email,
          customerPhone: phone,
          customerName: profile.name ?? "",
          returnUrl: `${appUrl}/poster/${existingLive.slug}?payment=success`,
          metadata: {
            posterId: existingLive.id,
            posterSlug: existingLive.slug,
            paymentType: "topup",
            targetTotalCents: String(bountyCents),
            takeTop: String(takeTop),
            ...extractDataFastMetadata(request.cookies),
          },
        },
        paymentMethod,
      );

      if (!checkout.success) {
        return NextResponse.json(
          { error: checkout.error ?? "Failed to create payment checkout" },
          { status: 500 },
        );
      }

      const upgradeMetadata = {
        takeTop,
        isUpgrade: true,
        targetTotalCents: bountyCents,
        previousBountyCents: existingLive.currentBountyCents,
        ...settlement,
      };
      const now = new Date();

      if (isTestMode()) {
        const store = readTestStore();
        store.payments.push({
          id: crypto.randomUUID(),
          posterId: existingLive.id,
          amountCents: deltaCents,
          currency: "USD",
          provider: provider.name,
          providerPaymentId: null,
          providerOrderId: checkout.providerOrderId,
          paymentType: "topup",
          targetRank: takeTop ? 1 : null,
          expectedMinCents: takeTop ? upgradeMinTop : 100,
          status: "pending",
          metadata: upgradeMetadata,
          createdAt: now,
        });
        writeTestStore(store);
      } else {
        await db.insert(bountyPayments).values({
          posterId: existingLive.id,
          amountCents: deltaCents,
          currency: "USD",
          provider: provider.name,
          providerOrderId: checkout.providerOrderId,
          paymentType: "topup",
          targetRank: takeTop ? 1 : null,
          expectedMinCents: takeTop ? upgradeMinTop : 100,
          status: "pending",
          metadata: upgradeMetadata,
        });
      }

      return NextResponse.json({
        success: true,
        isUpgrade: true,
        chargeCents: deltaCents,
        targetTotalCents: bountyCents,
        existingBountyCents: existingLive.currentBountyCents,
        provider: provider.name,
        checkoutUrl: checkout.checkoutUrl,
        providerOrderId: checkout.providerOrderId,
        posterSlug: existingLive.slug,
        ...settlement,
      });
    }

    // Server-side rank check if claiming #1
    const currentTop = await getTopPosterInTerritory(territoryId);
    const minForTop = getMinTakeoverBounty(currentTop?.currentBountyCents ?? null);
    if (takeTop && bountyCents < minForTop) {
      return NextResponse.json(
        {
          error: `Taking #1 requires at least $${(minForTop / 100).toFixed(0)}. Someone outbid you!`,
          minTakeoverCents: minForTop,
        },
        { status: 409 },
      );
    }

    // Upload logo to Supabase Storage (or base64 data URL in test mode)
    let logoUrl: string | null = null;
    if (logo && logo.size > 0) {
      if (isTestMode()) {
        const buffer = Buffer.from(await logo.arrayBuffer());
        logoUrl = `data:${logo.type};base64,${buffer.toString("base64")}`;
      } else {
        const supabase = createAdminClient() ?? (await createClient());
        const ext = logo.name.split(".").pop() ?? "png";
        const fileName = `logos/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("bountywall")
          .upload(fileName, logo, { contentType: logo.type, upsert: false });

        if (!uploadError && uploadData) {
          const { data: urlData } = supabase.storage
            .from("bountywall")
            .getPublicUrl(fileName);
          logoUrl = urlData.publicUrl;
        }
      }
    }

    const slug = uniqueSlug(name);
    const posterId = crypto.randomUUID();
    const now = new Date();

    if (isTestMode()) {
      const store = readTestStore();
      store.posters.push({
        id: posterId,
        ownerId: profile.id,
        territoryId,
        slug,
        name: validation.data.name,
        tagline: validation.data.tagline,
        description: validation.data.description ?? null,
        url: validation.data.url,
        logoUrl,
        status: "pending",
        currentBountyCents: bountyCents,
        totalPaidCents: 0,
        clickCount: 0,
        isSheriffPick: false,
        wasTopOne: false,
        liveAt: null,
        expiresAt: null,
        expiryReminderSentAt: null,
        createdAt: now,
        updatedAt: now,
      });
      writeTestStore(store);
    } else {
      await db.insert(posters).values({
        id: posterId,
        ownerId: profile.id,
        territoryId,
        slug,
        name: validation.data.name,
        tagline: validation.data.tagline,
        description: validation.data.description ?? null,
        url: validation.data.url,
        logoUrl,
        status: "pending",
        currentBountyCents: bountyCents,
        totalPaidCents: 0,
      });
    }

    // Create checkout via active PaymentProvider (Dodo Payments for USD/Card or YouPI-PG for INR UPI)
    const host = request.headers.get("host");
    const proto = request.headers.get("x-forwarded-proto") ?? "http";
    const appUrl = host
      ? `${proto}://${host}`
      : request.nextUrl.origin ||
        process.env.NEXT_PUBLIC_APP_URL ||
        "http://localhost:3000";

    const { provider, checkout, settlement } = await createGatewayCheckout(
      {
        referenceId: posterId,
        amountCents: bountyCents,
        customerEmail: profile.email,
        customerPhone: phone,
        customerName: profile.name ?? "",
        returnUrl: `${appUrl}/poster/${slug}?payment=success`,
        metadata: {
          posterId,
          posterSlug: slug,
          paymentType: "claim",
          takeTop: String(takeTop),
          ...extractDataFastMetadata(request.cookies),
        },
      },
      paymentMethod,
    );

    if (!checkout.success) {
      return NextResponse.json(
        { error: checkout.error ?? "Failed to create payment checkout" },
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
        posterId,
        amountCents: bountyCents,
        currency: "USD",
        provider: provider.name,
        providerPaymentId: null,
        providerOrderId: checkout.providerOrderId,
        paymentType: "claim",
        targetRank: takeTop ? 1 : null,
        expectedMinCents: takeTop ? minForTop : 500,
        status: "pending",
        metadata: paymentMetadata,
        createdAt: now,
      });
      writeTestStore(store);
    } else {
      await db.insert(bountyPayments).values({
        posterId,
        amountCents: bountyCents,
        currency: "USD",
        provider: provider.name,
        providerOrderId: checkout.providerOrderId,
        paymentType: "claim",
        targetRank: takeTop ? 1 : null,
        expectedMinCents: takeTop ? minForTop : 500,
        status: "pending",
        metadata: paymentMetadata,
      });
    }

    return NextResponse.json({
      success: true,
      provider: provider.name,
      checkoutUrl: checkout.checkoutUrl,
      providerOrderId: checkout.providerOrderId,
      posterSlug: slug,
      ...settlement,
    });
  } catch (error) {
    console.error("[Claims API]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
