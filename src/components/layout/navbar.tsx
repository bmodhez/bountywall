"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { COPY, TERRITORIES } from "@/lib/constants";
import { createClient } from "@/lib/supabase";
import { formatBounty } from "@/lib/ranking";
import { formatNumber } from "@/lib/utils";
import { CONSENT_CHANGE_EVENT, readConsent } from "@/lib/consent";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Moon, Search, Sun, X } from "lucide-react";

const emptySubscribe = () => () => {};

interface SearchResultPayload {
  territories: Array<{ slug: string; name: string; icon: string }>;
  posters: Array<{
    id: string;
    slug: string;
    name: string;
    tagline: string;
    logoUrl: string | null;
    currentBountyCents: number;
    territory: { slug: string; name: string; icon: string };
  }>;
}

const EMPTY_RESULTS: SearchResultPayload = { territories: [], posters: [] };

export function Navbar() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResultPayload>(EMPTY_RESULTS);
  const [isSearching, setIsSearching] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [visitorsToday, setVisitorsToday] = useState<number>(1);
  const headerRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const hasTerritoryStrip = pathname === "/";

  useEffect(() => {
    const syncPresence = () => {
      const consent = readConsent();

      // If user explicitly rejected optional storage/analytics, only read counts passively
      if (consent === "rejected") {
        fetch("/api/presence")
          .then((r) => r.json())
          .then((d) => {
            if (typeof d.online === "number") setOnlineCount(d.online);
            if (typeof d.visitorsToday === "number") setVisitorsToday(d.visitorsToday);
          })
          .catch(() => {});
        return;
      }

      let sessionId = window.sessionStorage.getItem("bw_sid");
      if (!sessionId) {
        sessionId = Math.random().toString(36).slice(2) + Date.now().toString(36);
        window.sessionStorage.setItem("bw_sid", sessionId);
      }

      let visitorId = sessionId;
      if (consent === "all") {
        try {
          const stored = window.localStorage.getItem("bw_vid");
          if (stored) {
            visitorId = stored;
          } else {
            window.localStorage.setItem("bw_vid", visitorId);
          }
        } catch {
          // Fallback to sessionId if localStorage is blocked
        }
      }

      fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, visitorId }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (typeof d.online === "number") setOnlineCount(d.online);
          if (typeof d.visitorsToday === "number") setVisitorsToday(d.visitorsToday);
        })
        .catch(() => {});
    };

    syncPresence();
    const interval = setInterval(syncPresence, 25_000);
    window.addEventListener(CONSENT_CHANGE_EVENT, syncPresence);
    return () => {
      clearInterval(interval);
      window.removeEventListener(CONSENT_CHANGE_EVENT, syncPresence);
    };
  }, []);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;

    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user?.email ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!searchOpen) return;

    const focusTimer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 20);

    const handlePointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setSearchOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [searchOpen]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!searchOpen || !q) return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsSearching(true);
      fetch(`/api/search?q=${encodeURIComponent(q)}`, {
        signal: controller.signal,
      })
        .then((r) => r.json())
        .then((data: SearchResultPayload) => {
          setSearchResults({
            territories: data.territories ?? [],
            posters: data.posters ?? [],
          });
        })
        .catch(() => {})
        .finally(() => setIsSearching(false));
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchOpen, searchQuery]);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUserEmail(null);
    router.refresh();
  };

  const trimmedQuery = searchQuery.trim();
  const visibleResults = trimmedQuery ? searchResults : EMPTY_RESULTS;
  const hasMatches =
    visibleResults.territories.length > 0 || visibleResults.posters.length > 0;

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-50 bg-parchment/95 dark:bg-saloon-bg/95 backdrop-blur-sm ${
        hasTerritoryStrip
          ? ""
          : "border-b border-wood/12 dark:border-white/[0.06]"
      }`}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-3 h-15 sm:h-16">
          {/* Brand + Live Online */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/"
              aria-label="bountywall.lol"
              className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust rounded"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.svg"
                alt=""
                width={28}
                height={28}
                className="w-7 h-7 shrink-0"
              />
              <span className="hidden sm:inline font-display text-lg sm:text-[21px] text-ink dark:text-saloon-text">
                bountywall.lol
              </span>
            </Link>

            <span
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-ink-light/85 dark:text-saloon-muted whitespace-nowrap"
              title="Live visitors and unique visitors today on Bounty Wall"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              <span>{onlineCount} online</span>
              <span className="hidden md:inline" aria-hidden="true">·</span>
              <span className="hidden md:inline">
                {formatNumber(visitorsToday)} {visitorsToday === 1 ? "visitor" : "visitors"} today
              </span>
              <span className="hidden md:inline" aria-hidden="true">·</span>
              {process.env.NEXT_PUBLIC_DATAFAST_SHARE_URL ? (
                <a
                  href={process.env.NEXT_PUBLIC_DATAFAST_SHARE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden md:inline hover:text-ink dark:hover:text-saloon-text hover:underline transition-colors"
                >
                  stats→
                </a>
              ) : (
                <Link
                  href="/stats"
                  prefetch={false}
                  className="hidden md:inline hover:text-ink dark:hover:text-saloon-text hover:underline transition-colors"
                >
                  stats→
                </Link>
              )}
            </span>
          </div>

          {/* Right Nav (Always-visible 3 core links + Search + Theme) */}
          <div className="flex items-center gap-4 sm:gap-5">
            <nav aria-label="Main Navigation" className="flex items-center gap-4 sm:gap-5">
              <div className="relative group">
                <Link
                  href="/territories"
                  prefetch={false}
                  className="text-xs sm:text-[13.5px] font-medium text-ink-light/85 dark:text-[#A39A92] hover:text-ink dark:hover:text-saloon-text transition-colors flex items-center gap-1 whitespace-nowrap"
                >
                  <span>{COPY.territories}</span>
                  <svg className="hidden md:block w-3 h-3 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </Link>
                <div className="hidden md:block absolute top-full right-0 mt-2 w-72 max-h-80 overflow-y-auto p-1.5 bg-parchment-light dark:bg-[#211813] rounded-2xl shadow-2xl border border-wood/15 dark:border-white/12 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 z-50">
                  <Link
                    href="/territories"
                    prefetch={false}
                    className="block px-3.5 py-1.5 text-xs font-display uppercase tracking-wider text-rust dark:text-gold border-b border-wood/15 dark:border-saloon-surface-light mb-1"
                  >
                    All Territories →
                  </Link>
                  {TERRITORIES.map((t) => (
                    <Link
                      key={t.slug}
                      href={`/territory/${t.slug}`}
                      prefetch={false}
                      className="block px-3.5 py-1.5 rounded-xl text-sm text-ink dark:text-saloon-text hover:bg-parchment-dark/50 dark:hover:bg-white/8 transition-colors"
                    >
                      <span className="mr-2">{t.icon}</span>
                      {t.name}
                    </Link>
                  ))}
                </div>
              </div>

              <Link
                href="/hall-of-fame"
                prefetch={false}
                className="text-xs sm:text-[13.5px] font-medium text-ink-light/85 dark:text-[#A39A92] hover:text-ink dark:hover:text-saloon-text transition-colors whitespace-nowrap"
              >
                {COPY.hallOfFame}
              </Link>

              <Link
                href="/about"
                className="text-xs sm:text-[13.5px] font-medium text-ink-light/85 dark:text-[#A39A92] hover:text-ink dark:hover:text-saloon-text transition-colors whitespace-nowrap"
              >
                About
              </Link>

              {userEmail && (
                <div className="hidden md:flex items-center gap-4">
                  <Link
                    href="/dashboard"
                    className="text-[13.5px] font-medium text-ink-light/85 dark:text-[#A39A92] hover:text-ink dark:hover:text-saloon-text transition-colors whitespace-nowrap"
                  >
                    Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="text-xs font-medium text-ink-light dark:text-saloon-muted hover:text-rust transition-colors whitespace-nowrap"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </nav>

            <div className="flex items-center gap-3 sm:gap-3.5">
              {/* Search Toggle Button */}
              <button
                type="button"
                onClick={() => setSearchOpen((prev) => !prev)}
                aria-label="Search products and territories"
                aria-expanded={searchOpen}
                className={`p-1.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust cursor-pointer ${
                  searchOpen
                    ? "bg-rust/15 text-rust dark:bg-white/10 dark:text-gold"
                    : "text-ink-light/85 dark:text-[#A39A92] hover:text-ink dark:hover:text-saloon-text hover:bg-wood/10 dark:hover:bg-white/[0.06]"
                }`}
              >
                <Search className="w-4 h-4" aria-hidden="true" />
              </button>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                className="p-1.5 rounded-lg text-ink-light/85 dark:text-[#A39A92] hover:text-ink dark:hover:text-saloon-text hover:bg-wood/10 dark:hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust cursor-pointer"
                aria-label="Toggle light or night saloon mode"
              >
                {mounted && resolvedTheme === "dark" ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Expandable Search Overlay Bar */}
        {searchOpen && (
          <div className="absolute inset-x-0 top-full z-50 border-b border-wood/15 dark:border-saloon-surface-light bg-parchment/95 dark:bg-saloon-bg/95 backdrop-blur-md shadow-lg">
            <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3 relative">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-ink-light/60 dark:text-saloon-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="nav-search" className="sr-only">
                  Search products and territories
                </label>
                <input
                  ref={searchInputRef}
                  id="nav-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products and territories..."
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-parchment-light/95 dark:bg-saloon-surface border border-wood/15 dark:border-white/10 text-sm text-ink dark:text-saloon-text placeholder:text-ink-light/65 dark:placeholder:text-saloon-muted shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchOpen(false);
                  }}
                  aria-label="Close search"
                  className="p-1 text-ink-light/70 dark:text-saloon-muted hover:text-ink dark:hover:text-saloon-text absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

            {trimmedQuery && (
              <div className="mt-2 rounded-2xl bg-parchment-light dark:bg-[#211813] border border-wood/15 dark:border-white/12 shadow-2xl overflow-hidden max-h-80 overflow-y-auto z-50">
                {isSearching && !hasMatches ? (
                  <p className="px-4 py-3 text-xs text-ink-light dark:text-saloon-muted">
                    Searching...
                  </p>
                ) : !hasMatches ? (
                  <p className="px-4 py-3 text-xs text-ink-light dark:text-saloon-muted">
                    No matching products or territories for &ldquo;{trimmedQuery}&rdquo;
                  </p>
                ) : (
                  <div className="p-1.5 space-y-2">
                    {visibleResults.territories.length > 0 && (
                      <div>
                        <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-light/70 dark:text-saloon-muted">
                          Territories
                        </p>
                        {visibleResults.territories.map((t) => (
                          <Link
                            key={t.slug}
                            href={`/territory/${t.slug}`}
                            onClick={() => {
                              setSearchOpen(false);
                              setSearchQuery("");
                            }}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-ink dark:text-saloon-text hover:bg-wood/10 dark:hover:bg-white/8 transition-colors"
                          >
                            <span className="w-5 text-center shrink-0" aria-hidden="true">
                              {t.icon}
                            </span>
                            <span className="truncate font-medium">{t.name}</span>
                          </Link>
                        ))}
                      </div>
                    )}

                    {visibleResults.posters.length > 0 && (
                      <div>
                        <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-light/70 dark:text-saloon-muted">
                          Products on Wall
                        </p>
                        {visibleResults.posters.map((p) => (
                          <Link
                            key={p.id}
                            href={`/poster/${p.slug}`}
                            onClick={() => {
                              setSearchOpen(false);
                              setSearchQuery("");
                            }}
                            className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-wood/10 dark:hover:bg-white/8 transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-ink dark:text-saloon-text truncate">
                                {p.name}
                              </p>
                              <p className="text-xs text-ink-light dark:text-saloon-muted truncate">
                                {p.territory.icon} {p.territory.name} · {p.tagline}
                              </p>
                            </div>
                            <span className="text-xs font-display text-rust dark:text-rust-light shrink-0">
                              {formatBounty(p.currentBountyCents)}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
