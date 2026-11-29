import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { getPosterBySlug, getPosterDetailData } from "@/lib/queries";
import { formatBounty, MIN_TAKEOVER_INCREMENT_CENTS } from "@/lib/ranking";
import { formatNumber, getAppUrl, timeAgo } from "@/lib/utils";
import { PosterFeatureCard } from "@/components/wall/poster-feature-card";
import { PendingPaymentRefresher } from "@/components/wall/pending-payment-refresher";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ payment?: string; status?: string }>;
}

const FAILED_PAYMENT_STATUSES = new Set([
  "failed",
  "cancelled",
  "canceled",
  "expired",
  "requires_payment_method",
]);

function isCheckoutFailed(payment?: string, gatewayStatus?: string): boolean {
  const p = (payment ?? "").toLowerCase();
  const s = (gatewayStatus ?? "").toLowerCase();
  return (
    FAILED_PAYMENT_STATUSES.has(p) || FAILED_PAYMENT_STATUSES.has(s)
  );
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
  return AVATAR_GRADIENTS[(name.charCodeAt(0) || 0) % AVATAR_GRADIENTS.length];
}

function getHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return rawUrl;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const poster = await getPosterBySlug(slug);
  if (!poster) return {};
  if (poster.status !== "live") {
    return {
      title: "Checkout Status",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: `${poster.name} — Bounty Wall`,
    description: poster.tagline,
    alternates: {
      canonical: `/poster/${slug}`,
    },
    openGraph: {
      title: `${poster.name} — ${formatBounty(poster.currentBountyCents)} Bounty`,
      description: poster.tagline,
      images: [`/api/og/${poster.slug}`],
    },
    twitter: {
      card: "summary_large_image",
      title: `${poster.name} — ${formatBounty(poster.currentBountyCents)} Bounty`,
      description: poster.tagline,
      images: [`/api/og/${poster.slug}`],
    },
  };
}

