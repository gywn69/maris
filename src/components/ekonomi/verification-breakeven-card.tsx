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
import { formatCurrencyIdr, formatNumberId, humanizePublicCopy } from "@/lib/formatters";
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
    <section className="smr-card-warm p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ocean/10 pb-4">
        <div className="space-y-1">
          <h2 className="text-panel text-ink">
            Titik Impas Verifikasi Tambahan ({breakEvenFormula.expression})
          </h2>
          <p className="max-w-3xl text-support text-ink-secondary">
            Pertanyaan yang dijawab: <strong>Berapa nilai manfaat bersih minimal per temuan lapangan yang dapat ditindaklanjuti (<span className="font-mono">k</span>) agar biaya survei unit tambahan terbayar?</strong> Jika tidak ada temuan berguna (<span className="font-mono">k = 0</span>), nilai tetap tak terdefinisi (<span className="font-mono">null</span>).
          </p>
        </div>
        <EvidenceStatus tone="hold" label="Asumsi Ilustratif · Bukan Tarif Survei Lokal" />
      </div>

      <div className="mt-5 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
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
            label="Asumsi biaya verifikasi per unit tambahan (IDR)"
            value={marginalCostStr}
            onValueChange={setMarginalCostStr}
            options={MARGINAL_COST_OPTIONS}
          />

          <div className="space-y-1.5">
            <div className="text-support font-medium text-ink-muted">
              Jumlah Temuan yang Dapat Ditindaklanjuti (<span className="font-mono text-ink">k</span> = 0..{extraUnits})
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
                    "min-h-[44px] min-w-[46px] cursor-pointer rounded-xs border px-3 font-mono text-support font-semibold transition-colors focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal",
                    effectiveK === kVal
                      ? "border-tidal bg-tidal text-white"
                      : "border-ocean/15 bg-cloud text-ink hover:border-ocean/30"
                  )}
                >
                  k={kVal}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3 lg:col-span-6">
          <div className="rounded-lg border border-ocean/15 bg-cloud p-5">
            <div className="smr-kpi-label">
              Total Asumsi Biaya Pemeriksaan Tambahan ({formatNumberId(extraUnits)} unit ×{" "}
              {formatCurrencyIdr(marginalCostIdr, { compact: false })})
            </div>
            <div className="mt-1 font-sans text-panel font-extrabold tracking-[-0.02em] text-ink smr-tabular">
              {formatCurrencyIdr(breakEvenResult.totalIncrementalCostIdr, { compact: false })}
            </div>

            <div className="mt-4 border-t border-ocean/15 pt-4">
              <div className="text-support font-medium text-ink-muted">
                Ambang Nilai Bersih Minimal per Temuan (<span className="font-mono text-ink">k = {effectiveK}</span>)
              </div>

              {breakEvenResult.status === "UNDEFINED_NULL" ||
              breakEvenResult.requiredNetValuePerFindingIdr === null ? (
                <div
                  data-testid="breakeven-undefined-state"
                  className="mt-2 rounded-md border border-[#A94343]/30 bg-[#FCF1F1] p-3.5 text-support text-[#732424]"
                >
                  <div className="flex items-center gap-1.5 font-sans font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Tidak dapat dibagi (k = 0 · belum ada temuan)</span>
                  </div>
                  <p className="mt-1 leading-snug">
                    {humanizePublicCopy(breakEvenFormula.k_zero_note_id).replace(/\s*\(null\)/gi, "")}
                  </p>
                </div>
              ) : (
                <div data-testid="breakeven-defined-state" className="mt-1">
                  <div className="break-words font-sans text-[26px] font-extrabold leading-tight tracking-[-0.025em] text-tidal-deep smr-tabular sm:text-[32px]">
                    {formatCurrencyIdr(breakEvenResult.requiredNetValuePerFindingIdr, {
                      compact: false,
                    })}{" "}
                    <span className="smr-kpi-unit">/ temuan</span>
                  </div>
                  <p className="mt-1 text-caption text-ink-secondary">
                    Ambang matematis ilustratif pada {benchmarkRowCount} kombinasi asumsi (bukan penawaran tarif survei lokal).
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
