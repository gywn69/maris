"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Info, Layers, RotateCcw, ShieldAlert, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { Metric } from "@/components/ui/metric";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ErrorState } from "@/components/ui/states";
import type {
  ScenarioSummaryRow,
  SensitivityMetaPayload,
  TemporalGateOption,
} from "@/lib/data/analytical";
import { formatAreaHa, formatNumberId, formatPercentId } from "@/lib/formatters";
import {
  SCREENING_CATEGORIES,
  type ScenarioScope,
  type ScreeningCategory,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";

const CATEGORY_ORDER: readonly ScreeningCategory[] = [
  "ASSET_REVIEW",
  "HABITAT_REVIEW",
  "WEAK_REVIEW",
  "INSUFFICIENT",
  "NO_SIGNAL",
];

const SCOPE_OPTIONS: ReadonlyArray<{ value: ScenarioScope; label: string }> = [
  { value: "FIXED_ADEQUATE", label: "Cukup Tetap (733)" },
  { value: "BASE_ADEQUATE", label: "Baseline Cukup (756)" },
  { value: "ALL", label: "Seluruh Unit (792)" },
  { value: "SCENARIO_ADEQUATE", label: "Cukup Skenario" },
];

const TEMPORAL_LABELS_ID: Record<TemporalGateOption, string> = {
  REQUIRED_2025: "Wajib 2025 (Baseline)",
  OPTIONAL_2025_PRESENCE: "2025 Opsional",
  "2023_ONLY": "Hanya 2023",
};

function formatSignedInt(diff: number): string {
  if (diff === 0) return "0";
  return `${diff > 0 ? "+" : ""}${formatNumberId(diff)}`;
}

export interface SensitivityExplorerProps {
  meta: SensitivityMetaPayload;
  initialScenarioId?: string | null;
  initialScope?: ScenarioScope;
  onScenarioChange?: (scenarioId: string, scope: ScenarioScope) => void;
}

export function SensitivityExplorer({
  meta,
  initialScenarioId,
  initialScope = "FIXED_ADEQUATE",
  onScenarioChange,
}: SensitivityExplorerProps) {
  const initialLookup = React.useMemo(() => {
    if (initialScenarioId) {
      const found = meta.scenarioLookup.find((s) => s.id === initialScenarioId);
      if (found) return found;
    }
    return (
      meta.scenarioLookup.find((s) => s.id === meta.baselineScenarioId) ?? {
        id: meta.baselineScenarioId,
        mp: meta.experimentDesign.baseline_setting.min_pixels,
        cov: meta.experimentDesign.baseline_setting.coverage,
        frac: meta.experimentDesign.baseline_setting.fraction,
        agr: meta.experimentDesign.baseline_setting.agreement,
        tmp: meta.experimentDesign.baseline_setting.temporal,
      }
    );
  }, [initialScenarioId, meta.experimentDesign.baseline_setting, meta.baselineScenarioId, meta.scenarioLookup]);

  const [minPixels, setMinPixels] = React.useState<number>(initialLookup.mp);
  const [coverage, setCoverage] = React.useState<number>(initialLookup.cov);
  const [fraction, setFraction] = React.useState<number>(initialLookup.frac);
  const [agreement, setAgreement] = React.useState<number>(initialLookup.agr);
  const [temporal, setTemporal] = React.useState<TemporalGateOption>(initialLookup.tmp);
  const [scope, setScope] = React.useState<ScenarioScope>(initialScope);
  const [viewMode, setViewMode] = React.useState<"chart" | "table">("chart");
  const [retryTick, setRetryTick] = React.useState(0);

  const resolvedScenarioId = React.useMemo(() => {
    const found = meta.scenarioLookup.find(
      (s) =>
        s.mp === minPixels &&
        Math.abs(s.cov - coverage) < 1e-6 &&
        Math.abs(s.frac - fraction) < 1e-6 &&
        Math.abs(s.agr - agreement) < 1e-6 &&
        s.tmp === temporal
    );
    return found?.id ?? meta.baselineScenarioId;
  }, [meta.scenarioLookup, meta.baselineScenarioId, minPixels, coverage, fraction, agreement, temporal]);

  React.useEffect(() => {
    onScenarioChange?.(resolvedScenarioId, scope);
  }, [onScenarioChange, resolvedScenarioId, scope]);

  const baselineRow = meta.baselineByScope[scope] ?? meta.baselineByScope.FIXED_ADEQUATE;

  // Lazy shard cache with AbortController & monotonic sequence guard against rapid clicking
  const shardCacheRef = React.useRef<Map<string, ScenarioSummaryRow>>(new Map());
  const reqSeqRef = React.useRef(0);

  const [activeRow, setActiveRow] = React.useState<ScenarioSummaryRow | null>(() =>
    resolvedScenarioId === meta.baselineScenarioId ? baselineRow : null
  );
  const [loading, setLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (resolvedScenarioId === meta.baselineScenarioId) {
      setActiveRow(baselineRow);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    const cacheKey = `${resolvedScenarioId}:${scope}`;
    const cached = shardCacheRef.current.get(cacheKey);
    if (cached) {
      setActiveRow(cached);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    const controller = new AbortController();
    const mySeq = ++reqSeqRef.current;
    setLoading(true);
    setErrorMsg(null);

    fetch(`/api/v1/scenarios/${resolvedScenarioId}?scope=${scope}&summary_only=1`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(
            body?.error?.message ?? `Gagal memuat skenario ${resolvedScenarioId}.`
          );
        }
        return res.json();
      })
      .then((payload) => {
        if (mySeq !== reqSeqRef.current) return;
        const summaryRow = payload.scope_summary as ScenarioSummaryRow | null;
        if (!summaryRow) {
          throw new Error(`Ringkasan cakupan ${scope} tidak tersedia pada ${resolvedScenarioId}.`);
        }
        shardCacheRef.current.set(cacheKey, summaryRow);
        setActiveRow(summaryRow);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        if (mySeq !== reqSeqRef.current) return;
        setErrorMsg(
          err instanceof Error ? err.message : `Gagal memuat skenario ${resolvedScenarioId}.`
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, [resolvedScenarioId, scope, meta.baselineScenarioId, baselineRow, retryTick]);

  const applyScenarioById = (id: string) => {
    const found = meta.scenarioLookup.find((s) => s.id === id);
    if (!found) return;
    setMinPixels(found.mp);
    setCoverage(found.cov);
    setFraction(found.frac);
    setAgreement(found.agr);
    setTemporal(found.tmp);
  };

  const resetToBaseline = () => {
    const b = meta.experimentDesign.baseline_setting;
    setMinPixels(b.min_pixels);
    setCoverage(b.coverage);
    setFraction(b.fraction);
    setAgreement(b.agreement);
    setTemporal(b.temporal);
  };

  const isBaselineSelected = resolvedScenarioId === meta.baselineScenarioId;
  const f2 = meta.stage6f2Summary;
  const maxOatChanged = Math.max(
    1,
    ...meta.oneAtATime.map((r) => r.SMR23_changed_vs_base_units)
  );

  return (
    <div className="space-y-6">
      {/* 1. Golden Sensitivity Summary & Scientific Guardrail */}
      <section className="rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <EvidenceStatus
                tone="technical_pass"
                label={`Stage 6F.2 · ${formatNumberId(f2.total_scenarios)} Skenario (${formatNumberId(f2.effective_combinations)} Efektif)`}
              />
              <EvidenceStatus
                tone="hold"
                label="Stabilitas Parameter != Validasi Lapangan"
              />
            </div>
            <h2 className="text-section font-bold text-ink">
              Penjelajah Sensitivitas Ambang ({formatNumberId(f2.total_scenarios)} Kombinasi Parameter)
            </h2>
            <p className="max-w-3xl text-body leading-relaxed text-ink-secondary">
              Menguji kepekaan klasifikasi 300 m terhadap perubahan lima ambang aturan skrining tanpa memuat seluruh 243 berkas secara serentak. Hanya shard skenario terpilih yang dimuat sesuai kebutuhan.
            </p>
          </div>
          <div className="rounded-md border border-ocean/14 bg-cloud px-3.5 py-2 font-mono text-support font-bold text-ink">
            {formatNumberId(meta.totalSummaryRecords)} baris ringkasan · 4 cakupan
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <Metric
            label="Cakupan Tetap Sensitivitas (FIXED_ADEQUATE)"
            value={formatNumberId(f2.fixed_adequate_units)}
            unit="unit"
            qualifier={`${formatAreaHa(f2.fixed_adequate_area_ha)} · Berbeda dari Baseline Cukup 756 unit karena 23 unit tidak memenuhi syarat pada sebagian kombinasi.`}
          />
          <Metric
            label="Unit Invarian Lintas 243 Skenario"
            value={formatNumberId(f2.invariant_units)}
            unit="unit"
            qualifier={`${formatPercentId(f2.invariant_unit_pct, 2)} dari ${formatNumberId(f2.fixed_adequate_units)} unit cakupan tetap (${formatPercentId(f2.invariant_unit_pct, 6)} presisi sumber).`}
          />
          <Metric
            label="Luas Area Stabil Lintas Skenario"
            value={formatNumberId(f2.invariant_area_ha, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
            unit="ha"
            qualifier={`${formatPercentId(f2.invariant_area_pct, 2)} dari ${formatAreaHa(f2.fixed_adequate_area_ha)} (${formatNumberId(f2.invariant_area_ha, { minimumFractionDigits: 6, maximumFractionDigits: 6 })} ha eksak).`}
          />
          <Metric
            label="Kelompok Aset Baseline Invarian"
            value={`${formatNumberId(meta.baselineAssetReviewInvariantCount)} / ${formatNumberId(meta.baselineAssetReviewCount)}`}
            unit="unit"
            qualifier="Seluruh 28 unit prioritas pemeriksaan aset tetap berada pada kategori yang sama di seluruh skenario yang dievaluasi."
          />
        </div>

        <div
          role="note"
          className="mt-4 flex items-start gap-2.5 rounded-md border border-[#C99A43]/55 bg-[#FCF7EC] px-4 py-3 text-support text-[#5C400D]"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8F6414]" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Batas Tafsir Ilmiah:</strong> Stabilitas parameter ({formatPercentId(f2.invariant_unit_pct, 2)} unit /{" "}
            {formatPercentId(f2.invariant_area_pct, 2)} luas) hanya menunjukkan konsistensi aturan di dalam batas data amatan. Angka ini{" "}
            <strong>bukan validasi lapangan</strong>, bukan akurasi klasifikasi, bukan probabilitas kerusakan, dan bukan interval kepercayaan statistik.
          </p>
        </div>
      </section>

      {/* 2. Interactive Discrete 5-Parameter Selector + Lazy Scenario Resolution */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ocean/12 pb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-tidal" aria-hidden="true" />
              <h3 className="text-panel font-bold text-ink">Kontrol 5 Parameter Diskret</h3>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetToBaseline}
              disabled={isBaselineSelected}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset ke Baseline ({meta.baselineScenarioId})</span>
            </Button>
          </div>

          {/* Factor 1: min_pixels */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-support font-bold text-ink">
                1. Minimum Piksel Valid 30 m (
                <span className="font-mono text-[12px]">min_pixels</span>)
              </span>
              <span className="font-mono text-[12px] text-tidal-deep">
                Baseline: 10
              </span>
            </div>
            <SegmentedControl
              label="Ambang minimum piksel valid 30 m"
              value={String(minPixels)}
              onValueChange={(v) => setMinPixels(Number(v))}
              options={meta.experimentDesign.factors.min_pixels.map((val) => ({
                value: String(val),
                label: `${val} px`,
                mono: true,
              }))}
            />
            <p className="text-[12px] leading-snug text-ink-secondary">
              Mengubah syarat jumlah minimum piksel agar unit dinilai cukup data (bukan{" "}
              <span className="font-semibold">INSUFFICIENT</span>).
            </p>
          </div>

          {/* Factor 2: coverage (explicit inert notice) */}
          <div className="space-y-1.5 rounded-md border border-ocean/12 bg-cloud/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-support font-bold text-ink">
                2. Cakupan Pengamatan (
                <span className="font-mono text-[12px]">coverage</span>)
              </span>
              <span className="rounded-xs bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-secondary">
                Inert pada data amatan
              </span>
            </div>
            <SegmentedControl
              label="Ambang cakupan pengamatan valid"
              value={String(coverage)}
              onValueChange={(v) => setCoverage(Number(v))}
              options={meta.experimentDesign.factors.coverage.map((val) => ({
                value: String(val),
                label: `${Math.round(val * 100)}%`,
                mono: true,
              }))}
            />
            <p className="text-[12px] leading-snug text-ink-secondary">
              {meta.experimentDesign.coverage_inert_reason_id}
            </p>
          </div>

          {/* Factor 3: fraction */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-support font-bold text-ink">
                3. Fraksi Habitat Mangrove (
                <span className="font-mono text-[12px]">fraction</span>)
              </span>
              <span className="font-mono text-[12px] text-tidal-deep">
                Baseline: 20%
              </span>
            </div>
            <SegmentedControl
              label="Ambang fraksi piksel mangrove minimum"
              value={String(fraction)}
              onValueChange={(v) => setFraction(Number(v))}
              options={meta.experimentDesign.factors.fraction.map((val) => ({
                value: String(val),
                label: `${Math.round(val * 100)}%`,
                mono: true,
              }))}
            />
            <p className="text-[12px] leading-snug text-ink-secondary">
              Mengatur proporsi minimal piksel mangrove terhadap piksel valid unit sebelum ditandai perlu pemeriksaan habitat.
            </p>
          </div>

          {/* Factor 4: agreement */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-support font-bold text-ink">
                4. Ambang Kesepakatan Model (
                <span className="font-mono text-[12px]">agreement</span>)
              </span>
              <span className="font-mono text-[12px] text-tidal-deep">
                Baseline: 80%
              </span>
            </div>
            <SegmentedControl
              label="Ambang kesepakatan antarproduk 2023"
              value={String(agreement)}
              onValueChange={(v) => setAgreement(Number(v))}
              options={meta.experimentDesign.factors.agreement.map((val) => ({
                value: String(val),
                label: `${Math.round(val * 100)}%`,
                mono: true,
              }))}
            />
            <p className="text-[12px] leading-snug text-ink-secondary">
              Mengatur rasio irisan/gabungan minimum antara GMW 2023 dan CGMD 2023. Faktor paling sensitif terhadap pergeseran Habitat ↔ Bukti Lemah.
            </p>
          </div>

          {/* Factor 5: temporal */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-support font-bold text-ink">
                5. Gerbang Temporal GMW 2025 (
                <span className="font-mono text-[12px]">temporal</span>)
              </span>
            </div>
            <SegmentedControl
              label="Mode dukungan temporal GMW 2025"
              value={temporal}
              onValueChange={setTemporal}
              options={meta.experimentDesign.factors.temporal.map((val) => ({
                value: val,
                label: TEMPORAL_LABELS_ID[val],
              }))}
            />
            <p className="text-[12px] leading-snug text-ink-secondary">
              Menentukan apakah sinyal GMW 2025 tingkat unit diwajibkan untuk mendukung deteksi mangrove 2023.
            </p>
          </div>

          <div className="rounded-md border border-ocean/16 bg-cloud p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[12px] text-ink-secondary">ID Skenario Terpecahkan</div>
                <div
                  data-testid="resolved-scenario-id"
                  className="font-mono text-panel font-bold text-ink"
                >
                  {resolvedScenarioId}{" "}
                  <span className="text-support font-normal text-ink-secondary">
                    ({isBaselineSelected ? "Baseline kanonis" : `${activeRow?.parameters_changed ?? "≥1"} parameter diubah`})
                  </span>
                </div>
              </div>
              <Button variant="primary" size="sm" asChild>
                <Link href={`/peta?scale=300&protocol=absolute&scenario=${resolvedScenarioId}`}>
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Buka {resolvedScenarioId} di Peta</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Right: Baseline vs Selected Scenario Comparison & Denominator Switch */}
        <div className="space-y-4 rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ocean/12 pb-3">
            <div className="space-y-1">
              <h3 className="text-panel font-bold text-ink">
                Perbandingan Baseline ({meta.baselineScenarioId}) vs Skenario {resolvedScenarioId}
              </h3>
              <p className="text-support text-ink-secondary">
                Pilih cakupan penyebut agar jumlah unit dan luas hektar dibandingkan secara adil.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setViewMode((v) => (v === "chart" ? "table" : "chart"))}
            >
              {viewMode === "chart" ? "Tampilkan Tabel" : "Tampilkan Grafik"}
            </Button>
          </div>

          <div className="space-y-2">
            <SegmentedControl
              label="Pilih cakupan penyebut sensitivitas"
              value={scope}
              onValueChange={setScope}
              options={SCOPE_OPTIONS}
            />
            <div className="flex items-start gap-2 rounded-xs bg-cloud px-3 py-2 text-[12px] text-ink-secondary">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-tidal" aria-hidden="true" />
              <span>
                <strong>Cakupan aktif ({scope}):</strong>{" "}
                {activeRow
                  ? `${formatNumberId(activeRow.denominator_units)} unit (${formatAreaHa(activeRow.denominator_ha)})`
                  : `${formatNumberId(baselineRow.denominator_units)} unit (${formatAreaHa(baselineRow.denominator_ha)})`}
                . Jangan samakan penyebut{" "}
                <span className="font-mono">FIXED_ADEQUATE (733)</span> dengan baseline{" "}
                <span className="font-mono">BASE_ADEQUATE (756)</span>.
              </span>
            </div>
          </div>

          {loading ? (
            <div className="rounded-md border border-ocean/12 p-6">
              <LoadingSkeleton label={`Memuat shard skenario ${resolvedScenarioId}...`} lines={4} />
            </div>
          ) : errorMsg ? (
            <ErrorState
              title={`Gagal memuat ${resolvedScenarioId}`}
              message={errorMsg}
              onRetry={() => setRetryTick((t) => t + 1)}
            />
          ) : activeRow ? (
            <div className="space-y-4">
              {/* Summary Change Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-md border border-ocean/12 bg-cloud/70 p-3">
                  <div className="text-[12px] text-ink-secondary">Unit SMR Berubah vs Baseline</div>
                  <div
                    data-testid="scenario-smr-changed-units"
                    className="mt-1 font-mono text-panel font-bold text-ink smr-tabular"
                  >
                    {formatNumberId(activeRow.SMR23_changed_vs_base_units)} unit
                  </div>
                  <div className="font-mono text-[12px] text-ink-secondary">
                    {formatAreaHa(activeRow.SMR23_changed_vs_base_ha)} (luas terpotong)
                  </div>
                </div>
                <div className="rounded-md border border-ocean/12 bg-cloud/70 p-3">
                  <div className="text-[12px] text-ink-secondary">Selisih GMW23 vs SMR23</div>
                  <div className="mt-1 font-mono text-panel font-bold text-ink smr-tabular">
                    {formatNumberId(activeRow.GMW23_vs_SMR23_units)} /{" "}
                    {formatNumberId(activeRow.denominator_units)}
                  </div>
                  <div className="font-mono text-[12px] text-ink-secondary">
                    {formatAreaHa(activeRow.GMW23_vs_SMR23_ha)} ({formatPercentId(activeRow.GMW23_vs_SMR23_pct, 2)} unit)
                  </div>
                </div>
                <div className="rounded-md border border-ocean/12 bg-cloud/70 p-3">
                  <div className="text-[12px] text-ink-secondary">Selisih CGMD23 vs SMR23</div>
                  <div className="mt-1 font-mono text-panel font-bold text-ink smr-tabular">
                    {formatNumberId(activeRow.CGMD23_vs_SMR23_units)} /{" "}
                    {formatNumberId(activeRow.denominator_units)}
                  </div>
                  <div className="font-mono text-[12px] text-ink-secondary">
                    {formatAreaHa(activeRow.CGMD23_vs_SMR23_ha)} ({formatPercentId(activeRow.CGMD23_vs_SMR23_pct, 2)} unit)
                  </div>
                </div>
              </div>

              {viewMode === "chart" ? (
                <div className="space-y-3 rounded-md border border-ocean/12 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-support">
                    <span className="font-bold text-ink">
                      Perbandingan Distribusi 5 Kategori ({formatNumberId(activeRow.denominator_units)} unit · {formatAreaHa(activeRow.denominator_ha)})
                    </span>
                    <span className="text-[12px] text-ink-secondary">
                      Baseline ({meta.baselineScenarioId}) → {resolvedScenarioId}
                    </span>
                  </div>
                  {CATEGORY_ORDER.map((cat) => {
                    const catMeta = SCREENING_CATEGORIES[cat];
                    const baseVal = baselineRow[cat];
                    const activeVal = activeRow[cat];
                    const delta = activeVal - baseVal;
                    const basePct = (baseVal / Math.max(1, baselineRow.denominator_units)) * 100;
                    const activePct = (activeVal / Math.max(1, activeRow.denominator_units)) * 100;

                    return (
                      <div key={cat} className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-support">
                          <span className="inline-flex items-center gap-2 font-semibold text-ink">
                            <span
                              aria-hidden="true"
                              className="h-3 w-3 rounded-[3px]"
                              style={{
                                backgroundColor: catMeta.swatchHex,
                                border: catMeta.borderHex
                                  ? `1px solid ${catMeta.borderHex}`
                                  : "1px solid rgba(16,47,58,0.22)",
                              }}
                            />
                            <span>{catMeta.labelId}</span>
                          </span>
                          <span className="font-mono text-[13px] text-ink smr-tabular">
                            {formatNumberId(baseVal)} →{" "}
                            <strong className="text-tidal-deep">{formatNumberId(activeVal)}</strong>{" "}
                            unit{" "}
                            <span
                              className={cn(
                                "ml-1 rounded-xs px-1.5 py-0.5 text-[11px] font-bold",
                                delta === 0
                                  ? "bg-cloud text-ink-secondary"
                                  : delta > 0
                                  ? "bg-[#EEF7F4] text-[#195446]"
                                  : "bg-[#FCF7EC] text-[#6E4E12]"
                              )}
                            >
                              {formatSignedInt(delta)}
                            </span>
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                          <div className="flex items-center gap-2">
                            <span className="w-16 shrink-0 font-mono text-[11px] text-ink-secondary">
                              {meta.baselineScenarioId}
                            </span>
                            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ocean/10">
                              <div
                                className="h-full rounded-full opacity-60"
                                style={{
                                  width: `${Math.max(baseVal > 0 ? 1.5 : 0, basePct)}%`,
                                  backgroundColor: catMeta.swatchHex,
                                }}
                              />
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="w-16 shrink-0 font-mono text-[11px] font-bold text-ink">
                              {resolvedScenarioId}
                            </span>
                            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ocean/10">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.max(activeVal > 0 ? 1.5 : 0, activePct)}%`,
                                  backgroundColor: catMeta.swatchHex,
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Tabel perbandingan kategori baseline vs skenario terpilih"
                  className="overflow-x-auto rounded-md border border-ocean/12 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
                >
                  <table className="w-full min-w-[520px] border-collapse text-left text-support">
                    <caption className="sr-only">
                      Tabel perbandingan kategori baseline {meta.baselineScenarioId} vs skenario {resolvedScenarioId}
                    </caption>
                    <thead>
                      <tr className="border-b border-ocean/14 bg-cloud text-[12px] font-semibold text-ink">
                        <th className="px-3 py-2">Kategori Skrining</th>
                        <th className="px-3 py-2 text-right font-mono">{meta.baselineScenarioId} (unit)</th>
                        <th className="px-3 py-2 text-right font-mono">{resolvedScenarioId} (unit)</th>
                        <th className="px-3 py-2 text-right font-mono">Selisih (unit)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {CATEGORY_ORDER.map((cat) => {
                        const baseVal = baselineRow[cat];
                        const activeVal = activeRow[cat];
                        return (
                          <tr key={cat} className="border-b border-ocean/10 last:border-none">
                            <td className="px-3 py-2 font-medium text-ink">
                              {SCREENING_CATEGORIES[cat].labelId}
                            </td>
                            <td className="px-3 py-2 text-right font-mono smr-tabular">
                              {formatNumberId(baseVal)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold text-ink smr-tabular">
                              {formatNumberId(activeVal)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono smr-tabular">
                              {formatSignedInt(activeVal - baseVal)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </section>

      {/* 3. One-at-a-Time (OAT) Sensitivity Analysis & Temporal Ranges */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm lg:col-span-8">
          <div className="space-y-1">
            <h3 className="text-panel font-bold text-ink">
              Analisis Sensitivitas Satu-per-Satu (One-at-a-Time · 11 Skenario)
            </h3>
            <p className="text-support text-ink-secondary">
              Mengukur berapa unit SMR yang berubah dibanding baseline ({meta.baselineScenarioId}) pada seluruh wilayah (penyebut <span className="font-mono">ALL = 792</span> unit / <span className="font-mono">6.181,68 ha</span>) ketika tepat satu parameter diubah. Klik baris untuk memuat skenario di atas.
            </p>
          </div>

          <div className="space-y-2">
            {meta.oneAtATime.map((row) => {
              const selected = row.scenario_id === resolvedScenarioId;
              const widthPct = (row.SMR23_changed_vs_base_units / maxOatChanged) * 100;
              return (
                <button
                  key={row.scenario_id}
                  type="button"
                  onClick={() => applyScenarioById(row.scenario_id)}
                  className={cn(
                    "flex w-full flex-col gap-1.5 rounded-md border px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal sm:flex-row sm:items-center sm:gap-3",
                    selected
                      ? "border-tidal bg-cloud"
                      : "border-ocean/10 bg-white hover:border-ocean/25 hover:bg-cloud/40"
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2 sm:w-64 sm:shrink-0">
                    <span className="font-mono text-support font-bold text-ink">
                      {row.scenario_id}
                      {row.is_baseline ? " (Base)" : ""}
                    </span>
                    <span className="font-mono text-[12px] text-ink-secondary">
                      mp={row.min_pixels} · f={Math.round(row.fraction * 100)}% · agr={Math.round(row.agreement * 100)}% · {row.temporal === "REQUIRED_2025" ? "2025" : row.temporal === "OPTIONAL_2025_PRESENCE" ? "Ops25" : "2023"}
                    </span>
                  </div>
                  <div className="flex flex-1 items-center gap-3">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ocean/10">
                      <div
                        className="h-full rounded-full bg-tidal"
                        style={{
                          width: `${row.SMR23_changed_vs_base_units > 0 ? Math.max(3, widthPct) : 0}%`,
                        }}
                      />
                    </div>
                    <span className="w-36 shrink-0 text-right font-mono text-[12px] font-semibold text-ink smr-tabular">
                      {formatNumberId(row.SMR23_changed_vs_base_units)} unit ({formatAreaHa(row.SMR23_changed_vs_base_ha)})
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fixed Scope Stability Classes & Temporal Mode Ranges */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
            <h3 className="text-panel font-bold text-ink">Ringkasan Kelas Stabilitas (792 Unit)</h3>
            <ul className="mt-3 space-y-2 text-support">
              {meta.stabilitySummary.map((st) => (
                <li
                  key={st.stability_class}
                  className="flex items-center justify-between gap-2 rounded-xs bg-cloud px-3 py-2"
                >
                  <span className="font-mono text-[12px] font-bold text-ink">
                    {st.stability_class}
                  </span>
                  <span className="font-mono text-[12px] text-ink-secondary smr-tabular">
                    {formatNumberId(st.units)} unit · {formatAreaHa(st.unit_area_ha)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
            <h3 className="text-panel font-bold text-ink">Rentang Habitat &amp; Pergeseran per Mode Temporal</h3>
            <p className="mt-1 text-[12px] text-ink-secondary">
              Rentang pada cakupan tetap <span className="font-mono">FIXED_ADEQUATE (733)</span>.
            </p>
            <div className="mt-3 space-y-2.5 text-[12px]">
              {meta.fixedScopeRanges.map((fr) => (
                <div key={fr.temporal} className="rounded-xs border border-ocean/12 p-2.5">
                  <div className="font-mono font-bold text-ink">{fr.temporal}</div>
                  <div className="mt-1 text-ink-secondary">
                    Unit habitat:{" "}
                    <span className="font-mono font-semibold text-ink">
                      {formatNumberId(fr.habitat_min)}–{formatNumberId(fr.habitat_max)}
                    </span>{" "}
                    · Beda GMW:{" "}
                    <span className="font-mono font-semibold text-ink">
                      {formatPercentId(fr.gmw_change_min, 2)}–{formatPercentId(fr.gmw_change_max, 2)}
                    </span>{" "}
                    · Beda CGMD:{" "}
                    <span className="font-mono font-semibold text-ink">
                      {formatPercentId(fr.cgmd_change_min, 2)}–{formatPercentId(fr.cgmd_change_max, 2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