export default async function PosterPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { payment, status: gatewayStatus } = await searchParams;
  const poster = await getPosterBySlug(slug);
  if (!poster) notFound();

  const checkoutFailed = isCheckoutFailed(payment, gatewayStatus);
  const hasCheckoutReturn = Boolean(payment || gatewayStatus);

  // Never display unpaid, pending, or failed/rejected drafts as ranked listings.
  if (poster.status === "pending" || poster.status === "rejected") {
    if (!hasCheckoutReturn) notFound();

    const retryHref = `/post?territory=${encodeURIComponent(poster.territory.slug)}&url=${encodeURIComponent(poster.url)}&bounty=${poster.currentBountyCents}`;

    if (checkoutFailed || poster.status === "rejected") {
      return (
        <div className="max-w-xl mx-auto px-4 sm:px-6 py-12">
          <div
            role="alert"
            className="poster-card rounded-2xl p-6 sm:p-8 text-center border border-rust/40"
          >
            <p className="font-display text-xl sm:text-2xl text-rust dark:text-rust-light mb-2">
              Payment Not Completed
            </p>
            <p className="text-sm text-ink dark:text-saloon-text mb-2">
              Your transaction for <strong>{poster.name}</strong> failed or was
              cancelled, so nothing was posted to the wall and no charge went
              through.
            </p>
            <p className="text-xs text-ink-light dark:text-saloon-muted mb-6">
              Want to try again with a different card or payment method?
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href={retryHref}
                className="px-5 py-2.5 bg-rust hover:bg-rust-light text-white font-semibold text-sm rounded-xl shadow-xs transition-colors"
              >
                Try Claim Again
              </Link>
              <Link
                href="/"
                className="px-5 py-2.5 bg-wood/10 dark:bg-white/[0.08] hover:bg-wood/15 dark:hover:bg-white/[0.14] text-ink dark:text-saloon-text font-medium text-sm rounded-xl transition-colors"
              >
                Back to the Wall
              </Link>
            </div>
          </div>
        </div>
      );
    }

    const isProcessing = (gatewayStatus ?? "").toLowerCase() === "processing";

    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-12">
        <div
          role="status"
          className="poster-card rounded-2xl p-6 sm:p-8 text-center"
        >
          <p className="font-display text-xl sm:text-2xl text-ink dark:text-saloon-text mb-2">
            {isProcessing ? "Payment Processing…" : "Confirming Payment…"}
          </p>
          <p className="text-sm text-ink-light dark:text-saloon-muted mb-5">
            {isProcessing ? (
              <>
                Your payment for <strong>{poster.name}</strong> is still being
                processed by the gateway. Once confirmed, your poster will
                automatically go live on the wall.
              </>
            ) : (
              <>
                Waiting for confirmation from the payment gateway for{" "}
                <strong>{poster.name}</strong>. This page updates automatically.
              </>
            )}
          </p>
          <PendingPaymentRefresher />
        </div>
      </div>
    );
  }

  const metrics = await getPosterDetailData(poster);
  const rank = metrics.territoryRank;
  const outbidThisRank = poster.currentBountyCents + MIN_TAKEOVER_INCREMENT_CENTS;
  const outbidTop = metrics.territoryTopBountyCents + MIN_TAKEOVER_INCREMENT_CENTS;
  const hostname = getHostname(poster.url);
  const appUrl = getAppUrl();
  const shareUrl = `${appUrl}/poster/${poster.slug}`;
  const ogImageUrl = `${appUrl}/api/og/${poster.slug}`;
  const badgeImageUrl = `${appUrl}/badge/${poster.slug}.svg`;
  const badgeEmbedCode = `<a href="${shareUrl}" target="_blank" rel="noopener"><img src="${badgeImageUrl}" alt="${poster.name} ranked #${rank} on Bounty Wall" width="280" height="40" /></a>`;
  const shareText = `${poster.name} is ranked #${rank} in ${poster.territory.name} on Bounty Wall with a ${formatBounty(poster.currentBountyCents)} bounty!`;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Failed upgrade/top-up notice on an already-live poster */}
      {checkoutFailed && (
        <div
          role="alert"
          className="poster-card rounded-2xl p-5 text-center border border-rust/40"
        >
          <p className="font-display text-lg text-rust dark:text-rust-light mb-1">
            Upgrade Payment Not Completed
          </p>
          <p className="text-sm text-ink-light dark:text-saloon-muted">
            Your latest payment did not go through, so your existing listing and{" "}
            {formatBounty(poster.currentBountyCents)} bounty remain unchanged.
          </p>
        </div>
      )}

      {/* Celebratory Stamp Banner after confirmed live purchase */}
      {!checkoutFailed && payment === "success" && poster.status === "live" && (
        <div
          role="status"
          className="wanted-top-card rounded-2xl p-5 text-center"
        >
          <p className="font-display text-xl sm:text-2xl text-rust dark:text-rust-light mb-1">
            ★ BOUNTY CLAIMED! ★
          </p>
          <p className="text-sm text-ink dark:text-saloon-text mb-4">
            Your wanted poster is live at <strong>#{rank}</strong> in{" "}
            {poster.territory.icon} {poster.territory.name}. Share it now!
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <a
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-rust hover:bg-rust-light text-parchment-light font-display text-xs rounded-xl shadow-xs transition-colors"
            >
              Share Poster on X
            </a>
            <a
              href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-wood hover:bg-wood-light text-parchment-light font-display text-xs rounded-xl shadow-xs transition-colors"
            >
              Share on LinkedIn
            </a>
          </div>
        </div>
      )}

      {/* Clean Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs sm:text-sm text-ink-light dark:text-saloon-muted flex items-center gap-1.5">
        <Link href="/" className="hover:text-ink dark:hover:text-saloon-text transition-colors">
          Most Wanted
        </Link>
        <span aria-hidden="true">·</span>
        <Link
          href={`/territory/${poster.territory.slug}`}
          className="hover:text-ink dark:hover:text-saloon-text transition-colors"
        >
          {poster.territory.name}
        </Link>
      </nav>

      {/* Logo-Matched Main Feature Card */}
      <PosterFeatureCard
        poster={poster}
        rank={rank}
        hostname={hostname}
        shareUrl={shareUrl}
        outbidThisRank={outbidThisRank}
      />

      {/* Rank Cards Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="poster-card rounded-2xl p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-light dark:text-saloon-muted">
            Territory Rank
          </p>
          <p className="font-display text-3xl sm:text-4xl text-ink dark:text-saloon-text mt-1">
            #{metrics.territoryRank}
          </p>
          <p className="text-xs sm:text-sm text-ink-light dark:text-saloon-muted mt-1">
            of {metrics.territoryTotal} in {poster.territory.name}
          </p>
          <Link
            href={`/territory/${poster.territory.slug}`}
            className="inline-block mt-3 text-xs sm:text-sm font-medium text-rust dark:text-rust-light hover:underline"
          >
            See territory ranking
          </Link>
        </div>

        <div className="poster-card rounded-2xl p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-light dark:text-saloon-muted">
            Overall
          </p>
          <p className="font-display text-3xl sm:text-4xl text-ink dark:text-saloon-text mt-1">
            #{metrics.globalRank}
          </p>
          <p className="text-xs sm:text-sm text-ink-light dark:text-saloon-muted mt-1">
            of {metrics.globalTotal} on the wall
          </p>
          <Link
            href="/"
            className="inline-block mt-3 text-xs sm:text-sm font-medium text-rust dark:text-rust-light hover:underline"
          >
            See overall ranking
          </Link>
        </div>
      </section>

      {/* About This Ranking */}
      <section className="pt-2 space-y-5">
        <div>
          <h2 className="font-display text-xl text-ink dark:text-saloon-text">
            About this ranking
          </h2>
          <p className="text-sm text-ink-light dark:text-saloon-muted mt-1">
            This listing was claimed{" "}
            {poster.liveAt ? timeAgo(new Date(poster.liveAt)) : "recently"}.{" "}
            {formatNumber(poster.clickCount)} visitors have opened {hostname}.
          </p>
        </div>

        <div className="space-y-4 text-sm">
          <div>
            <h3 className="font-semibold text-ink dark:text-saloon-text">
              What rank does {poster.name} hold on bountywall.lol?
            </h3>
            <p className="text-ink-light dark:text-saloon-muted mt-1">
              {poster.name} has backed its spot with{" "}
              {formatBounty(poster.totalPaidCents)} on bountywall.lol to rank #
              {metrics.territoryRank} of {metrics.territoryTotal} in{" "}
              {poster.territory.name} and #{metrics.globalRank} of{" "}
              {metrics.globalTotal} overall.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-ink dark:text-saloon-text">
              How do rankings work on bountywall.lol?
            </h3>
            <p className="text-ink-light dark:text-saloon-muted mt-1">
              Spots are ranked permanently by bounty amount with no expiry timer —
              higher bounties hold higher spots, and ties are broken by who claimed first.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-ink dark:text-saloon-text">
              How do I outrank {poster.name}?
            </h3>
            <p className="text-ink-light dark:text-saloon-muted mt-1">
              Anyone can take rank #{metrics.territoryRank} for{" "}
              <Link
                href={`/post?territory=${poster.territory.slug}&bounty=${outbidThisRank}${rank === 1 ? "&takeTop=1" : ""}`}
                className="font-medium text-rust dark:text-rust-light hover:underline"
              >
                {formatBounty(outbidThisRank)}
              </Link>{" "}
              in {poster.territory.name}
              {rank > 1 && (
                <>
                  {" "}or claim #1 for{" "}
                  <Link
                    href={`/post?territory=${poster.territory.slug}&bounty=${outbidTop}&takeTop=1`}
                    className="font-medium text-rust dark:text-rust-light hover:underline"
                  >
                    {formatBounty(outbidTop)}
                  </Link>
                </>
              )}
              .
            </p>
          </div>
        </div>
      </section>

      {/* Also in Territory */}
      {metrics.alsoInTerritory.length > 0 && (
        <section className="pt-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-ink dark:text-saloon-text">
              Also in {poster.territory.name}
            </h2>
            <Link
              href={`/territory/${poster.territory.slug}`}
              className="text-xs sm:text-sm font-medium text-rust dark:text-rust-light hover:underline"
            >
              See all
            </Link>
          </div>

          <div className="space-y-2.5">
            {metrics.alsoInTerritory.map((item) => (
              <Link
                key={item.poster.id}
                href={`/poster/${item.poster.slug}`}
                className="poster-card rounded-2xl px-4 py-3 flex items-center justify-between gap-3 hover:border-rust/35 dark:hover:border-white/20 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 text-xs sm:text-sm font-display text-ink-light dark:text-saloon-muted shrink-0">
                    #{item.rank}
                  </span>
                  <div className="relative w-8 h-8 rounded-lg overflow-hidden shrink-0 ring-1 ring-wood/10 dark:ring-white/10">
                    {item.poster.logoUrl ? (
                      <Image
                        src={item.poster.logoUrl}
                        alt={item.poster.name}
                        fill
                        className="object-cover"
                        sizes="32px"
                      />
                    ) : (
                      <div
                        className={`w-full h-full bg-gradient-to-br ${getAvatarGradient(item.poster.name)} flex items-center justify-center font-display text-xs text-white`}
                      >
                        {item.poster.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span className="text-sm font-semibold text-ink dark:text-saloon-text truncate">
                    {item.poster.name}
                  </span>
                </div>

                <span className="font-display text-sm text-rust dark:text-rust-light shrink-0">
                  {formatBounty(item.poster.currentBountyCents)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Collapsible Share Card & Dofollow Badge */}
      <details className="poster-card rounded-2xl p-4 sm:p-5">
        <summary className="cursor-pointer text-sm font-display text-ink dark:text-saloon-text flex items-center justify-between">
          <span>🏅 Share Card &amp; Embeddable Dofollow Badge</span>
          <span className="text-xs font-normal text-ink-light dark:text-saloon-muted">
            Expand ↓
          </span>
        </summary>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-wood/15 dark:border-white/10">
          <div>
            <p className="text-xs text-ink-light dark:text-saloon-muted mb-2">
              Open Graph Share Card
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/og/${poster.slug}`}
              alt={`${poster.name} Wanted Poster OG Card`}
              className="w-full rounded-xl border border-wood/20"
            />
            <a
              href={ogImageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-2 text-xs text-rust dark:text-gold hover:underline"
            >
              Open full-size image ↗
            </a>
          </div>
          <div>
            <p className="text-xs text-ink-light dark:text-saloon-muted mb-2">
              Embeddable SVG Badge
            </p>
            <div className="mb-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/badge/${poster.slug}.svg`}
                alt={`Ranked #${rank} on Bounty Wall`}
                width={280}
                height={40}
              />
            </div>
            <label htmlFor="badge-snippet" className="sr-only">
              Badge HTML Embed Code
            </label>
            <textarea
              id="badge-snippet"
              readOnly
              rows={3}
              value={badgeEmbedCode}
              className="w-full text-xs font-mono p-2.5 rounded-xl bg-parchment dark:bg-saloon-bg border border-wood/20 text-ink dark:text-saloon-text"
            />
          </div>
        </div>
      </details>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            name: poster.name,
            description: poster.tagline,
            url: poster.url,
            image: poster.logoUrl ?? ogImageUrl,
            offers: {
              "@type": "Offer",
              price: (poster.currentBountyCents / 100).toFixed(2),
              priceCurrency: "USD",
            },
          }),
        }}
      />
    </div>
  );
}
