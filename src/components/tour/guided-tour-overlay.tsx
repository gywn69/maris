"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassSurface } from "@/components/ui/glass-surface";
import { useReducedMotionPref } from "@/lib/motion/use-scroll-scene";
import { TOUR_STEP_CONFIGS, type TourStepId } from "@/lib/tour/tour-machine";
import { cn } from "@/lib/utils";

export interface TargetRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface GuidedTourOverlayProps {
  active: boolean;
  step: TourStepId;
  actionConfirmed: boolean;
  actionPendingLabel?: string;
  targetMissingNote?: string | null;
  onPrimaryAction: () => void;
  onBack: () => void;
  onSkip: () => void;
  onRestart: () => void;
}

function getVisibleTargetRect(selector: string | null): TargetRect | null {
  if (typeof document === "undefined" || !selector) return null;
  const candidates = Array.from(document.querySelectorAll(selector));
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 4 && rect.height > 4) {
      const pad = 6;
      return {
        left: Math.max(4, rect.left - pad),
        top: Math.max(4, rect.top - pad),
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
      };
    }
  }
  return null;
}

export function GuidedTourOverlay({
  active,
  step,
  actionConfirmed,
  actionPendingLabel,
  targetMissingNote,
  onPrimaryAction,
  onBack,
  onSkip,
  onRestart,
}: GuidedTourOverlayProps) {
  const reducedMotion = useReducedMotionPref();
  const maskId = React.useId();
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const headingRef = React.useRef<HTMLHeadingElement | null>(null);

  const [viewport, setViewport] = React.useState<{ w: number; h: number }>({
    w: 1440,
    h: 900,
  });
  const [targetRect, setTargetRect] = React.useState<TargetRect | null>(null);
  const [cardHeight, setCardHeight] = React.useState<number>(360);

  const cfg = TOUR_STEP_CONFIGS[step];
  const isMobile = viewport.w < 1024;
  const activeSelector = isMobile ? cfg.mobileTargetSelector : cfg.desktopTargetSelector;

  // Bring offscreen target (e.g. lower control panel checkbox) into view on step change
  React.useEffect(() => {
    if (!active || !activeSelector || typeof document === "undefined") return;
    const candidates = Array.from(document.querySelectorAll(activeSelector));
    for (const el of candidates) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 4 && rect.height > 4) {
        if (rect.bottom > window.innerHeight - 24 || rect.top < 88) {
          el.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
        }
        break;
      }
    }
  }, [active, activeSelector, step]);

  // Measure viewport, spotlight target rect & card height reactively
  React.useEffect(() => {
    if (!active || typeof window === "undefined") {
      setTargetRect(null);
      return;
    }

    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      setTargetRect(getVisibleTargetRect(activeSelector));
      const h = cardRef.current?.getBoundingClientRect().height;
      if (h && h > 100) {
        setCardHeight(Math.ceil(h));
      }
    };

    measure();
    // Re-measure after sheet/collapsible layout settles
    const t1 = window.setTimeout(measure, 80);
    const t2 = window.setTimeout(measure, 240);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure);
      if (activeSelector) {
        for (const el of document.querySelectorAll(activeSelector)) {
          ro.observe(el);
        }
      }
      if (cardRef.current) {
        ro.observe(cardRef.current);
      }
    }

    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("scroll", measure, { capture: true, passive: true });

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro?.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, { capture: true });
    };
  }, [active, activeSelector, step]);

  // Escape key dismissal
  React.useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onSkip();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, onSkip]);

  // Move focus cleanly to coachmark heading on step change
  React.useEffect(() => {
    if (!active) return;
    const id = window.setTimeout(() => {
      headingRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(id);
  }, [active, step]);

  if (!active) return null;

  // Calculate non-overlapping coachmark position
  const cardWidth = Math.min(396, Math.max(280, viewport.w - 24));
  let cardStyle: React.CSSProperties;

  if (!targetRect) {
    // Centered modal-like coachmark for Welcome / Complete / fallback
    cardStyle = {
      width: `${cardWidth}px`,
      left: "50%",
      top: "50%",
      transform: "translate(-50%, -50%)",
    };
  } else if (isMobile) {
    // On mobile, place coachmark opposite the target's vertical half so target stays uncovered
    const targetCenterY = targetRect.top + targetRect.height / 2;
    const placeTop = targetCenterY > viewport.h * 0.48;
    cardStyle = {
      width: `${cardWidth}px`,
      left: "50%",
      transform: "translateX(-50%)",
      ...(placeTop ? { top: "84px" } : { bottom: "16px" }),
    };
  } else {
    const gap = 16;
    const rightSpace = viewport.w - (targetRect.left + targetRect.width);
    const leftSpace = targetRect.left;
    let leftPos: number;

    if (rightSpace >= cardWidth + gap + 12) {
      leftPos = targetRect.left + targetRect.width + gap;
    } else if (leftSpace >= cardWidth + gap + 12) {
      leftPos = targetRect.left - cardWidth - gap;
    } else {
      leftPos = Math.max(16, Math.min(viewport.w - cardWidth - 16, targetRect.left));
    }

    const effectiveCardH = Math.max(300, cardHeight);
    const topPos = Math.max(
      92,
      Math.min(viewport.h - effectiveCardH - 20, targetRect.top)
    );

    cardStyle = {
      width: `${cardWidth}px`,
      left: `${Math.round(leftPos)}px`,
      top: `${Math.round(topPos)}px`,
    };
  }

  const primaryLabel =
    cfg.actionRequired && actionConfirmed
      ? step === "step5_evidence"
        ? "Selesaikan panduan"
        : "Lanjut ke langkah berikutnya"
      : cfg.primaryCtaLabel;

  return (
    <div
      data-testid="guided-tour-root"
      data-tour-step={step}
      className="pointer-events-none fixed inset-0 z-[65]"
    >
      {/* Contextual SVG Cutout Spotlight Backdrop (non-blocking pointer events so real targets are clickable) */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full"
        width={viewport.w}
        height={viewport.h}
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {targetRect ? (
              <rect
                x={targetRect.left}
                y={targetRect.top}
                width={targetRect.width}
                height={targetRect.height}
                rx={12}
                fill="black"
              />
            ) : null}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(16, 47, 58, 0.42)"
          mask={`url(#${maskId})`}
        />
        {targetRect ? (
          <rect
            x={targetRect.left}
            y={targetRect.top}
            width={targetRect.width}
            height={targetRect.height}
            rx={12}
            fill="none"
            stroke="#58A68C"
            strokeWidth={2.5}
          />
        ) : null}
      </svg>

      {/* Floating Coastal Glass Coachmark */}
      <GlassSurface
        ref={cardRef}
        as="div"
        role="dialog"
        aria-modal="false"
        aria-labelledby="tour-coachmark-title"
        aria-describedby="tour-coachmark-body"
        variant="coachmark"
        radius="lg"
        style={cardStyle}
        className={cn(
          "pointer-events-auto fixed z-[70] max-h-[82dvh] overflow-y-auto p-5 shadow-glass-lg",
          !reducedMotion && "transition-[top,left,bottom] duration-200 ease-out"
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="font-mono text-[12px] font-bold tracking-wide text-tidal-deep">
              {cfg.eyebrow}
            </span>
            <h2
              id="tour-coachmark-title"
              ref={headingRef}
              tabIndex={-1}
              className="text-panel font-bold text-ink focus:outline-none"
            >
              {cfg.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onSkip}
            aria-label="Tutup panduan interaktif"
            className="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-sm text-ink-secondary hover:bg-ocean/10 hover:text-ink focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p
          id="tour-coachmark-body"
          className="mt-2.5 text-body leading-relaxed text-ink-secondary"
        >
          {cfg.body}
        </p>

        {targetMissingNote ? (
          <p className="mt-2.5 rounded-xs border border-[#C99A43]/55 bg-[#FCF7EC] px-3 py-2 text-support text-[#6E4E12]">
            {targetMissingNote}
          </p>
        ) : null}

        {cfg.actionRequired && !actionConfirmed && actionPendingLabel ? (
          <p className="mt-2.5 rounded-xs bg-cloud px-3 py-2 text-support font-medium text-tidal-deep">
            {actionPendingLabel}
          </p>
        ) : null}

        {/* 5-Step Progress Indicator */}
        {cfg.stepNumber !== null ? (
          <div
            role="progressbar"
            aria-valuenow={cfg.stepNumber}
            aria-valuemin={1}
            aria-valuemax={5}
            aria-valuetext={`Langkah ${cfg.stepNumber} dari 5`}
            aria-label={`Progres langkah ${cfg.stepNumber} dari 5`}
            className="mt-4 flex items-center gap-1.5"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <span
                key={n}
                className={cn(
                  "h-1.5 flex-1 rounded-full",
                  n <= cfg.stepNumber! ? "bg-tidal" : "bg-ocean/15"
                )}
              />
            ))}
          </div>
        ) : null}

        {/* Coachmark Footer Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ocean/12 pt-3">
          <div className="flex items-center gap-1.5">
            {step !== "welcome" && step !== "complete" ? (
              <Button type="button" variant="ghost" size="sm" onClick={onBack}>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kembali</span>
              </Button>
            ) : null}

            {step !== "complete" ? (
              <Button type="button" variant="ghost" size="sm" onClick={onSkip}>
                <span>{step === "welcome" ? "Lewati tur" : "Lewati"}</span>
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={onRestart}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ulangi tur</span>
              </Button>
            )}
          </div>

          <Button type="button" variant="primary" size="sm" onClick={onPrimaryAction}>
            <span>{primaryLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </GlassSurface>
    </div>
  );
}
