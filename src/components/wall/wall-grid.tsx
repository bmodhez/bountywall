"use client";

import { Fragment } from "react";
import Link from "next/link";
import { PosterCard } from "./poster-card";
import type { Poster, Territory } from "@/db/types";

interface WallGridProps {
  posters: (Poster & { territory?: Territory })[];
  showTerritory?: boolean;
  startRank?: number;
}

export function WallGrid({
  posters,
  showTerritory = true,
  startRank = 1,
}: WallGridProps) {
  if (posters.length === 0) {
    return (
      <div className="poster-card rounded-lg text-center py-16 px-6">
        <p className="wanted-stamp text-xl mb-2">NO BOUNTIES YET</p>
        <p className="text-sm text-ink-light dark:text-saloon-muted mb-6">
          This territory is wide open. Claim the #1 spot on the wall!
        </p>
        <Link
          href="/post"
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-rust hover:bg-rust-light text-parchment-light font-display text-sm rounded-lg shadow-sm transition-colors"
        >
          Post First Bounty
        </Link>
      </div>
    );
  }

  const showTop20Divider = startRank <= 20 && startRank + posters.length - 1 > 20;

  return (
    <div className="flex flex-col gap-2.5">
      {posters.map((poster, index) => {
        const rank = startRank + index;
        return (
          <Fragment key={poster.id}>
            <PosterCard
              poster={poster}
              rank={rank}
              showTerritory={showTerritory}
            />
            {showTop20Divider && rank === 20 && (
              <div
                className="my-3.5 flex items-center gap-3 px-1"
                aria-label="Top 20 boundary"
              >
                <div className="h-px flex-1 bg-wood/15 dark:bg-white/[0.08]" />
                <span className="px-3.5 py-1 rounded-full bg-rust/12 dark:bg-[#2B1913] border border-rust/20 dark:border-[#E06C4B]/20 text-[11px] font-semibold uppercase tracking-wider text-rust dark:text-[#E06C4B]">
                  TOP 20
                </span>
                <div className="h-px flex-1 bg-wood/15 dark:bg-white/[0.08]" />
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
