import type { Metadata } from "next";
export const metadata: Metadata = { title: "About", description: "About Bounty Wall." };
export default function AboutPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="font-display text-3xl text-ink dark:text-saloon-text mb-6">🤠 About Bounty Wall</h1>
      <div className="poster-card rounded-sm p-6 space-y-4 text-sm text-ink/80 dark:text-saloon-text/80 leading-relaxed">
        <p>Bounty Wall is the Wild West of product advertising. Founders and makers post bounties to claim their spot on the wall. The higher the bounty, the higher the rank.</p>
        <p>Every listing is a wanted poster. Every territory is a category. And every bounty is an advertising fee that gets your product in front of thousands of potential users.</p>
        <p>We built this because product discovery should be fun, transparent, and driven by commitment. If you put real money behind your product, you deserve to be seen.</p>
        <p>No algorithms. No gatekeepers. Just bounties.</p>
        <p className="font-display text-lg text-rust dark:text-gold">Take the wall. 🎯</p>
      </div>
    </div>
  );
}
