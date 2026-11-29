"use client";

import { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { formatBounty } from "@/lib/ranking";
import { convertUsdCentsToInr, DEFAULT_USD_TO_INR_RATE, formatInrPaise } from "@/lib/fx";

function TestCheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId") ?? "";
  const amountCents = Number(searchParams.get("amountCents") ?? "500");
  const fxRate = Number(searchParams.get("fxRate") ?? DEFAULT_USD_TO_INR_RATE);
  const inrPaiseParam = Number(searchParams.get("inrPaise"));
  const inrPaise =
    Number.isFinite(inrPaiseParam) && inrPaiseParam > 0
      ? inrPaiseParam
      : convertUsdCentsToInr(amountCents, fxRate).inrPaise;
  const slug = searchParams.get("slug") ?? "";
  const returnUrl =
    searchParams.get("returnUrl") ?? (slug ? `/poster/${slug}?payment=success` : "/");

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  const simulatePayment = async (status: "RECONCILED" | "FAILED") => {
    setProcessing(true);
    setError("");
    try {
      const res = await fetch("/api/checkout/test-complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Payment simulation failed");
        setProcessing(false);
        return;
      }

      if (status === "RECONCILED") {
        window.location.href = returnUrl;
      } else {
        router.push("/post?payment=failed");
      }
    } catch {
      setError("Network error completing test payment.");
      setProcessing(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="poster-card rounded-2xl p-6 text-center">
        <span className="inline-block px-3 py-1 text-xs font-semibold bg-gold/25 text-ink dark:text-gold-light rounded-full mb-3">
          YOUPI-PG TEST MODE (UPI)
        </span>
        <h1 className="font-display text-2xl text-ink dark:text-saloon-text mb-1">
          Complete Bounty Payment
        </h1>
        <p className="text-xs text-ink-light dark:text-saloon-muted mb-5">
          Direct Self-Hosted UPI Gateway · Order <code>{orderId}</code>
        </p>

        <div className="p-4 bg-parchment dark:bg-saloon-bg border border-wood/15 dark:border-white/10 rounded-xl mb-6">
          <p className="text-xs uppercase tracking-wider text-ink-light dark:text-saloon-muted">
            Advertising Fee (USD)
          </p>
          <p className="font-display text-4xl text-amber-800 dark:text-gold-light mt-1">
            {formatBounty(amountCents)}
          </p>
          <p className="text-sm font-semibold text-ink dark:text-saloon-text mt-2">
            UPI Scan Amount: {formatInrPaise(inrPaise)}
          </p>
          <p className="text-[11px] text-ink-light dark:text-saloon-muted mt-0.5">
            Converted at 1 USD = ₹{fxRate.toFixed(2)} · Settles directly to bank in INR
          </p>
          <div className="mt-4 w-36 h-36 mx-auto border-2 border-dashed border-wood/30 dark:border-white/20 rounded-xl flex items-center justify-center text-xs text-ink-light dark:text-saloon-muted px-2">
            [Simulated UPI QR · {formatInrPaise(inrPaise)}]
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-rust/15 border border-rust rounded-xl text-sm text-rust">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={processing}
            onClick={() => simulatePayment("RECONCILED")}
            className="w-full py-3 bg-rust hover:bg-rust-light disabled:opacity-50 text-parchment-light font-display text-sm tracking-wider rounded-xl shadow-md transition-colors cursor-pointer"
          >
            {processing ? "Verifying UPI..." : "✅ Complete Test Payment (RECONCILED)"}
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={() => simulatePayment("FAILED")}
            className="w-full py-2 bg-wood/15 dark:bg-white/8 hover:bg-wood/25 dark:hover:bg-white/14 text-ink dark:text-saloon-text text-sm rounded-xl transition-colors cursor-pointer"
          >
            Simulate Failed Payment
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TestCheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-md mx-auto px-4 py-12 text-center text-sm text-ink-light">
          Loading checkout...
        </div>
      }
    >
      <TestCheckoutContent />
    </Suspense>
  );
}
