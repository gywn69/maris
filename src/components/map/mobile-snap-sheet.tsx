"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, Maximize2, Minimize2, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type SheetSnap = "collapsed" | "medium" | "expanded";

export const SHEET_SNAP_FRACTIONS: Record<SheetSnap, number> = {
  collapsed: 0.16,
  medium: 0.48,
  expanded: 0.88,
};

interface MobileSnapSheetProps {
  snap: SheetSnap;
  onSnapChange: (snap: SheetSnap) => void;
  title: string;
  unitId?: string | null;
  subtitle?: string;
  onCloseAction?: () => void;
  children: React.ReactNode;
}

export function MobileSnapSheet({
  snap,
  onSnapChange,
  title,
  unitId,
  subtitle,
  onCloseAction,
  children,
}: MobileSnapSheetProps) {
  const [dragFraction, setDragFraction] = React.useState<number | null>(null);
  const dragStartRef = React.useRef<{ y: number; startFraction: number } | null>(null);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && snap !== "collapsed") {
        onSnapChange("collapsed");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [snap, onSnapChange]);

  const activeFraction = dragFraction ?? SHEET_SNAP_FRACTIONS[snap];
  const heightPct = Math.round(activeFraction * 100);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      y: e.clientY,
      startFraction: SHEET_SNAP_FRACTIONS[snap],
    };
    setDragFraction(SHEET_SNAP_FRACTIONS[snap]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const viewportH = window.innerHeight || 844;
    const deltaPx = dragStartRef.current.y - e.clientY;
    const next = Math.max(
      0.14,
      Math.min(0.9, dragStartRef.current.startFraction + deltaPx / viewportH)
    );
    setDragFraction(next);
  };

  const handlePointerUp = () => {
    if (!dragStartRef.current) return;
    const current = dragFraction ?? SHEET_SNAP_FRACTIONS[snap];
    dragStartRef.current = null;
    setDragFraction(null);

    const candidates: SheetSnap[] = ["collapsed", "medium", "expanded"];
    let closest: SheetSnap = "collapsed";
    let bestDist = Infinity;
    for (const key of candidates) {
      const dist = Math.abs(SHEET_SNAP_FRACTIONS[key] - current);
      if (dist < bestDist) {
        bestDist = dist;
        closest = key;
      }
    }
    onSnapChange(closest);
  };

  const cycleSnap = () => {
    if (snap === "collapsed") onSnapChange("medium");
    else if (snap === "medium") onSnapChange("expanded");
    else onSnapChange("collapsed");
  };

  const sheetHeight =
    dragFraction === null && snap === "collapsed"
      ? "max(142px, 17dvh)"
      : `${heightPct}dvh`;

  return (
    <section
      role="region"
      aria-label={title}
      style={{ height: sheetHeight }}
      className={cn(
        "smr-v2-glass-sheet pointer-events-auto fixed inset-x-0 bottom-0 z-30 flex flex-col rounded-t-[24px] pb-[env(safe-area-inset-bottom)] md:mx-auto md:max-w-[600px]",
        dragFraction === null ? "transition-[height] duration-200 ease-out" : ""
      )}
    >
      {/* Drag handle + accessible snap controls (WCAG 2.5.7 compliant) */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="flex shrink-0 cursor-grab touch-none flex-col border-b border-ocean/10 px-4 pb-2 pt-2 active:cursor-grabbing"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-1.5 h-1 w-10 rounded-full bg-ocean/25"
        />

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-bold leading-snug text-ink">
              {title}
            </div>
            {subtitle ? (
              <div className="mt-0.5 text-[12px] leading-snug text-ink-secondary">
                {subtitle}
              </div>
            ) : null}
            {unitId ? (
              <div className="mt-0.5 break-all font-mono text-[11px] font-medium leading-tight text-ink-secondary">
                ID: {unitId}
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={cycleSnap}
              aria-label={
                snap === "collapsed"
                  ? "Buka panel sedang"
                  : snap === "medium"
                    ? "Perluas panel penuh"
                    : "Ringkas panel"
              }
              className="inline-flex h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-sm px-2 text-[12px] font-semibold text-tidal hover:bg-tidal/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
            >
              {snap === "expanded" ? (
                <>
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  <span>Ringkas</span>
                </>
              ) : snap === "medium" ? (
                <>
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Penuh</span>
                </>
              ) : (
                <>
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  <span>Lihat</span>
                </>
              )}
            </button>

            {snap !== "collapsed" ? (
              <button
                type="button"
                onClick={() => {
                  if (onCloseAction) onCloseAction();
                  else onSnapChange("collapsed");
                }}
                aria-label="Ringkas panel ke bawah"
                className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-sm text-ink-secondary hover:bg-ocean/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
              >
                {onCloseAction ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Body */}
      <div
        className={cn(
          "flex-1 px-3.5 sm:px-4",
          snap === "collapsed"
            ? "overflow-hidden py-1.5"
            : "overflow-y-auto overscroll-contain py-3"
        )}
      >
        {children}
      </div>
    </section>
  );
}
