// ─── Constants ─────────────────────────────────────────

/** Minimum bounty in cents ($5 = 500 cents) */
export const MIN_BOUNTY_CENTS = 500;

/** Minimum increment to take #1 position (in cents) */
export const MIN_TAKEOVER_INCREMENT_CENTS = 100;

// ─── Types ─────────────────────────────────────────────

export interface RankEntry {
  posterId: string;
  currentBountyCents: number;
  liveAt: Date | null;
}

export interface RankResult {
  rank: number;
  posterId: string;
  currentBountyCents: number;
}

// ─── Ranking Logic ────────────────────────────────────

/**
 * Rank posters within a territory.
 * - Sort by current_bounty_cents DESC
 * - Ties broken by earliest live_at (first to go live wins)
 * - Only live posters are ranked
 */
export function rankPosters(posters: RankEntry[]): RankResult[] {
  const now = new Date();

  return posters
    .filter((p) => p.currentBountyCents > 0)
    .sort((a, b) => {
      // Higher bounty first
      if (b.currentBountyCents !== a.currentBountyCents) {
        return b.currentBountyCents - a.currentBountyCents;
      }
      // Ties: earlier live_at wins
      const aTime = a.liveAt?.getTime() ?? now.getTime();
      const bTime = b.liveAt?.getTime() ?? now.getTime();
      return aTime - bTime;
    })
    .map((p, index) => ({
      rank: index + 1,
      posterId: p.posterId,
      currentBountyCents: p.currentBountyCents,
    }));
}

/**
 * Calculate the minimum bounty needed to take #1 in a territory.
 * Returns the current #1 bounty + MIN_TAKEOVER_INCREMENT_CENTS,
 * or MIN_BOUNTY_CENTS if no posters exist.
 */
export function getMinTakeoverBounty(
  currentTopBountyCents: number | null,
): number {
  if (!currentTopBountyCents || currentTopBountyCents < MIN_BOUNTY_CENTS) {
    return MIN_BOUNTY_CENTS;
  }
  return currentTopBountyCents + MIN_TAKEOVER_INCREMENT_CENTS;
}

/**
 * Validate that a bounty amount meets minimum requirements.
 */
export function validateBountyAmount(amountCents: number): {
  valid: boolean;
  error?: string;
} {
  if (!Number.isInteger(amountCents)) {
    return { valid: false, error: "Bounty must be a whole number of cents" };
  }
  if (amountCents < MIN_BOUNTY_CENTS) {
    return {
      valid: false,
      error: `Minimum bounty is $${(MIN_BOUNTY_CENTS / 100).toFixed(2)}`,
    };
  }
  if (amountCents > 100_000_00) {
    // $100,000 max
    return { valid: false, error: "Maximum bounty is $100,000" };
  }
  return { valid: true };
}

/**
 * Check if a poster would dethrone the current #1.
 */
export function wouldDethrone(
  newBountyCents: number,
  currentTopBountyCents: number | null,
): boolean {
  if (!currentTopBountyCents) return false;
  return newBountyCents > currentTopBountyCents;
}

/**
 * Format cents to display currency (USD).
 */
export function formatBounty(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

/**
 * Format INR paise for YouPI-PG UPI checkout display.
 */
export function formatBountyINR(paise: number): string {
  const hasFraction = paise % 100 !== 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}
