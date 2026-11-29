import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Rules — Bounty Wall",
  description: "Ranking rules, content guidelines, and refund policy for bountywall.lol.",
};

export default function RulesPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl text-ink dark:text-saloon-text tracking-tight">
          Wall Rules
        </h1>
        <p className="text-sm text-ink-light dark:text-saloon-muted mt-2">
          Transparent rules for claiming ranks and listing products on bountywall.lol.
        </p>
      </div>

      <div className="poster-card rounded-2xl p-6 sm:p-8 space-y-6 text-sm text-ink/85 dark:text-saloon-text/85 leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            How Bounties &amp; Ranks Work
          </h2>
          <ul className="list-disc list-inside space-y-1.5 text-ink-light dark:text-saloon-muted">
            <li>Bounties are <strong className="text-ink dark:text-saloon-text">advertising fees</strong> paid for ranked placement. Nothing is paid out to visitors.</li>
            <li>Minimum bounty is <strong className="text-ink dark:text-saloon-text">$5</strong> (maximum $100,000).</li>
            <li>To take #1 in a territory, your bounty must beat the current #1 by at least <strong className="text-ink dark:text-saloon-text">$1</strong>.</li>
            <li>Listings stay permanently on the wall — there is no expiry timer.</li>
            <li>Equal bounty amounts keep the listing that went live earlier ranked higher.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            What You Can &amp; Cannot List
          </h2>
          <ul className="list-disc list-inside space-y-1.5 text-ink-light dark:text-saloon-muted">
            <li>Submit a working HTTPS product website or @handle you own or represent.</li>
            <li>No adult, sexual, or NSFW websites.</li>
            <li>No phishing, scams, malware, or fraudulent offers.</li>
            <li>No illegal products, services, or hate speech.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            Moderation &amp; Refunds
          </h2>
          <p className="text-ink-light dark:text-saloon-muted">
            Confirmed payments go live automatically and appear in moderation review. Bounties are final
            advertising fees and non-refundable except when removed by moderation or rejected in a #1 race
            condition. See{" "}
            <Link href="/terms" className="text-rust dark:text-rust-light underline">
              Terms of Service
            </Link>{" "}
            or email{" "}
            <a href="mailto:bhavinmodhh@gmail.com" className="text-rust dark:text-rust-light underline">
              bhavinmodhh@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
