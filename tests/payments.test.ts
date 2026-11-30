import { describe, it, expect, vi, afterEach } from "vitest";
import crypto from "node:crypto";
import { isFailedGatewayStatus } from "@/lib/payments";
import { DodoPaymentsProvider } from "@/lib/payments/dodo";
import { YoupiPGProvider } from "@/lib/payments/youpi-pg";
import { extractDataFastMetadata, getWebhookProvider } from "@/lib/payments/provider";
import { TestPaymentProvider, signTestWebhook } from "@/lib/payments/test-provider";
import {
  deriveListingDefaults,
  normalizeComparableUrl,
  normalizeProductInputUrl,
  posterFormSchema,
} from "@/lib/validations";
import {
  clearFxCache,
  convertUsdCentsToInr,
  formatInrPaise,
  getSettlementPaiseFromMetadata,
  getUsdToInrRate,
} from "@/lib/fx";

describe("YoupiPGProvider", () => {
  const secret = "unit-test-secret";
  const provider = new YoupiPGProvider({
    baseUrl: "https://pay.example.com",
    apiKey: "yp_live_test",
    webhookSecret: secret,
  });

  it("verifies valid HMAC-SHA256 webhook signature", async () => {
    const body = JSON.stringify({
      event: "RECONCILED",
      order_id: "yp_ord_123",
      payment_id: "UTR123456",
    });
    const sig =
      "sha256=" +
      crypto.createHmac("sha256", secret).update(body).digest("hex");

    const res = await provider.verifyWebhook(body, {
      "x-gateway-signature": sig,
    });

    expect(res.valid).toBe(true);
    expect(res.eventType).toBe("RECONCILED");
    expect(res.providerOrderId).toBe("yp_ord_123");
    expect(res.providerPaymentId).toBe("UTR123456");
  });

  it("rejects invalid webhook signature", async () => {
    const body = JSON.stringify({ event: "RECONCILED", order_id: "yp_ord_123" });
    const res = await provider.verifyWebhook(body, {
      "x-gateway-signature": "sha256=deadbeef",
    });
    expect(res.valid).toBe(false);
  });

  it("verifies V2 timestamped webhook signature with camelCase fields", async () => {
    const timestamp = "1795958315000";
    const body = JSON.stringify({
      event: "RECONCILED",
      orderId: "bw_order_1",
      paymentId: "pay_999",
      utr: "UTR555",
    });
    const sig =
      "sha256=" +
      crypto
        .createHmac("sha256", secret)
        .update(`${timestamp}.${body}`)
        .digest("hex");

    const res = await provider.verifyWebhook(body, {
      "x-gateway-signature-v2": sig,
      "x-gateway-timestamp": timestamp,
    });

    expect(res.valid).toBe(true);
    expect(res.eventType).toBe("RECONCILED");
    expect(res.providerOrderId).toBe("bw_order_1");
    expect(res.providerPaymentId).toBe("pay_999");
  });
});

describe("TestPaymentProvider", () => {
  it("signs and verifies test mode webhook", async () => {
    const provider = new TestPaymentProvider();
    const body = JSON.stringify({
      event: "RECONCILED",
      order_id: "yp_test_1",
      utr: "UTR999",
    });
    const sig = signTestWebhook(body);
    const res = await provider.verifyWebhook(body, {
      "x-gateway-signature": sig,
    });
    expect(res.valid).toBe(true);
    expect(res.providerOrderId).toBe("yp_test_1");
    expect(res.providerPaymentId).toBe("UTR999");
  });
});

