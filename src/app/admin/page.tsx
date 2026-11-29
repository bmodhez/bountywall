"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatBounty } from "@/lib/ranking";
import { timeAgo } from "@/lib/utils";

interface AdminPoster {
  id: string;
  name: string;
  slug: string;
  url: string;
  status: string;
  isSheriffPick: boolean;
  currentBountyCents: number;
  createdAt: string;
  owner: { email: string };
  territory: { name: string; icon: string };
}

export default function AdminPage() {
  const [posters, setPosters] = useState<AdminPoster[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "live" | "rejected">("all");

  useEffect(() => {
    fetch("/api/admin/posters")
      .then(async (r) => {
        if (r.status === 401 || r.status === 403) {
          setAccessError(
            r.status === 401
              ? "Please sign in as an admin to access the Sheriff's Office."
              : "Access denied. Admin role required.",
          );
          setLoading(false);
          return;
        }
        const d = await r.json();
        setPosters(d.posters ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleAction = async (
    posterId: string,
    action: "approve" | "reject" | "toggle_sheriff_pick",
  ) => {
    setStatusMsg("");
    const r = await fetch("/api/admin/moderate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ posterId, action }),
    });
    const data = await r.json();
    if (r.ok) {
      setPosters((prev) =>
        prev.map((p) => {
          if (p.id !== posterId) return p;
          if (action === "toggle_sheriff_pick") {
            return { ...p, isSheriffPick: data.isSheriffPick };
          }
          return { ...p, status: action === "approve" ? "live" : "rejected" };
        }),
      );
      if (action === "reject") {
        setStatusMsg(
          data.manualRefundRequired
            ? "Listing rejected. Flagged for manual UPI refund."
            : "Listing rejected and refund triggered.",
        );
      }
    }
  };

  const filtered =
    filter === "all" ? posters : posters.filter((p) => p.status === filter);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 text-center">
        <p className="text-ink-light dark:text-saloon-muted">Loading Sheriff&apos;s Office...</p>
      </div>
    );
  }

  if (accessError) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="poster-card rounded-sm p-6">
          <h1 className="font-display text-2xl text-rust mb-2">🤠 Sheriff Only</h1>
          <p className="text-sm text-ink-light dark:text-saloon-muted mb-5">
            {accessError}
          </p>
          <Link
            href="/auth/login?next=/admin"
            className="inline-block px-5 py-2 bg-rust text-parchment-light font-display text-sm rounded"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="font-display text-3xl text-ink dark:text-saloon-text mb-2">
        🤠 Sheriff&apos;s Office (Moderation)
      </h1>
      <p className="text-sm text-ink-light dark:text-saloon-muted mb-6">
        Review live &amp; pending listings. Rejecting a paid listing triggers a refund.
      </p>

      {statusMsg && (
        <div className="mb-4 p-3 bg-gold/20 border border-gold rounded text-sm text-ink">
          {statusMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-6">
        {(["all", "pending", "live", "rejected"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 text-sm rounded transition-colors ${
              filter === f
                ? "bg-rust text-parchment-light"
                : "bg-wood/15 dark:bg-saloon-surface text-ink dark:text-saloon-text hover:bg-wood/25"
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.map((poster) => (
          <div
            key={poster.id}
            className="poster-card rounded-sm p-4 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <Link
                  href={`/poster/${poster.slug}`}
                  className="font-display text-ink dark:text-saloon-text hover:text-rust"
                >
                  {poster.name}
                </Link>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded ${
                    poster.status === "live"
                      ? "bg-emerald-700/15 text-emerald-900 dark:text-emerald-300"
                      : poster.status === "pending"
                        ? "bg-gold/25 text-ink"
                        : "bg-rust/20 text-rust"
                  }`}
                >
                  {poster.status}
                </span>
                {poster.isSheriffPick && (
                  <span className="text-xs font-display text-amber-800 dark:text-gold">
                    ⭐ Sheriff&apos;s Pick
                  </span>
                )}
              </div>
              <p className="text-xs text-ink-light dark:text-saloon-muted">
                {poster.territory.icon} {poster.territory.name} · {poster.owner.email} ·{" "}
                {poster.url}
              </p>
              <p className="text-xs text-ink-light dark:text-saloon-muted">
                {timeAgo(new Date(poster.createdAt))} · {formatBounty(poster.currentBountyCents)}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleAction(poster.id, "toggle_sheriff_pick")}
                className="px-3 py-1.5 text-xs bg-gold/20 text-ink hover:bg-gold/30 rounded transition-colors"
              >
                {poster.isSheriffPick ? "Unpick ⭐" : "Sheriff's Pick ⭐"}
              </button>
              {poster.status === "pending" && (
                <button
                  type="button"
                  onClick={() => handleAction(poster.id, "approve")}
                  className="px-3 py-1.5 text-xs bg-emerald-700/15 text-emerald-900 hover:bg-emerald-700/25 rounded transition-colors"
                >
                  ✅ Approve
                </button>
              )}
              {poster.status !== "rejected" && (
                <button
                  type="button"
                  onClick={() => handleAction(poster.id, "reject")}
                  className="px-3 py-1.5 text-xs bg-rust/20 text-rust hover:bg-rust/30 rounded transition-colors"
                >
                  🚫 Takedown + Refund
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
