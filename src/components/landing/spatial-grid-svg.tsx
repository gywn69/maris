"use client";

import * as React from "react";
import { LANDING_CATEGORY_INDEX, type CompactLandingSvgCell } from "@/lib/geo/landing-grid-types";
import { SCREENING_CATEGORIES } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export type SpatialGridMode =
  | "gmw23"
  | "cgmd23"
  | "smr23"
  | "layer_mangrove"
  | "layer_disagreement"
  | "layer_assets";

export interface SpatialGridSvgProps {
  viewBox: string;
  cells: readonly CompactLandingSvgCell[];
  mode: SpatialGridMode;
  ariaLabel: string;
  className?: string;
  /** Defer painting heavy 792-node SVG until after initial hydration to keep SSR HTML & mobile LCP fast */
  deferUntilMounted?: boolean;
}

function getCellStyle(cell: CompactLandingSvgCell, mode: SpatialGridMode): { fill: string; stroke: string } {
  const [, gmwIdx, cgmdIdx, smrIdx, flags] = cell;
  switch (mode) {
    case "gmw23": {
      const cat = LANDING_CATEGORY_INDEX[gmwIdx] ?? "NO_SIGNAL";
      const meta = SCREENING_CATEGORIES[cat];
      return {
        fill: meta.swatchHex,
        stroke: cat === "NO_SIGNAL" ? "#9EB0AC" : "rgba(255,255,255,0.42)",
      };
    }
    case "cgmd23": {
      const cat = LANDING_CATEGORY_INDEX[cgmdIdx] ?? "NO_SIGNAL";
      const meta = SCREENING_CATEGORIES[cat];
      return {
        fill: meta.swatchHex,
        stroke: cat === "NO_SIGNAL" ? "#9EB0AC" : "rgba(255,255,255,0.42)",
      };
    }
    case "smr23": {
      const cat = LANDING_CATEGORY_INDEX[smrIdx] ?? "NO_SIGNAL";
      const meta = SCREENING_CATEGORIES[cat];
      return {
        fill: meta.swatchHex,
        stroke: cat === "NO_SIGNAL" ? "#9EB0AC" : "rgba(255,255,255,0.42)",
      };
    }
    case "layer_mangrove":
      return (flags & 1) !== 0
        ? { fill: "#2D806C", stroke: "rgba(255,255,255,0.45)" }
        : { fill: "#E6EEEC", stroke: "#CBD9D6" };
    case "layer_disagreement":
      return (flags & 2) !== 0
        ? { fill: "#C99A43", stroke: "rgba(255,255,255,0.45)" }
        : { fill: "#E6EEEC", stroke: "#CBD9D6" };
    case "layer_assets":
      return (flags & 4) !== 0
        ? { fill: "#176B70", stroke: "rgba(255,255,255,0.45)" }
        : { fill: "#E6EEEC", stroke: "#CBD9D6" };
  }
}

export const SpatialGridSvg = React.memo(function SpatialGridSvg({
  viewBox,
  cells,
  mode,
  ariaLabel,
  className,
  deferUntilMounted = false,
}: SpatialGridSvgProps) {
  const [ready, setReady] = React.useState(!deferUntilMounted);

  React.useEffect(() => {
    if (!deferUntilMounted || ready) return;
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const idleId = window.requestIdleCallback(() => setReady(true), { timeout: 250 });
      return () => window.cancelIdleCallback(idleId);
    }
    const timer = globalThis.setTimeout(() => setReady(true), 0);
    return () => globalThis.clearTimeout(timer);
  }, [deferUntilMounted, ready]);

  if (!ready) {
    return (
      <div
        role="img"
        aria-label={ariaLabel}
        className={cn("aspect-[260/540] w-full rounded-xs bg-ocean/[0.04]", className)}
      />
    );
  }

  return (
    <svg
      viewBox={viewBox}
      role="img"
      aria-label={ariaLabel}
      className={cn("h-auto w-full select-none", className)}
    >
      <title>{ariaLabel}</title>
      {cells.map((cell, idx) => {
        const { fill, stroke } = getCellStyle(cell, mode);
        const geom = cell[0];
        if (typeof geom !== "string") {
          return (
            <rect
              key={idx}
              x={geom[0]}
              y={geom[1]}
              width={geom[2]}
              height={geom[3]}
              fill={fill}
              stroke={stroke}
              strokeWidth={0.45}
              vectorEffect="non-scaling-stroke"
            />
          );
        }
        return (
          <path
            key={idx}
            d={geom}
            fill={fill}
            stroke={stroke}
            strokeWidth={0.45}
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
    </svg>
  );
});
