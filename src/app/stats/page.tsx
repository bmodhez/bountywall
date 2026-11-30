import type { Metadata } from "next";
import Link from "next/link";
import { getGlobalStats, getTerritoriesOverview } from "@/lib/queries";
import { formatBounty } from "@/lib/ranking";
import { formatNumber } from "@/lib/utils";
import { LivePresenceCards } from "./live-presence-cards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Live Stats",
  description:
    "Public live traffic, visitor counts, active bounties, and clicks across bountywall.lol.",
};

export default async function StatsPage() {
  const [globalStats, territories] = await Promise.all([
    getGlobalStats(),
    getTerritoriesOverview(),
  ]);

  const activeTerritories = territories
    .filter((item) => item.activeCount > 0)
    .sort((a, b) => b.totalBountyCents - a.totalBountyCents);

  const datafastShareUrl = process.env.NEXT_PUBLIC_DATAFAST_SHARE_URL;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl text-ink dark:text-saloon-text">
            Live Wall Stats
          </h1>
          <p className="text-sm text-ink-light dark:text-saloon-muted mt-1">
            Real-time traffic, visitor counts, and active bounties across{" "}
            <span className="text-rust dark:text-gold font-medium">bountywall.lol</span>.
          </p>
        </div>

        {datafastShareUrl && (
          <a
            href={datafastShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rust hover:bg-rust-light text-white text-xs font-semibold shadow-xs transition-colors"
          >
            DataFast Public Dashboard →
          </a>
        )}
      </div>

      <LivePresenceCards />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        <div className="poster-card rounded-2xl p-4">
          <p className="text-xs text-ink-light dark:text-saloon-muted">All-time Visitors</p>
          <p className="font-display text-2xl text-ink dark:text-saloon-text mt-1">
            {formatNumber(globalStats.totalVisitors)}
          </p>
        </div>

        <div className="poster-card rounded-2xl p-4">
          <p className="text-xs text-ink-light dark:text-saloon-muted">Products on Wall</p>
          <p className="font-display text-2xl text-ink dark:text-saloon-text mt-1">
            {formatNumber(globalStats.totalPosters)}
          </p>
        </div>

        <div className="poster-card rounded-2xl p-4">
          <p className="text-xs text-ink-light dark:text-saloon-muted">Active Bounties</p>
          <p className="font-display text-2xl text-rust dark:text-gold-light mt-1">
            {formatBounty(globalStats.totalBountyCents)}
          </p>
        </div>

        <div className="poster-card rounded-2xl p-4">
          <p className="text-xs text-ink-light dark:text-saloon-muted">Total Clicks</p>
          <p className="font-display text-2xl text-ink dark:text-saloon-text mt-1">
            {formatNumber(globalStats.totalClicks)}
          </p>
        </div>
      </div>

      <section className="poster-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-base text-ink dark:text-saloon-text">
            Active Territories
          </h2>
          <Link
            href="/territories"
            prefetch={false}
            className="text-xs text-rust dark:text-gold hover:underline"
          >
            All territories →
          </Link>
        </div>

        {activeTerritories.length === 0 ? (
          <p className="text-sm text-ink-light dark:text-saloon-muted py-4">
            No live bounties posted yet.{" "}
            <Link href="/post" className="text-rust dark:text-gold underline">
              Claim #1 on the wall
            </Link>
            .
          </p>
        ) : (
          <div className="divide-y divide-wood/10 dark:divide-white/8">
            {activeTerritories.map(({ territory, activeCount, totalBountyCents }) => (
              <div
                key={territory.id}
                className="py-2.5 flex items-center justify-between gap-4 text-sm"
              >
                <Link
                  href={`/territory/${territory.slug}`}
                  prefetch={false}
                  className="font-medium text-ink dark:text-saloon-text hover:text-rust dark:hover:text-gold transition-colors"
                >
                  <span className="mr-2">{territory.icon}</span>
                  {territory.name}
                </Link>
                <div className="flex items-center gap-4 text-xs text-ink-light dark:text-saloon-muted shrink-0">
                  <span>
                    {activeCount} {activeCount === 1 ? "listing" : "listings"}
                  </span>
                  <span className="font-semibold text-rust dark:text-gold-light">
                    {formatBounty(totalBountyCents)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
