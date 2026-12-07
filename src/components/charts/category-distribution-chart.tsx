"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, BarChart3, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatAreaHa, formatNumberId, formatPercentId } from "@/lib/formatters";
import { MAP_CATEGORY_LABELS_ID } from "@/lib/geo/map-labels";
import {
  MODEL_LABELS_ID,
  SCREENING_CATEGORIES,
  type ScreeningCategory,
  type ScreeningModel,
  type VillageFilter,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";

export interface CategoryDistributionRow {
  category: ScreeningCategory;
  units: number;
  unitAreaHa: number;
  unitShare: number;
  areaShare: number;
  mappedProductiveHa?: number;
}

export interface CategoryDistributionChartProps {
  title: string;
  questionCaption: string;
  rows: readonly CategoryDistributionRow[];
  metricMode: "units" | "area";
  denominatorUnits: number;
  denominatorAreaHa: number;
  desaFilter: VillageFilter;
  model?: ScreeningModel;
  controlsSlot?: React.ReactNode;
  className?: string;
}

function buildPetaCategoryHref(
  category: ScreeningCategory,
  desaFilter: VillageFilter,
  model: ScreeningModel
): string {
  const sp = new URLSearchParams();
  sp.set("scale", "300");
  sp.set("protocol", "absolute");
  if (model !== "SMR23") sp.set("model", model);
  if (desaFilter !== "ALL") sp.set("desa", desaFilter);
  sp.set("category", category);
  return `/peta?${sp.toString()}`;
}

export function CategoryDistributionChart({
  title,
  questionCaption,
  rows,
  metricMode,
  denominatorUnits,
  denominatorAreaHa,
  desaFilter,
  model = "SMR23",
  controlsSlot,
  className,
}: CategoryDistributionChartProps) {
  const [viewMode, setViewMode] = React.useState<"chart" | "table">("chart");
  const [activeCategory, setActiveCategory] = React.useState<ScreeningCategory>(
    rows[0]?.category ?? "ASSET_REVIEW"
  );

  const activeRow = rows.find((r) => r.category === activeCategory) ?? rows[0];
  const maxPct = Math.max(
    1,
    ...rows.map((r) => (metricMode === "units" ? r.unitShare * 100 : r.areaShare * 100))
  );

  const basisDenominatorText =
    metricMode === "units"
      ? `Penyebut: ${formatNumberId(denominatorUnits)} unit (grid 300 m)`
      : `Penyebut: ${formatAreaHa(denominatorAreaHa, { areaType: "unit" })}`;

  return (
    <section
      aria-label={title}
      className={cn(
        "min-w-0 w-full overflow-hidden rounded-lg border border-ocean/[0.12] bg-white p-5 sm:p-6",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ocean/10 pb-4">
        <div className="space-y-1">
          <h2 className="text-panel font-bold text-ink">{title}</h2>
          <p className="text-support text-ink-secondary">{questionCaption}</p>
          <p className="font-mono text-support font-medium text-tidal-deep smr-tabular">
            {MODEL_LABELS_ID[model].label} · {basisDenominatorText}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setViewMode((prev) => (prev === "chart" ? "table" : "chart"))}
          aria-pressed={viewMode === "table"}
        >
          {viewMode === "chart" ? (
            <>
              <Table2 className="h-4 w-4" aria-hidden="true" />
              <span>Tampilkan Tabel</span>
            </>
          ) : (
            <>
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              <span>Tampilkan Grafik</span>
            </>
          )}
        </Button>
      </div>

      {controlsSlot ? (
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-b border-ocean/10 pb-4">
          {controlsSlot}
        </div>
      ) : null}

      {viewMode === "chart" ? (
        <div className="mt-4 space-y-4">
          <div role="list" aria-label={title} className="divide-y divide-ocean/10">
            {rows.map((row) => {
              const meta = SCREENING_CATEGORIES[row.category];
              const humanMeta = MAP_CATEGORY_LABELS_ID[row.category];
              const pct = (metricMode === "units" ? row.unitShare : row.areaShare) * 100;
              const widthPct = Math.max(pct > 0 ? 2.5 : 0, (pct / maxPct) * 100);
              const isSelected = activeRow?.category === row.category;
              const mapHref = buildPetaCategoryHref(row.category, desaFilter, model);

              const primaryMetricLabel =
                metricMode === "units"
                  ? `${formatNumberId(row.units)} unit (${formatPercentId(pct)})`
                  : `${formatNumberId(row.unitAreaHa, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })} ha (${formatPercentId(pct)})`;

              return (
                <div
                  key={row.category}
                  role="listitem"
                  className={cn(
                    "px-2 py-3.5 transition-colors first:pt-1 last:pb-1",
                    isSelected ? "bg-cloud/80" : "bg-white hover:bg-cloud/40"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveCategory(row.category)}
                      onFocus={() => setActiveCategory(row.category)}
                      aria-pressed={isSelected}
                      aria-label={`${humanMeta.label}: ${primaryMetricLabel}`}
                      className="flex min-h-[36px] flex-1 items-center gap-2.5 text-left focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
                    >
                      <span
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 rounded-[4px]"
                        style={{
                          backgroundColor: meta.swatchHex,
                          border: meta.borderHex
                            ? `1.5px solid ${meta.borderHex}`
                            : "1px solid rgba(16,47,58,0.22)",
                        }}
                      />
                      <span className="text-body font-semibold text-ink">{humanMeta.label}</span>
                    </button>

                    <div className="flex items-center gap-3">
                      <span className="font-mono text-support font-semibold text-ink smr-tabular">
                        {primaryMetricLabel}
                      </span>
                      <Link
                        href={mapHref}
                        aria-label={`Buka di Peta: ${humanMeta.label}`}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-xs border border-ocean/15 bg-white px-2.5 py-1 text-support font-semibold text-tidal-deep hover:border-tidal hover:bg-tidal/5 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
                      >
                        <span>Buka di Peta</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  <div
                    aria-hidden="true"
                    className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-ocean/10"
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-200"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: meta.swatchHex,
                        border: meta.borderHex ? `1px solid ${meta.borderHex}` : undefined,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {activeRow ? (
            <div
              aria-live="polite"
              className="rounded-md border border-ocean/10 bg-cloud px-4 py-3 text-support"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-bold text-ink">
                  {MAP_CATEGORY_LABELS_ID[activeRow.category].label} ({SCREENING_CATEGORIES[activeRow.category].labelId})
                </span>
                <span className="font-mono text-ink smr-tabular">
                  {formatNumberId(activeRow.units)} / {formatNumberId(denominatorUnits)} unit (
                  {formatPercentId(activeRow.unitShare * 100)}) ·{" "}
                  {formatAreaHa(activeRow.unitAreaHa, { areaType: "unit" })} (
                  {formatPercentId(activeRow.areaShare * 100)} dari{" "}
                  {formatNumberId(denominatorAreaHa, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  ha)
                </span>
              </div>
              <p className="mt-1 text-ink-secondary">
                {SCREENING_CATEGORIES[activeRow.category].descriptionId}
              </p>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-body">
            <caption className="sr-only">
              {title} ({basisDenominatorText})
            </caption>
            <thead>
              <tr className="border-b border-ocean/20 text-support font-semibold text-ink-secondary">
                <th scope="col" className="py-2.5 pr-3">
                  Kategori Skrining
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  Jumlah Unit
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  Proporsi Unit
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  Luas Unit Terpotong (ha)
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  Proporsi Luas
                </th>
                <th scope="col" className="py-2.5 pl-3 text-right">
                  Tautan Peta
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ocean/10">
              {rows.map((row) => {
                const meta = SCREENING_CATEGORIES[row.category];
                const humanMeta = MAP_CATEGORY_LABELS_ID[row.category];
                return (
                  <tr key={row.category} className="hover:bg-cloud/60">
                    <th scope="row" className="py-2.5 pr-3 font-semibold text-ink">
                      <span className="inline-flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 shrink-0 rounded-[3px]"
                          style={{
                            backgroundColor: meta.swatchHex,
                            border: meta.borderHex
                              ? `1px solid ${meta.borderHex}`
                              : "1px solid rgba(16,47,58,0.22)",
                          }}
                        />
                        <span>{humanMeta.label}</span>
                      </span>
                    </th>
                    <td className="px-3 py-2.5 text-right font-mono smr-tabular">
                      {formatNumberId(row.units)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono smr-tabular">
                      {formatPercentId(row.unitShare * 100)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono smr-tabular">
                      {formatNumberId(row.unitAreaHa, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono smr-tabular">
                      {formatPercentId(row.areaShare * 100)}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <Link
                        href={buildPetaCategoryHref(row.category, desaFilter, model)}
                        className="font-semibold text-tidal-deep underline-offset-4 hover:underline"
                      >
                        Lihat di Peta
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
