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

const TEST_WEBHOOK_SECRET =
  process.env.YOUPI_PG_WEBHOOK_SECRET || "test-youpi-webhook-secret";

/**
 * Built-in Test Mode payment provider simulating YouPI-PG UPI checkout & HMAC webhooks.
 * Active when PAYMENT_TEST_MODE=true or BOUNTYWALL_TEST_MODE=true.
 */
export class TestPaymentProvider implements PaymentProvider {
  readonly name = "youpi-pg-test";

  async createCheckout(params: CreateCheckoutParams): Promise<CheckoutResult> {
    const orderId = `yp_test_${crypto.randomBytes(8).toString("hex")}`;
    let origin = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    try {
      origin = new URL(params.returnUrl).origin;
    } catch {
      // Fallback to configured app URL
    }
    const slug = params.metadata?.posterSlug ?? "";
    let inrPaise = params.settlementAmountCents;
    let fxRate = params.fxRate;

    if (inrPaise === undefined) {
      if (params.currency.toUpperCase() === "USD") {
        const quote = await getUsdToInrRate();
        const conv = convertUsdCentsToInr(params.amountCents, quote.rate);
        inrPaise = conv.inrPaise;
        fxRate = conv.rate;
      } else {
        inrPaise = params.amountCents;
      }
    }

    const search = new URLSearchParams({
      orderId,
      amountCents: String(params.amountCents),
      inrPaise: String(inrPaise),
      ...(fxRate ? { fxRate: String(fxRate) } : {}),
      slug,
      returnUrl: params.returnUrl,
    });
    const checkoutUrl = `${origin}/checkout/test?${search.toString()}`;

    return {
      success: true,
      providerOrderId: orderId,
      checkoutUrl,
    };
  }

  async getPaymentStatus(providerOrderId: string): Promise<PaymentStatus> {
    return {
      providerOrderId,
      status: "pending",
      rawStatus: "PENDING",
      amountCents: 500,
      currency: "INR",
    };
  }

  async verifyWebhook(
    rawBody: string | Buffer,
    headers: Record<string, string>,
  ): Promise<WebhookVerification> {
    const signature = headers["x-gateway-signature"] ?? "";
    const bodyStr =
      typeof rawBody === "string" ? rawBody : rawBody.toString("utf-8");

    const computedSignature =
      "sha256=" +
      crypto
        .createHmac("sha256", TEST_WEBHOOK_SECRET)
        .update(bodyStr)
        .digest("hex");

    const valid =
      signature.length === computedSignature.length &&
      crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(computedSignature),
      );

    if (!valid) {
      return { valid: false, eventType: "", providerOrderId: "", payload: {} };
    }

    const payload = JSON.parse(bodyStr) as Record<string, unknown>;
    return {
      valid: true,
      eventType: (payload.event as string) ?? (payload.status as string) ?? "",
      providerOrderId: (payload.order_id as string) ?? "",
      providerPaymentId:
        (payload.payment_id as string) ?? (payload.utr as string) ?? "",
      payload,
    };
  }

  async refundPayment(
    providerPaymentId: string,
  ): Promise<RefundResult> {
    return {
      success: true,
      refundId: `test_ref_${providerPaymentId}`,
    };
  }
}

export function signTestWebhook(body: string): string {
  return (
    "sha256=" +
    crypto
      .createHmac("sha256", TEST_WEBHOOK_SECRET)
      .update(body)
      .digest("hex")
  );
}
