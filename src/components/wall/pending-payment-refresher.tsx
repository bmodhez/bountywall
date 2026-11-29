"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Polls server state briefly when a user returns from checkout right before
 * the asynchronous payment webhook flips the poster status from pending to live.
 */
export function PendingPaymentRefresher() {
  const router = useRouter();

  useEffect(() => {
    const timers = [1500, 3500, 7000, 12000].map((ms) =>
      window.setTimeout(() => router.refresh(), ms),
    );
    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [router]);

  return null;
}
