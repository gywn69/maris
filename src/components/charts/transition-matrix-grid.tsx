"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, SplitSquareHorizontal } from "lucide-react";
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

export interface Stage6f1BenchmarkScopeRow {
  from_category: ScreeningCategory;
  to_category: ScreeningCategory;
  units: number;
  unit_area_ha: number;
}

export interface TransitionMatrixGridProps {
  fromModel: ScreeningModel;
  toModel: ScreeningModel;
  scope: "ALL" | "COMMON_ADEQUATE";
  desa: VillageFilter;
  metricMode: "units" | "area";
  denominatorUnits: number;
  denominatorAreaHa: number;
  transitions: readonly Stage6f1BenchmarkScopeRow[];
  controlsSlot?: React.ReactNode;
  className?: string;
}

const CATEGORIES_ADEQUATE: readonly ScreeningCategory[] = [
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

export function TransitionMatrixGrid({
  fromModel,
  toModel,
  scope,
  desa,
  metricMode,
  denominatorUnits,
  denominatorAreaHa,
  transitions,
  controlsSlot,
  className,
}: TransitionMatrixGridProps) {
  const categories = scope === "COMMON_ADEQUATE" ? CATEGORIES_ADEQUATE : CATEGORIES_ALL;

  const firstInteresting =
    transitions.find((t) => t.from_category !== t.to_category && t.units > 0) ?? transitions[0];

  const [selectedPair, setSelectedPair] = React.useState<{
    from: ScreeningCategory;
    to: ScreeningCategory;
  }>({
    from: firstInteresting?.from_category ?? "HABITAT_REVIEW",
    to: firstInteresting?.to_category ?? "WEAK_REVIEW",
  });

  React.useEffect(() => {
    const exists = transitions.some(
      (t) =>
        t.from_category === selectedPair.from &&
        t.to_category === selectedPair.to &&
        t.units > 0
    );
    if (!exists && firstInteresting) {
      setSelectedPair({
        from: firstInteresting.from_category,
        to: firstInteresting.to_category,
      });
    }
  }, [transitions, firstInteresting, selectedPair.from, selectedPair.to]);

  const cellMap = React.useMemo(() => {
    const map = new Map<string, Stage6f1BenchmarkScopeRow>();
    for (const t of transitions) {
      map.set(`${t.from_category}__${t.to_category}`, t);
    }
    return map;
  }, [transitions]);

  const selectedCell = cellMap.get(`${selectedPair.from}__${selectedPair.to}`) ?? null;

  const buildCompareMapHref = (layout: "swipe" | "side_by_side") => {
    const sp = new URLSearchParams();
    sp.set("scale", "300");
    sp.set("protocol", "absolute");
    if (desa !== "ALL") sp.set("desa", desa);
    sp.set("compare", "1");
    sp.set("compareTab", "model");
    sp.set("compareLayout", layout);
    sp.set("leftModel", fromModel);
    sp.set("rightModel", toModel);
    return `/peta?${sp.toString()}`;
  };

  return (
    <section
      aria-label={`Matriks Kesesuaian dan Perbedaan ${MODEL_LABELS_ID[fromModel].label} ke ${MODEL_LABELS_ID[toModel].label}`}
      className={cn(
        "min-w-0 w-full overflow-hidden rounded-lg border border-ocean/[0.12] bg-white p-5 sm:p-6",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ocean/10 pb-4">
        <div className="space-y-1">
          <h2 className="text-panel font-bold text-ink">
            Matriks Kesesuaian &amp; Pergeseran: {MODEL_LABELS_ID[fromModel].label} →{" "}
            {MODEL_LABELS_ID[toModel].label}
          </h2>
          <p className="text-support text-ink-secondary">
            Pilih sel matriks untuk membaca jumlah unit dan luas terpotong yang sama (diagonal hijau) atau berpindah kategori (sel kuning). Kesesuaian antarmodel bukan bukti akurasi independen.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="sm" asChild>
            <Link href={buildCompareMapHref("swipe")}>
              <SplitSquareHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Bandingkan di Peta (Geser)</span>
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={buildCompareMapHref("side_by_side")}>
              <span>Bandingkan Berdampingan</span>
            </Link>
          </Button>
        </div>
      </div>

      {controlsSlot ? (
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-ocean/10 pb-4">
          {controlsSlot}
        </div>
      ) : null}

      <div className="mt-4 w-full max-w-full overflow-x-auto">
        <table className="w-full min-w-[620px] border-collapse text-left">
          <caption className="sr-only">
            Matriks transisi dari {MODEL_LABELS_ID[fromModel].label} (baris) ke{" "}
            {MODEL_LABELS_ID[toModel].label} (kolom) pada penyebut{" "}
            {formatNumberId(denominatorUnits)} unit ({formatAreaHa(denominatorAreaHa, { areaType: "unit" })})
          </caption>
          <thead>
            <tr className="border-b border-ocean/20">
              <th scope="col" className="py-2 pr-3 text-support font-semibold text-ink-secondary">
                Baris: {fromModel} \ Kolom: {toModel}
              </th>
              {categories.map((colCat) => (
                <th
                  key={colCat}
                  scope="col"
                  className="px-2 py-2 text-center text-support font-semibold text-ink"
                >
                  <span className="inline-flex items-center justify-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                      style={{
                        backgroundColor: SCREENING_CATEGORIES[colCat].swatchHex,
                        border: SCREENING_CATEGORIES[colCat].borderHex
                          ? `1px solid ${SCREENING_CATEGORIES[colCat].borderHex}`
                          : "1px solid rgba(16,47,58,0.22)",
                      }}
                    />
                    <span>{SCREENING_CATEGORIES[colCat].shortLabelId}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-ocean/10">
            {categories.map((rowCat) => (
              <tr key={rowCat}>
                <th scope="row" className="py-2 pr-3 text-support font-semibold text-ink">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                      style={{
                        backgroundColor: SCREENING_CATEGORIES[rowCat].swatchHex,
                        border: SCREENING_CATEGORIES[rowCat].borderHex
                          ? `1px solid ${SCREENING_CATEGORIES[rowCat].borderHex}`
                          : "1px solid rgba(16,47,58,0.22)",
                      }}
                    />
                    <span>{SCREENING_CATEGORIES[rowCat].shortLabelId}</span>
                  </span>
                </th>

                {categories.map((colCat) => {
                  const cell = cellMap.get(`${rowCat}__${colCat}`);
                  const units = cell?.units ?? 0;
                  const areaHa = cell?.unit_area_ha ?? 0;
                  const isDiagonal = rowCat === colCat;
                  const isSelected = selectedPair.from === rowCat && selectedPair.to === colCat;

                  if (units === 0) {
                    return (
                      <td key={colCat} className="p-1.5 text-center">
                        <span className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xs bg-cloud/60 font-mono text-support text-ink-muted smr-tabular">
                          0
                        </span>
                      </td>
                    );
                  }

                  const pct =
                    metricMode === "units"
                      ? (units / Math.max(1, denominatorUnits)) * 100
                      : (areaHa / Math.max(0.01, denominatorAreaHa)) * 100;

                  const mainText =
                    metricMode === "units"
                      ? `${formatNumberId(units)} u`
                      : `${formatNumberId(areaHa, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })} ha`;

                  return (
                    <td key={colCat} className="p-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedPair({ from: rowCat, to: colCat })}
                        aria-pressed={isSelected}
                        className={cn(
                          "flex min-h-[48px] w-full flex-col items-center justify-center rounded-xs border px-2 py-1 font-mono transition-colors focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal smr-tabular",
                          isDiagonal
                            ? "border-[#2D806C]/30 bg-[#EEF7F4] text-[#195446] hover:border-[#2D806C]"
                            : "border-[#C99A43]/60 bg-[#FCF7EC] text-[#6E4E12] hover:border-[#C99A43]",
                          isSelected && "ring-2 ring-tidal ring-offset-1"
                        )}
                      >
                        <span className="sr-only">
                          {MAP_CATEGORY_LABELS_ID[rowCat].label} ke{" "}
                          {MAP_CATEGORY_LABELS_ID[colCat].label}:{" "}
                        </span>
                        <span className="text-support font-bold">{mainText}</span>
                        <span className="text-[11px] font-medium opacity-90">
                          {formatPercentId(pct, 1)}
                        </span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cell detail readout */}
      <div
        aria-live="polite"
        className="mt-4 rounded-md border border-ocean/10 bg-cloud px-4 py-3 text-support"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 font-bold text-ink">
            <span>{fromModel}:</span>
            <span>{MAP_CATEGORY_LABELS_ID[selectedPair.from].label}</span>
            <ArrowRight className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
            <span>{toModel}:</span>
            <span>{MAP_CATEGORY_LABELS_ID[selectedPair.to].label}</span>
          </div>
          <span
            className={cn(
              "rounded-xs px-2 py-0.5 text-[12px] font-bold",
              selectedPair.from === selectedPair.to
                ? "bg-[#EEF7F4] text-[#195446]"
                : "bg-[#FCF7EC] text-[#6E4E12]"
            )}
          >
            {selectedPair.from === selectedPair.to
              ? "Kategori sama (kesepakatan antarmodel)"
              : "Pergeseran kategori antarmodel"}
          </span>
        </div>

        {selectedCell ? (
          <div className="mt-2.5 grid grid-cols-1 gap-3 border-t border-ocean/10 pt-2.5 sm:grid-cols-3">
            <div>
              <div className="text-ink-secondary">Jumlah Unit</div>
              <div className="font-mono font-bold text-ink smr-tabular">
                {formatNumberId(selectedCell.units)} / {formatNumberId(denominatorUnits)} unit (
                {formatPercentId((selectedCell.units / Math.max(1, denominatorUnits)) * 100)})
              </div>
            </div>
            <div>
              <div className="text-ink-secondary">Luas Unit Terpotong</div>
              <div className="font-mono font-bold text-ink smr-tabular">
                {formatAreaHa(selectedCell.unit_area_ha, { areaType: "unit" })} (
                {formatPercentId(
                  (selectedCell.unit_area_ha / Math.max(0.01, denominatorAreaHa)) * 100
                )}
                )
              </div>
            </div>
            <div>
              <div className="text-ink-secondary">Catatan Metode</div>
              <div className="text-ink">
                {selectedPair.from === selectedPair.to
                  ? "Kesepakatan model belum memvalidasi kondisi ekologi lapangan."
                  : "Perbedaan muncul dari konsensus 2023 dan irisan aset produktif."}
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-1 text-ink-secondary">0 unit pada pasangan sel ini.</p>
        )}
      </div>
    </section>
  );
}