describe("posterFormSchema security validation", () => {
  const validTerritory = "00000000-0000-4000-8000-000000000101";

  it("rejects non-HTTPS URLs", () => {
    const res = posterFormSchema.safeParse({
      name: "TestApp",
      tagline: "A great testing product",
      url: "http://insecure.com",
      territoryId: validTerritory,
      bountyCents: 500,
    });
    expect(res.success).toBe(false);
  });

  it("rejects blocklisted adult/malicious domains", () => {
    const res = posterFormSchema.safeParse({
      name: "Blocked",
      tagline: "Blocked domain test",
      url: "https://sub.phishing.com/login",
      territoryId: validTerritory,
      bountyCents: 500,
    });
    expect(res.success).toBe(false);
  });

  it("accepts valid HTTPS claim input", () => {
    const res = posterFormSchema.safeParse({
      name: "ValidApp",
      tagline: "Legit developer tool",
      url: "https://validapp.dev",
      territoryId: validTerritory,
      bountyCents: 1500,
    });
    expect(res.success).toBe(true);
  });

  it("normalizes @handle and bare domains into HTTPS URLs", () => {
    expect(normalizeProductInputUrl("@johndoe")).toBe("https://x.com/johndoe");
    expect(normalizeProductInputUrl("see.io")).toBe("https://see.io");
    expect(normalizeProductInputUrl("http://insecure.com")).toBe(
      "http://insecure.com",
    );
  });

  it("normalizes comparable URLs so rank upgrades match existing live products", () => {
    expect(normalizeComparableUrl("acme.io")).toBe("https://acme.io");
    expect(normalizeComparableUrl("https://www.acme.io/")).toBe("https://acme.io");
    expect(normalizeComparableUrl("@bhavin")).toBe("https://x.com/bhavin");
  });

  it("derives clean listing defaults for quick-claim modal checkouts", () => {
    expect(deriveListingDefaults("https://gitmore.io")).toEqual({
      name: "Gitmore",
      tagline: "Featured product at gitmore.io",
    });
    expect(deriveListingDefaults("https://x.com/johndoe")).toEqual({
      name: "@johndoe",
      tagline: "Featured founder profile @johndoe on Bounty Wall",
    });
  });

  it("enforces character limits on name, tagline, and description", () => {
    const overName = posterFormSchema.safeParse({
      name: "A".repeat(61),
      tagline: "Valid product tagline",
      url: "https://validapp.dev",
      territoryId: validTerritory,
      bountyCents: 1500,
    });
    expect(overName.success).toBe(false);

    const overTagline = posterFormSchema.safeParse({
      name: "ValidApp",
      tagline: "B".repeat(141),
      url: "https://validapp.dev",
      territoryId: validTerritory,
      bountyCents: 1500,
    });
    expect(overTagline.success).toBe(false);

    const overDesc = posterFormSchema.safeParse({
      name: "ValidApp",
      tagline: "Valid product tagline",
      description: "C".repeat(1001),
      url: "https://validapp.dev",
      territoryId: validTerritory,
      bountyCents: 1500,
    });
    expect(overDesc.success).toBe(false);
  });
});

