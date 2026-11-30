import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy — Bounty Wall",
  description:
    "How bountywall.lol collects, processes, and protects listing info, payment references, and click analytics.",
};

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl text-ink dark:text-saloon-text tracking-tight">
          Privacy Policy
        </h1>
        <p className="text-sm text-ink-light dark:text-saloon-muted mt-2">
          Last updated: November 29, 2026 · See also{" "}
          <Link href="/terms" className="text-rust dark:text-rust-light underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/faq" className="text-rust dark:text-rust-light underline">
            FAQ
          </Link>
          .
        </p>
      </div>

      <div className="poster-card rounded-2xl p-6 sm:p-8 space-y-6 text-sm text-ink/85 dark:text-saloon-text/85 leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            1. Data We Collect
          </h2>
          <ul className="list-disc list-inside space-y-1.5 text-ink-light dark:text-saloon-muted">
            <li>
              <strong className="text-ink dark:text-saloon-text">Submitted listing details:</strong>{" "}
              product name, tagline, description, destination URL or @handle, territory, and optional logo image.
            </li>
            <li>
              <strong className="text-ink dark:text-saloon-text">Contact details (optional):</strong>{" "}
              phone number or email when provided for UPI checkout alerts, receipts, or dashboard sign-in.
            </li>
            <li>
              <strong className="text-ink dark:text-saloon-text">Payment references:</strong> order IDs,
              UTR / transaction references, USD bounty amounts, and INR settlement exchange metadata. We never
              collect or store UPI PINs, bank passwords, or card numbers.
            </li>
            <li>
              <strong className="text-ink dark:text-saloon-text">Click &amp; presence analytics:</strong>{" "}
              one-way SHA-256 hashed IP addresses for click deduplication (raw visitor IPs are not stored),
              HTTP referrers, and short-lived session IDs for the live online counter.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            2. How We Use Data
          </h2>
          <ul className="list-disc list-inside space-y-1.5 text-ink-light dark:text-saloon-muted">
            <li>Publish and rank your product listing on bountywall.lol</li>
            <li>Initiate Dodo Payments checkouts, verify signed webhooks, and handle refunds when eligible</li>
            <li>Display aggregate wall stats and per-listing click counts</li>
            <li>Prevent spam, automated abuse, and policy violations</li>
            <li>Send transactional receipts or dethronement alerts when an email is attached</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            3. Service Providers &amp; Data Sharing
          </h2>
          <p>
            We do not sell your personal information. Data is processed only by core infrastructure
            providers required to run the platform: Supabase (PostgreSQL database and logo storage),
            Dodo Payments (payment checkout, MoR billing, and webhook verification), Vercel (hosting),
            DataFast (privacy-focused traffic analytics), and Cloudflare Turnstile (bot protection
            when enabled).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            4. Cookies &amp; Storage Choices
          </h2>
          <p>
            You can choose <strong>Accept All</strong>, <strong>Accept Necessary</strong>, or{" "}
            <strong>Reject All</strong> from the Cookie Preferences banner (or anytime via{" "}
            <strong>Cookie Settings</strong> in the footer). Rejecting optional cookies clears
            persistent visitor identifiers while preserving essential checkout, security, and
            preference functionality.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            5. Public Visibility &amp; Retention
          </h2>
          <p>
            Because bountywall.lol is a public leaderboard, submitted product names, taglines, descriptions,
            logos, destination URLs, bounty amounts, and aggregate click counts are publicly visible once
            live. Payment transaction references are retained for reconciliation and compliance.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg text-ink dark:text-saloon-text">
            6. Your Rights &amp; Contact
          </h2>
          <p>
            To update a listing, request deletion of personal contact info, or ask any privacy question,
            email{" "}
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
