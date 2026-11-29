"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase";
import { timeAgo } from "@/lib/utils";
import { formatBounty } from "@/lib/ranking";
import type { Event, Poster, Territory } from "@/db/types";

type EventWithRelations = Event & {
  poster?: Poster | null;
  territory?: Territory | null;
};

interface LiveFeedProps {
  events: EventWithRelations[];
  compact?: boolean;
}

export function LiveFeed({
  events: initialEvents,
  compact = false,
}: LiveFeedProps) {
  const [liveEvents, setLiveEvents] = useState<EventWithRelations[]>([]);
  const [dethronedBanner, setDethronedBanner] = useState<string | null>(null);

  const seenIds = new Set<string>();
  const events = [...liveEvents, ...initialEvents].filter((ev) => {
    if (seenIds.has(ev.id)) return false;
    seenIds.add(ev.id);
    return true;
  });

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;

    const supabase = createClient();
    const channel = supabase
      .channel("bountywall-live-events")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "events" },
        (payload) => {
          const row = payload.new as {
            id: string;
            type: Event["type"];
            poster_id: string | null;
            territory_id: string | null;
            meta: Record<string, unknown> | null;
            created_at: string;
          };

          const incoming: EventWithRelations = {
            id: row.id,
            type: row.type,
            posterId: row.poster_id,
            territoryId: row.territory_id,
            meta: row.meta,
            createdAt: new Date(row.created_at),
            poster: null,
            territory: null,
          };

          setLiveEvents((prev) => [incoming, ...prev].slice(0, compact ? 15 : 50));

          if (row.type === "dethroned") {
            const posterName =
              (row.meta?.posterName as string) ?? "A challenger";
            const dethronedName =
              (row.meta?.dethronedPosterName as string) ?? "the leader";
            setDethronedBanner(
              `DETHRONED! ${posterName} knocked ${dethronedName} off #1!`,
            );
            setTimeout(() => setDethronedBanner(null), 6000);
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [compact]);

  return (
    <div>
      {/* Shake + DETHRONED Alert Banner when #1 changes live */}
      <AnimatePresence>
        {dethronedBanner && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{
              opacity: 1,
              y: 0,
              x: [0, -6, 6, -4, 4, 0],
            }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.5 }}
            role="status"
            aria-live="polite"
            className="mb-3 p-3 rounded-sm border-2 border-rust bg-rust text-parchment-light font-display text-xs tracking-wide shadow-md"
          >
            👑 {dethronedBanner}
          </motion.div>
        )}
      </AnimatePresence>

      {events.length === 0 ? (
        <div className="text-center py-8 text-ink-light dark:text-saloon-muted text-sm">
          No activity yet. Be the first!
        </div>
      ) : (
        <div className="divide-y divide-wood/15 dark:divide-saloon-surface-light">
          {events.map((event) => (
            <FeedItem key={event.id} event={event} compact={compact} />
          ))}
        </div>
      )}
    </div>
  );
}

function FeedItem({
  event,
  compact,
}: {
  event: EventWithRelations;
  compact: boolean;
}) {
  const meta = event.meta as Record<string, unknown> | null;
  const posterName =
    (meta?.posterName as string) ?? event.poster?.name ?? "Unknown";
  const bountyCents = (meta?.bountyCents as number) ?? 0;
  const dethronedName = (meta?.dethronedPosterName as string) ?? "";

  const config = getEventConfig(event.type);

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25 }}
      className={`flex items-start gap-3 ${compact ? "py-2.5" : "py-3.5"}`}
    >
      <span className={`flex-shrink-0 ${compact ? "text-base" : "text-xl"}`}>
        {config.icon}
      </span>
      <div className="flex-1 min-w-0">
        <p
          className={`${compact ? "text-xs" : "text-sm"} text-ink dark:text-saloon-text`}
        >
          <span className="font-semibold">{posterName}</span>{" "}
          <span className="text-ink-light dark:text-saloon-text/80">
            {config.verb}
          </span>
          {event.territory && (
            <span className="text-ink-light dark:text-saloon-text/80">
              {" "}
              in {event.territory.icon} {event.territory.name}
            </span>
          )}
          {dethronedName && (
            <span className="text-rust dark:text-rust-light font-semibold">
              {" "}
              — {dethronedName} dethroned!
            </span>
          )}
          {bountyCents > 0 && (
            <span className="text-amber-800 dark:text-gold font-display ml-1.5">
              {formatBounty(bountyCents)}
            </span>
          )}
        </p>
        <p
          className={`${compact ? "text-[11px]" : "text-xs"} text-ink-light/85 dark:text-saloon-muted mt-0.5`}
        >
          {timeAgo(new Date(event.createdAt))}
        </p>
      </div>
    </motion.div>
  );
}

function getEventConfig(type: string) {
  switch (type) {
    case "claimed":
      return { icon: "🎯", verb: "claimed a spot" };
    case "dethroned":
      return { icon: "👑", verb: "took #1" };
    case "topped_up":
      return { icon: "💰", verb: "topped up" };
    case "expired":
      return { icon: "⏰", verb: "expired" };
    case "rejected":
      return { icon: "🚫", verb: "was removed" };
    case "renewed":
      return { icon: "🔄", verb: "renewed" };
    default:
      return { icon: "📋", verb: "updated" };
  }
}
