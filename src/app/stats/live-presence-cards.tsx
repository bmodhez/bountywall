"use client";

import { useEffect, useState } from "react";
import { formatNumber } from "@/lib/utils";

/** Live client-side reader for online session and daily visitor counts. */
export function LivePresenceCards() {
  const [online, setOnline] = useState<number | null>(null);
  const [visitorsToday, setVisitorsToday] = useState<number | null>(null);

  useEffect(() => {
    const load = () => {
      fetch("/api/presence")
        .then((r) => r.json())
        .then((d) => {
          if (typeof d.online === "number") setOnline(d.online);
          if (typeof d.visitorsToday === "number") setVisitorsToday(d.visitorsToday);
        })
        .catch(() => {});
    };

    load();
    const timer = setInterval(load, 25_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
      <div className="poster-card rounded-2xl p-5">
        <p className="text-xs uppercase tracking-wider text-ink-light dark:text-saloon-muted flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
          Online Now
        </p>
        <p className="font-display text-3xl text-ink dark:text-saloon-text mt-2">
          {online !== null ? formatNumber(online) : "—"}
        </p>
      </div>

      <div className="poster-card rounded-2xl p-5">
        <p className="text-xs uppercase tracking-wider text-ink-light dark:text-saloon-muted">
          Visitors Today (UTC)
        </p>
        <p className="font-display text-3xl text-ink dark:text-saloon-text mt-2">
          {visitorsToday !== null ? formatNumber(visitorsToday) : "—"}
        </p>
      </div>
    </div>
  );
}
