import crypto from "node:crypto";
import type {
  CheckoutResult,
  CreateCheckoutParams,
  PaymentProvider,
  PaymentStatus,
  RefundResult,
  WebhookVerification,
} from "./types";

type DodoEnvironment = "test_mode" | "live_mode";

/**
 * Dodo Payments — Global Merchant of Record (USD Cards, Apple Pay, Google Pay, UPI)
 * @see https://docs.dodopayments.com
 */
export class DodoPaymentsProvider implements PaymentProvider {
  readonly name = "dodo";
  private readonly apiKey: string;
  private readonly productId: string;
  private readonly webhookKey: string;
  private readonly baseUrl: string;

  constructor(config?: {
    apiKey?: string;
    productId?: string;
    webhookKey?: string;
    environment?: DodoEnvironment;
    baseUrl?: string;
  }) {
    this.apiKey =
      config?.apiKey ?? process.env.DODO_PAYMENTS_API_KEY ?? "";
    this.productId =
      config?.productId ?? process.env.DODO_PAYMENTS_PRODUCT_ID ?? "";
    this.webhookKey =
      config?.webhookKey ?? process.env.DODO_PAYMENTS_WEBHOOK_KEY ?? "";

    const envFromConfig =
      config?.environment ??
      (process.env.DODO_PAYMENTS_ENVIRONMENT as DodoEnvironment | undefined) ??
      (this.apiKey.startsWith("dodo_live_") ? "live_mode" : "test_mode");

    const defaultBaseUrl =
      envFromConfig === "live_mode"
        ? "https://live.dodopayments.com"
        : "https://test.dodopayments.com";

    this.baseUrl = (
      config?.baseUrl ??
      process.env.DODO_PAYMENTS_BASE_URL ??
      defaultBaseUrl
    ).replace(/\/+$/, "");
  }

