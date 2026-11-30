import type {
  CheckoutResult,
  CreateCheckoutParams,
  PaymentProvider,
} from "./types";
import { DodoPaymentsProvider } from "./dodo";
import { YoupiPGProvider } from "./youpi-pg";
import { TestPaymentProvider } from "./test-provider";
import { convertUsdCentsToInr, getUsdToInrRate } from "@/lib/fx";

export type RequestedPaymentMethod = "card" | "upi" | "dodo" | "youpi-pg";

let _provider: PaymentProvider | null = null;

export function isDodoConfigured(): boolean {
  return Boolean(
    process.env.DODO_PAYMENTS_API_KEY && process.env.DODO_PAYMENTS_PRODUCT_ID,
  );
}

export function isYoupiConfigured(): boolean {
  return Boolean(process.env.YOUPI_PG_BASE_URL);
}

export function isPaymentTestMode(): boolean {
  return (
    process.env.PAYMENT_TEST_MODE === "true" ||
    process.env.BOUNTYWALL_TEST_MODE === "true" ||
    (!isDodoConfigured() && !isYoupiConfigured())
  );
}

export function getPaymentCapabilities(): {
  activeProvider: "dodo" | "youpi-pg" | "test";
  dodoEnabled: boolean;
  youpiEnabled: boolean;
} {
  const dodoEnabled = isDodoConfigured();
  const youpiEnabled = isYoupiConfigured();
  if (isPaymentTestMode()) {
    return { activeProvider: "test", dodoEnabled, youpiEnabled };
  }
  return {
    activeProvider: dodoEnabled ? "dodo" : "youpi-pg",
    dodoEnabled,
    youpiEnabled,
  };
}

export function getPaymentProvider(
  preferred?: RequestedPaymentMethod,
): PaymentProvider {
  if (_provider) return _provider;
  if (isPaymentTestMode()) {
    return new TestPaymentProvider();
  }

  if (preferred === "upi" || preferred === "youpi-pg") {
    if (isYoupiConfigured()) return new YoupiPGProvider();
  }

  if (preferred === "card" || preferred === "dodo") {
    if (isDodoConfigured()) return new DodoPaymentsProvider();
  }

  return isDodoConfigured() ? new DodoPaymentsProvider() : new YoupiPGProvider();
}

export function getProviderByName(name?: string | null): PaymentProvider {
  if (_provider) return _provider;
  if (isPaymentTestMode() || name === "test") {
    return new TestPaymentProvider();
  }
  if (name === "dodo") return new DodoPaymentsProvider();
  if (name === "youpi-pg") return new YoupiPGProvider();
  return getPaymentProvider();
}

export function getWebhookProvider(
  headers: Record<string, string>,
): PaymentProvider {
  if (_provider) return _provider;

  if (
    headers["webhook-signature"] &&
    headers["webhook-id"] &&
    headers["webhook-timestamp"]
  ) {
    return new DodoPaymentsProvider();
  }

  if (isPaymentTestMode()) {
    return new TestPaymentProvider();
  }

  if (headers["x-gateway-signature"] || headers["x-gateway-signature-v2"]) {
    return new YoupiPGProvider();
  }

  return getPaymentProvider();
}

export function getRefundSettlementAmount(
  providerName: string | null | undefined,
  metadata: unknown,
  fallbackUsdCents: number,
): number {
  if (providerName === "dodo") {
    return fallbackUsdCents;
  }
  if (metadata && typeof metadata === "object") {
    const rec = metadata as Record<string, unknown>;
    if (typeof rec.inrPaise === "number" && Number.isFinite(rec.inrPaise)) {
      return rec.inrPaise;
    }
    if (typeof rec.inrRupees === "number" && Number.isFinite(rec.inrRupees)) {
      return Math.round(rec.inrRupees * 100);
    }
  }
  return fallbackUsdCents;
}

export function setPaymentProvider(provider: PaymentProvider): void {
  _provider = provider;
}

export interface GatewayCheckoutOutcome {
  provider: PaymentProvider;
  checkout: CheckoutResult;
  settlement: {
    settledCurrency: "USD" | "INR";
    inrPaise?: number;
    inrRupees?: number;
    fxRate?: number;
    fxSource?: string;
  };
}

/**
 * Extract DataFast attribution cookies (`datafast_visitor_id`, `datafast_session_id`)
 * from an incoming request for Dodo Payments checkout metadata.
 */
export function extractDataFastMetadata(cookies: {
  get(name: string): { value: string } | undefined;
}): Record<string, string> {
  const visitorId = cookies.get("datafast_visitor_id")?.value?.trim();
  const sessionId = cookies.get("datafast_session_id")?.value?.trim();
  return {
    ...(visitorId ? { datafast_visitor_id: visitorId } : {}),
    ...(sessionId ? { datafast_session_id: sessionId } : {}),
  };
}

/**
 * Shared checkout builder across claim & top-up flows:
 * uses USD directly for Dodo Payments, and live USD->INR conversion for YouPI-PG / UPI.
 */
export async function createGatewayCheckout(
  params: Omit<
    CreateCheckoutParams,
    "currency" | "settlementCurrency" | "settlementAmountCents" | "fxRate"
  >,
  preferredMethod?: RequestedPaymentMethod,
): Promise<GatewayCheckoutOutcome> {
  const provider = getPaymentProvider(preferredMethod);

  if (provider.name === "dodo") {
    const checkout = await provider.createCheckout({
      ...params,
      currency: "USD",
      settlementCurrency: "USD",
      settlementAmountCents: params.amountCents,
    });

    return {
      provider,
      checkout,
      settlement: { settledCurrency: "USD" },
    };
  }

  const fxQuote = await getUsdToInrRate();
  const fxConversion = convertUsdCentsToInr(params.amountCents, fxQuote.rate);

  const checkout = await provider.createCheckout({
    ...params,
    currency: "USD",
    settlementCurrency: "INR",
    settlementAmountCents: fxConversion.inrPaise,
    fxRate: fxQuote.rate,
  });

  return {
    provider,
    checkout,
    settlement: {
      settledCurrency: "INR",
      inrPaise: fxConversion.inrPaise,
      inrRupees: fxConversion.inrRupees,
      fxRate: fxQuote.rate,
      fxSource: fxQuote.source,
    },
  };
}
