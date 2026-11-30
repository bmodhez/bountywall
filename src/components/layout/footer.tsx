"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatBounty } from "@/lib/ranking";
import { formatNumber } from "@/lib/utils";
import { openConsentSettings } from "@/lib/consent";

interface GlobalStats {
  totalPosters: number;
  totalBountyCents: number;
  totalClicks: number;
  totalVisitors?: number;
}

export function Footer() {
  const [stats, setStats] = useState<GlobalStats | null>(null);

  useEffect(() => {
    fetch("/api/stats")
      .then((r) => r.json())
      .then((data) => {
        if (typeof data.totalPosters === "number") {
          setStats(data);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <footer className="mt-16 border-t border-wood/15 dark:border-saloon-surface-light bg-parchment/60 dark:bg-saloon-bg">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 text-center">
        {/* Subtle caption */}
        <p className="text-xs sm:text-sm text-ink-light dark:text-saloon-muted mb-5">
          Live numbers across{" "}
          <span className="text-rust dark:text-gold font-medium">
            bountywall.lol
          </span>{" "}
          territories
        </p>

        {/* 3 Centered Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto mb-10">
          <div className="poster-card rounded-2xl px-4 py-4 flex flex-col items-center justify-center">
            <p className="font-display text-xl sm:text-2xl text-ink dark:text-saloon-text flex items-center gap-2">
              <span
                className="w-2 h-2 rounded-full bg-emerald-600"
                aria-hidden="true"
              />
              <span>
                {stats ? formatNumber(stats.totalVisitors ?? stats.totalClicks) : "—"}
              </span>
            </p>
            <p className="text-xs text-ink-light dark:text-saloon-muted mt-1">
              visitors
            </p>
          </div>

          <div className="poster-card rounded-2xl px-4 py-4 flex flex-col items-center justify-center">
            <p className="font-display text-xl sm:text-2xl text-rust dark:text-gold-light">
              {stats ? formatBounty(stats.totalBountyCents) : "—"}
            </p>
            <p className="text-xs text-ink-light dark:text-saloon-muted mt-1">
              active bounties
            </p>
          </div>

          <div className="poster-card rounded-2xl px-4 py-4 flex flex-col items-center justify-center">
            <p className="font-display text-xl sm:text-2xl text-ink dark:text-saloon-text">
              {stats ? formatNumber(stats.totalPosters) : "—"}
            </p>
            <p className="text-xs text-ink-light dark:text-saloon-muted mt-1">
              products on wall
            </p>
          </div>
        </div>

        {/* Credits & Centered Links */}
        <p className="text-xs text-ink-light dark:text-saloon-muted mb-2.5">
          Built for makers ·{" "}
          <Link
            href="/"
            className="text-rust dark:text-gold hover:underline font-medium"
          >
            bountywall.lol
          </Link>{" "}
          · Bounties are advertising fees
        </p>

        <nav
          aria-label="Footer Navigation"
          className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-rust dark:text-gold"
        >
          <Link href="/territories" prefetch={false} className="hover:underline">
            Territories
          </Link>
          <span className="text-ink-light/50" aria-hidden="true">·</span>
          <Link href="/hall-of-fame" prefetch={false} className="hover:underline">
            Hall of Fame
          </Link>
          <span className="text-ink-light/50" aria-hidden="true">·</span>
          <Link href="/feed" prefetch={false} className="hover:underline">
            Feed
          </Link>
          <span className="text-ink-light/50" aria-hidden="true">·</span>
          <Link href="/rules" className="hover:underline">
            Rules
          </Link>
          <span className="text-ink-light/50" aria-hidden="true">·</span>
          <Link href="/faq" className="hover:underline">
            FAQ
          </Link>
          <span className="text-ink-light/50" aria-hidden="true">·</span>
          <Link href="/terms" className="hover:underline">
            Terms
          </Link>
          <span className="text-ink-light/50" aria-hidden="true">·</span>
          <Link href="/privacy" className="hover:underline">
            Privacy
          </Link>
          <span className="text-ink-light/50" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={openConsentSettings}
            className="hover:underline cursor-pointer"
          >
            Cookie Settings
          </button>
          <span className="text-ink-light/50" aria-hidden="true">·</span>
          <Link href="/about" className="hover:underline">
            About
          </Link>
        </nav>

        <p className="mt-3 text-[11px] text-ink-light/80 dark:text-saloon-muted">
          Want your product ranked #1?{" "}
          <Link
            href="/post"
            className="text-ink dark:text-saloon-text hover:text-rust dark:hover:text-gold underline"
          >
            Post your bounty on the wall →
          </Link>
        </p>
      </div>
    </footer>
  );
}
