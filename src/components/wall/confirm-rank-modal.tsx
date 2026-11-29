"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { TERRITORIES } from "@/lib/constants";
import { formatBounty } from "@/lib/ranking";
import {
  convertUsdCentsToInr,
  DEFAULT_USD_TO_INR_RATE,
  formatInrPaise,
} from "@/lib/fx";
import { TurnstileWidget } from "@/components/forms/turnstile-widget";

interface ConfirmRankModalProps {
  open: boolean;
  onClose: () => void;
  productInput: string;
  territorySlug: string;
  projectedRank: number;
  bountyCents: number;
}

export function ConfirmRankModal({
  open,
  onClose,
  productInput,
  territorySlug,
  projectedRank,
  bountyCents,
}: ConfirmRankModalProps) {
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [needsAuth, setNeedsAuth] = useState(false);
  const [fxRate, setFxRate] = useState<number>(DEFAULT_USD_TO_INR_RATE);
  const [gatewayInfo, setGatewayInfo] = useState<{
    activeProvider: "dodo" | "youpi-pg" | "test";
    dodoEnabled: boolean;
    youpiEnabled: boolean;
  }>({ activeProvider: "dodo", dodoEnabled: false, youpiEnabled: false });
  const [selectedMethod, setSelectedMethod] = useState<"card" | "upi">("card");
  const [existingMatch, setExistingMatch] = useState<{
    id: string;
    name: string;
    slug: string;
    territoryName: string;
    currentBountyCents: number;
  } | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("dev-turnstile-token");

  const effectiveSlug = territorySlug || "other";
  const territoryObj =
    TERRITORIES.find((t) => t.slug === effectiveSlug) ??
    TERRITORIES[TERRITORIES.length - 1];

  useEffect(() => {
    if (!open) return;

    fetch("/api/fx")
      .then((r) => r.json())
      .then((data) => {
        if (typeof data.rate === "number") setFxRate(data.rate);
        if (data.activeProvider) {
          const youpiOnly = !data.dodoEnabled && data.youpiEnabled;
          setGatewayInfo({
            activeProvider: data.activeProvider,
            dodoEnabled: Boolean(data.dodoEnabled),
            youpiEnabled: Boolean(data.youpiEnabled),
          });
          setSelectedMethod(youpiOnly ? "upi" : "card");
        }
      })
      .catch(() => {});

    if (productInput.trim()) {
      fetch(`/api/lookup?url=${encodeURIComponent(productInput.trim())}`)
        .then((r) => r.json())
        .then((data) => {
          setExistingMatch(data.existing ?? null);
        })
        .catch(() => setExistingMatch(null));
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose, productInput]);

  if (!open) return null;

  const isUpgrade = Boolean(existingMatch && bountyCents > existingMatch.currentBountyCents);
  const needsHigherAmount = Boolean(
    existingMatch && bountyCents <= existingMatch.currentBountyCents,
  );
  const chargeCents = existingMatch
    ? Math.max(0, bountyCents - existingMatch.currentBountyCents)
    : bountyCents;
  const conversion = convertUsdCentsToInr(chargeCents, fxRate);
  const hasTurnstileKey = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const showMethodChoice = gatewayInfo.dodoEnabled && gatewayInfo.youpiEnabled;
  const usingUpi = selectedMethod === "upi" && gatewayInfo.youpiEnabled;

  const handleContinue = async () => {
    if (!agreed || submitting) return;
    setSubmitting(true);
    setError("");
    setNeedsAuth(false);

    try {
      const formData = new FormData();
      formData.append("url", productInput);
      formData.append("territory", effectiveSlug);
      formData.append("bountyCents", String(bountyCents));
      formData.append("takeTop", String(projectedRank === 1));
      formData.append("quickClaim", "true");
      formData.append("paymentMethod", selectedMethod);
      formData.append("turnstileToken", turnstileToken);

      const res = await fetch("/api/claims", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (res.status === 401) {
        setNeedsAuth(true);
        setError("Please sign in first to continue checkout.");
        setSubmitting(false);
        return;
      }

      if (!res.ok) {
        setError(data.error ?? "Could not start checkout");
        setSubmitting(false);
        return;
      }

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      }
    } catch {
      setError("Network error starting checkout. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-rank-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-parchment-light dark:bg-[#1E1510] border border-wood/15 dark:border-white/12 shadow-2xl p-6 text-left">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="confirm-rank-title"
              className="font-display text-lg sm:text-xl text-ink dark:text-saloon-text"
            >
              Confirm this rank
            </h2>
            <p className="text-xs sm:text-sm text-ink-light dark:text-saloon-muted mt-1">
              Check the rank and bounty, then agree to the Terms of Service to continue.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation dialog"
            className="p-1.5 rounded-lg text-ink-light/70 dark:text-saloon-muted hover:text-ink dark:hover:text-saloon-text hover:bg-wood/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Rank & Price Box */}
        <div className="mt-4 rounded-xl border border-wood/15 dark:border-white/10 bg-parchment/70 dark:bg-[#150F0B] p-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-light dark:text-saloon-muted">
              Rank
            </p>
            <p className="font-display text-2xl sm:text-3xl text-ink dark:text-saloon-text mt-0.5">
              #{projectedRank}
            </p>
            <p className="text-xs text-ink-light dark:text-saloon-muted mt-1 truncate">
              {territoryObj.icon} {territoryObj.name}
            </p>
          </div>

          <div className="text-right shrink-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-light dark:text-saloon-muted">
              {isUpgrade ? "Due now (difference)" : "Price"}
            </p>
            <p className="font-display text-2xl sm:text-3xl text-ink dark:text-saloon-text mt-0.5">
              {formatBounty(isUpgrade ? chargeCents : bountyCents)}
            </p>
            {isUpgrade && existingMatch && (
              <p className="text-[11px] text-ink-light dark:text-saloon-muted mt-0.5">
                {formatBounty(bountyCents)} total − {formatBounty(existingMatch.currentBountyCents)} paid
              </p>
            )}
            <p className="text-[11px] font-medium text-rust dark:text-rust-light mt-1">
              {usingUpi
                ? `≈ ${formatInrPaise(conversion.inrPaise)} via UPI`
                : "USD · Cards & Apple Pay"}
            </p>
            <p className="text-[11px] text-ink-light/75 dark:text-saloon-muted">
              Due now
            </p>
          </div>
        </div>

        {needsHigherAmount && existingMatch && (
          <div
            role="status"
            className="mt-3 p-3 rounded-xl bg-amber-500/12 border border-amber-500/35 text-xs text-amber-800 dark:text-gold-light"
          >
            <strong>{existingMatch.name}</strong> is already live at{" "}
            <strong>{formatBounty(existingMatch.currentBountyCents)}</strong>. Close this box and set at least{" "}
            <strong>{formatBounty(existingMatch.currentBountyCents + 100)}</strong> — checkout only charges the difference.
          </div>
        )}

        {showMethodChoice && (
          <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Payment method">
            <button
              type="button"
              onClick={() => setSelectedMethod("card")}
              className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                selectedMethod === "card"
                  ? "border-rust bg-rust/12 text-rust dark:text-rust-light"
                  : "border-wood/15 dark:border-white/10 text-ink-light dark:text-saloon-muted"
              }`}
            >
              💳 Card / USD (Dodo)
            </button>
            <button
              type="button"
              onClick={() => setSelectedMethod("upi")}
              className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                selectedMethod === "upi"
                  ? "border-rust bg-rust/12 text-rust dark:text-rust-light"
                  : "border-wood/15 dark:border-white/10 text-ink-light dark:text-saloon-muted"
              }`}
            >
              📱 UPI / INR (YouPI)
            </button>
          </div>
        )}

        <p className="mt-3.5 text-xs sm:text-sm text-ink-light dark:text-saloon-muted leading-relaxed">
          A listing for <strong className="text-ink dark:text-saloon-text">{productInput}</strong>{" "}
          at that rank on the wall. It goes live as soon as{" "}
          {usingUpi ? "YouPI-PG UPI" : "Dodo Payments"} checkout confirms. Someone else can claim a higher rank.
        </p>

        {/* Terms Checkbox Box */}
        <label className="mt-4 rounded-xl border border-wood/15 dark:border-white/10 bg-parchment/50 dark:bg-[#150F0B]/60 p-3.5 flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded accent-rust cursor-pointer shrink-0"
          />
          <span className="text-xs sm:text-sm text-ink-light dark:text-saloon-muted leading-snug">
            I have read and agree to the{" "}
            <Link
              href="/terms"
              target="_blank"
              className="text-rust dark:text-rust-light underline font-medium"
            >
              Terms of Service
            </Link>{" "}
            of bountywall.lol
          </span>
        </label>

        <div className="mt-2.5 flex items-center gap-2 text-xs text-ink-light dark:text-saloon-muted">
          <Link href="/privacy" target="_blank" className="underline hover:text-ink dark:hover:text-saloon-text">
            Privacy
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/rules" target="_blank" className="underline hover:text-ink dark:hover:text-saloon-text">
            Rules
          </Link>
        </div>

        {hasTurnstileKey && (
          <div className="mt-3">
            <TurnstileWidget onToken={setTurnstileToken} />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-3 p-3 rounded-xl bg-rust/12 border border-rust/40 text-xs text-rust dark:text-rust-light flex items-center justify-between gap-2"
          >
            <span>{error}</span>
            {needsAuth && (
              <Link
                href={`/auth/login?next=${encodeURIComponent(`/post?url=${encodeURIComponent(productInput)}&territory=${encodeURIComponent(effectiveSlug)}&bounty=${bountyCents}${projectedRank === 1 ? "&takeTop=1" : ""}`)}`}
                className="px-2.5 py-1 rounded-lg bg-rust text-parchment-light font-display text-xs shrink-0"
              >
                Sign In →
              </Link>
            )}
          </div>
        )}

        {/* Modal Actions */}
        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-wood/10 dark:bg-white/8 hover:bg-wood/18 dark:hover:bg-white/14 text-ink dark:text-saloon-text text-sm font-medium transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!agreed || submitting || needsHigherAmount}
            onClick={handleContinue}
            className="px-5 py-2 rounded-xl bg-rust hover:bg-rust-light disabled:opacity-45 disabled:cursor-not-allowed text-parchment-light font-display text-sm shadow-sm transition-all cursor-pointer"
          >
            {submitting ? "Opening checkout..." : "Continue to checkout"}
          </button>
        </div>
      </div>
    </div>
  );
}
