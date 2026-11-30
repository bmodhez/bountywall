export type CookieConsentChoice = "all" | "necessary" | "rejected";

const CONSENT_STORAGE_KEY = "bw_consent";
const VISITOR_STORAGE_KEY = "bw_vid";

export const CONSENT_CHANGE_EVENT = "bw-consent-changed";
export const CONSENT_OPEN_EVENT = "bw-open-consent";

function isConsentChoice(val: string | null): val is CookieConsentChoice {
  return val === "all" || val === "necessary" || val === "rejected";
}

export function readConsent(): CookieConsentChoice | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return isConsentChoice(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writeConsent(choice: CookieConsentChoice): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
    if (choice !== "all") {
      window.localStorage.removeItem(VISITOR_STORAGE_KEY);
    }
    if (choice === "rejected") {
      window.sessionStorage.removeItem("bw_sid");
    }
  } catch {
    // Ignore storage errors in restricted private browsing modes
  }

  window.dispatchEvent(
    new CustomEvent<CookieConsentChoice>(CONSENT_CHANGE_EVENT, {
      detail: choice,
    }),
  );
}

export function openConsentSettings(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CONSENT_OPEN_EVENT));
}
