"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronDown, ImagePlus } from "lucide-react";
import { TERRITORIES } from "@/lib/constants";
import {
  formatBounty,
  getMinTakeoverBounty,
  MIN_BOUNTY_CENTS,
} from "@/lib/ranking";
import { convertUsdCentsToInr, formatInrPaise } from "@/lib/fx";
import { normalizeProductInputUrl, POSTER_LIMITS } from "@/lib/validations";
import { TurnstileWidget } from "@/components/forms/turnstile-widget";

type Step = "details" | "logo" | "bounty";

interface TopUpPoster {
  id: string;
  name: string;
  slug: string;
  currentBountyCents: number;
  territory: { slug: string; name: string; icon: string };
}

const FIELD_CLASS =
  "w-full px-4 py-2.5 rounded-xl bg-parchment/80 dark:bg-[#140E0A] border border-wood/20 dark:border-white/12 text-sm text-ink dark:text-saloon-text placeholder:text-ink-light/60 dark:placeholder:text-saloon-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust focus-visible:border-rust/50 transition-all";

function getCounterTone(length: number, max: number): string {
  if (length >= max) return "text-rust dark:text-rust-light font-semibold";
  if (length >= max * 0.85) return "text-amber-700 dark:text-gold-light";
  return "text-ink-light/70 dark:text-saloon-muted";
}

function LabelWithCounter({
  htmlFor,
  label,
  length,
  max,
}: {
  htmlFor: string;
  label: string;
  length: number;
  max: number;
}) {
  return (
    <div className="flex items-center justify-between gap-2 mb-1.5">
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium text-ink dark:text-saloon-text"
      >
        {label}
      </label>
      <span
        className={`text-[11px] tabular-nums ${getCounterTone(length, max)}`}
        aria-live="polite"
      >
        {length}/{max}
      </span>
    </div>
  );
}

