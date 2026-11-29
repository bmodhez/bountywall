import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service — Bounty Wall",
  description:
    "Terms of Service governing listings, bounty advertising fees, permanent placements, and moderation on bountywall.lol.",
};

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl text-ink dark:text-saloon-text tracking-tight">
          Terms of Service
        </h1>
        <p className="text-sm text-ink-light dark:text-saloon-muted mt-2">
          Last updated: November 29, 2026 · See also{" "}
          <Link href="/rules" className="text-rust dark:text-rust-light underline">
            Rules
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-rust dark:text-rust-light underline">
            Privacy Policy
          </Link>
          .
        </p>
      </div>

      <div className="poster-card rounded-2xl p-6 sm:p-8 space-y-6 text-sm text-ink/85 dark:text-saloon-text/85 leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            1. Service Description
          </h2>
          <p>
            bountywall.lol (&ldquo;Bounty Wall&rdquo;, &ldquo;the Service&rdquo;) is a public advertising
            leaderboard where product owners and founders (&ldquo;Advertisers&rdquo;) pay an advertising fee
            (&ldquo;Bounty&rdquo;) to display a product website or @handle profile in a territory ranking
            and on the overall board.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            2. Bounty Fees &amp; Not Gambling
          </h2>
          <p>
            Bounties are strictly <strong>advertising fees</strong> paid for ranked placement. They are
            not prizes, payouts, sweepstakes, lottery tickets, or gambling stakes. No money is ever paid out
            to visitors or other users of the platform.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            3. Pricing, USD Ranks &amp; YouPI-PG Settlement
          </h2>
          <p>
            Minimum bounty is <strong>$5</strong> and maximum single-listing bounty is{" "}
            <strong>$100,000</strong>. Claiming #1 in a territory requires exceeding the current #1
            bounty by at least <strong>$1</strong>. While all board ranks are denominated in USD ($),
            checkout via YouPI-PG converts the USD amount into Indian Rupees (INR) using the live
            exchange rate at order creation so payment can settle via UPI.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            4. Permanent Placement &amp; Ranking Rules
          </h2>
          <p>
            Approved listings remain on the board permanently — there is no time limit or expiry timer.
            Within each territory and on the overall board, listings are sorted from highest bounty to
            lowest; equal bounties break ties in favor of the listing that went live earlier. Any newer
            listing with a higher bounty will rank above lower listings.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            5. Payment Settlement, Race Conditions &amp; Refunds
          </h2>
          <p>
            Listings activate only after confirmed payment reconciliation from YouPI-PG. All confirmed
            bounty payments are final and non-refundable, including if your rank is later overtaken or
            click volume differs from expectations. Refunds or reversals apply only when (a) a listing is
            rejected by moderation or (b) a server-side race check detects someone else took #1 while your
            &ldquo;Take #1&rdquo; payment was in flight.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            6. Content Policy &amp; Listing Requirements
          </h2>
          <p>
            You may only submit working HTTPS URLs or @handles that you own or are authorized to
            represent. Adult/NSFW sites, phishing, malware, scams, illegal products or services, and hate
            speech are strictly prohibited. We reserve the right to reject or remove violating listings at
            any time.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            7. Limitation of Liability &amp; Contact
          </h2>
          <p>
            The Service is provided &ldquo;as is&rdquo; without warranties regarding uptime, traffic, clicks,
            or conversions. For questions, takedowns, or support, contact{" "}
            <a
              href="mailto:bhavinmodhh@gmail.com"
              className="text-rust dark:text-rust-light underline"
            >
              bhavinmodhh@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
