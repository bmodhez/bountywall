"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Star } from "lucide-react";
import { formatBounty, MIN_TAKEOVER_INCREMENT_CENTS } from "@/lib/ranking";
import { formatNumber, timeAgo } from "@/lib/utils";
import type { Poster, Territory } from "@/db/types";

interface PosterCardProps {
  poster: Poster & { territory?: Territory };
  rank: number;
  showTerritory?: boolean;
}

const AVATAR_GRADIENTS = [
  "from-rust to-amber-700",
  "from-indigo-600 to-violet-700",
  "from-emerald-600 to-teal-700",
  "from-amber-600 to-orange-700",
  "from-sky-600 to-blue-700",
  "from-rose-600 to-pink-700",
];

function getAvatarGradient(name: string): string {
  const code = name.charCodeAt(0) || 0;
  return AVATAR_GRADIENTS[code % AVATAR_GRADIENTS.length];
}

function getHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function PosterLogo({
  poster,
  sizeClass,
  sizes,
}: {
  poster: Poster;
  sizeClass: string;
  sizes: string;
}) {
  return (
    <div
      className={`relative flex-shrink-0 rounded-xl overflow-hidden shadow-xs ring-1 ring-wood/10 dark:ring-white/10 ${sizeClass}`}
    >
      {poster.logoUrl ? (
        <Image
          src={poster.logoUrl}
          alt={`${poster.name} logo`}
          fill
          className="object-cover"
          sizes={sizes}
        />
      ) : (
        <div
          className={`w-full h-full bg-gradient-to-br ${getAvatarGradient(poster.name)} flex items-center justify-center font-display text-white text-lg`}
        >
          {poster.name.charAt(0).toUpperCase()}
        </div>
      )}
    </div>
  );
}

function PosterHoverPill({
  rank,
  claimAmountCents,
  territorySlug,
}: {
  rank: number;
  claimAmountCents: number;
  territorySlug?: string;
}) {
  const href = `/post?territory=${encodeURIComponent(territorySlug ?? "")}&bounty=${claimAmountCents}${rank === 1 ? "&takeTop=1" : ""}`;
  return (
    <Link
      href={href}
      className="absolute -top-3 left-1/2 -translate-x-1/2 z-30 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto transition-opacity duration-150 whitespace-nowrap px-3 py-0.5 rounded-full bg-rust hover:bg-rust-light text-parchment-light font-display text-[11px] shadow-md"
    >
      Claim #{rank} for {formatBounty(claimAmountCents)}
    </Link>
  );
}

function PosterMetaLine({
  poster,
  showTerritory,
}: {
  poster: Poster & { territory?: Territory };
  showTerritory: boolean;
}) {
  const hasTerritory = showTerritory && Boolean(poster.territory);
  const hasLiveAgo = Boolean(poster.liveAt);
  const hostname = getHostname(poster.url);

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-light/85 dark:text-saloon-muted">
      {hasTerritory && poster.territory && (
        <Link
          href={`/territory/${poster.territory.slug}`}
          className="relative z-20 inline-flex items-center gap-1 font-medium text-ink dark:text-saloon-text/90 hover:text-rust dark:hover:text-gold-light transition-colors"
        >
          <span>{poster.territory.icon}</span>
          <span>{poster.territory.name}</span>
        </Link>
      )}
      {hasLiveAgo && poster.liveAt && (
        <>
          {hasTerritory && <span aria-hidden="true">·</span>}
          <span>{timeAgo(new Date(poster.liveAt))}</span>
        </>
      )}
      {hostname && (
        <>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-[140px]">{hostname}</span>
        </>
      )}
      <span aria-hidden="true">·</span>
      <span>{formatNumber(poster.clickCount)} {poster.clickCount === 1 ? "click" : "clicks"}</span>
      <span aria-hidden="true">·</span>
      <Link
        href={`/poster/${poster.slug}`}
        className="relative z-20 font-medium text-ink-light dark:text-saloon-text/75 hover:text-rust dark:hover:text-gold-light hover:underline transition-colors"
      >
        see details
      </Link>
    </div>
  );
}