describe("USD to INR FX conversion for YouPI-PG", () => {
  const originalEnvRate = process.env.USD_TO_INR_RATE;

  afterEach(() => {
    vi.restoreAllMocks();
    clearFxCache();
    if (originalEnvRate === undefined) {
      delete process.env.USD_TO_INR_RATE;
    } else {
      process.env.USD_TO_INR_RATE = originalEnvRate;
    }
  });

  it("converts USD cents accurately to INR paise and rupees", () => {
    const conv = convertUsdCentsToInr(500, 85.5);
    expect(conv.inrPaise).toBe(42750);
    expect(conv.inrRupees).toBe(427.5);
    expect(formatInrPaise(conv.inrPaise)).toBe("₹427.50");
    expect(formatInrPaise(43000)).toBe("₹430");
  });

  it("uses USD_TO_INR_RATE env override when set", async () => {
    process.env.USD_TO_INR_RATE = "87.25";
    const quote = await getUsdToInrRate();
    expect(quote.rate).toBe(87.25);
    expect(quote.source).toBe("env");
  });

  it("extracts settlement paise from payment metadata", () => {
    expect(getSettlementPaiseFromMetadata({ inrPaise: 85500 }, 1000)).toBe(85500);
    expect(getSettlementPaiseFromMetadata({ inrRupees: 427.5 }, 500)).toBe(42750);
  });

  it("sends converted INR amount and merchant headers to YouPI-PG /api/v1/payments", async () => {
    process.env.USD_TO_INR_RATE = "86";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          paymentId: "pay_fx_1",
          orderId: "poster_1",
          status: "ACTIVE",
          checkoutUrl: "https://pay.example.com/checkout/pay_fx_1",
        }),
        { status: 201 },
      ),
    );

    const provider = new YoupiPGProvider({
      baseUrl: "https://pay.example.com",
      merchantId: "00000000-0000-0000-0000-000000000001",
      apiKey: "yp_live_test",
      webhookSecret: "sec",
    });

    const result = await provider.createCheckout({
      referenceId: "poster_1",
      amountCents: 1000, // $10 USD
      currency: "USD",
      customerEmail: "founder@example.com",
      customerPhone: "9876543210",
      returnUrl: "https://bountywall.lol/poster/test?payment=success",
    });

    expect(result.success).toBe(true);
    expect(result.providerOrderId).toBe("poster_1");
    expect(result.checkoutUrl).toBe("https://pay.example.com/checkout/pay_fx_1");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("https://pay.example.com/api/v1/payments");

    const headers = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers["X-Merchant-Id"]).toBe("00000000-0000-0000-0000-000000000001");
    expect(headers["X-Merchant-Key"]).toBe("yp_live_test");

    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
    expect(body.orderId).toBe("poster_1");
    expect(body.amount).toBe("860.00"); // ₹860.00 INR
    expect(body.currency).toBe("INR");
    expect(body.metadata.usd_cents).toBe("1000");
    expect(body.metadata.fx_rate).toBe("86.00");
  });

  it("falls back to legacy /api/v1/orders when /api/v1/payments returns 404", async () => {
    process.env.USD_TO_INR_RATE = "86";
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("Not Found", { status: 404 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            order: {
              id: "yp_ord_fx",
              checkout_url: "https://pay.example.com/checkout/yp_ord_fx",
              status: "PENDING",
            },
          }),
          { status: 200 },
        ),
      );

    const provider = new YoupiPGProvider({
      baseUrl: "https://pay.example.com",
      apiKey: "yp_live_test",
      webhookSecret: "sec",
    });

    const result = await provider.createCheckout({
      referenceId: "poster_legacy",
      amountCents: 1000,
      currency: "USD",
      customerEmail: "founder@example.com",
      customerPhone: "9876543210",
      returnUrl: "https://bountywall.lol/poster/test?payment=success",
    });

    expect(result.success).toBe(true);
    expect(result.providerOrderId).toBe("yp_ord_fx");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe("https://pay.example.com/api/v1/orders");
    const fallbackBody = JSON.parse(fetchMock.mock.calls[1][1]?.body as string);
    expect(fallbackBody.amount).toBe(860);
  });
});

