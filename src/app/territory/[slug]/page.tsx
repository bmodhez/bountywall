import { notFound } from "next/navigation";
import { WallGrid, TerritorySelector } from "@/components/wall";
import {
  getTerritoryPostersPaginated,
  getTerritoryBySlug,
  getTopPosterInTerritory,
} from "@/lib/queries";
import { TERRITORIES } from "@/lib/constants";
import { formatBounty, getMinTakeoverBounty } from "@/lib/ranking";
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const territory = TERRITORIES.find((t) => t.slug === slug);
  if (!territory) return {};
  return {
    title: `${territory.icon} ${territory.name} Wall`,
    description: `See the most wanted products in ${territory.name}. Post your bounty to claim your spot on the wall.`,
    alternates: {
      canonical: `/territory/${slug}`,
    },
  };
}

export default async function TerritoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, Number(pageParam) || 1);
  const pageSize = 12;

  const [territory, { posters, total, totalPages }] = await Promise.all([
    getTerritoryBySlug(slug),
    getTerritoryPostersPaginated(slug, currentPage, pageSize),
  ]);
  if (!territory) notFound();

  const topPoster =
    currentPage === 1
      ? (posters[0] ?? null)
      : await getTopPosterInTerritory(territory.id);

  const topBounty = topPoster?.currentBountyCents ?? 0;
  const takeOneAmount = getMinTakeoverBounty(topBounty || null);
  const startRank = (currentPage - 1) * pageSize + 1;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="text-center mb-8">
        <span className="text-5xl mb-3 block" aria-hidden="true">
          {territory.icon}
        </span>
        <h1 className="font-display text-3xl sm:text-4xl text-ink dark:text-saloon-text">
          {territory.name} Territory
        </h1>
        <p className="text-sm text-ink-light dark:text-saloon-muted mt-2">
          {total} live poster{total !== 1 ? "s" : ""} competing for the top spot
        </p>
        <div className="mt-4">
          <Link
            href={`/post?territory=${slug}&bounty=${takeOneAmount}&takeTop=1`}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-rust hover:bg-rust-light text-parchment-light font-semibold text-sm rounded-xl shadow-sm transition-colors"
          >
            Claim #1 for {formatBounty(takeOneAmount)}
          </Link>
        </div>
      </div>

      <TerritorySelector activeTerritorySlug={slug} />

      <div className="mt-8">
        <WallGrid
          posters={posters}
          showTerritory={false}
          startRank={startRank}
        />
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <nav
          aria-label="Territory Pagination"
          className="mt-10 flex items-center justify-center gap-2"
        >
          {currentPage > 1 && (
            <Link
              href={`/territory/${slug}?page=${currentPage - 1}`}
              className="px-3 py-1.5 rounded border border-wood/25 text-sm text-ink dark:text-saloon-text hover:bg-wood/10 transition-colors"
            >
              ← Prev
            </Link>
          )}
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <Link
              key={p}
              href={`/territory/${slug}?page=${p}`}
              className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                p === currentPage
                  ? "bg-rust text-parchment-light"
                  : "border border-wood/25 text-ink dark:text-saloon-text hover:bg-wood/10"
              }`}
            >
              {p}
            </Link>
          ))}
          {currentPage < totalPages && (
            <Link
              href={`/territory/${slug}?page=${currentPage + 1}`}
              className="px-3 py-1.5 rounded border border-wood/25 text-sm text-ink dark:text-saloon-text hover:bg-wood/10 transition-colors"
            >
              Next →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