export function PosterCard({
  poster,
  rank,
  showTerritory = true,
}: PosterCardProps) {
  const isFirst = rank === 1;
  const isTopThree = rank <= 3;
  const claimRankCents = poster.currentBountyCents + MIN_TAKEOVER_INCREMENT_CENTS;

  // Modern #1, #2, #3 featured wanted cards
  if (isTopThree) {
    const podiumClass = isFirst
      ? "wanted-top-card p-4 sm:p-5"
      : rank === 2
        ? "wanted-second-card p-4"
        : "wanted-third-card p-4";

    return (
      <motion.article
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: Math.min(rank * 0.03, 0.15) }}
        className={`${podiumClass} relative group rounded-2xl transition-all hover:shadow-md`}
      >
        <PosterHoverPill
          rank={rank}
          claimAmountCents={claimRankCents}
          territorySlug={poster.territory?.slug}
        />
        <a
          href={`/go/${poster.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit ${poster.name}`}
          className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
        />

        <div className="flex items-start gap-3.5 sm:gap-4">
          {/* Rank Column */}
          <span
            className={`flex-shrink-0 w-7 pt-2 font-display text-sm ${
              isFirst
                ? "text-rust dark:text-[#E06C4B]"
                : rank === 2
                  ? "text-gold-dark dark:text-[#C47C63]"
                  : "text-ink-light dark:text-saloon-muted"
            }`}
          >
            #{rank}
          </span>

          {/* Logo */}
          <PosterLogo
            poster={poster}
            sizeClass={isFirst ? "w-12 h-12" : "w-11 h-11"}
            sizes={isFirst ? "48px" : "44px"}
          />

          {/* Main Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 flex items-center gap-2 flex-wrap">
                <h3
                  className={`font-display truncate text-ink dark:text-saloon-text group-hover:text-rust dark:group-hover:text-[#E06C4B] transition-colors ${
                    isFirst ? "text-[15px] sm:text-base" : "text-sm sm:text-[15px]"
                  }`}
                >
                  {poster.name}
                </h3>

                {isFirst && (
                  <span className="flex-shrink-0 px-2 py-0.5 rounded-full bg-rust/12 dark:bg-[#E06C4B]/15 text-rust dark:text-[#E06C4B] font-semibold text-[10px] tracking-wide">
                    MOST WANTED
                  </span>
                )}
                {poster.isSheriffPick && (
                  <span
                    title="Sheriff's Pick"
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-amber-700 dark:text-gold-light"
                  >
                    <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                  </span>
                )}
              </div>

              <span
                className={`flex-shrink-0 font-display whitespace-nowrap text-rust dark:text-[#E06C4B] ${
                  isFirst ? "text-base sm:text-[17px]" : "text-sm sm:text-base"
                }`}
              >
                {formatBounty(poster.currentBountyCents)}
              </span>
            </div>

            <p
              className={`text-ink-light dark:text-saloon-text/75 mt-1 line-clamp-1 ${
                isFirst ? "text-[13px] sm:text-[13.5px]" : "text-xs sm:text-[13px]"
              }`}
            >
              {poster.tagline}
            </p>

            <PosterMetaLine
              poster={poster}
              showTerritory={showTerritory}
            />
          </div>
        </div>
      </motion.article>
    );
  }

  // Modern #4+ Clean Unboxed List Row
  return (
    <motion.article
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, delay: Math.min(rank * 0.02, 0.12) }}
      className="relative group py-3.5 px-3 sm:px-4 rounded-2xl border-b border-wood/10 dark:border-white/[0.06] hover:bg-parchment-light/55 dark:hover:bg-white/[0.04] transition-colors"
    >
      <PosterHoverPill
        rank={rank}
        claimAmountCents={claimRankCents}
        territorySlug={poster.territory?.slug}
      />
      <a
        href={`/go/${poster.slug}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Visit ${poster.name}`}
        className="absolute inset-0 z-10 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
      />

      <div className="flex items-start gap-3.5">
        <span className="flex-shrink-0 w-7 pt-1.5 font-display text-xs sm:text-sm text-ink-light/80 dark:text-saloon-muted">
          #{rank}
        </span>

        <PosterLogo poster={poster} sizeClass="w-10 h-10" sizes="40px" />

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 flex items-center gap-1.5">
              <h3 className="font-display truncate text-sm sm:text-base text-ink dark:text-saloon-text group-hover:text-rust dark:group-hover:text-gold-light transition-colors">
                {poster.name}
              </h3>
              {poster.isSheriffPick && (
                <Star
                  className="w-3 h-3 text-amber-700 dark:text-gold-light fill-current flex-shrink-0"
                  aria-label="Sheriff's Pick"
                />
              )}
            </div>

            <span className="flex-shrink-0 font-display whitespace-nowrap text-rust dark:text-rust-light text-sm sm:text-base">
              {formatBounty(poster.currentBountyCents)}
            </span>
          </div>

          <p className="text-xs sm:text-[13px] text-ink-light dark:text-saloon-text/75 mt-0.5 line-clamp-1">
            {poster.tagline}
          </p>

          <PosterMetaLine
            poster={poster}
            showTerritory={showTerritory}
          />
        </div>
      </div>
    </motion.article>
  );
}
