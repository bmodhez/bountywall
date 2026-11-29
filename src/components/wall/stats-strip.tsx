"use client";

import { formatNumber } from "@/lib/utils";
import { formatBounty } from "@/lib/ranking";

interface StatsStripProps {
  totalPosters: number;
  totalBountyCents: number;
  totalClicks: number;
}

export function StatsStrip({
  totalPosters,
  totalBountyCents,
  totalClicks,
}: StatsStripProps) {
  return (
    <section
      aria-label="Wall Statistics"
      className="inline-flex flex-wrap items-center justify-center gap-3 sm:gap-5 px-4 py-1.5 rounded-full bg-wood/10 dark:bg-saloon-surface/70 border border-wood/15 dark:border-saloon-surface-light text-xs"
    >
      <span className="font-semibold text-ink dark:text-saloon-text">
        📋 <span className="font-display text-amber-800 dark:text-gold-light">{formatNumber(totalPosters)}</span>{" "}
        posters
      </span>
      <span className="text-wood/30 dark:text-saloon-surface-light" aria-hidden="true">•</span>
      <span className="font-semibold text-ink dark:text-saloon-text">
        💰 <span className="font-display text-amber-800 dark:text-gold-light">{formatBounty(totalBountyCents)}</span>{" "}
        total bounty
      </span>
      <span className="text-wood/30 dark:text-saloon-surface-light" aria-hidden="true">•</span>
      <span className="font-semibold text-ink dark:text-saloon-text">
        🖱️ <span className="font-display text-amber-800 dark:text-gold-light">{formatNumber(totalClicks)}</span>{" "}
        clicks
      </span>
    </section>
  );
}
