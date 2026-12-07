"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, BarChart3, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Stage6f1BenchmarkScopeRow } from "@/components/charts/transition-matrix-grid";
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

export interface ModelComparisonRow {
  model: ScreeningModel;
  category: ScreeningCategory;
  units: number;
  unitAreaHa: number;
  unitShare: number;
  areaShare: number;
}

export interface ModelComparisonChartProps {
  rows: readonly ModelComparisonRow[];
  scope: "ALL" | "COMMON_ADEQUATE";
  desa: VillageFilter;
  metricMode: "units" | "area";
  denominatorUnits: number;
  denominatorAreaHa: number;
  controlsSlot?: React.ReactNode;
  className?: string;
}

const MODELS_ORDER: readonly ScreeningModel[] = ["GMW23", "CGMD23", "SMR23"];

const CATEGORIES_COMMON_ADEQUATE: readonly ScreeningCategory[] = [
  "ASSET_REVIEW",
  "HABITAT_REVIEW",
  "WEAK_REVIEW",
  "NO_SIGNAL",
];

const CATEGORIES_ALL: readonly ScreeningCategory[] = [
  "ASSET_REVIEW",
  "HABITAT_REVIEW",
  "WEAK_REVIEW",
  "INSUFFICIENT",
  "NO_SIGNAL",
];

const MODEL_BAR_STYLES: Record<
  ScreeningModel,
  { colorHex: string; borderHex: string; shortName: string }
> = {
  GMW23: { colorHex: "#3C6E7C", borderHex: "#2B515C", shortName: "GMW 2023" },
  CGMD23: { colorHex: "#58A68C", borderHex: "#387863", shortName: "CGMD 2023" },
  SMR23: { colorHex: "#102F3A", borderHex: "#102F3A", shortName: "SMR (gabungan)" },
};

export type _EnsureBenchmarkCompatible = Stage6f1BenchmarkScopeRow | null;

