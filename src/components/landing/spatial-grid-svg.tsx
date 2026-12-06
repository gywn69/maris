import * as React from "react";
import type { LandingSvgCell } from "@/lib/data/landing";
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
  cells: readonly LandingSvgCell[];
  mode: SpatialGridMode;
  ariaLabel: string;
  className?: string;
}

function getCellStyle(cell: LandingSvgCell, mode: SpatialGridMode): { fill: string; stroke: string } {
  switch (mode) {
    case "gmw23": {
      const meta = SCREENING_CATEGORIES[cell.gmw23];
      return {
        fill: meta.swatchHex,
        stroke: cell.gmw23 === "NO_SIGNAL" ? "#9EB0AC" : "rgba(255,255,255,0.42)",
      };
    }
    case "cgmd23": {
      const meta = SCREENING_CATEGORIES[cell.cgmd23];
      return {
        fill: meta.swatchHex,
        stroke: cell.cgmd23 === "NO_SIGNAL" ? "#9EB0AC" : "rgba(255,255,255,0.42)",
      };
    }
    case "smr23": {
      const meta = SCREENING_CATEGORIES[cell.smr23];
      return {
        fill: meta.swatchHex,
        stroke: cell.smr23 === "NO_SIGNAL" ? "#9EB0AC" : "rgba(255,255,255,0.42)",
      };
    }
    case "layer_mangrove":
      return cell.hasMangrove23
        ? { fill: "#2D806C", stroke: "rgba(255,255,255,0.45)" }
        : { fill: "#E6EEEC", stroke: "#CBD9D6" };
    case "layer_disagreement":
      return cell.hasDisagreement23
        ? { fill: "#C99A43", stroke: "rgba(255,255,255,0.45)" }
        : { fill: "#E6EEEC", stroke: "#CBD9D6" };
    case "layer_assets":
      return cell.hasProductiveAsset
        ? { fill: "#176B70", stroke: "rgba(255,255,255,0.45)" }
        : { fill: "#E6EEEC", stroke: "#CBD9D6" };
  }
}

export function SpatialGridSvg({
  viewBox,
  cells,
  mode,
  ariaLabel,
  className,
}: SpatialGridSvgProps) {
  return (
    <svg
      viewBox={viewBox}
      role="img"
      aria-label={ariaLabel}
      className={cn("h-auto w-full select-none", className)}
    >
      <title>{ariaLabel}</title>
      {cells.map((cell) => {
        const { fill, stroke } = getCellStyle(cell, mode);
        return (
          <path
            key={cell.id}
            d={cell.d}
            fill={fill}
            stroke={stroke}
            strokeWidth={0.45}
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
    </svg>
  );
}
