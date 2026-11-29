import crypto from "node:crypto";
import { convertUsdCentsToInr, getUsdToInrRate } from "@/lib/fx";
import type {
  PaymentProvider,
  CreateCheckoutParams,
  CheckoutResult,
  PaymentStatus,
  WebhookVerification,
  RefundResult,
} from "./types";

/**
 * YouPI-PG — Self-hosted UPI & COD payment gateway.
 * @see https://github.com/youpi-pg/YouPI-PG
 *
 * Important: For UPI, only fulfill orders on RECONCILED event (not OBSERVED_SUCCESS).
 */
export class YoupiPGProvider implements PaymentProvider {
  readonly name = "youpi-pg";
  private readonly baseUrl: string;
  private readonly merchantId: string;
  private readonly apiKey: string;
  private readonly webhookSecret: string;

  constructor(config?: {
    baseUrl?: string;
    merchantId?: string;
    apiKey?: string;
    webhookSecret?: string;
  }) {
    this.baseUrl = (
      config?.baseUrl ??
      process.env.YOUPI_PG_BASE_URL ??
      ""
    ).replace(/\/+$/, "");
    this.merchantId =
      config?.merchantId ?? process.env.YOUPI_PG_MERCHANT_ID ?? "";
    this.apiKey =
      config?.apiKey ?? process.env.YOUPI_PG_API_KEY ?? "";
    this.webhookSecret =
      config?.webhookSecret ?? process.env.YOUPI_PG_WEBHOOK_SECRET ?? "";

    if (!this.baseUrl && process.env.NODE_ENV !== "test") {
      console.warn("[YouPI-PG] YOUPI_PG_BASE_URL not set");
    }
  }

  private merchantHeaders(
    includeJson = false,
    extra?: Record<string, string>,
  ): Record<string, string> {
    const headers: Record<string, string> = {};
    if (includeJson) headers["Content-Type"] = "application/json";
    if (this.merchantId) headers["X-Merchant-Id"] = this.merchantId;
    if (this.apiKey) {
      headers["X-Merchant-Key"] = this.apiKey;
      headers["Authorization"] = `Bearer ${this.apiKey}`;
    }
    if (extra) Object.assign(headers, extra);
    return headers;
  }

  private verifyHmac(signatureHeader: string, signedPayload: string): boolean {
    if (!signatureHeader || !this.webhookSecret) return false;
    const computedSignature =
      "sha256=" +
      crypto
        .createHmac("sha256", this.webhookSecret)
        .update(signedPayload)
        .digest("hex");

    const normalized = signatureHeader.startsWith("sha256=")
      ? signatureHeader
      : `sha256=${signatureHeader}`;

    return (
      normalized.length === computedSignature.length &&
      crypto.timingSafeEqual(
        Buffer.from(normalized),
        Buffer.from(computedSignature),
      )
    );
  }

