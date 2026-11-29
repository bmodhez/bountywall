export interface FXQuote {
  rate: number;
  source: "env" | "live" | "fallback";
  fetchedAt: string;
}

export interface UsdToInrConversion {
  usdCents: number;
  inrPaise: number;
  inrRupees: number;
  rate: number;
}

export const DEFAULT_USD_TO_INR_RATE = 85.5;
const MIN_VALID_FX_RATE = 50;
const MAX_VALID_FX_RATE = 200;
const FX_CACHE_TTL_MS = 15 * 60 * 1000;
const FX_TIMEOUT_MS = 2000;

let cachedQuote: { quote: FXQuote; expiresAt: number } | null = null;
let inFlightQuote: Promise<FXQuote> | null = null;

function isValidRate(rate: unknown): rate is number {
  return (
    typeof rate === "number" &&
    Number.isFinite(rate) &&
    rate >= MIN_VALID_FX_RATE &&
    rate <= MAX_VALID_FX_RATE
  );
}

function getFallbackRate(): number {
  const configured = Number(process.env.USD_TO_INR_FALLBACK_RATE);
  return isValidRate(configured) ? configured : DEFAULT_USD_TO_INR_RATE;
}

async function fetchRateFromEndpoints(): Promise<number | null> {
  const endpoints: Array<{
    url: string;
    extract: (data: unknown) => unknown;
  }> = [
    {
      url: "https://open.er-api.com/v6/latest/USD",
      extract: (data) =>
        (data as { rates?: { INR?: number } } | null)?.rates?.INR,
    },
    {
      url: "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json",
      extract: (data) =>
        (data as { usd?: { inr?: number } } | null)?.usd?.inr,
    },
  ];

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint.url, {
        signal: AbortSignal.timeout(FX_TIMEOUT_MS),
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!response.ok) continue;
      const json: unknown = await response.json();
      const rawRate = Number(endpoint.extract(json));
      if (isValidRate(rawRate)) {
        return Math.round(rawRate * 100) / 100;
      }
    } catch {
      // Try next endpoint before falling back
    }
  }

  return null;
}

/**
 * Resolve live USD -> INR conversion rate with env override, 15m memory cache, and safe fallback.
 */
export async function getUsdToInrRate(): Promise<FXQuote> {
  const envRate = Number(process.env.USD_TO_INR_RATE);
  if (process.env.USD_TO_INR_RATE && isValidRate(envRate)) {
    return {
      rate: Math.round(envRate * 100) / 100,
      source: "env",
      fetchedAt: new Date().toISOString(),
    };
  }

  if (cachedQuote && Date.now() < cachedQuote.expiresAt) {
    return cachedQuote.quote;
  }

  if (!inFlightQuote) {
    inFlightQuote = (async (): Promise<FXQuote> => {
      const liveRate = await fetchRateFromEndpoints();
      const quote: FXQuote = {
        rate: liveRate ?? getFallbackRate(),
        source: liveRate ? "live" : "fallback",
        fetchedAt: new Date().toISOString(),
      };
      cachedQuote = {
        quote,
        // Retry fallback sooner (60s) if upstream FX APIs were temporarily unreachable
        expiresAt: Date.now() + (liveRate ? FX_CACHE_TTL_MS : 60_000),
      };
      return quote;
    })().finally(() => {
      inFlightQuote = null;
    });
  }

  return inFlightQuote;
}

/**
 * Convert USD cents into INR paise & 2-decimal rupees at the provided rate.
 */
export function convertUsdCentsToInr(
  usdCents: number,
  usdToInrRate: number,
): UsdToInrConversion {
  const safeCents = Math.max(0, Math.round(usdCents));
  const safeRate = isValidRate(usdToInrRate) ? usdToInrRate : getFallbackRate();
  const inrPaise =
    safeCents === 0 ? 0 : Math.max(100, Math.round(safeCents * safeRate));
  const inrRupees = Number((inrPaise / 100).toFixed(2));

  return {
    usdCents: safeCents,
    inrPaise,
    inrRupees,
    rate: safeRate,
  };
}

/**
 * Format INR paise cleanly for UI display (shows paise only when non-zero).
 */
export function formatInrPaise(inrPaise: number): string {
  const hasFraction = inrPaise % 100 !== 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(inrPaise / 100);
}

/**
 * Extract recorded INR settlement paise from payment metadata when initiating refunds.
 */
export function getSettlementPaiseFromMetadata(
  metadata: unknown,
  fallbackUsdCents: number,
): number {
  if (metadata && typeof metadata === "object") {
    const rec = metadata as Record<string, unknown>;
    const inrPaise = Number(rec.inrPaise);
    if (Number.isFinite(inrPaise) && inrPaise > 0) {
      return Math.round(inrPaise);
    }
    const inrRupees = Number(rec.inrRupees);
    if (Number.isFinite(inrRupees) && inrRupees > 0) {
      return Math.round(inrRupees * 100);
    }
  }
  return convertUsdCentsToInr(fallbackUsdCents, getFallbackRate()).inrPaise;
}

export function clearFxCache(): void {
  cachedQuote = null;
  inFlightQuote = null;
}
