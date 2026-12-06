"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { EconomyAdditionalAssetRow, EkonomiPageData } from "@/lib/data/analytical";
import {
  computeVerificationBreakEven,
  SUPPORTED_MARGINAL_COSTS_IDR,
} from "@/lib/economy/calculations";
import { formatCurrencyIdr, formatNumberId } from "@/lib/formatters";
import { cn } from "@/lib/utils";

const BREAK_EVEN_MODEL_OPTIONS: ReadonlyArray<{ value: "GMW23" | "CGMD23"; label: string }> = [
  { value: "GMW23", label: "Dibanding GMW 2023 (+8 unit)" },
  { value: "CGMD23", label: "Dibanding CGMD 2023 (+6 unit)" },
];

const MARGINAL_COST_OPTIONS = SUPPORTED_MARGINAL_COSTS_IDR.map((c) => ({
  value: String(c),
  label: formatCurrencyIdr(c, { compact: false }),
  mono: true,
}));

export interface VerificationBreakevenCardProps {
  breakEvenFormula: EkonomiPageData["formulaContract"]["break_even_formula"];
  additionalAssetReviewEconomy: EconomyAdditionalAssetRow[];
  benchmarkRowCount: number;
}

/**
 * Interactive Stage 6G verification break-even calculator preserving k = 0
 * undefined/null semantics and explicit illustrative-cost caveats.
 */
export function VerificationBreakevenCard({
  breakEvenFormula,
  additionalAssetReviewEconomy,
  benchmarkRowCount,
}: VerificationBreakevenCardProps) {
  const [breakEvenBaseline, setBreakEvenBaseline] = React.useState<"GMW23" | "CGMD23">("GMW23");
  const [marginalCostStr, setMarginalCostStr] = React.useState("250000");
  const [kFindings, setKFindings] = React.useState<number>(4);

  const activeAdditionalRow = additionalAssetReviewEconomy.find(
    (r) => r.baseline === breakEvenBaseline
  );
  const extraUnits = activeAdditionalRow?.units ?? (breakEvenBaseline === "GMW23" ? 8 : 6);
  const marginalCostIdr = Number(marginalCostStr);
  const effectiveK = Math.min(kFindings, extraUnits);

  const breakEvenResult = React.useMemo(
    () => computeVerificationBreakEven(extraUnits, marginalCostIdr, effectiveK),
    [extraUnits, marginalCostIdr, effectiveK]
  );

  return (
    <section className="rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ocean/12 pb-3">
        <div className="space-y-1">
          <h2 className="text-panel font-bold text-ink">
            Analisis Titik Impas Verifikasi Tambahan ({breakEvenFormula.expression})
          </h2>
          <p className="max-w-3xl text-support text-ink-secondary">
            Menghitung nilai bersih minimum per temuan yang dapat ditindaklanjuti (
            <span className="font-mono">k</span>) agar asumsi biaya pemeriksaan tambahan mencapai
            titik impas. Domain <span className="font-mono">k</span> adalah bilangan bulat{" "}
            <span className="font-mono">0..{extraUnits}</span>; saat{" "}
            <span className="font-mono">k = 0</span> hasil dibiarkan tak terdefinisi (
            <span className="font-mono">null</span>).
          </p>
        </div>
        <EvidenceStatus tone="hold" label="Asumsi Ilustratif · Bukan Tarif Survei Lokal" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <SegmentedControl
            label="Pembanding model dasar unit tambahan"
            value={breakEvenBaseline}
            onValueChange={(v) => {
              setBreakEvenBaseline(v);
              setKFindings((prev) => Math.min(prev, v === "GMW23" ? 8 : 6));
            }}
            options={BREAK_EVEN_MODEL_OPTIONS}
          />

          <SegmentedControl
            label="Asumsi biaya marjinal verifikasi per unit (IDR)"
            value={marginalCostStr}
            onValueChange={setMarginalCostStr}
            options={MARGINAL_COST_OPTIONS}
          />

          <div className="space-y-1.5">
            <div className="text-support font-semibold text-ink-secondary">
              Jumlah Temuan yang Dapat Ditindaklanjuti (
              <span className="font-mono">k</span> · bilangan bulat 0..{extraUnits})
            </div>
            <div
              className="flex flex-wrap gap-1.5"
              role="group"
              aria-label="Pilih nilai k temuan yang dapat ditindaklanjuti"
            >
              {Array.from({ length: extraUnits + 1 }, (_, kVal) => (
                <button
                  key={kVal}
                  type="button"
                  aria-pressed={effectiveK === kVal}
                  onClick={() => setKFindings(kVal)}
                  className={cn(
                    "min-h-[38px] min-w-[42px] rounded-xs border px-2.5 font-mono text-support font-bold transition-colors focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal",
                    effectiveK === kVal
                      ? "border-tidal bg-tidal text-white"
                      : "border-ocean/16 bg-cloud text-ink hover:border-ocean/35"
                  )}
                >
                  k={kVal}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3 lg:col-span-6">
          <div className="rounded-lg border border-ocean/16 bg-cloud p-4">
            <div className="text-[12px] text-ink-secondary">
              Total Biaya Tambahan Asumsi ({formatNumberId(extraUnits)} unit ×{" "}
              {formatCurrencyIdr(marginalCostIdr, { compact: false })})
            </div>
            <div className="mt-1 font-mono text-panel font-bold text-ink smr-tabular">
              {formatCurrencyIdr(breakEvenResult.totalIncrementalCostIdr, { compact: false })}
            </div>

            <div className="mt-3 border-t border-ocean/14 pt-3">
              <div className="text-support font-semibold text-ink-secondary">
                Nilai Bersih Minimum per Temuan (<span className="font-mono">k = {effectiveK}</span>)
              </div>

              {breakEvenResult.status === "UNDEFINED_NULL" ||
              breakEvenResult.requiredNetValuePerFindingIdr === null ? (
                <div
                  data-testid="breakeven-undefined-state"
                  className="mt-2 rounded-md border border-[#A94343]/35 bg-[#FCF1F1] p-3 text-support text-[#732424]"
                >
                  <div className="flex items-center gap-1.5 font-mono font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Tidak terdefinisi (null · k = 0)</span>
                  </div>
                  <p className="mt-1 leading-snug">{breakEvenFormula.k_zero_note_id}</p>
                </div>
              ) : (
                <div data-testid="breakeven-defined-state" className="mt-1">
                  <div className="font-mono text-[26px] font-bold text-tidal-deep smr-tabular">
                    {formatCurrencyIdr(breakEvenResult.requiredNetValuePerFindingIdr, {
                      compact: false,
                    })}{" "}
                    / temuan
                  </div>
                  <p className="mt-1 text-[12px] text-ink-secondary">
                    Menunjukkan ambang matematis semata berdasarkan {benchmarkRowCount} kombinasi
                    patokan Stage 6G (asumsi ilustratif, bukan penawaran biaya survei lokal).
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