  private authHeaders(includeJson = false): Record<string, string> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
    };
    if (includeJson) {
      headers["Content-Type"] = "application/json";
    }
    return headers;
  }

  private decodeWebhookSecret(): Buffer {
    const raw = this.webhookKey.trim();
    if (raw.startsWith("whsec_")) {
      return Buffer.from(raw.slice(6), "base64");
    }
    return Buffer.from(raw, "utf8");
  }

  private verifyStandardSignature(
    signatureHeader: string,
    webhookId: string,
    webhookTimestamp: string,
    bodyStr: string,
  ): boolean {
    if (!signatureHeader || !webhookId || !webhookTimestamp || !this.webhookKey) {
      return false;
    }

    const signedContent = `${webhookId}.${webhookTimestamp}.${bodyStr}`;
    const expectedB64 = crypto
      .createHmac("sha256", this.decodeWebhookSecret())
      .update(signedContent)
      .digest("base64");
    const expectedBuf = Buffer.from(expectedB64, "utf8");

    // Standard Webhooks header allows multiple space-delimited versioned signatures: "v1,<b64> ..."
    const candidates = signatureHeader.trim().split(/\s+/);
    for (const token of candidates) {
      const [version, sigB64] = token.split(",", 2);
      if (version !== "v1" || !sigB64) continue;
      const sigBuf = Buffer.from(sigB64, "utf8");
      if (
        sigBuf.length === expectedBuf.length &&
        crypto.timingSafeEqual(sigBuf, expectedBuf)
      ) {
        return true;
      }
    }

    return false;
  }

  async createCheckout(params: CreateCheckoutParams): Promise<CheckoutResult> {
    if (!this.apiKey || !this.productId) {
      return {
        success: false,
        providerOrderId: "",
        checkoutUrl: "",
        error: "DODO_PAYMENTS_API_KEY or DODO_PAYMENTS_PRODUCT_ID is not configured",
      };
    }

    try {
      const metadata: Record<string, string> = {
        order_id: params.referenceId,
        usd_cents: String(params.amountCents),
      };
      if (params.metadata) {
        for (const [k, v] of Object.entries(params.metadata)) {
          metadata[k] = String(v);
        }
      }

      const response = await fetch(`${this.baseUrl}/checkouts`, {
        method: "POST",
        headers: this.authHeaders(true),
        body: JSON.stringify({
          product_cart: [
            {
              product_id: this.productId,
              quantity: 1,
              // Pay-What-You-Want USD cents override for dynamic rank pricing
              amount: params.amountCents,
            },
          ],
          customer: {
            email: params.customerEmail,
            name: params.customerName || "Founder",
            ...(params.customerPhone ? { phone_number: params.customerPhone } : {}),
          },
          return_url: params.returnUrl,
          metadata,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        return {
          success: false,
          providerOrderId: "",
          checkoutUrl: "",
          error: `Dodo Payments API error (${response.status}): ${errorText}`,
        };
      }

      const data = (await response.json()) as {
        session_id?: string;
        checkout_url?: string;
      };

      if (!data.session_id || !data.checkout_url) {
        return {
          success: false,
          providerOrderId: "",
          checkoutUrl: "",
          error: "Dodo Payments response missing session_id or checkout_url",
        };
      }

      return {
        success: true,
        providerOrderId: data.session_id,
        checkoutUrl: data.checkout_url,
      };
    } catch (error) {
      return {
        success: false,
        providerOrderId: "",
        checkoutUrl: "",
        error: `Dodo Payments request failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
    }
  }

  async getPaymentStatus(providerOrderId: string): Promise<PaymentStatus> {
    const response = await fetch(
      `${this.baseUrl}/checkouts/${encodeURIComponent(providerOrderId)}`,
      {
        headers: this.authHeaders(),
      },
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch Dodo checkout status: ${response.status}`);
    }

    const data = (await response.json()) as {
      session_id?: string;
      payment_id?: string | null;
      payment_status?: string | null;
      total_amount?: number;
      currency?: string;
    };

    const rawStatus = data.payment_status ?? "pending";
    return {
      providerOrderId: data.session_id ?? providerOrderId,
      providerPaymentId: data.payment_id ?? undefined,
      status: this.normalizeStatus(rawStatus),
      rawStatus,
      amountCents: Number(data.total_amount ?? 0),
      currency: data.currency || "USD",
    };
  }

  async verifyWebhook(
    rawBody: string | Buffer,
    headers: Record<string, string>,
  ): Promise<WebhookVerification> {
    const bodyStr =
      typeof rawBody === "string" ? rawBody : rawBody.toString("utf-8");

    const webhookId = headers["webhook-id"] ?? "";
    const webhookTimestamp = headers["webhook-timestamp"] ?? "";
    const webhookSignature = headers["webhook-signature"] ?? "";

    const valid = this.verifyStandardSignature(
      webhookSignature,
      webhookId,
      webhookTimestamp,
      bodyStr,
    );

    if (!valid) {
      return {
        valid: false,
        eventType: "",
        providerOrderId: "",
        payload: {},
      };
    }

    const payload = JSON.parse(bodyStr) as Record<string, unknown>;
    const data =
      payload.data && typeof payload.data === "object"
        ? (payload.data as Record<string, unknown>)
        : payload;
    const metadata =
      data.metadata && typeof data.metadata === "object"
        ? (data.metadata as Record<string, unknown>)
        : undefined;

    return {
      valid: true,
      eventType: (payload.type as string) ?? (data.status as string) ?? "",
      providerOrderId:
        (data.checkout_session_id as string) ??
        (metadata?.order_id as string) ??
        (data.payment_id as string) ??
        "",
      providerPaymentId: (data.payment_id as string) ?? webhookId,
      payload,
    };
  }

  async refundPayment(
    providerPaymentId: string,
    _amountCents: number,
    reason?: string,
  ): Promise<RefundResult> {
    if (!this.apiKey || !providerPaymentId) {
      return { success: true, manualRequired: true };
    }

    try {
      const response = await fetch(`${this.baseUrl}/refunds`, {
        method: "POST",
        headers: this.authHeaders(true),
        body: JSON.stringify({
          payment_id: providerPaymentId,
          reason: reason ?? "Listing rejected by Bounty Wall moderation",
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as { refund_id?: string };
        return { success: true, refundId: data.refund_id };
      }

      return {
        success: true,
        manualRequired: true,
        error: `Dodo Payments returned ${response.status}; flagged for manual dashboard refund`,
      };
    } catch {
      return {
        success: true,
        manualRequired: true,
        error: "Dodo Payments unreachable; flagged for manual dashboard refund",
      };
    }
  }

  private normalizeStatus(
    rawStatus: string,
  ): "pending" | "paid" | "failed" | "refunded" | "review" {
    switch (rawStatus.toLowerCase()) {
      case "succeeded":
      case "payment.succeeded":
        return "paid";
      case "failed":
      case "cancelled":
      case "expired":
      case "payment.failed":
      case "payment.cancelled":
        return "failed";
      case "refunded":
      case "refund.succeeded":
        return "refunded";
      default:
        return "pending";
    }
  }
}
