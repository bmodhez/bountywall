import { TerritorySelector } from "@/components/wall";
import { getHallOfFame } from "@/lib/queries";
import { formatBounty } from "@/lib/ranking";
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hall of Fame — #1 Legends",
  description:
    "Honoring #1 Most Wanted territory champions across Bounty Wall.",
};

export default async function HallOfFamePage() {
  const legends = await getHallOfFame(50);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="text-center mb-8">
        <span className="text-5xl mb-3 block" aria-hidden="true">
          🏛️
        </span>
        <h1 className="wanted-stamp text-3xl sm:text-5xl mb-2">
          HALL OF FAME
        </h1>
        <p className="text-sm sm:text-base text-ink-light dark:text-saloon-muted max-w-xl mx-auto">
          Celebrating every founder product that claimed #1 Most Wanted in a territory on Bounty Wall.
        </p>
      </div>

      <div className="mb-8">
        <TerritorySelector />
      </div>

      {legends.length === 0 ? (
        <div className="poster-card rounded-sm text-center py-16 px-6 max-w-xl mx-auto">
          <p className="font-display text-xl text-ink dark:text-saloon-text mb-2">
            No champions crowned yet
          </p>
          <p className="text-sm text-ink-light dark:text-saloon-muted mb-6">
            Claim #1 Most Wanted in any territory to earn your permanent spot in the Hall of Fame.
          </p>
          <Link
            href="/post"
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-rust hover:bg-rust-light text-parchment-light font-semibold text-sm rounded-xl shadow-sm transition-colors"
          >
            Claim #1 Now
          </Link>
        </div>
      ) : (
        <div className="columns-1 sm:columns-2 lg:columns-3 gap-6 space-y-6">
          {legends.map((poster) => (
            <div
              key={poster.id}
              className="poster-card rounded-sm p-5 break-inside-avoid"
            >
              <div className="flex items-center justify-between border-b border-wood/20 pb-2 mb-3 pt-2">
                <span className="most-wanted-badge px-2 py-0.5 text-xs rounded-sm">
                  #1 CHAMPION
                </span>
                <span className="text-xs text-ink-light dark:text-saloon-muted">
                  {poster.territory.icon} {poster.territory.name}
                </span>
              </div>
              <Link href={`/poster/${poster.slug}`} className="block group">
                <h2 className="font-display text-xl text-ink dark:text-saloon-text group-hover:text-rust transition-colors">
                  {poster.name}
                </h2>
                <p className="text-sm text-ink-light dark:text-saloon-muted mt-1">
                  {poster.tagline}
                </p>
              </Link>
              <div className="mt-4 pt-3 border-t border-dashed border-wood/20 flex items-center justify-between text-sm">
                <span className="font-display text-amber-800 dark:text-gold-light">
                  {formatBounty(poster.totalPaidCents)} total
                </span>
                <span className="text-xs text-ink-light dark:text-saloon-muted">
                  🖱️ {poster.clickCount.toLocaleString()} clicks
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
