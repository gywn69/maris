"use client";

import * as React from "react";
import { formatNumberId, formatPercentId } from "@/lib/formatters";
import { MAP_CATEGORY_LABELS_ID } from "@/lib/geo/map-labels";
import { SCREENING_CATEGORIES, type ScreeningCategory } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import type { CategoryDistributionRow } from "@/components/charts/category-distribution-chart";

export interface VillageSplitBarProps {
  label: string;
  rows: readonly CategoryDistributionRow[];
  totalUnits: number;
  totalAreaHa: number;
  className?: string;
}

export function VillageSplitBar({
  label,
  rows,
  totalUnits,
  totalAreaHa,
  className,
}: VillageSplitBarProps) {
  const [focusedCat, setFocusedCat] = React.useState<ScreeningCategory | null>(null);
  const activeRow = rows.find((r) => r.category === focusedCat) ?? null;

  const renderStrip = (mode: "units" | "area") => (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-support">
        <span className="font-semibold text-ink-secondary">
          {mode === "units" ? "Proporsi Unit (%)" : "Proporsi Luas Terpotong (%)"}
        </span>
        <span className="font-mono text-ink smr-tabular">
          {mode === "units"
            ? `${formatNumberId(totalUnits)} unit`
            : `${formatNumberId(totalAreaHa, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha`}
        </span>
      </div>
      <div
        role="group"
        aria-label={`${label} : ${mode === "units" ? "Proporsi unit" : "Proporsi luas"}`}
        className="flex h-4 w-full overflow-hidden rounded-full border border-ocean/20 bg-cloud"
      >
        {rows.map((row) => {
          const pct = (mode === "units" ? row.unitShare : row.areaShare) * 100;
          if (pct <= 0) return null;
          const meta = SCREENING_CATEGORIES[row.category];
          const humanLabel = MAP_CATEGORY_LABELS_ID[row.category].label;
          return (
            <button
              key={`${mode}-${row.category}`}
              type="button"
              onClick={() => setFocusedCat(row.category)}
              onFocus={() => setFocusedCat(row.category)}
              onMouseEnter={() => setFocusedCat(row.category)}
              style={{
                width: `${pct}%`,
                backgroundColor: meta.swatchHex,
              }}
              aria-label={`${humanLabel}: ${
                mode === "units"
                  ? `${formatNumberId(row.units)} unit (${formatPercentId(pct)})`
                  : `${formatNumberId(row.unitAreaHa, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })} ha (${formatPercentId(pct)})`
              }`}
              className="h-full border-r border-white/60 last:border-r-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink"
            />
          );
        })}
      </div>
    </div>
  );

  return (
    <div className={cn("space-y-2.5", className)}>
      {renderStrip("units")}
      {renderStrip("area")}
      {activeRow ? (
        <p aria-live="polite" className="rounded-xs bg-cloud px-2.5 py-1.5 text-support text-ink-secondary">
          <strong className="text-ink">{MAP_CATEGORY_LABELS_ID[activeRow.category].label}:</strong>{" "}
          <span className="font-mono smr-tabular">
            {formatNumberId(activeRow.units)} unit ({formatPercentId(activeRow.unitShare * 100)}) ·{" "}
            {formatNumberId(activeRow.unitAreaHa, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}{" "}
            ha ({formatPercentId(activeRow.areaShare * 100)})
          </span>
        </p>
      ) : null}
    </div>
  );
}
