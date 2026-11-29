"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { ChevronRight } from "lucide-react";
import { formatBounty } from "@/lib/ranking";
import { formatNumber, timeAgo } from "@/lib/utils";
import { CopyLinkButton } from "./copy-link-button";
import type { Poster, Territory } from "@/db/types";

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

const AVATAR_GRADIENTS = [
  "from-rust to-amber-700",
  "from-indigo-600 to-violet-700",
  "from-emerald-600 to-teal-700",
  "from-amber-600 to-orange-700",
  "from-sky-600 to-blue-700",
  "from-rose-600 to-pink-700",
];

const AVATAR_ACCENT_RGB: RgbColor[] = [
  { r: 217, g: 104, b: 70 },  // rust
  { r: 99, g: 102, b: 241 },  // indigo
  { r: 16, g: 185, b: 129 },  // emerald
  { r: 217, g: 119, b: 6 },   // amber
  { r: 14, g: 165, b: 233 },  // sky
  { r: 244, g: 63, b: 94 },   // rose
];

const DEFAULT_ACCENT: RgbColor = { r: 217, g: 104, b: 70 };

function getAvatarIndex(name: string): number {
  return (name.charCodeAt(0) || 0) % AVATAR_GRADIENTS.length;
}

function getRelativeLuminance({ r, g, b }: RgbColor): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/**
 * Extract the dominant vibrant accent RGB color from a small sampled image.
 * Ignores transparent, near-black, near-white, and grayscale background pixels so
 * dark-tile icons with bright foreground marks resolve cleanly to the mark's hue.
 */
function extractVibrantAccent(img: HTMLImageElement): RgbColor | null {
  const size = 32;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const buckets = new Map<
    string,
    { rSum: number; gSum: number; bSum: number; weightSum: number }
  >();

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a < 140) continue;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const chroma = max - min;
    if (chroma < 24 || max < 32 || min > 238) continue;

    // 24-step color buckets stabilize dominant hue clustering
    const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
    const weight = chroma * (max / 255);
    const existing = buckets.get(key);
    if (existing) {
      existing.rSum += r * weight;
      existing.gSum += g * weight;
      existing.bSum += b * weight;
      existing.weightSum += weight;
    } else {
      buckets.set(key, {
        rSum: r * weight,
        gSum: g * weight,
        bSum: b * weight,
        weightSum: weight,
      });
    }
  }

  let best: { rSum: number; gSum: number; bSum: number; weightSum: number } | null =
    null;
  for (const bucket of buckets.values()) {
    if (!best || bucket.weightSum > best.weightSum) {
      best = bucket;
    }
  }

  if (!best || best.weightSum <= 0) return null;
  let r = Math.round(best.rSum / best.weightSum);
  let g = Math.round(best.gSum / best.weightSum);
  let b = Math.round(best.bSum / best.weightSum);

  // Lift overly dark brand hues so card borders, domain links, and buttons remain crisp on dark surfaces
  const maxChannel = Math.max(r, g, b);
  if (maxChannel > 0 && maxChannel < 165) {
    const scale = 175 / maxChannel;
    r = Math.min(255, Math.round(r * scale));
    g = Math.min(255, Math.round(g * scale));
    b = Math.min(255, Math.round(b * scale));
  }

  return { r, g, b };
}

interface PosterFeatureCardProps {
  poster: Poster & { territory: Territory };
  rank: number;
  hostname: string;
  shareUrl: string;
  outbidThisRank: number;
}

export function PosterFeatureCard({
  poster,
  rank,
  hostname,
  shareUrl,
  outbidThisRank,
}: PosterFeatureCardProps) {
  const avatarIdx = getAvatarIndex(poster.name);
  const fallbackRgb = poster.logoUrl
    ? DEFAULT_ACCENT
    : AVATAR_ACCENT_RGB[avatarIdx];
  const [accent, setAccent] = useState<RgbColor>(fallbackRgb);

  useEffect(() => {
    if (!poster.logoUrl) return;
    let cancelled = false;
    const rawUrl = poster.logoUrl;
    const sampleUrl =
      rawUrl.startsWith("data:") || rawUrl.startsWith("/")
        ? rawUrl
        : `/_next/image?url=${encodeURIComponent(rawUrl)}&w=64&q=75`;

    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      try {
        const extracted = extractVibrantAccent(img);
        if (extracted) setAccent(extracted);
      } catch {
        // Retain default accent if canvas sampling is blocked
      }
    };
    img.src = sampleUrl;

    return () => {
      cancelled = true;
    };
  }, [poster.logoUrl]);

  const accentTextColor =
    getRelativeLuminance(accent) > 0.56 ? "#111111" : "#FFFFFF";
  const accentVars = {
    "--poster-accent": `${accent.r}, ${accent.g}, ${accent.b}`,
    "--poster-accent-fg": accentTextColor,
  } as CSSProperties;

  return (
    <section
      style={accentVars}
      className="poster-accent-card rounded-2xl p-6 sm:p-8 transition-colors duration-300"
    >
      <div className="flex items-start gap-4 sm:gap-5">
        <div className="relative flex-shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shadow-xs ring-1 ring-wood/10 dark:ring-white/10">
          {poster.logoUrl ? (
            <Image
              src={poster.logoUrl}
              alt={poster.name}
              fill
              className="object-cover"
              sizes="80px"
            />
          ) : (
            <div
              className={`w-full h-full bg-gradient-to-br ${AVATAR_GRADIENTS[avatarIdx]} flex items-center justify-center font-display text-3xl text-white`}
            >
              {poster.name.charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl text-ink dark:text-saloon-text leading-tight">
            {poster.name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-ink-light dark:text-saloon-muted">
            <Link
              href={`/territory/${poster.territory.slug}`}
              className="inline-flex items-center gap-1 font-medium text-ink dark:text-saloon-text hover:underline transition-colors"
            >
              <span>{poster.territory.icon}</span>
              <span>{poster.territory.name}</span>
            </Link>
            <span aria-hidden="true">·</span>
            <a
              href={`/go/${poster.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: `rgb(${accent.r}, ${accent.g}, ${accent.b})` }}
              className="font-medium hover:underline"
            >
              {hostname}
            </a>
            {poster.liveAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>{timeAgo(new Date(poster.liveAt))}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{formatNumber(poster.clickCount)} {poster.clickCount === 1 ? "click" : "clicks"}</span>
          </div>
        </div>
      </div>

      <p className="mt-5 text-sm sm:text-base text-ink/90 dark:text-saloon-text/90 leading-relaxed whitespace-pre-wrap">
        {poster.description || poster.tagline}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <a
          href={`/go/${poster.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            backgroundColor: `rgb(${accent.r}, ${accent.g}, ${accent.b})`,
            color: accentTextColor,
          }}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-semibold text-sm shadow-xs hover:opacity-90 transition-opacity"
        >
          <span>Visit</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </a>

        <CopyLinkButton url={shareUrl} />

        <Link
          href={`/post?territory=${poster.territory.slug}&bounty=${outbidThisRank}${rank === 1 ? "&takeTop=1" : ""}`}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-wood/10 dark:bg-white/10 hover:bg-wood/18 dark:hover:bg-white/15 text-ink dark:text-saloon-text font-medium text-sm transition-colors sm:ml-auto"
        >
          Claim #{rank} for {formatBounty(outbidThisRank)}
        </Link>
      </div>
    </section>
  );
}
