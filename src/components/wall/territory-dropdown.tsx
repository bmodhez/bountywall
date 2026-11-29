"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { TERRITORIES } from "@/lib/constants";

interface TerritoryDropdownProps {
  value: string;
  onChange: (slug: string) => void;
  placeholder?: string;
}

export function TerritoryDropdown({
  value,
  onChange,
  placeholder = "Select a territory",
}: TerritoryDropdownProps) {
  const [open, setOpen] = useState(false);
  const [showScrollHint, setShowScrollHint] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selected = TERRITORIES.find((t) => t.slug === value);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 12;
    setShowScrollHint(!atBottom);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label="Territory"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full sm:w-52 h-11 sm:h-12 flex items-center justify-between gap-2 px-3.5 rounded-xl bg-parchment-light/95 dark:bg-[#1B130E] border border-wood/15 dark:border-white/[0.09] text-sm text-ink dark:text-saloon-text shadow-xs hover:border-wood/30 dark:hover:border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rust cursor-pointer transition-colors"
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className="shrink-0" aria-hidden="true">
            {selected ? selected.icon : "🌐"}
          </span>
          <span className={`truncate ${!selected ? "text-ink-light/75 dark:text-saloon-muted" : ""}`}>
            {selected ? selected.name : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-ink-light/70 dark:text-saloon-muted transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 w-72 sm:w-76 z-50 rounded-2xl bg-parchment-light dark:bg-[#211813] border border-wood/15 dark:border-white/12 shadow-2xl overflow-hidden"
        >
          <div
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-label="Select territory"
            onScroll={handleScroll}
            className="max-h-80 overflow-y-auto p-1.5 space-y-0.5"
          >
            {TERRITORIES.map((t) => {
              const isSelected = value === t.slug;
              return (
                <button
                  key={t.slug}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(t.slug);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-sm transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-rust/12 text-rust dark:bg-rust/20 dark:text-rust-light font-semibold"
                      : "text-ink dark:text-saloon-text/90 hover:bg-wood/10 dark:hover:bg-white/8"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 text-center shrink-0" aria-hidden="true">
                      {t.icon}
                    </span>
                    <span className="truncate">{t.name}</span>
                  </span>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {showScrollHint && (
            <div
              className="pointer-events-none flex items-center justify-center py-1 border-t border-wood/10 dark:border-white/8 bg-parchment-light/95 dark:bg-[#211813]/95 text-ink-light/60 dark:text-saloon-muted"
              aria-hidden="true"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
