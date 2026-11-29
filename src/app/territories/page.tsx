import Link from "next/link";
import Image from "next/image";
import { connection } from "next/server";
import type { Metadata } from "next";
import { getTerritoriesOverview } from "@/lib/queries";
import { formatBounty } from "@/lib/ranking";
import { timeAgo } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Territories — Bounty Wall",
  description:
    "Explore all territories on Bounty Wall. Every territory has its own wall and #1 leader.",
  alternates: {
    canonical: "/territories",
  },
};

const MINI_GRADIENTS = [
  "from-rust to-amber-700",
  "from-indigo-600 to-violet-700",
  "from-emerald-600 to-teal-700",
  "from-amber-600 to-orange-700",
  "from-sky-600 to-blue-700",
];

function getMiniGradient(name: string): string {
  return MINI_GRADIENTS[(name.charCodeAt(0) || 0) % MINI_GRADIENTS.length];
}

export default async function TerritoriesPage() {
  await connection();
  const items = await getTerritoriesOverview();

  const hottest = items
    .slice()
    .sort((a, b) => {
      if (b.activeCount !== a.activeCount) return b.activeCount - a.activeCount;
      return b.totalBountyCents - a.totalBountyCents;
    })
    .slice(0, 3)
    .filter((item) => item.activeCount > 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl text-ink dark:text-saloon-text tracking-tight">
          Territories
        </h1>
        <p className="text-sm sm:text-base text-ink-light dark:text-saloon-muted mt-1.5">
          Every territory has its own ranking. Pick one to see who leads it.
        </p>
      </div>

      {/* Most Active Territories */}
      {hottest.length > 0 && (
        <section
          aria-label="Most active territories"
          className="poster-card rounded-2xl p-5 mb-8"
        >
          <div className="mb-4">
            <h2 className="font-display text-sm text-ink dark:text-saloon-text flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rust" aria-hidden="true" />
              Most active territories
            </h2>
            <p className="text-xs text-ink-light dark:text-saloon-muted mt-0.5">
              Where bounties are getting claimed right now — and who holds the top spot.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {hottest.map((item, idx) => {
              const leader = item.topPosters[0];
              return (
                <Link
                  key={item.territory.id}
                  href={`/territory/${item.territory.slug}`}
                  className="group block rounded-xl p-4 border border-wood/15 dark:border-white/10 bg-parchment/60 dark:bg-black/25 hover:border-rust/40 dark:hover:border-rust/50 transition-all"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-8 h-8 rounded-lg bg-wood/10 dark:bg-white/[0.06] flex items-center justify-center text-base flex-shrink-0">
                      {item.territory.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-display uppercase tracking-wider text-rust dark:text-rust-light">
                        #{idx + 1} {idx === 0 ? "HOTTEST" : "ACTIVE"}
                      </p>
                      <h3 className="font-display text-sm sm:text-base text-ink dark:text-saloon-text group-hover:text-rust dark:group-hover:text-gold-light transition-colors truncate">
                        {item.territory.name}
                      </h3>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-ink-light dark:text-saloon-muted">
                    <span>
                      {item.activeCount} claim{item.activeCount !== 1 ? "s" : ""}
                    </span>
                    {leader?.liveAt && (
                      <span>{timeAgo(new Date(leader.liveAt))}</span>
                    )}
                  </div>

                  {leader && (
                    <div className="mt-2.5 pt-2.5 border-t border-wood/10 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-ink-light dark:text-saloon-muted flex-shrink-0">
                          Leading
                        </span>
                        <span
                          className={`w-4 h-4 rounded-sm bg-gradient-to-br ${getMiniGradient(leader.name)} text-[9px] text-white font-display flex items-center justify-center flex-shrink-0`}
                        >
                          {leader.name.charAt(0).toUpperCase()}
                        </span>
                        <strong className="font-semibold text-ink dark:text-saloon-text truncate">
                          {leader.name}
                        </strong>
                      </div>
                      <span className="font-display text-rust dark:text-rust-light flex-shrink-0">
                        {formatBounty(leader.currentBountyCents)}
                      </span>
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* All 30 Territories Grid */}
      <section aria-label="All Territories">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <div
              key={item.territory.id}
              className="poster-card rounded-2xl p-4 flex flex-col hover:border-wood/25 dark:hover:border-white/15 transition-colors"
            >
              <Link
                href={`/territory/${item.territory.slug}`}
                className="flex items-center gap-2.5 group mb-3"
              >
                <span className="w-8 h-8 rounded-lg bg-wood/10 dark:bg-white/[0.06] flex items-center justify-center text-base flex-shrink-0">
                  {item.territory.icon}
                </span>
                <h2 className="font-display text-sm sm:text-base text-ink dark:text-saloon-text group-hover:text-rust dark:group-hover:text-gold-light transition-colors truncate">
                  {item.territory.name}
                </h2>
              </Link>

              {/* Inset Top-3 Leaderboard Box */}
              <div className="flex-1 rounded-xl bg-wood/[0.04] dark:bg-black/25 border border-wood/10 dark:border-white/[0.06] p-2.5 flex flex-col justify-center">
                {item.topPosters.length === 0 ? (
                  <div className="py-5 text-center">
                    <p className="text-xs text-ink-light dark:text-saloon-muted mb-1.5">
                      Wide open territory
                    </p>
                    <Link
                      href={`/post?territory=${item.territory.slug}`}
                      className="text-xs font-display text-rust dark:text-gold-light hover:underline"
                    >
                      Claim #1 for $5 →
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {item.topPosters.map((poster, rankIdx) => (
                      <Link
                        key={poster.id}
                        href={`/poster/${poster.slug}`}
                        className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-wood/[0.06] dark:hover:bg-white/[0.05] transition-colors"
                      >
                        <span
                          className={`text-xs font-display w-5 flex-shrink-0 ${
                            rankIdx === 0
                              ? "text-rust dark:text-rust-light"
                              : "text-ink-light dark:text-saloon-muted"
                          }`}
                        >
                          #{rankIdx + 1}
                        </span>
                        <div className="w-6 h-6 rounded-md overflow-hidden flex-shrink-0">
                          {poster.logoUrl ? (
                            <Image
                              src={poster.logoUrl}
                              alt={poster.name}
                              width={24}
                              height={24}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div
                              className={`w-full h-full bg-gradient-to-br ${getMiniGradient(poster.name)} flex items-center justify-center font-display text-[10px] text-white`}
                            >
                              {poster.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <span className="text-xs font-medium text-ink dark:text-saloon-text truncate flex-1">
                          {poster.name}
                        </span>
                        <span className="text-xs font-display text-rust dark:text-rust-light flex-shrink-0">
                          {formatBounty(poster.currentBountyCents)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