function PostBountyForm() {
  const searchParams = useSearchParams();
  const topupPosterId = searchParams.get("topup");

  const [step, setStep] = useState<Step>("details");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [needsAuth, setNeedsAuth] = useState(false);

  // Claim fields
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState(searchParams.get("url") ?? "");
  const [territory, setTerritory] = useState(searchParams.get("territory") ?? "");
  const [bountyCents, setBountyCents] = useState(
    Number(searchParams.get("bounty")) || MIN_BOUNTY_CENTS,
  );
  const [takeTop, setTakeTop] = useState(searchParams.get("takeTop") === "1");
  const [logo, setLogo] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [phone, setPhone] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");

  // Territory top bounties & live USD->INR quote + gateway capabilities
  const [topBounties, setTopBounties] = useState<Record<string, number>>({});
  const [fxQuote, setFxQuote] = useState<{ rate: number; source: string } | null>(
    null,
  );
  const [gatewayInfo, setGatewayInfo] = useState<{
    activeProvider: "dodo" | "youpi-pg" | "test";
    dodoEnabled: boolean;
    youpiEnabled: boolean;
  }>({ activeProvider: "dodo", dodoEnabled: false, youpiEnabled: false });
  const [paymentMethod, setPaymentMethod] = useState<"card" | "upi">("card");

  // Top-up mode
  const [topUpPoster, setTopUpPoster] = useState<TopUpPoster | null>(null);
  const [topUpAddCents, setTopUpAddCents] = useState(500);

  useEffect(() => {
    fetch("/api/territories")
      .then((r) => r.json())
      .then((data) => {
        if (data.topBounties) setTopBounties(data.topBounties);
      })
      .catch(() => {});

    fetch("/api/fx")
      .then((r) => r.json())
      .then((data) => {
        if (typeof data.rate === "number") {
          setFxQuote({ rate: data.rate, source: String(data.source ?? "live") });
        }
        if (data.activeProvider) {
          const youpiOnly = !data.dodoEnabled && Boolean(data.youpiEnabled);
          setGatewayInfo({
            activeProvider: data.activeProvider,
            dodoEnabled: Boolean(data.dodoEnabled),
            youpiEnabled: Boolean(data.youpiEnabled),
          });
          setPaymentMethod(youpiOnly ? "upi" : "card");
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!topupPosterId) return;
    fetch(`/api/posters/${encodeURIComponent(topupPosterId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.poster) {
          setTopUpPoster(data.poster);
        }
      })
      .catch(() => {});
  }, [topupPosterId]);

  const handleTurnstile = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Only PNG, JPEG, and WebP images are allowed");
      return;
    }
    if (file.size > 1024 * 1024) {
      setError("Image must be under 1 MB");
      return;
    }
    setLogo(file);
    setLogoPreview(URL.createObjectURL(file));
    setError("");
  };

  const handleDetailsNext = () => {
    const trimmedName = name.trim();
    const trimmedTagline = tagline.trim();
    const trimmedUrl = url.trim();
    const trimmedDescription = description.trim();

    if (!trimmedName || !trimmedTagline || !trimmedUrl || !territory) {
      setError("Please fill all required fields");
      return;
    }
    if (trimmedName.length < POSTER_LIMITS.NAME_MIN) {
      setError(`Product Name must be at least ${POSTER_LIMITS.NAME_MIN} characters`);
      return;
    }
    if (trimmedName.length > POSTER_LIMITS.NAME_MAX) {
      setError(`Product Name must be ${POSTER_LIMITS.NAME_MAX} characters or less`);
      return;
    }
    if (trimmedTagline.length < POSTER_LIMITS.TAGLINE_MIN) {
      setError(`Tagline must be at least ${POSTER_LIMITS.TAGLINE_MIN} characters`);
      return;
    }
    if (trimmedTagline.length > POSTER_LIMITS.TAGLINE_MAX) {
      setError(`Tagline must be ${POSTER_LIMITS.TAGLINE_MAX} characters or less`);
      return;
    }
    if (trimmedDescription.length > POSTER_LIMITS.DESCRIPTION_MAX) {
      setError(`Description must be ${POSTER_LIMITS.DESCRIPTION_MAX} characters or less`);
      return;
    }

    const normalizedUrl = normalizeProductInputUrl(trimmedUrl);
    if (!normalizedUrl.startsWith("https://")) {
      setError("Enter a valid https:// URL or @handle");
      return;
    }
    if (normalizedUrl.length > POSTER_LIMITS.URL_MAX) {
      setError(`URL must be ${POSTER_LIMITS.URL_MAX} characters or less`);
      return;
    }

    setUrl(normalizedUrl);
    setError("");
    setStep("logo");
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setError("");
    setNeedsAuth(false);

    try {
      if (topUpPoster) {
        const response = await fetch("/api/topup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            posterId: topUpPoster.id,
            amountCents: topUpAddCents,
            customerPhone: phone || undefined,
            paymentMethod,
            takeTop,
          }),
        });
        const data = await response.json();
        if (response.status === 401) {
          setNeedsAuth(true);
          setError("Please sign in to top up your poster.");
          return;
        }
        if (!response.ok) {
          setError(data.error ?? "Failed to initiate top-up");
          return;
        }
        if (data.checkoutUrl) window.location.href = data.checkoutUrl;
        return;
      }

      const normalizedUrl = normalizeProductInputUrl(url);
      const formData = new FormData();
      formData.append("name", name.trim());
      formData.append("tagline", tagline.trim());
      formData.append("description", description.trim());
      formData.append("url", normalizedUrl);
      formData.append("territory", territory);
      formData.append("bountyCents", bountyCents.toString());
      formData.append("phone", phone);
      formData.append("paymentMethod", paymentMethod);
      formData.append("turnstileToken", turnstileToken);
      formData.append("takeTop", String(takeTop));
      if (logo) formData.append("logo", logo);

      const response = await fetch("/api/claims", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      if (response.status === 401) {
        setNeedsAuth(true);
        setError("Please sign in first to post a bounty.");
        return;
      }

      if (!response.ok) {
        setError(data.error ?? "Something went wrong");
        return;
      }

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else if (data.redirect) {
        window.location.href = data.redirect;
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Top-Up flow
  if (topUpPoster) {
    const currentTopInTerritory = topBounties[topUpPoster.territory.slug] ?? 0;
    const neededToTakeOne = Math.max(
      100,
      getMinTakeoverBounty(currentTopInTerritory || null) -
        topUpPoster.currentBountyCents,
    );

    return (
      <div className="max-w-xl mx-auto px-4 py-8">
        <h1 className="font-display text-3xl text-center text-ink dark:text-saloon-text mb-2">
          Boost Bounty
        </h1>
        <p className="text-center text-sm text-ink-light dark:text-saloon-muted mb-6">
          Adding bounty increases your rank on the wall permanently.
        </p>

        {error && (
          <div className="mb-4 p-3.5 bg-rust/15 border border-rust/40 rounded-xl text-sm text-rust dark:text-rust-light">
            {error}
            {needsAuth && (
              <Link href="/auth/login?next=/dashboard" className="ml-2 underline font-semibold">
                Sign In →
              </Link>
            )}
          </div>
        )}

        <div className="poster-card rounded-2xl p-6 sm:p-8 shadow-xl space-y-5">
          <div className="p-4 bg-wood/10 dark:bg-white/[0.04] border border-wood/10 dark:border-white/10 rounded-xl flex items-center justify-between gap-3">
            <div>
              <p className="font-display text-lg text-ink dark:text-saloon-text">
                {topUpPoster.name}
              </p>
              <p className="text-xs text-ink-light dark:text-saloon-muted">
                {topUpPoster.territory.icon} {topUpPoster.territory.name} · Current:{" "}
                {formatBounty(topUpPoster.currentBountyCents)}
              </p>
            </div>
            <p className="font-display text-lg text-amber-800 dark:text-gold-light">
              New: {formatBounty(topUpPoster.currentBountyCents + topUpAddCents)}
            </p>
          </div>

          {currentTopInTerritory > topUpPoster.currentBountyCents && (
            <button
              type="button"
              onClick={() => {
                setTopUpAddCents(neededToTakeOne);
                setTakeTop(true);
              }}
              className="w-full py-2.5 px-4 rounded-xl border-2 border-gold/60 bg-gold/15 text-sm font-display text-ink dark:text-saloon-text hover:bg-gold/25 transition-colors cursor-pointer"
            >
              Claim {formatBounty(neededToTakeOne)} to reach #1 in {topUpPoster.territory.name}!
            </button>
          )}

          <div className="flex items-center justify-center gap-4 py-4">
            <button
              type="button"
              onClick={() => {
                setTopUpAddCents(Math.max(100, topUpAddCents - 500));
                setTakeTop(false);
              }}
              className="w-10 h-10 rounded-full bg-wood/15 dark:bg-white/10 text-ink dark:text-saloon-text font-bold hover:bg-wood/25 dark:hover:bg-white/15 transition-colors cursor-pointer"
              aria-label="Decrease top-up amount"
            >
              −
            </button>
            <div className="text-center">
              <p className="font-display text-4xl text-amber-800 dark:text-gold-light">
                +{formatBounty(topUpAddCents)}
              </p>
              <p className="text-xs text-ink-light dark:text-saloon-muted">
                top-up amount
              </p>
              {gatewayInfo.youpiEnabled && paymentMethod === "upi" && fxQuote ? (
                <p className="text-xs text-ink-light dark:text-saloon-muted mt-1">
                  UPI QR Total:{" "}
                  <strong className="text-ink dark:text-saloon-text">
                    {formatInrPaise(
                      convertUsdCentsToInr(topUpAddCents, fxQuote.rate).inrPaise,
                    )}
                  </strong>{" "}
                  (1 USD = ₹{fxQuote.rate.toFixed(2)})
                </p>
              ) : (
                <p className="text-xs text-ink-light dark:text-saloon-muted mt-1">
                  Charged in USD · Cards, Apple Pay &amp; UPI via Dodo Payments
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setTopUpAddCents(Math.min(10_000_000, topUpAddCents + 500))}
              className="w-10 h-10 rounded-full bg-wood/15 dark:bg-white/10 text-ink dark:text-saloon-text font-bold hover:bg-wood/25 dark:hover:bg-white/15 transition-colors cursor-pointer"
              aria-label="Increase top-up amount"
            >
              +
            </button>
          </div>

          <div>
            <LabelWithCounter
              htmlFor="topup-phone"
              label="Mobile Number (for UPI payment)"
              length={phone.length}
              max={10}
            />
            <input
              id="topup-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
              placeholder="10-digit mobile number"
              maxLength={10}
              className={FIELD_CLASS}
            />
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full py-3 bg-rust hover:bg-rust-light disabled:opacity-50 text-parchment-light font-display text-sm tracking-wider rounded-xl shadow-md transition-colors cursor-pointer"
          >
            {isSubmitting
              ? "Processing..."
              : `💰 Boost +${formatBounty(topUpAddCents)}`}
          </button>
        </div>
      </div>
    );
  }

  const steps = [
    { key: "details" as const, label: "Details", icon: "📋" },
    { key: "logo" as const, label: "Logo", icon: "🖼️" },
    { key: "bounty" as const, label: "Bounty & Pay", icon: "💰" },
  ];
  const currentStepIndex = steps.findIndex((s) => s.key === step);

  const territoryTop = territory ? (topBounties[territory] ?? 0) : 0;
  const minTakeOne = getMinTakeoverBounty(territoryTop || null);

  return (
    <div className="max-w-xl mx-auto px-4 py-8 sm:py-10">
      <h1 className="font-display text-3xl text-center text-ink dark:text-saloon-text mb-2">
        Post a Bounty
      </h1>
      <p className="text-center text-sm text-ink-light dark:text-saloon-muted mb-7">
        Pin your wanted poster permanently to the wall. Bounties are advertising fees.
      </p>

      {/* Modern Step Indicator */}
      <div className="flex items-center justify-center gap-2 mb-7">
        {steps.map((s, i) => (
          <div key={s.key} className="flex items-center gap-2">
            <div
              className={`px-3.5 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                i <= currentStepIndex
                  ? "bg-rust text-parchment-light shadow-xs"
                  : "bg-wood/12 dark:bg-white/[0.06] text-ink-light dark:text-saloon-muted border border-wood/10 dark:border-white/8"
              }`}
            >
              <span>{s.icon}</span>
              <span>{s.label}</span>
            </div>
            {i < steps.length - 1 && (
              <div
                className={`w-6 h-0.5 rounded-full ${
                  i < currentStepIndex
                    ? "bg-rust"
                    : "bg-wood/15 dark:bg-white/10"
                }`}
              />
            )}
          </div>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 p-3.5 bg-rust/12 border border-rust/40 rounded-xl text-sm text-rust dark:text-rust-light flex items-center justify-between gap-2"
        >
          <span>{error}</span>
          {needsAuth && (
            <Link
              href="/auth/login?next=/post"
              className="ml-3 px-3 py-1 bg-rust text-parchment-light rounded-lg text-xs font-display shrink-0"
            >
              Sign In →
            </Link>
          )}
        </div>
      )}

      <div className="poster-card rounded-2xl p-6 sm:p-8 shadow-xl">
        {step === "details" && (
          <div className="space-y-4">
            <div className="pb-2 border-b border-wood/10 dark:border-white/8">
              <h2 className="font-display text-xl text-ink dark:text-saloon-text">
                1. Product Details
              </h2>
              <p className="text-xs text-ink-light dark:text-saloon-muted mt-0.5">
                Keep copy crisp so your card looks sharp on the wall.
              </p>
            </div>

            <div>
              <LabelWithCounter
                htmlFor="claim-name"
                label="Product Name *"
                length={name.length}
                max={POSTER_LIMITS.NAME_MAX}
              />
              <input
                id="claim-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. AwesomeApp"
                minLength={POSTER_LIMITS.NAME_MIN}
                maxLength={POSTER_LIMITS.NAME_MAX}
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <LabelWithCounter
                htmlFor="claim-tagline"
                label="Tagline *"
                length={tagline.length}
                max={POSTER_LIMITS.TAGLINE_MAX}
              />
              <input
                id="claim-tagline"
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="One-liner about your product"
                minLength={POSTER_LIMITS.TAGLINE_MIN}
                maxLength={POSTER_LIMITS.TAGLINE_MAX}
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <LabelWithCounter
                htmlFor="claim-url"
                label="HTTPS URL or @handle *"
                length={url.length}
                max={POSTER_LIMITS.URL_MAX}
              />
              <input
                id="claim-url"
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://yourproduct.com or @handle"
                maxLength={POSTER_LIMITS.URL_MAX}
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="claim-territory"
                className="block text-sm font-medium text-ink dark:text-saloon-text mb-1.5"
              >
                Territory *
              </label>
              <div className="relative">
                <select
                  id="claim-territory"
                  value={territory}
                  onChange={(e) => setTerritory(e.target.value)}
                  className={`${FIELD_CLASS} appearance-none pr-10 cursor-pointer`}
                >
                  <option value="" className="bg-parchment-light dark:bg-[#1E1510]">
                    Select a territory
                  </option>
                  {TERRITORIES.map((t) => (
                    <option
                      key={t.slug}
                      value={t.slug}
                      className="bg-parchment-light dark:bg-[#1E1510] text-ink dark:text-saloon-text"
                    >
                      {t.icon} {t.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-4 h-4 text-ink-light/70 dark:text-saloon-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div>
              <LabelWithCounter
                htmlFor="claim-desc"
                label="Description (optional)"
                length={description.length}
                max={POSTER_LIMITS.DESCRIPTION_MAX}
              />
              <textarea
                id="claim-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                maxLength={POSTER_LIMITS.DESCRIPTION_MAX}
                placeholder="Tell people what your product does, who it helps, and why they should check it out..."
                className={`${FIELD_CLASS} resize-none`}
              />
            </div>

            <button
              type="button"
              onClick={handleDetailsNext}
              disabled={!territory}
              title={!territory ? "Select a territory first" : undefined}
              className="w-full py-3 bg-rust hover:bg-rust-light disabled:opacity-45 disabled:hover:bg-rust disabled:cursor-not-allowed text-parchment-light font-display text-sm tracking-wider rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              Next: Logo Upload →
            </button>
          </div>
        )}

        {step === "logo" && (
          <div className="space-y-5">
            <div className="pb-2 border-b border-wood/10 dark:border-white/8">
              <h2 className="font-display text-xl text-ink dark:text-saloon-text">
                2. Upload Logo
              </h2>
              <p className="text-xs text-ink-light dark:text-saloon-muted mt-0.5">
                PNG, JPEG, or WebP · Max 1 MB · Optional (clean letter badge used if skipped).
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl bg-parchment/60 dark:bg-[#140E0A] border border-wood/15 dark:border-white/10">
              <div className="w-20 h-20 rounded-2xl border-2 border-dashed border-wood/25 dark:border-white/15 flex items-center justify-center overflow-hidden bg-parchment-dark/20 dark:bg-white/[0.04] shrink-0">
                {logoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoPreview}
                    alt="Logo preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImagePlus
                    className="w-7 h-7 text-ink-light/45 dark:text-saloon-muted/60"
                    aria-hidden="true"
                  />
                )}
              </div>
              <input
                aria-label="Upload product logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoChange}
                className="w-full text-sm text-ink-light dark:text-saloon-muted file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-wood/15 dark:file:bg-white/10 file:text-ink dark:file:text-saloon-text hover:file:bg-wood/25 dark:hover:file:bg-white/15 cursor-pointer"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep("details")}
                className="flex-1 py-2.5 bg-wood/12 dark:bg-white/8 hover:bg-wood/20 dark:hover:bg-white/14 text-ink dark:text-saloon-text text-sm rounded-xl transition-colors cursor-pointer"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => setStep("bounty")}
                className="flex-1 py-2.5 bg-rust hover:bg-rust-light text-parchment-light font-display text-sm tracking-wider rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                Next: Set Bounty →
              </button>
            </div>
          </div>
        )}

        {step === "bounty" && (
          <div className="space-y-5">
            <div className="pb-2 border-b border-wood/10 dark:border-white/8">
              <h2 className="font-display text-xl text-ink dark:text-saloon-text">
                3. Set Your Bounty &amp; Checkout
              </h2>
              <p className="text-xs text-ink-light dark:text-saloon-muted mt-0.5">
                Minimum bounty is $5. Higher bounty = higher rank on the wall. Non-refundable advertising fee.
              </p>
            </div>

            {territory && (
              <button
                type="button"
                onClick={() => {
                  setBountyCents(minTakeOne);
                  setTakeTop(true);
                }}
                className={`w-full py-2.5 px-4 rounded-xl border text-sm font-display tracking-wide transition-colors cursor-pointer ${
                  takeTop && bountyCents >= minTakeOne
                    ? "border-rust bg-gold/25 text-ink dark:text-gold-light"
                    : "border-gold/50 bg-gold/12 hover:bg-gold/20 text-ink dark:text-saloon-text"
                }`}
              >
                Claim #1 in {TERRITORIES.find((t) => t.slug === territory)?.name} for{" "}
                {formatBounty(minTakeOne)}
              </button>
            )}

            <div className="flex items-center justify-center gap-4 py-3">
              <button
                type="button"
                onClick={() => {
                  setBountyCents(Math.max(MIN_BOUNTY_CENTS, bountyCents - 500));
                  setTakeTop(false);
                }}
                className="w-10 h-10 rounded-full bg-wood/15 dark:bg-white/10 text-ink dark:text-saloon-text hover:bg-wood/25 dark:hover:bg-white/15 font-bold text-lg transition-colors cursor-pointer"
                aria-label="Decrease bounty by $5"
              >
                −
              </button>
              <div className="text-center min-w-[160px]">
                <p className="font-display text-4xl text-amber-800 dark:text-gold-light">
                  {formatBounty(bountyCents)}
                </p>
                <p className="text-xs text-ink-light dark:text-saloon-muted mt-1">
                  One-time advertising fee · permanent wall spot
                </p>
                {gatewayInfo.youpiEnabled && paymentMethod === "upi" && fxQuote ? (
                  <p className="text-xs text-ink-light dark:text-saloon-muted mt-1.5">
                    UPI Scan Total:{" "}
                    <strong className="text-ink dark:text-saloon-text">
                      {formatInrPaise(
                        convertUsdCentsToInr(bountyCents, fxQuote.rate).inrPaise,
                      )}
                    </strong>{" "}
                    (1 USD = ₹{fxQuote.rate.toFixed(2)} via YouPI-PG)
                  </p>
                ) : (
                  <p className="text-xs text-ink-light dark:text-saloon-muted mt-1.5">
                    USD · Visa, Mastercard, Amex, Apple Pay &amp; UPI via Dodo Payments
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setBountyCents(Math.min(10_000_000, bountyCents + 500))}
                className="w-10 h-10 rounded-full bg-wood/15 dark:bg-white/10 text-ink dark:text-saloon-text hover:bg-wood/25 dark:hover:bg-white/15 font-bold text-lg transition-colors cursor-pointer"
                aria-label="Increase bounty by $5"
              >
                +
              </button>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {[500, 1000, 2500, 5000, 10000, 25000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    setBountyCents(amt);
                    setTakeTop(amt >= minTakeOne);
                  }}
                  className={`px-3 py-1.5 text-sm rounded-xl transition-colors cursor-pointer ${
                    bountyCents === amt
                      ? "bg-gold text-ink font-semibold shadow-xs"
                      : "bg-wood/12 dark:bg-white/8 text-ink dark:text-saloon-text hover:bg-wood/20 dark:hover:bg-white/14"
                  }`}
                >
                  {formatBounty(amt)}
                </button>
              ))}
            </div>

            {gatewayInfo.dodoEnabled && gatewayInfo.youpiEnabled && (
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Choose checkout gateway">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("card")}
                  className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    paymentMethod === "card"
                      ? "border-rust bg-rust/12 text-rust dark:text-rust-light"
                      : "border-wood/15 dark:border-white/10 text-ink-light dark:text-saloon-muted"
                  }`}
                >
                  💳 USD Card / Apple Pay (Dodo)
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("upi")}
                  className={`py-2 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    paymentMethod === "upi"
                      ? "border-rust bg-rust/12 text-rust dark:text-rust-light"
                      : "border-wood/15 dark:border-white/10 text-ink-light dark:text-saloon-muted"
                  }`}
                >
                  📱 INR UPI QR (YouPI-PG)
                </button>
              </div>
            )}

            <div>
              <LabelWithCounter
                htmlFor="claim-phone"
                label="Phone (optional · for checkout receipt / UPI alerts)"
                length={phone.length}
                max={10}
              />
              <input
                id="claim-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                placeholder="10-digit mobile number"
                maxLength={10}
                className={FIELD_CLASS}
              />
            </div>

            <TurnstileWidget onToken={handleTurnstile} />

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep("logo")}
                className="flex-1 py-2.5 bg-wood/12 dark:bg-white/8 hover:bg-wood/20 dark:hover:bg-white/14 text-ink dark:text-saloon-text text-sm rounded-xl transition-colors cursor-pointer"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="flex-1 py-2.5 bg-rust hover:bg-rust-light disabled:opacity-50 text-parchment-light font-display text-sm tracking-wider rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                {isSubmitting
                  ? "Creating Checkout..."
                  : `Pay ${formatBounty(bountyCents)}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function PostBountyPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-xl mx-auto px-4 py-12 text-center text-sm text-ink-light dark:text-saloon-muted">
          Loading claim form...
        </div>
      }
    >
      <PostBountyForm />
    </Suspense>
  );
}
