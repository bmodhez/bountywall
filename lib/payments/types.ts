/**
 * PaymentProvider interface — swap implementations to change gateways.
 * Currently implemented: DodoPaymentsProvider (USD Cards/MoR), YoupiPGProvider (INR UPI), TestPaymentProvider
 */

export interface CreateCheckoutParams {
  /** Internal order/poster reference ID */
  referenceId: string;
  /** Canonical bounty amount in USD cents (smallest currency unit) */
  amountCents: number;
  /** ISO 4217 currency code of canonical bounty (USD) */
  currency: string;
  /** Actual gateway settlement currency (e.g. INR for YouPI-PG UPI) */
  settlementCurrency?: string;
  /** Actual settlement amount in smallest unit (e.g. INR paise) */
  settlementAmountCents?: number;
  /** Applied FX conversion rate (1 USD = fxRate settlementCurrency) */
  fxRate?: number;
  /** Customer email */
  customerEmail: string;
  /** Customer phone (required for UPI) */
  customerPhone?: string;
  /** Customer name */
  customerName?: string;
  /** URL to redirect after payment */
  returnUrl: string;
  /** Additional metadata */
  metadata?: Record<string, string>;
}

export interface CheckoutResult {
  /** Whether the checkout was created successfully */
  success: boolean;
  /** Provider's order/session ID */
  providerOrderId: string;
  /** URL to redirect user to for payment */
  checkoutUrl: string;
  /** Error message if failed */
  error?: string;
}

export interface PaymentStatus {
  /** Provider's order ID */
  providerOrderId: string;
  /** Provider's payment/transaction ID */
  providerPaymentId?: string;
  /** Normalized status */
  status: "pending" | "paid" | "failed" | "refunded" | "review";
  /** Raw provider status */
  rawStatus: string;
  /** Amount in cents */
  amountCents: number;
  /** Currency */
  currency: string;
}

export interface WebhookVerification {
  /** Whether the webhook signature is valid */
  valid: boolean;
  /** Parsed event type */
  eventType: string;
  /** Provider order ID */
  providerOrderId: string;
  /** Provider payment ID (transaction reference) */
  providerPaymentId?: string;
  /** Raw payload */
  payload: Record<string, unknown>;
}

export interface RefundResult {
  success: boolean;
  refundId?: string;
  manualRequired?: boolean;
  error?: string;
}

export interface PaymentProvider {
  /** Provider name identifier */
  readonly name: string;

  /** Create a checkout session / order */
  createCheckout(params: CreateCheckoutParams): Promise<CheckoutResult>;

  /** Check payment status */
  getPaymentStatus(providerOrderId: string): Promise<PaymentStatus>;

  /** Verify and parse a webhook payload */
  verifyWebhook(
    rawBody: string | Buffer,
    headers: Record<string, string>,
  ): Promise<WebhookVerification>;

  /** Issue or initiate a refund for a payment */
  refundPayment(
    providerPaymentId: string,
    amountCents: number,
    reason?: string,
  ): Promise<RefundResult>;
}

const FAILED_GATEWAY_STATUSES = new Set([
  "failed",
  "expired",
  "cancelled",
  "canceled",
  "declined",
  "user_dropped",
  "dropped",
  "abandoned",
  "requires_payment_method",
  "payment.failed",
  "payment.cancelled",
  "payment.canceled",
  "payment.expired",
  "payment.declined",
  "payment.user_dropped",
]);

/** True when a gateway event type or checkout status represents a failed, expired, or dropped payment. */
export function isFailedGatewayStatus(status?: string | null): boolean {
  if (!status) return false;
  return FAILED_GATEWAY_STATUSES.has(status.trim().toLowerCase());
}
