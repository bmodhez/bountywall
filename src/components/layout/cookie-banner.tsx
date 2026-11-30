"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  CONSENT_CHANGE_EVENT,
  CONSENT_OPEN_EVENT,
  readConsent,
  writeConsent,
  type CookieConsentChoice,
} from "@/lib/consent";

function subscribeConsent(onStoreChange: () => void) {
  window.addEventListener(CONSENT_CHANGE_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(CONSENT_CHANGE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

export function CookieBanner() {
  const savedConsent = useSyncExternalStore(
    subscribeConsent,
    () => readConsent(),
    () => "all" as CookieConsentChoice,
  );
  const [reopened, setReopened] = useState(false);

  useEffect(() => {
    const handleOpen = () => setReopened(true);
    window.addEventListener(CONSENT_OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, handleOpen);
  }, []);

  const isVisible = savedConsent === null || reopened;
  if (!isVisible) return null;

  const choose = (choice: CookieConsentChoice) => {
    writeConsent(choice);
    setReopened(false);
  };

  return (
    <aside
      aria-label="Cookie and privacy preferences"
      className="fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-5 sm:right-5 sm:w-[395px] z-50 rounded-2xl bg-parchment-light/95 dark:bg-[#211813]/95 backdrop-blur-md border border-wood/20 dark:border-white/12 shadow-2xl p-4 sm:p-5"
    >
      <div>
        <h2 className="font-display text-sm text-ink dark:text-saloon-text">
          Cookie Preferences
        </h2>
        <p className="text-xs text-ink-light dark:text-saloon-muted mt-1 leading-relaxed">
          We use essential storage for checkout, theme, and session state, plus
          optional analytics to count daily visitors. Read our{" "}
          <Link
            href="/privacy"
            className="text-rust dark:text-rust-light underline hover:opacity-85"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => choose("all")}
          className="px-3.5 py-2 rounded-xl bg-rust hover:bg-rust-light text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
        >
          Accept All
        </button>
        <button
          type="button"
          onClick={() => choose("necessary")}
          className="px-3.5 py-2 rounded-xl bg-wood/10 hover:bg-wood/15 dark:bg-white/10 dark:hover:bg-white/15 text-ink dark:text-saloon-text text-xs font-medium transition-colors cursor-pointer"
        >
          Accept Necessary
        </button>
        <button
          type="button"
          onClick={() => choose("rejected")}
          className="px-3.5 py-2 rounded-xl border border-wood/20 dark:border-white/12 hover:bg-wood/5 dark:hover:bg-white/8 text-ink-light dark:text-saloon-muted text-xs font-medium transition-colors cursor-pointer"
        >
          Reject All
        </button>
      </div>
    </aside>
  );
}
