"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

function TopProgressBarInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const activeRef = useRef(false);
  const prevRouteRef = useRef(routeKey);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    const startBar = () => {
      clearTimers();
      activeRef.current = true;
      setVisible(true);
      setProgress(18);

      timersRef.current.push(
        window.setTimeout(() => {
          if (activeRef.current) setProgress(48);
        }, 120),
        window.setTimeout(() => {
          if (activeRef.current) setProgress(76);
        }, 380),
        window.setTimeout(() => {
          if (activeRef.current) setProgress(89);
        }, 900),
      );
    };

    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }

      try {
        const nextUrl = new URL(anchor.href, window.location.href);
        if (nextUrl.origin !== window.location.origin) return;
        const nextKey = `${nextUrl.pathname}${nextUrl.search}`;
        const currentKey = `${window.location.pathname}${window.location.search}`;
        if (nextKey !== currentKey) {
          startBar();
        }
      } catch {
        // Ignore malformed URLs
      }
    };

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", startBar);
    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", startBar);
      clearTimers();
    };
  }, []);

  useEffect(() => {
    if (prevRouteRef.current === routeKey) return;
    prevRouteRef.current = routeKey;
    clearTimers();
    activeRef.current = false;

    const rafId = window.requestAnimationFrame(() => {
      setVisible(true);
      setProgress(100);
      timersRef.current.push(
        window.setTimeout(() => {
          setVisible(false);
          setProgress(0);
        }, 240),
      );
    });

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [routeKey]);

  return (
    <div
      aria-hidden="true"
      className={`fixed top-0 left-0 right-0 z-[100] h-[3px] pointer-events-none transition-opacity duration-200 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        className="h-full origin-left transition-[width] duration-200 ease-out"
        style={{
          width: `${progress}%`,
          background:
            "linear-gradient(90deg, #9A6F18 0%, #E2B34B 55%, #FEF08A 100%)",
          boxShadow: "0 0 10px rgba(226, 179, 75, 0.7)",
        }}
      />
    </div>
  );
}

export function TopProgressBar() {
  return (
    <Suspense fallback={null}>
      <TopProgressBarInner />
    </Suspense>
  );
}
