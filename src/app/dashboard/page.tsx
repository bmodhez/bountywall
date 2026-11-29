"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatBounty } from "@/lib/ranking";

interface ClickPoint {
  date: string;
  count: number;
}

interface DashPoster {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  status: string;
  currentBountyCents: number;
  totalPaidCents: number;
  clickCount: number;
  expiresAt: string | null;
  territory: { name: string; icon: string; slug: string };
  clicksOverTime: ClickPoint[];
}

export default function DashboardPage() {
  const [posters, setPosters] = useState<DashPoster[]>([]);
  const [role, setRole] = useState<string>("user");
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);

  useEffect(() => {
    fetch("/api/dashboard")
      .then(async (r) => {
        if (r.status === 401) {
          setUnauthenticated(true);
          setLoading(false);
          return;
        }
        const d = await r.json();
        setPosters(d.posters ?? []);
        setRole(d.role ?? "user");
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <p className="text-ink-light dark:text-saloon-muted">Loading your posters...</p>
      </div>
    );
  }

  if (unauthenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="poster-card rounded-sm p-6">
          <h1 className="font-display text-2xl text-ink dark:text-saloon-text mb-2">
            Sign In Required
          </h1>
          <p className="text-sm text-ink-light dark:text-saloon-muted mb-6">
            Sign in to view your wanted posters, click analytics, and boost your bounty rank.
          </p>
          <Link
            href="/auth/login?next=/dashboard"
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-rust text-parchment-light font-display text-sm tracking-wider rounded"
          >
            🤠 Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-3xl text-ink dark:text-saloon-text">
            Your Posters
          </h1>
          <p className="text-sm text-ink-light dark:text-saloon-muted mt-1">
            Monitor clicks over time and boost bounties to climb higher on the wall
          </p>
        </div>
        <div className="flex items-center gap-3">
          {role === "admin" && (
            <Link
              href="/admin"
              className="px-4 py-2 bg-wood/15 dark:bg-saloon-surface text-ink dark:text-saloon-text text-sm font-medium rounded hover:bg-wood/25 transition-colors"
            >
              🤠 Sheriff&apos;s Office
            </Link>
          )}
          <Link
            href="/post"
            className="inline-flex items-center gap-2 px-4 py-2 bg-rust hover:bg-rust-light text-parchment-light font-display text-sm tracking-wider rounded shadow-md transition-colors"
          >
            🎯 Post New Bounty
          </Link>
        </div>
      </div>

      {posters.length === 0 ? (
        <div className="text-center py-16 poster-card rounded-sm">
          <p className="font-display text-xl text-ink-light dark:text-saloon-muted mb-4">
            No posters yet
          </p>
          <Link
            href="/post"
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-rust hover:bg-rust-light text-parchment-light font-display text-sm tracking-wider rounded shadow-md transition-colors"
          >
            🎯 Post Your First Bounty
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {posters.map((poster) => {
            const maxDayClicks = Math.max(
              1,
              ...poster.clicksOverTime.map((c) => c.count),
            );

            return (
              <div key={poster.id} className="poster-card rounded-sm p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        href={`/poster/${poster.slug}`}
                        className="font-display text-xl text-ink dark:text-saloon-text hover:text-rust transition-colors truncate"
                      >
                        {poster.name}
                      </Link>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded uppercase ${
                          poster.status === "live"
                            ? "bg-emerald-700/15 text-emerald-900 dark:text-emerald-300"
                            : poster.status === "pending"
                              ? "bg-gold/25 text-ink dark:text-gold"
                              : poster.status === "expired"
                                ? "bg-wood/15 text-ink-light"
                                : "bg-rust/20 text-rust"
                        }`}
                      >
                        {poster.status}
                      </span>
                    </div>
                    <p className="text-sm text-ink-light dark:text-saloon-muted mt-1">
                      {poster.territory.icon} {poster.territory.name} · {poster.tagline}
                    </p>
                    <p className="text-xs text-ink-light dark:text-saloon-muted mt-1">
                      {poster.status === "live"
                        ? "Active on wall (no expiry)"
                        : poster.status === "pending"
                          ? "Awaiting confirmation"
                          : `Status: ${poster.status}`}
                    </p>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <p className="font-display text-2xl text-amber-800 dark:text-gold-light">
                      {formatBounty(poster.currentBountyCents)}
                    </p>
                    <p className="text-xs text-ink-light dark:text-saloon-muted">
                      🖱️ {poster.clickCount} total clicks
                    </p>
                  </div>
                </div>

                {/* Clicks over time (7-day mini bar chart) */}
                {poster.clicksOverTime.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-wood/15">
                    <p className="text-xs font-semibold text-ink-light dark:text-saloon-muted mb-2">
                      Clicks (Last 7 Days)
                    </p>
                    <div className="flex items-end gap-1.5 h-14">
                      {poster.clicksOverTime.map((pt) => {
                        const heightPct = Math.max(
                          8,
                          Math.round((pt.count / maxDayClicks) * 100),
                        );
                        return (
                          <div
                            key={pt.date}
                            className="flex-1 flex flex-col items-center gap-1"
                            title={`${pt.date}: ${pt.count} clicks`}
                          >
                            <div
                              className="w-full bg-rust/75 dark:bg-gold/75 rounded-t-sm transition-all"
                              style={{ height: `${heightPct}%` }}
                            />
                            <span className="text-[10px] text-ink-light dark:text-saloon-muted">
                              {pt.date.slice(5)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {(poster.status === "live" || poster.status === "expired") && (
                    <Link
                      href={`/post?topup=${poster.id}`}
                      className="px-4 py-1.5 text-xs font-display tracking-wide bg-gold hover:bg-gold-light text-ink rounded transition-colors"
                    >
                      💰 Boost Bounty (Rank Higher)
                    </Link>
                  )}
                  <Link
                    href={`/poster/${poster.slug}`}
                    className="px-4 py-1.5 text-xs bg-wood/15 dark:bg-saloon-surface hover:bg-wood/25 text-ink dark:text-saloon-text rounded transition-colors"
                  >
                    View Poster &amp; Badge
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
