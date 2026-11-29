import { z } from "zod";

// ─── Field Character Limits (shared between client & server) ───

export const POSTER_LIMITS = {
  NAME_MIN: 2,
  NAME_MAX: 60,
  TAGLINE_MIN: 5,
  TAGLINE_MAX: 140,
  URL_MAX: 200,
  DESCRIPTION_MAX: 1000,
} as const;

// ─── URL / Handle Normalization ───────────────────────

/**
 * Normalize a user-provided product URL or @handle into a canonical HTTPS URL.
 * Bare @handles resolve to https://x.com/<handle>; bare domains get https:// prefixed.
 * Explicit non-HTTPS schemes (e.g. http://) are preserved so validation can reject them.
 */
export function normalizeProductInputUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  if (/^@[a-zA-Z0-9_.-]{1,50}$/.test(trimmed)) {
    return `https://x.com/${trimmed.slice(1)}`;
  }

  if (
    !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) &&
    /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(trimmed)
  ) {
    return `https://${trimmed}`;
  }

  return trimmed;
}

/**
 * Normalize a product URL or @handle into a canonical comparable URL for duplicate/upgrade detection
 * (lowercase hostname, strips www., strips trailing pathname slash).
 */
export function normalizeComparableUrl(raw: string): string {
  const normalized = normalizeProductInputUrl(raw);
  if (!normalized) return "";
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    return `https://${host}${cleanPath}${parsed.search}`;
  } catch {
    return normalized.toLowerCase().replace(/\/+$/, "");
  }
}

/**
 * Derive clean fallback name & tagline for quick-claim modal checkouts from Hero input.
 */
export function deriveListingDefaults(httpsUrl: string): {
  name: string;
  tagline: string;
} {
  try {
    const parsed = new URL(httpsUrl);
    const host = parsed.hostname.replace(/^www\./, "");
    if ((host === "x.com" || host === "twitter.com") && parsed.pathname.length > 1) {
      const handle = parsed.pathname.split("/").filter(Boolean)[0] ?? host;
      const cleanHandle = handle.startsWith("@") ? handle : `@${handle}`;
      return {
        name: cleanHandle.slice(0, POSTER_LIMITS.NAME_MAX),
        tagline: `Featured founder profile ${cleanHandle} on Bounty Wall`.slice(
          0,
          POSTER_LIMITS.TAGLINE_MAX,
        ),
      };
    }

    const baseSegment = host.split(".")[0] ?? host;
    const pretty =
      baseSegment.length >= 2
        ? baseSegment.charAt(0).toUpperCase() + baseSegment.slice(1)
        : host;

    return {
      name: pretty.slice(0, POSTER_LIMITS.NAME_MAX),
      tagline: `Featured product at ${host}`.slice(0, POSTER_LIMITS.TAGLINE_MAX),
    };
  } catch {
    return {
      name: "Featured Product",
      tagline: "Featured product on Bounty Wall",
    };
  }
}

// ─── Poster Validation ────────────────────────────────

const URL_BLOCKLIST = [
  "pornhub.com",
  "xvideos.com",
  "xnxx.com",
  "redtube.com",
  "youporn.com",
  "chaturbate.com",
  "onlyfans.com",
  "phishing.com",
  "malware.com",
];

const isBlockedUrl = (url: string): boolean => {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return URL_BLOCKLIST.some(
      (blocked) => hostname === blocked || hostname.endsWith(`.${blocked}`),
    );
  } catch {
    return false;
  }
};

export const posterFormSchema = z.object({
  name: z
    .string()
    .min(
      POSTER_LIMITS.NAME_MIN,
      `Name must be at least ${POSTER_LIMITS.NAME_MIN} characters`,
    )
    .max(
      POSTER_LIMITS.NAME_MAX,
      `Name must be under ${POSTER_LIMITS.NAME_MAX} characters`,
    )
    .transform((v) => v.trim()),
  tagline: z
    .string()
    .min(
      POSTER_LIMITS.TAGLINE_MIN,
      `Tagline must be at least ${POSTER_LIMITS.TAGLINE_MIN} characters`,
    )
    .max(
      POSTER_LIMITS.TAGLINE_MAX,
      `Tagline must be under ${POSTER_LIMITS.TAGLINE_MAX} characters`,
    )
    .transform((v) => v.trim()),
  description: z
    .string()
    .max(
      POSTER_LIMITS.DESCRIPTION_MAX,
      `Description must be under ${POSTER_LIMITS.DESCRIPTION_MAX} characters`,
    )
    .optional()
    .transform((v) => v?.trim()),
  url: z
    .string()
    .max(
      POSTER_LIMITS.URL_MAX,
      `URL must be under ${POSTER_LIMITS.URL_MAX} characters`,
    )
    .url("Must be a valid URL")
    .refine((url) => url.startsWith("https://"), {
      message: "URL must use HTTPS",
    })
    .refine((url) => !isBlockedUrl(url), {
      message: "This URL is not allowed",
    }),
  territoryId: z.string().uuid("Invalid territory"),
  bountyCents: z
    .number()
    .int("Bounty must be a whole number")
    .min(500, "Minimum bounty is $5")
    .max(10_000_000, "Maximum bounty is $100,000"),
  customerPhone: z
    .string()
    .regex(/^\d{10}$/, "Phone must be a 10-digit number")
    .optional(),
  customerEmail: z.string().email("Invalid email").optional(),
});

export type PosterFormData = z.infer<typeof posterFormSchema>;

// ─── Top-up Validation ────────────────────────────────

export const topUpSchema = z.object({
  posterId: z.string().uuid("Invalid poster"),
  amountCents: z
    .number()
    .int()
    .min(100, "Minimum top-up is $1")
    .max(10_000_000, "Maximum top-up is $100,000"),
  customerPhone: z.string().regex(/^\d{10}$/).optional(),
});

export type TopUpFormData = z.infer<typeof topUpSchema>;

// ─── Webhook Validation ───────────────────────────────

export const webhookPayloadSchema = z.object({
  event: z.string().optional(),
  status: z.string().optional(),
  order_id: z.string(),
  payment_id: z.string().optional(),
  utr: z.string().optional(),
  amount: z.number().optional(),
  currency: z.string().optional(),
  reference: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

// ─── Click Tracking ───────────────────────────────────

export const clickSchema = z.object({
  posterId: z.string().uuid("Invalid poster"),
  referrer: z.string().max(500).optional(),
});

// ─── Turnstile Verification ───────────────────────────

export const turnstileSchema = z.object({
  token: z.string().min(1, "Turnstile verification required"),
});

// ─── Image Upload ─────────────────────────────────────

export const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const MAX_IMAGE_SIZE = 1 * 1024 * 1024; // 1 MB

export function validateImage(file: File): {
  valid: boolean;
  error?: string;
} {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    return { valid: false, error: "Only PNG, JPEG, and WebP images are allowed" };
  }
  if (file.size > MAX_IMAGE_SIZE) {
    return { valid: false, error: "Image must be under 1 MB" };
  }
  return { valid: true };
}
