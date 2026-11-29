"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Polls server state briefly when returning from checkout before the webhook settles,
 * and provides a safe in-place refresh button that preserves checkout query parameters.
 */
export function PendingPaymentRefresher() {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const timers = [2000, 5000, 10000, 18000].map((ms) =>
      window.setTimeout(() => router.refresh(), ms),
    );
    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [router]);

  const handleManualRefresh = () => {
    setRefreshing(true);
    router.refresh();
    window.setTimeout(() => setRefreshing(false), 800);
  };

  return (
    <button
      type="button"
      onClick={handleManualRefresh}
      disabled={refreshing}
      className="text-xs font-medium text-rust dark:text-rust-light hover:underline cursor-pointer disabled:opacity-60"
    >
      {refreshing ? "Checking status…" : "Refresh status"}
    </button>
  );
}
