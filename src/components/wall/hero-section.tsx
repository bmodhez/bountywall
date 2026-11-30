"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import {
  formatBounty,
  getMinTakeoverBounty,
  MIN_BOUNTY_CENTS,
} from "@/lib/ranking";
import { normalizeProductInputUrl, POSTER_LIMITS } from "@/lib/validations";
import { AnimatedCounter } from "./animated-counter";
import { TerritoryDropdown } from "./territory-dropdown";
import { ConfirmRankModal } from "./confirm-rank-modal";

interface HeroSectionProps {
  topBountyCents: number;
  territoryTopBounties?: Record<string, number>;
  territoryBountyLists?: Record<string, number[]>;
}

export function HeroSection({
  topBountyCents,
  territoryTopBounties = {},
  territoryBountyLists = {},
}: HeroSectionProps) {
  const router = useRouter();
  const initialTakeOne = getMinTakeoverBounty(topBountyCents || null);
  const [bountyCents, setBountyCents] = useState(initialTakeOne);
  const [url, setUrl] = useState("");
  const [territory, setTerritory] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [inputError, setInputError] = useState("");

  const selectedTop = territory
    ? (territoryTopBounties[territory] ?? 0)
    : topBountyCents;
  const takeOneAmount = getMinTakeoverBounty(selectedTop || null);

  const handleTerritoryChange = (slug: string) => {
    setTerritory(slug);
    const nextTop = slug ? (territoryTopBounties[slug] ?? 0) : topBountyCents;
    setBountyCents(getMinTakeoverBounty(nextTop || null));
  };

  const increment = () =>
    setBountyCents((prev) => Math.min(prev + 100, 10_000_000));
  const decrement = () =>
    setBountyCents((prev) => Math.max(prev - 100, MIN_BOUNTY_CENTS));

  const isTopSpot = bountyCents >= takeOneAmount;

  const targetSlug = territory || "other";
  const targetBounties = territoryBountyLists[targetSlug] ?? [];
  const projectedRank =
    targetBounties.filter((b) => b >= bountyCents).length + 1;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setInputError("");

    if (!territory) {
      setInputError("Select a territory before posting a bounty");
      return;
    }

    const trimmed = url.trim();
    if (!trimmed) {
      router.push(
        `/post?territory=${encodeURIComponent(territory)}&bounty=${bountyCents}${isTopSpot ? "&takeTop=1" : ""}`,
      );
      return;
    }

    const normalized = normalizeProductInputUrl(trimmed);
    if (!normalized.startsWith("https://")) {
      setInputError("Enter a valid domain, https:// URL, or @handle");
      return;
    }

    setModalOpen(true);
  };

  return (
    <section className="parchment-bg relative z-30 pt-7 sm:pt-8 pb-6">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
        {/* Centered Headline + Modern Pill Stepper */}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
          <h1 className="font-display text-3xl sm:text-[36px] text-ink dark:text-saloon-text leading-tight">
            {isTopSpot ? "Claim #1 for" : "Claim your spot for"}
          </h1>

          <div className="inline-flex items-center gap-2.5">
            <button
              type="button"
              onClick={decrement}
              className="w-7 h-7 rounded-full bg-rust/12 hover:bg-rust/20 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-rust dark:text-[#E06C4B] font-bold text-sm transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust cursor-pointer"
              aria-label="Decrease bounty by $1"
            >
              −
            </button>
            <AnimatedCounter
              cents={bountyCents}
              className="font-display text-3xl sm:text-[36px] text-rust dark:text-[#E06C4B] leading-tight"
            />
            <button
              type="button"
              onClick={increment}
              className="w-7 h-7 rounded-full bg-rust/12 hover:bg-rust/20 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-rust dark:text-[#E06C4B] font-bold text-sm transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust cursor-pointer"
              aria-label="Increase bounty by $1"
            >
              +
            </button>
          </div>
        </div>

        {!isTopSpot && (
          <div className="mt-1.5">
            <button
              type="button"
              onClick={() => setBountyCents(takeOneAmount)}
              className="text-xs font-medium text-rust dark:text-gold hover:underline cursor-pointer"
            >
              Claim #1 for {formatBounty(takeOneAmount)} instead →
            </button>
          </div>
        )}

        {/* Modern Unified Claim Bar */}
        <form
          onSubmit={handleSubmit}
          className="mt-5 max-w-[740px] mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <div className="flex-1 relative">
            <Globe
              className="w-4 h-4 text-ink-light/60 dark:text-saloon-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="hero-url" className="sr-only">
              Your product URL or @handle
            </label>
            <input
              id="hero-url"
              type="text"
              maxLength={POSTER_LIMITS.URL_MAX}
              placeholder="Your product URL or @handle"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (inputError) setInputError("");
              }}
              className="w-full h-11 sm:h-12 pl-10 pr-4 rounded-xl bg-parchment-light/95 dark:bg-[#1B130E] border border-wood/15 dark:border-white/[0.09] text-sm sm:text-[14.5px] text-ink dark:text-saloon-text placeholder:text-ink-light/65 dark:placeholder:text-saloon-muted/85 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
            />
          </div>

          <TerritoryDropdown
            value={territory}
            onChange={(slug) => {
              handleTerritoryChange(slug);
              if (inputError) setInputError("");
            }}
          />

          <button
            type="submit"
            disabled={!territory}
            title={!territory ? "Select a territory first" : undefined}
            className="inline-flex items-center justify-center h-11 sm:h-12 px-6 rounded-xl bg-rust hover:bg-rust-light disabled:opacity-45 disabled:hover:bg-rust disabled:cursor-not-allowed text-parchment-light font-semibold text-sm shadow-sm hover:shadow transition-all whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
          >
            Post Bounty
          </button>
        </form>

        {inputError && (
          <p className="mt-2 text-xs text-rust dark:text-rust-light">
            {inputError}
          </p>
        )}

        <p className="mt-3 text-xs text-ink-light/85 dark:text-saloon-muted">
          No ads, no API keys, no revenue sharing. Claim a rank on the{" "}
          <span className="font-medium text-ink dark:text-saloon-text">
            bountywall.lol
          </span>{" "}
          public leaderboard and take #1 when this site goes viral.
        </p>
      </div>

      <ConfirmRankModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        productInput={url.trim()}
        territorySlug={territory}
        projectedRank={projectedRank}
        bountyCents={bountyCents}
      />
    </section>
  );
}
