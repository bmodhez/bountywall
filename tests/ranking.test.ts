import { describe, it, expect } from "vitest";
import {
  rankPosters,
  getMinTakeoverBounty,
  validateBountyAmount,
  wouldDethrone,
  formatBounty,
  MIN_BOUNTY_CENTS,
  MIN_TAKEOVER_INCREMENT_CENTS,
} from "@/lib/ranking";

describe("rankPosters", () => {
  it("should rank posters by bounty descending", () => {
    const posters = [
      { posterId: "a", currentBountyCents: 500, liveAt: new Date() },
      { posterId: "b", currentBountyCents: 1500, liveAt: new Date() },
      { posterId: "c", currentBountyCents: 1000, liveAt: new Date() },
    ];
    const ranked = rankPosters(posters);
    expect(ranked[0].posterId).toBe("b");
    expect(ranked[0].rank).toBe(1);
    expect(ranked[1].posterId).toBe("c");
    expect(ranked[1].rank).toBe(2);
    expect(ranked[2].posterId).toBe("a");
    expect(ranked[2].rank).toBe(3);
  });

  it("should break ties by earliest liveAt", () => {
    const earlier = new Date("2024-01-01");
    const later = new Date("2024-01-02");
    const posters = [
      { posterId: "a", currentBountyCents: 1000, liveAt: later },
      { posterId: "b", currentBountyCents: 1000, liveAt: earlier },
    ];
    const ranked = rankPosters(posters);
    expect(ranked[0].posterId).toBe("b"); // earlier wins
    expect(ranked[1].posterId).toBe("a");
  });

  it("should filter out zero-bounty posters", () => {
    const posters = [
      { posterId: "a", currentBountyCents: 0, liveAt: new Date() },
      { posterId: "b", currentBountyCents: 500, liveAt: new Date() },
    ];
    const ranked = rankPosters(posters);
    expect(ranked).toHaveLength(1);
    expect(ranked[0].posterId).toBe("b");
  });

  it("should handle empty array", () => {
    expect(rankPosters([])).toHaveLength(0);
  });
});

describe("getMinTakeoverBounty", () => {
  it("should return MIN_BOUNTY_CENTS when no current top", () => {
    expect(getMinTakeoverBounty(null)).toBe(MIN_BOUNTY_CENTS);
    expect(getMinTakeoverBounty(0)).toBe(MIN_BOUNTY_CENTS);
  });

  it("should return current top + increment", () => {
    expect(getMinTakeoverBounty(1000)).toBe(1000 + MIN_TAKEOVER_INCREMENT_CENTS);
    expect(getMinTakeoverBounty(5000)).toBe(5000 + MIN_TAKEOVER_INCREMENT_CENTS);
  });

  it("should use MIN_BOUNTY_CENTS when current top is below minimum", () => {
    expect(getMinTakeoverBounty(100)).toBe(MIN_BOUNTY_CENTS);
  });
});

describe("validateBountyAmount", () => {
  it("should accept valid amounts", () => {
    expect(validateBountyAmount(500).valid).toBe(true);
    expect(validateBountyAmount(10000).valid).toBe(true);
    expect(validateBountyAmount(10_000_000).valid).toBe(true);
  });

  it("should reject below minimum", () => {
    const result = validateBountyAmount(100);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("Minimum");
  });

  it("should reject above maximum", () => {
    const result = validateBountyAmount(100_000_01);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("Maximum");
  });

  it("should reject non-integer", () => {
    const result = validateBountyAmount(500.5);
    expect(result.valid).toBe(false);
  });
});

describe("wouldDethrone", () => {
  it("should return true when new bounty exceeds current top", () => {
    expect(wouldDethrone(1500, 1000)).toBe(true);
  });

  it("should return false when new bounty equals current top", () => {
    expect(wouldDethrone(1000, 1000)).toBe(false);
  });

  it("should return false when no current top", () => {
    expect(wouldDethrone(1000, null)).toBe(false);
  });
});

describe("formatBounty", () => {
  it("should format cents as USD", () => {
    expect(formatBounty(500)).toBe("$5");
    expect(formatBounty(10000)).toBe("$100");
    expect(formatBounty(1700100)).toBe("$17,001");
  });

  it("should handle zero", () => {
    expect(formatBounty(0)).toBe("$0");
  });
});