export function ModelComparisonChart({
  rows,
  scope,
  desa,
  metricMode,
  denominatorUnits,
  denominatorAreaHa,
  controlsSlot,
  className,
}: ModelComparisonChartProps) {
  const [viewMode, setViewMode] = React.useState<"chart" | "table">("chart");
  const categories = scope === "COMMON_ADEQUATE" ? CATEGORIES_COMMON_ADEQUATE : CATEGORIES_ALL;
  const [selectedCategory, setSelectedCategory] = React.useState<ScreeningCategory>("ASSET_REVIEW");

  const getCell = (model: ScreeningModel, category: ScreeningCategory): ModelComparisonRow | undefined =>
    rows.find((r) => r.model === model && r.category === category);

  const maxPct = Math.max(
    1,
    ...rows.map((r) => (metricMode === "units" ? r.unitShare * 100 : r.areaShare * 100))
  );

  const scopeLabel =
    scope === "COMMON_ADEQUATE"
      ? "Cakupan Data Cukup Bersama (Adequate)"
      : "Seluruh Unit Wilayah Pilot";

  const denominatorLabel =
    metricMode === "units"
      ? `Penyebut: ${formatNumberId(denominatorUnits)} unit (300 m)`
      : `Penyebut: ${formatAreaHa(denominatorAreaHa, { areaType: "unit" })}`;

  const buildMapHref = (model: ScreeningModel, category?: ScreeningCategory) => {
    const sp = new URLSearchParams();
    sp.set("scale", "300");
    sp.set("protocol", "absolute");
    sp.set("model", model);
    if (desa !== "ALL") sp.set("desa", desa);
    if (category) sp.set("category", category);
    return `/peta?${sp.toString()}`;
  };

  return (
    <section
      aria-label="Perbandingan Distribusi Kategori Antarmodel"
      className={cn(
        "min-w-0 w-full overflow-hidden rounded-lg border border-ocean/[0.12] bg-white p-5 sm:p-6",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ocean/10 pb-4">
        <div className="space-y-1">
          <h2 className="text-panel font-bold text-ink">
            Distribusi Kategori per Model (GMW 2023, CGMD 2023, SMR)
          </h2>
          <p className="text-support text-ink-secondary">
            Bagaimana sebaran lima kategori berubah ketika memakai satu produk 2023 dibanding gabungan bukti SMR?
          </p>
          <p className="font-mono text-support font-medium text-tidal-deep smr-tabular">
            {scopeLabel} · {desa === "ALL" ? "Dua Desa Pilot" : `Desa ${desa}`} · {denominatorLabel}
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
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-ocean/10 pb-4">
          {controlsSlot}
        </div>
      ) : null}

      {/* Model Legend + Quick Map Links */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-ocean/10 bg-cloud px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-4">
          {MODELS_ORDER.map((m) => (
            <div key={m} className="inline-flex items-center gap-2 text-support font-semibold text-ink">
              <span
                aria-hidden="true"
                className="h-3 w-3 rounded-[3px]"
                style={{
                  backgroundColor: MODEL_BAR_STYLES[m].colorHex,
                  border: `1px solid ${MODEL_BAR_STYLES[m].borderHex}`,
                }}
              />
              <span>{MODEL_LABELS_ID[m].label}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {MODELS_ORDER.map((m) => (
            <Link
              key={m}
              href={buildMapHref(m)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xs border border-ocean/15 bg-white px-2.5 py-1 text-support font-semibold text-tidal-deep hover:border-tidal hover:bg-tidal/5 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
            >
              <span>Peta {MODEL_BAR_STYLES[m].shortName}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </div>

      {viewMode === "chart" ? (
        <div className="mt-4 space-y-4">
          <div className="divide-y divide-ocean/10">
            {categories.map((cat) => {
              const meta = SCREENING_CATEGORIES[cat];
              const humanMeta = MAP_CATEGORY_LABELS_ID[cat];
              const isSelected = selectedCategory === cat;

              return (
                <div
                  key={cat}
                  className={cn(
                    "px-2 py-3.5 transition-colors first:pt-1 last:pb-1",
                    isSelected ? "bg-cloud/80" : "bg-white hover:bg-cloud/40"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      onFocus={() => setSelectedCategory(cat)}
                      aria-pressed={isSelected}
                      className="flex min-h-[36px] items-center gap-2.5 text-left focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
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
                      <span className="text-body font-bold text-ink">{humanMeta.label}</span>
                    </button>

                    <Link
                      href={buildMapHref("SMR23", cat)}
                      className="inline-flex min-h-[34px] items-center gap-1 text-support font-semibold text-tidal-deep underline-offset-4 hover:underline"
                    >
                      <span>Saring di Peta</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="mt-2.5 space-y-2">
                    {MODELS_ORDER.map((m) => {
                      const cell = getCell(m, cat);
                      const pct = cell
                        ? (metricMode === "units" ? cell.unitShare : cell.areaShare) * 100
                        : 0;
                      const barWidth = pct > 0 ? Math.max(2.5, (pct / maxPct) * 100) : 0;
                      const valueText = cell
                        ? metricMode === "units"
                          ? `${formatNumberId(cell.units)} unit (${formatPercentId(pct)})`
                          : `${formatNumberId(cell.unitAreaHa, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })} ha (${formatPercentId(pct)})`
                        : "0";

                      return (
                        <div key={m} className="grid grid-cols-12 items-center gap-2">
                          <span className="col-span-4 text-support font-medium text-ink-secondary sm:col-span-3">
                            {MODEL_BAR_STYLES[m].shortName}
                          </span>
                          <div className="col-span-4 h-2.5 overflow-hidden rounded-full bg-ocean/10 sm:col-span-5">
                            <div
                              className="h-full rounded-full transition-[width] duration-200"
                              style={{
                                width: `${barWidth}%`,
                                backgroundColor: MODEL_BAR_STYLES[m].colorHex,
                              }}
                            />
                          </div>
                          <span className="col-span-4 text-right font-mono text-support font-medium text-ink smr-tabular">
                            {valueText}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div
            aria-live="polite"
            className="rounded-md border border-ocean/10 bg-cloud px-4 py-3 text-support"
          >
            <p className="font-bold text-ink">
              Rincian Kategori Terpilih: {MAP_CATEGORY_LABELS_ID[selectedCategory].label}
            </p>
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {MODELS_ORDER.map((m) => {
                const cell = getCell(m, selectedCategory);
                return (
                  <div key={m} className="border-l-2 border-ocean/20 pl-3">
                    <div className="font-semibold text-ink-secondary">{MODEL_LABELS_ID[m].label}</div>
                    <div className="mt-0.5 font-mono text-ink smr-tabular">
                      {cell
                        ? `${formatNumberId(cell.units)} unit (${formatPercentId(
                            cell.unitShare * 100
                          )}) · ${formatNumberId(cell.unitAreaHa, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })} ha (${formatPercentId(cell.areaShare * 100)})`
                        : "0 unit"}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-body">
            <caption className="sr-only">
              Perbandingan distribusi kategori menurut model pada {scopeLabel} ({denominatorLabel})
            </caption>
            <thead>
              <tr className="border-b border-ocean/20 text-support font-semibold text-ink-secondary">
                <th scope="col" className="py-2.5 pr-3">
                  Kategori Skrining
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  GMW 2023 (Unit / ha)
                </th>
                <th scope="col" className="px-3 py-2.5 text-right">
                  CGMD 2023 (Unit / ha)
                </th>
                <th scope="col" className="py-2.5 pl-3 text-right">
                  SMR Gabungan (Unit / ha)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ocean/10">
              {categories.map((cat) => {
                const humanMeta = MAP_CATEGORY_LABELS_ID[cat];
                return (
                  <tr key={cat} className="hover:bg-cloud/60">
                    <th scope="row" className="py-2.5 pr-3 font-semibold text-ink">
                      {humanMeta.label}
                    </th>
                    {MODELS_ORDER.map((m) => {
                      const cell = getCell(m, cat);
                      return (
                        <td
                          key={m}
                          className="px-3 py-2.5 text-right font-mono text-support smr-tabular last:pr-0"
                        >
                          {cell
                            ? `${formatNumberId(cell.units)} (${formatPercentId(
                                cell.unitShare * 100
                              )}) · ${formatNumberId(cell.unitAreaHa, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })} ha`
                            : "0"}
                        </td>
                      );
                    })}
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
