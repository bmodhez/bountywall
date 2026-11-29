import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const hasUpstash = Boolean(
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
);

export const redis = hasUpstash
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    })
  : null;

/**
 * Rate limiters for different endpoints.
 * Uses Upstash Redis sliding window when configured, with an in-memory fallback for local dev/tests.
 */

export const claimRateLimit = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(5, "1 h"),
      analytics: true,
      prefix: "rl:claim",
    })
  : null;

export const clickRateLimit = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(30, "1 m"),
      analytics: true,
      prefix: "rl:click",
    })
  : null;

export const authRateLimit = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "15 m"),
      analytics: true,
      prefix: "rl:auth",
    })
  : null;

export const apiRateLimit = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(60, "1 m"),
      analytics: true,
      prefix: "rl:api",
    })
  : null;

// In-memory fallback window store for local dev / test mode
const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

/**
 * Check rate limit and return metadata headers.
 */
export async function checkRateLimit(
  limiter: Ratelimit | null,
  identifier: string,
  fallbackLimit = 60,
  fallbackWindowMs = 60_000,
): Promise<{
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}> {
  if (limiter) {
    const result = await limiter.limit(identifier);
    return {
      success: result.success,
      limit: result.limit,
      remaining: result.remaining,
      reset: result.reset,
    };
  }

  // Fallback in-memory limiter when Upstash env vars are not set
  const now = Date.now();
  const bucket = memoryBuckets.get(identifier);
  if (!bucket || now > bucket.resetAt) {
    const resetAt = now + fallbackWindowMs;
    memoryBuckets.set(identifier, { count: 1, resetAt });
    return {
      success: true,
      limit: fallbackLimit,
      remaining: fallbackLimit - 1,
      reset: resetAt,
    };
  }

  bucket.count += 1;
  const success = bucket.count <= fallbackLimit;
  return {
    success,
    limit: fallbackLimit,
    remaining: Math.max(0, fallbackLimit - bucket.count),
    reset: bucket.resetAt,
  };
}

/**
 * Get rate limit headers for the response.
 */
export function rateLimitHeaders(result: {
  limit: number;
  remaining: number;
  reset: number;
}): Record<string, string> {
  return {
    "X-RateLimit-Limit": result.limit.toString(),
    "X-RateLimit-Remaining": result.remaining.toString(),
    "X-RateLimit-Reset": result.reset.toString(),
  };
}
