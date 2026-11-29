import { LiveFeed } from "@/components/wall";
import { getRecentEvents } from "@/lib/queries";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Activity Feed",
  description:
    "Live feed of bounty claims, dethronements, and activity on Bounty Wall.",
};

export default async function FeedPage() {
  const events = await getRecentEvents(50);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="font-display text-3xl text-ink dark:text-saloon-text mb-2">
        ⚡ Activity Feed
      </h1>
      <p className="text-sm text-ink-light dark:text-saloon-muted mb-8">
        Real-time bounty claims, dethronements, and wall activity.
      </p>

      <div className="poster-card rounded-sm p-4">
        <LiveFeed events={events} />
      </div>
    </div>
  );
}
