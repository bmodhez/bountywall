import Link from "next/link";
import {
  HeroSection,
  WallGrid,
  TerritorySelector,
  LiveFeed,
} from "@/components/wall";
import {
  getMostWantedPosters,
  getRecentEvents,
  getLiveBountiesByTerritorySlug,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [posters, events, territoryBountyLists] = await Promise.all([
    getMostWantedPosters(40),
    getRecentEvents(10),
    getLiveBountiesByTerritorySlug(),
  ]);

  const territoryTopBounties: Record<string, number> = {};
  let topBounty = 0;
  for (const [slug, list] of Object.entries(territoryBountyLists)) {
    if (list.length > 0) {
      territoryTopBounties[slug] = list[0];
      if (list[0] > topBounty) topBounty = list[0];
    }
  }

  return (
    <div>
      {/* Clean Territory Capsule Strip */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-1 pb-2">
        <TerritorySelector />
      </div>

      {/* Compact Hero */}
      <HeroSection
        topBountyCents={topBounty}
        territoryTopBounties={territoryTopBounties}
        territoryBountyLists={territoryBountyLists}
      />

      {/* Centered Wall + Minimal Live Feed */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-2 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          <div className="lg:col-span-8">
            <h2 className="font-display text-sm text-ink dark:text-saloon-text mb-3 px-1">
              Most Wanted
            </h2>
            <WallGrid posters={posters} />
          </div>

          <aside className="lg:col-span-4" aria-label="Live Activity Feed">
            <div className="sticky top-16">
              <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="font-display text-sm text-ink dark:text-saloon-text flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-rust" aria-hidden="true" />
                  Live Feed
                </h2>
                <Link
                  href="/feed"
                  prefetch={false}
                  className="text-xs text-ink-light dark:text-saloon-muted hover:text-rust dark:hover:text-gold-light"
                >
                  See all ›
                </Link>
              </div>
              <div className="poster-card rounded-2xl p-3.5">
                <LiveFeed events={events} compact />
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