describe("DodoPaymentsProvider (USD Cards & Standard Webhooks)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates a dynamic PWYW USD checkout session via POST /checkouts", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          session_id: "cks_dodo_dyn_1",
          checkout_url: "https://test.checkout.dodopayments.com/session/cks_dodo_dyn_1",
        }),
        { status: 200 },
      ),
    );

    const provider = new DodoPaymentsProvider({
      apiKey: "dodo_test_secret_123",
      productId: "pdt_bounty_pwyw",
      webhookKey: "whsec_dGVzdHNlY3JldGtleQ==",
    });

    const result = await provider.createCheckout({
      referenceId: "poster_usa_1",
      amountCents: 1700, // $17.00 USD
      currency: "USD",
      customerEmail: "founder@usa-startup.io",
      customerName: "Alex Maker",
      returnUrl: "https://bountywall.lol/poster/test?payment=success",
      metadata: { posterSlug: "test-app" },
    });

    expect(result.success).toBe(true);
    expect(result.providerOrderId).toBe("cks_dodo_dyn_1");
    expect(result.checkoutUrl).toBe(
      "https://test.checkout.dodopayments.com/session/cks_dodo_dyn_1",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("https://test.dodopayments.com/checkouts");

    const headers = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer dodo_test_secret_123");

    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
    expect(body.product_cart[0]).toEqual({
      product_id: "pdt_bounty_pwyw",
      quantity: 1,
      amount: 1700,
    });
    expect(body.metadata.order_id).toBe("poster_usa_1");
    expect(body.return_url).toBe("https://bountywall.lol/poster/test?payment=success");
  });

  it("verifies Dodo Standard Webhooks whsec_ HMAC-SHA256 signatures and rejects tampering", async () => {
    const rawSecretBytes = crypto.randomBytes(24);
    const webhookKey = `whsec_${rawSecretBytes.toString("base64")}`;
    const provider = new DodoPaymentsProvider({
      apiKey: "dodo_test_secret_123",
      productId: "pdt_bounty_pwyw",
      webhookKey,
    });

    const webhookId = "msg_2xYz123";
    const timestamp = "1795959000";
    const rawBody = JSON.stringify({
      type: "payment.succeeded",
      data: {
        payment_id: "pay_dodo_987",
        status: "succeeded",
        total_amount: 1700,
        currency: "USD",
        checkout_session_id: "cks_dodo_dyn_1",
        metadata: { order_id: "poster_usa_1" },
      },
    });

    const expectedSig =
      "v1," +
      crypto
        .createHmac("sha256", rawSecretBytes)
        .update(`${webhookId}.${timestamp}.${rawBody}`)
        .digest("base64");

    const verified = await provider.verifyWebhook(rawBody, {
      "webhook-id": webhookId,
      "webhook-timestamp": timestamp,
      "webhook-signature": expectedSig,
    });

    expect(verified.valid).toBe(true);
    expect(verified.eventType).toBe("payment.succeeded");
    expect(verified.providerOrderId).toBe("cks_dodo_dyn_1");
    expect(verified.providerPaymentId).toBe("pay_dodo_987");

    const rejected = await provider.verifyWebhook(rawBody, {
      "webhook-id": webhookId,
      "webhook-timestamp": timestamp,
      "webhook-signature": "v1,aW52YWxpZHNpZ25hdHVyZQ==",
    });
    expect(rejected.valid).toBe(false);
  });

  it("auto-selects DodoPaymentsProvider in getWebhookProvider when Standard Webhooks headers are present", () => {
    const selected = getWebhookProvider({
      "webhook-id": "msg_1",
      "webhook-timestamp": "1795959000",
      "webhook-signature": "v1,abc",
    });
    expect(selected.name).toBe("dodo");
  });

  it("classifies all simulator and gateway failure/drop statuses accurately", () => {
    for (const status of [
      "failed",
      "FAILED",
      "payment.failed",
      "cancelled",
      "canceled",
      "payment.cancelled",
      "payment.canceled",
      "expired",
      "payment.expired",
      "user_dropped",
      "USER_DROPPED",
      "dropped",
      "abandoned",
      "declined",
    ]) {
      expect(isFailedGatewayStatus(status)).toBe(true);
    }

    for (const nonFail of ["succeeded", "payment.succeeded", "processing", "pending", "paid", ""]) {
      expect(isFailedGatewayStatus(nonFail)).toBe(false);
    }
  });

  it("extracts DataFast visitor and session attribution cookies and forwards them in Dodo checkout metadata", async () => {
    const cookieValues: Record<string, string | undefined> = {
      datafast_visitor_id: "dfv_abc123",
      datafast_session_id: "dfs_xyz789",
    };
    const meta = extractDataFastMetadata({
      get: (name) =>
        cookieValues[name] !== undefined ? { value: cookieValues[name]! } : undefined,
    });
    expect(meta).toEqual({
      datafast_visitor_id: "dfv_abc123",
      datafast_session_id: "dfs_xyz789",
    });

    expect(extractDataFastMetadata({ get: () => undefined })).toEqual({});

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          session_id: "cks_dodo_df_1",
          checkout_url: "https://test.checkout.dodopayments.com/session/cks_dodo_df_1",
        }),
        { status: 200 },
      ),
    );

    const provider = new DodoPaymentsProvider({
      apiKey: "dodo_test_secret_123",
      productId: "pdt_bounty_pwyw",
      webhookKey: "whsec_dGVzdGtleQ==",
    });

    await provider.createCheckout({
      referenceId: "poster_df_1",
      amountCents: 1500,
      currency: "USD",
      customerEmail: "founder@example.com",
      returnUrl: "https://bountywall.lol/poster/test?payment=success",
      metadata: {
        paymentType: "claim",
        ...meta,
      },
    });

    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
    expect(body.metadata.datafast_visitor_id).toBe("dfv_abc123");
    expect(body.metadata.datafast_session_id).toBe("dfs_xyz789");
  });
});
