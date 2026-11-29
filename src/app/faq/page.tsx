import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "FAQ — Bounty Wall",
  description:
    "Common questions about bountywall.lol — how the public leaderboard works, pricing, UPI checkout, and listing rules.",
};

interface FaqItem {
  q: string;
  a: string;
  links?: Array<{ label: string; href: string }>;
}

const faqs: FaqItem[] = [
  {
    q: "What is bountywall.lol?",
    a: "bountywall.lol is a public product leaderboard where rank is determined by the bounty you back your listing with. There are no ad networks, no upvotes, and no revenue share. You list a product website or @handle, pay a bounty in USD, and sit above every listing that paid less.",
    links: [
      { label: "Most Wanted board", href: "/" },
      { label: "About", href: "/about" },
    ],
  },
  {
    q: "How does bountywall.lol work?",
    a: "Enter your product URL or @handle on the home bar, choose a territory, review your projected rank in the confirmation modal, and complete checkout. Once payment is confirmed, your listing goes live at that rank. Ties keep the earlier listing higher.",
    links: [{ label: "Rules", href: "/rules" }],
  },
  {
    q: "How much does it cost to rank on bountywall.lol?",
    a: "Listings start at a $5 minimum bounty up to $100,000. Taking #1 in any territory requires beating the current leader by at least $1. Paying less still places your product on the board at whatever rank that amount earns.",
    links: [
      { label: "Post a Bounty", href: "/post" },
      { label: "How ranking works", href: "/rules" },
    ],
  },
  {
    q: "How do I get #1 on bountywall.lol?",
    a: "Pick your target territory (or leave Other) and pay at least $1 more than whoever currently holds #1 there. Rank is assigned when payment confirms, so live rankings always reflect settled bounties.",
    links: [
      { label: "Browse Territories", href: "/territories" },
      { label: "Claim #1", href: "/" },
    ],
  },
  {
    q: "Do rankings on bountywall.lol expire?",
    a: "No. There is no countdown timer or 7-day expiry. Once live, your listing stays on the wall permanently — only higher bounties from other makers can move your rank downward.",
    links: [
      { label: "Most Wanted", href: "/" },
      { label: "Hall of Fame", href: "/hall-of-fame" },
    ],
  },
  {
    q: "Can I increase my bounty after paying?",
    a: "Yes. Enter the same product URL or @handle again (or boost from your listing/dashboard). Set any higher total at least $1 above your current bounty — checkout only charges the difference (for example, moving from $100 to $160 charges only $60).",
    links: [{ label: "Claim higher rank", href: "/" }],
  },
  {
    q: "Are bounty payments refundable?",
    a: "Bounties are advertising fees and are final once live. Being outranked later or getting fewer clicks than expected does not create a refund. Refunds apply only if a listing is rejected by moderation or fails a #1 takeover race condition during payment confirmation.",
    links: [{ label: "Terms of Service", href: "/terms" }],
  },
  {
    q: "What can I list on bountywall.lol?",
    a: "A working HTTPS product website or @handle profile that you own or are authorized to promote. Adult/NSFW sites, phishing, malware, scams, hate speech, and illegal services are strictly prohibited.",
    links: [
      { label: "What you can list", href: "/rules" },
      { label: "Listing requirements", href: "/terms" },
    ],
  },
  {
    q: "How do territories work?",
    a: "Every listing belongs to one of 30 territories — such as AI Agents & Infrastructure, SEO & AI Visibility, Marketing & Advertising, or Developer Tools. Each territory has its own leaderboard alongside the global Most Wanted board.",
    links: [{ label: "Browse all 30 territories", href: "/territories" }],
  },
  {
    q: "How do payments work?",
    a: "All ranks and prices on bountywall.lol are denominated in US Dollars ($). Checkout runs globally through Dodo Payments (supporting Visa, Mastercard, Amex, Apple Pay, Google Pay, and local payment methods), with optional direct INR UPI checkout where enabled. bountywall.lol never collects or stores your card or bank credentials.",
    links: [
      { label: "Claim a rank", href: "/" },
      { label: "Privacy Policy", href: "/privacy" },
    ],
  },
  {
    q: "What happens if someone outbids #1 while I am in checkout?",
    a: "If you specifically chose Claim #1 and someone else confirmed a higher bounty before your payment settled, server-side race protection rejects the stale #1 lock and flags the payment for refund rather than silently placing you lower.",
    links: [{ label: "Terms of Service", href: "/terms" }],
  },
  {
    q: "How is bountywall.lol different from Product Hunt or launch directories?",
    a: "There are no votes, no hunter queues, and no algorithmic feed. Your rank is transparently determined by the bounty backing your product, with live click counters shown publicly.",
    links: [
      { label: "Leaderboard", href: "/" },
      { label: "Rules", href: "/rules" },
    ],
  },
  {
    q: "How do I report a listing or request support?",
    a: "Email bhavinmodhh@gmail.com for listing notices, territory corrections, billing questions, or privacy requests.",
    links: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
    ],
  },
];

export default function FAQPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl text-ink dark:text-saloon-text tracking-tight">
          FAQ
        </h1>
        <p className="text-sm sm:text-base text-ink-light dark:text-saloon-muted mt-2 leading-relaxed">
          Common questions about bountywall.lol — how the public leaderboard works,
          what a rank costs, and what you can list. The{" "}
          <Link href="/rules" className="text-rust dark:text-rust-light underline font-medium">
            rules
          </Link>{" "}
          and{" "}
          <Link href="/terms" className="text-rust dark:text-rust-light underline font-medium">
            terms
          </Link>{" "}
          are the source of truth if anything here conflicts.
        </p>
      </div>

      <div className="space-y-4">
        {faqs.map((faq, idx) => (
          <section
            key={idx}
            className="poster-card rounded-2xl p-5 sm:p-6 space-y-2.5"
          >
            <h2 className="font-display text-base sm:text-lg text-ink dark:text-saloon-text">
              {faq.q}
            </h2>
            <p className="text-sm text-ink-light dark:text-saloon-muted leading-relaxed">
              {faq.a}
            </p>
            {faq.links && faq.links.length > 0 && (
              <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-rust dark:text-rust-light">
                {faq.links.map((item, linkIdx) => (
                  <span key={item.href + item.label} className="inline-flex items-center gap-2">
                    {linkIdx > 0 && (
                      <span className="text-ink-light/60 dark:text-saloon-muted" aria-hidden="true">
                        ·
                      </span>
                    )}
                    <Link href={item.href} className="hover:underline">
                      {item.label}
                    </Link>
                  </span>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
