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
 * Zero-dependency scroll & parallax hook using a single rAF-batched passive listener.
 * Updates CSS custom properties directly on `rootRef` to avoid per-frame React re-renders.
 * Automatically disables parallax on mobile (< 1024px) and when `prefers-reduced-motion: reduce` is active.
 */
export function useScrollScene(
  closingRef?: React.RefObject<HTMLElement | null>,
  rootRef?: React.RefObject<HTMLElement | null>
): ScrollSceneState {
  const reducedMotion = useReducedMotionPref();
  const [isDesktop, setIsDesktop] = React.useState(false);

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

    const resetCssVars = () => {
      const root = rootRef?.current;
      if (!root) return;
      root.style.setProperty("--smr-hero-bg-y", "0px");
      root.style.setProperty("--smr-hero-fg-y", "0px");
      root.style.setProperty("--smr-closing-bg-y", "0px");
    };

    if (reducedMotion || !isDesktop) {
      resetCssVars();
      return;
    }

    let rafId: number | null = null;
    const measure = () => {
      rafId = null;
      const root = rootRef?.current;
      if (!root) return;
      const y = window.scrollY || window.pageYOffset || 0;
      const clampedHero = Math.min(y, 720);
      root.style.setProperty("--smr-hero-bg-y", `${Math.round(clampedHero * 0.2)}px`);
      root.style.setProperty("--smr-hero-fg-y", `${Math.round(clampedHero * 0.06)}px`);
      if (closingRef?.current) {
        const rect = closingRef.current.getBoundingClientRect();
        const vh = window.innerHeight || 900;
        const centerDiff = rect.top + rect.height / 2 - vh / 2;
        const clampedClosing = Math.max(-180, Math.min(180, centerDiff));
        root.style.setProperty("--smr-closing-bg-y", `${Math.round(clampedClosing * -0.18)}px`);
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
  }, [reducedMotion, isDesktop, closingRef, rootRef]);

  const parallaxActive = !reducedMotion && isDesktop;

  return {
    reducedMotion,
    isDesktopParallax: parallaxActive,
    scrollY: 0,
    heroProgress: 0,
    heroBgOffsetPx: 0,
    heroFgOffsetPx: 0,
    closingBgOffsetPx: 0,
  };
}