  async createCheckout(params: CreateCheckoutParams): Promise<CheckoutResult> {
    if (!this.baseUrl) {
      return {
        success: false,
        providerOrderId: "",
        checkoutUrl: "",
        error: "YOUPI_PG_BASE_URL is not configured",
      };
    }

    try {
      let settlementPaise = params.settlementAmountCents;
      let appliedRate = params.fxRate;

      if (settlementPaise === undefined) {
        if (params.currency.toUpperCase() === "USD") {
          const quote = await getUsdToInrRate();
          const conversion = convertUsdCentsToInr(params.amountCents, quote.rate);
          settlementPaise = conversion.inrPaise;
          appliedRate = conversion.rate;
        } else {
          settlementPaise = params.amountCents;
        }
      }

      const inrRupees = Number((settlementPaise / 100).toFixed(2));
      const inrAmountStr = inrRupees.toFixed(2);
      const currency = params.settlementCurrency ?? "INR";
      const metadata = {
        ...params.metadata,
        usd_cents: String(params.amountCents),
        usd_amount: (params.amountCents / 100).toFixed(2),
        inr_paise: String(settlementPaise),
        inr_amount: inrAmountStr,
        ...(appliedRate ? { fx_rate: appliedRate.toFixed(2) } : {}),
      };

      const headers = this.merchantHeaders(true, {
        "Idempotency-Key": params.referenceId,
      });

      // Official YouPI-PG V2 endpoint: POST /api/v1/payments
      let response = await fetch(`${this.baseUrl}/api/v1/payments`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          orderId: params.referenceId,
          amount: inrAmountStr,
          currency,
          returnUrl: params.returnUrl,
          customer: {
            name: params.customerName ?? "",
            email: params.customerEmail,
            phone: params.customerPhone ?? "",
          },
          metadata,
        }),
      });

      // Fallback for legacy /api/v1/orders instances if /api/v1/payments is absent
      if (response.status === 404) {
        response = await fetch(`${this.baseUrl}/api/v1/orders`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            amount: inrRupees,
            currency,
            reference: params.referenceId,
            payment_method: "UPI",
            customer_phone: params.customerPhone ?? "",
            customer_name: params.customerName ?? "",
            customer_email: params.customerEmail,
            redirect_url: params.returnUrl,
            metadata,
          }),
        });
      }

      if (!response.ok) {
        const errorText = await response.text();
        return {
          success: false,
          providerOrderId: "",
          checkoutUrl: "",
          error: `YouPI-PG API error (${response.status}): ${errorText}`,
        };
      }

      const data = (await response.json()) as {
        success?: boolean;
        paymentId?: string;
        orderId?: string;
        id?: string;
        checkoutUrl?: string;
        checkout_url?: string;
        order?: {
          id?: string;
          checkoutUrl?: string;
          checkout_url?: string;
          status?: string;
        };
      };

      if (data.success === false) {
        return {
          success: false,
          providerOrderId: "",
          checkoutUrl: "",
          error: "YouPI-PG returned unsuccessful response",
        };
      }

      const checkoutUrl =
        data.checkoutUrl ??
        data.checkout_url ??
        data.order?.checkout_url ??
        data.order?.checkoutUrl ??
        "";
      const providerOrderId =
        data.order?.id ??
        data.orderId ??
        data.paymentId ??
        data.id ??
        params.referenceId;

      if (!checkoutUrl) {
        return {
          success: false,
          providerOrderId: "",
          checkoutUrl: "",
          error: "YouPI-PG response missing checkoutUrl",
        };
      }

      return {
        success: true,
        providerOrderId,
        checkoutUrl,
      };
    } catch (error) {
      return {
        success: false,
        providerOrderId: "",
        checkoutUrl: "",
        error: `YouPI-PG request failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
    }
  }

  async getPaymentStatus(providerOrderId: string): Promise<PaymentStatus> {
    const response = await fetch(
      `${this.baseUrl}/api/v1/payments/${providerOrderId}`,
      {
        headers: this.merchantHeaders(),
      },
    );

    if (!response.ok) {
      throw new Error(`Failed to get payment status: ${response.status}`);
    }

    const data = (await response.json()) as {
      order_id?: string;
      orderId?: string;
      payment_id?: string;
      paymentId?: string;
      status: string;
      amount: number | string;
      currency?: string;
    };

    const numericAmount = Number(data.amount);
    return {
      providerOrderId: data.orderId ?? data.order_id ?? providerOrderId,
      providerPaymentId: data.paymentId ?? data.payment_id,
      status: this.normalizeStatus(data.status),
      rawStatus: data.status,
      amountCents: Number.isFinite(numericAmount)
        ? Math.round(numericAmount * 100)
        : 0,
      currency: data.currency || "INR",
    };
  }

  async verifyWebhook(
    rawBody: string | Buffer,
    headers: Record<string, string>,
  ): Promise<WebhookVerification> {
    const bodyStr =
      typeof rawBody === "string" ? rawBody : rawBody.toString("utf-8");

    if (!this.webhookSecret) {
      return { valid: false, eventType: "", providerOrderId: "", payload: {} };
    }

    const v2Signature = headers["x-gateway-signature-v2"] ?? "";
    const v2Timestamp = headers["x-gateway-timestamp"] ?? "";
    const v1Signature = headers["x-gateway-signature"] ?? "";

    const v2Valid =
      Boolean(v2Signature && v2Timestamp) &&
      this.verifyHmac(v2Signature, `${v2Timestamp}.${bodyStr}`);
    const v1Valid =
      Boolean(v1Signature) && this.verifyHmac(v1Signature, bodyStr);

    if (!v2Valid && !v1Valid) {
      return {
        valid: false,
        eventType: "",
        providerOrderId: "",
        payload: {},
      };
    }

    const payload = JSON.parse(bodyStr) as Record<string, unknown>;

    return {
      valid: true,
      eventType:
        (payload.event as string) ??
        (payload.status as string) ??
        headers["x-gateway-event"] ??
        "",
      providerOrderId:
        (payload.orderId as string) ??
        (payload.order_id as string) ??
        (payload.paymentId as string) ??
        (payload.payment_id as string) ??
        "",
      providerPaymentId:
        (payload.payment_id as string) ??
        (payload.paymentId as string) ??
        (payload.utr as string) ??
        "",
      payload,
    };
  }

  /**
   * Self-hosted UPI gateways settle directly to the merchant bank account.
   * Attempt refund endpoint if supported by YouPI-PG instance; otherwise flag for manual UPI reversal.
   */
  async refundPayment(
    providerPaymentId: string,
    amountCents: number,
    reason?: string,
  ): Promise<RefundResult> {
    if (!this.baseUrl) {
      return { success: true, manualRequired: true };
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/api/v1/payments/${providerPaymentId}/refund`,
        {
          method: "POST",
          headers: this.merchantHeaders(true),
          body: JSON.stringify({
            amount: amountCents / 100,
            reason: reason ?? "Listing rejected by Bounty Wall moderation",
          }),
        },
      );

      if (response.ok) {
        const data = (await response.json()) as { refund_id?: string };
        return { success: true, refundId: data.refund_id };
      }

      // Direct UPI settlements often require manual UPI payout reversal
      return {
        success: true,
        manualRequired: true,
        error: `Gateway returned ${response.status}; flagged for manual UPI refund`,
      };
    } catch {
      return {
        success: true,
        manualRequired: true,
        error: "Gateway unreachable; flagged for manual UPI refund",
      };
    }
  }

  private normalizeStatus(
    rawStatus: string,
  ): "pending" | "paid" | "failed" | "refunded" | "review" {
    switch (rawStatus.toUpperCase()) {
      case "RECONCILED":
      case "SUCCESS":
        return "paid";
      case "PENDING":
      case "OBSERVED_SUCCESS":
        return "pending";
      case "FAILED":
      case "EXPIRED":
      case "CANCELLED":
        return "failed";
      case "REFUNDED":
        return "refunded";
      case "MANUAL_REVIEW":
        return "review";
      default:
        return "pending";
    }
  }
}
