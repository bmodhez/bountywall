"use client";

import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { TERRITORIES } from "@/lib/constants";

interface TerritorySelectorProps {
  activeTerritorySlug?: string;
}

export function TerritorySelector({ activeTerritorySlug }: TerritorySelectorProps) {
  return (
    <div className="relative flex items-center gap-2 rounded-full bg-wood/[0.05] dark:bg-white/[0.035] border border-wood/10 dark:border-white/[0.07] px-2 py-1">
      <div className="relative flex-1 min-w-0">
        <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto scrollbar-none pr-8">
          <Link
            href="/"
            className={`flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[13px] font-medium transition-colors ${
              !activeTerritorySlug
                ? "bg-rust dark:bg-[#DE6C4B] text-white shadow-xs"
                : "text-ink-light/85 dark:text-[#9E8D7B] hover:text-ink dark:hover:text-saloon-text hover:bg-wood/[0.07] dark:hover:bg-white/[0.05]"
            }`}
          >
            All
          </Link>
          {TERRITORIES.map((t) => (
            <Link
              key={t.slug}
              href={`/territory/${t.slug}`}
              prefetch={false}
              className={`flex-shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[13px] font-medium transition-colors whitespace-nowrap ${
                activeTerritorySlug === t.slug
                  ? "bg-rust dark:bg-[#DE6C4B] text-white shadow-xs"
                  : "text-ink-light/85 dark:text-[#9E8D7B] hover:text-ink dark:hover:text-saloon-text hover:bg-wood/[0.07] dark:hover:bg-white/[0.05]"
              }`}
            >
              <span className="text-xs opacity-85" aria-hidden="true">{t.icon}</span>
              <span>{t.shortName}</span>
            </Link>
          ))}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-r from-transparent to-parchment-light/90 dark:to-[#1A130E]"
        />
      </div>

      <Link
        href="/territories"
        prefetch={false}
        className="flex-shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[13px] font-medium text-rust dark:text-[#E06C4B] hover:bg-rust/10 dark:hover:bg-white/[0.05] transition-colors whitespace-nowrap"
      >
        <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Explore</span>
      </Link>
    </div>
  );
}
