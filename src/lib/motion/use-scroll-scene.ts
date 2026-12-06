"use client";

import * as React from "react";

export interface ScrollSceneState {
  reducedMotion: boolean;
  isDesktopParallax: boolean;
  scrollY: number;
  /** Normalized 0..1 progress across hero viewport */
  heroProgress: number;
  /** Subtle GPU transform offset (0.20x factor capped) for background imagery */
  heroBgOffsetPx: number;
  /** Subtle GPU transform offset (0.06x factor capped) for foreground glass card */
  heroFgOffsetPx: number;
  /** Subtle GPU offset for closing scene imagery */
  closingBgOffsetPx: number;
}

export function useReducedMotionPref(): boolean {
  const [reduced, setReduced] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  return reduced;
}

/**
 * Lightweight zero-dependency scroll & parallax hook using a single rAF-batched passive listener.
 * Automatically disables parallax on mobile (< 1024px) and when `prefers-reduced-motion: reduce` is active.
 */
export function useScrollScene(
  closingRef?: React.RefObject<HTMLElement | null>
): ScrollSceneState {
  const reducedMotion = useReducedMotionPref();
  const [isDesktop, setIsDesktop] = React.useState(false);
  const [scrollY, setScrollY] = React.useState(0);
  const [closingDelta, setClosingDelta] = React.useState(0);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const updateViewport = () => {
      setIsDesktop((prev) => {
        const next = window.innerWidth >= 1024;
        return prev === next ? prev : next;
      });
    };
    updateViewport();
    window.addEventListener("resize", updateViewport, { passive: true });
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    if (reducedMotion || !isDesktop) {
      setScrollY(0);
      setClosingDelta(0);
      return;
    }

    let rafId: number | null = null;
    const measure = () => {
      rafId = null;
      const y = window.scrollY || window.pageYOffset || 0;
      setScrollY(y);
      if (closingRef?.current) {
        const rect = closingRef.current.getBoundingClientRect();
        const vh = window.innerHeight || 900;
        const centerDiff = rect.top + rect.height / 2 - vh / 2;
        setClosingDelta(Math.max(-180, Math.min(180, centerDiff)));
      }
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(measure);
      }
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, [reducedMotion, isDesktop, closingRef]);

  const parallaxActive = !reducedMotion && isDesktop;
  const clampedHeroScroll = Math.min(scrollY, 720);

  return {
    reducedMotion,
    isDesktopParallax: parallaxActive,
    scrollY,
    heroProgress: Math.min(1, scrollY / 600),
    heroBgOffsetPx: parallaxActive ? Math.round(clampedHeroScroll * 0.2) : 0,
    heroFgOffsetPx: parallaxActive ? Math.round(clampedHeroScroll * 0.06) : 0,
    closingBgOffsetPx: parallaxActive ? Math.round(closingDelta * -0.18) : 0,
  };
}
