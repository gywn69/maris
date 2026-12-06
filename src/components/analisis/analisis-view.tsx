"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Info, Layers, SlidersHorizontal, SplitSquareHorizontal } from "lucide-react";
import { MultiscaleRobustnessPanel } from "@/components/analisis/multiscale-robustness-panel";
import { SensitivityExplorer } from "@/components/analisis/sensitivity-explorer";
import {
  ModelComparisonChart,
  type ModelComparisonRow,
} from "@/components/charts/model-comparison-chart";
import { TransitionMatrixGrid } from "@/components/charts/transition-matrix-grid";
import {
  AccessibleTabs,
  AccessibleTabsContent,
  AccessibleTabsList,
  AccessibleTabsTrigger,
} from "@/components/ui/accessible-tabs";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { Metric } from "@/components/ui/metric";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SourceMetadata } from "@/components/ui/source-metadata";
import type {
  AnalisisPageData,
  BenchmarkScope,
  Stage6f3Protocol,
} from "@/lib/data/analytical";
import { formatAreaHa, formatNumberId, formatPercentId } from "@/lib/formatters";
import {
  MODEL_LABELS_ID,
  ScenarioIdSchema,
  ScenarioScopeSchema,
  type ScenarioScope,
  type ScreeningModel,
  type VillageFilter,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";

type ModelPairKey = "GMW23__SMR23" | "CGMD23__SMR23" | "GMW23__CGMD23";

const PAIR_CONFIG: Record<
  ModelPairKey,
  { from: ScreeningModel; to: ScreeningModel; label: string }
> = {
  GMW23__SMR23: {
    from: "GMW23",
    to: "SMR23",
    label: "GMW 2023 vs SMR",
  },
  CGMD23__SMR23: {
    from: "CGMD23",
    to: "SMR23",
    label: "CGMD 2023 vs SMR",
  },
  GMW23__CGMD23: {
    from: "GMW23",
    to: "CGMD23",
    label: "GMW 2023 vs CGMD 2023",
  },
};

const SCOPE_OPTIONS: ReadonlyArray<{ value: BenchmarkScope; label: string }> = [
  { value: "COMMON_ADEQUATE", label: "Data Cukup Bersama (756)" },
  { value: "ALL", label: "Seluruh Wilayah (792)" },
];

const VILLAGE_OPTIONS: ReadonlyArray<{ value: VillageFilter; label: string }> = [
  { value: "ALL", label: "Semua Wilayah" },
  { value: "Kuala Karang", label: "Kuala Karang" },
  { value: "Tanjung Bunga", label: "Tanjung Bunga" },
];

const METRIC_OPTIONS: ReadonlyArray<{ value: "units" | "area"; label: string }> = [
  { value: "units", label: "Berbasis Unit" },
  { value: "area", label: "Berbasis Luas (ha)" },
];

const PAIR_OPTIONS: ReadonlyArray<{ value: ModelPairKey; label: string }> = [
  { value: "GMW23__SMR23", label: "GMW23 → SMR23" },
  { value: "CGMD23__SMR23", label: "CGMD23 → SMR23" },
  { value: "GMW23__CGMD23", label: "GMW23 → CGMD23" },
];

type AnalisisTabKey = "model" | "sensitivitas" | "multiskala";

export function AnalisisView({ data }: { data: AnalisisPageData }) {
  const [activeTab, setActiveTab] = React.useState<AnalisisTabKey>("model");
  const [urlScenarioId, setUrlScenarioId] = React.useState<string | null>(null);
  const [urlScenarioScope, setUrlScenarioScope] = React.useState<ScenarioScope>("FIXED_ADEQUATE");
  const [urlProtocol, setUrlProtocol] = React.useState<Stage6f3Protocol>("ABSOLUTE");
  const [urlHydrated, setUrlHydrated] = React.useState(false);

  const [scope, setScope] = React.useState<BenchmarkScope>("COMMON_ADEQUATE");
  const [desa, setDesa] = React.useState<VillageFilter>("ALL");
  const [metricMode, setMetricMode] = React.useState<"units" | "area">("units");
  const [selectedPair, setSelectedPair] = React.useState<ModelPairKey>("GMW23__SMR23");

  const {
    manifestMeta,
    adequateComparisons756,
    assetReviewUnion,
    categorySummary,
    changeSummary,
    nonZeroTransitions,
    sensitivityMeta,
    multiscaleData,
  } = data;

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const tabParam = sp.get("tab");
    if (tabParam === "sensitivitas" || tabParam === "multiskala" || tabParam === "model") {
      setActiveTab(tabParam);
    }
    const scRes = ScenarioIdSchema.safeParse(sp.get("scenario"));
    if (scRes.success) {
      setUrlScenarioId(scRes.data);
    }
    const scopeRes = ScenarioScopeSchema.safeParse(sp.get("scope"));
    if (scopeRes.success) {
      setUrlScenarioScope(scopeRes.data);
    }
    const protParam = sp.get("protocol")?.toUpperCase();
    if (protParam === "RELATIVE") {
      setUrlProtocol("RELATIVE");
    }
    setUrlHydrated(true);
  }, []);

  React.useEffect(() => {
    if (!urlHydrated || typeof window === "undefined") return;
    const sp = new URLSearchParams();
    if (activeTab !== "model") sp.set("tab", activeTab);
    if (activeTab === "sensitivitas") {
      if (urlScenarioId && urlScenarioId !== sensitivityMeta.baselineScenarioId) {
        sp.set("scenario", urlScenarioId);
      }
      if (urlScenarioScope !== "FIXED_ADEQUATE") {
        sp.set("scope", urlScenarioScope);
      }
    }
    if (activeTab === "multiskala" && urlProtocol !== "ABSOLUTE") {
      sp.set("protocol", urlProtocol.toLowerCase());
    }
    const qs = sp.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [
    urlHydrated,
    activeTab,
    urlScenarioId,
    urlScenarioScope,
    urlProtocol,
    sensitivityMeta.baselineScenarioId,
  ]);

  const filteredCategoryRows: ModelComparisonRow[] = React.useMemo(
    () =>
      categorySummary
        .filter((r) => r.scope === scope && r.desa === desa)
        .map((r) => ({
          model: r.model,
          category: r.category,
          units: r.units,
          unitAreaHa: r.unit_area_ha,
          unitShare: r.unit_share,
          areaShare: r.area_share,
        })),
    [categorySummary, scope, desa]
  );

  const pairMeta = PAIR_CONFIG[selectedPair];

  const activeChangeRow = React.useMemo(
    () =>
      changeSummary.find(
        (c) =>
          c.scope === scope &&
          c.desa === desa &&
          c.from_model === pairMeta.from &&
          c.to_model === pairMeta.to
      ) ?? null,
    [changeSummary, scope, desa, pairMeta.from, pairMeta.to]
  );

  const denominatorUnits = activeChangeRow?.denominator_units ?? (scope === "COMMON_ADEQUATE" ? 756 : 792);
  const denominatorAreaHa = activeChangeRow?.denominator_area_ha ?? (scope === "COMMON_ADEQUATE" ? 6172.24848 : 6181.677464);

  const activeTransitions = React.useMemo(
    () =>
      nonZeroTransitions.filter(
        (t) =>
          t.scope === scope &&
          t.desa === desa &&
          t.from_model === pairMeta.from &&
          t.to_model === pairMeta.to
      ),
    [nonZeroTransitions, scope, desa, pairMeta.from, pairMeta.to]
  );

  const adequateAgreementPct = (adequateComparisons756.all_three_agree_adequate_units / 756) * 100;

  return (
    <div className="min-w-0 w-full space-y-6 py-2">
      {/* Editorial Header & Methodological Guardrail */}
      <section className="rounded-lg border border-ocean/14 bg-white p-6 shadow-glass-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <EvidenceStatus
                tone="technical_pass"
                label="Stage 6D & 6F.1 · Penyebut Data Cukup: 756 Unit"
              />
              <EvidenceStatus tone="hold" label="Validasi Akurasi Independen: HOLD" />
            </div>
            <h1 className="text-page font-bold text-ink">
              Analisis Spasial: Perbandingan Model Skrining (GMW 2023, CGMD 2023, SMR)
            </h1>
            <p className="max-w-3xl text-body leading-relaxed text-ink-secondary">
              Evaluasi kesesuaian dan pergeseran kategori antarproduk mangrove 2023 pada grid baseline 300 m. Perbandingan ini mengukur konsistensi relatif antarmodel pada gerbang temporal bersama, bukan menguji kebenaran ekologi di lapangan.
            </p>
          </div>

          <Button variant="primary" size="md" asChild>
            <Link
              href={`/peta?compare=1&compareTab=model&compareLayout=swipe&leftModel=${pairMeta.from}&rightModel=${pairMeta.to}${
                desa !== "ALL" ? `&desa=${encodeURIComponent(desa)}` : ""
              }`}
            >
              <SplitSquareHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Buka Perbandingan Peta</span>
            </Link>
          </Button>
        </div>

        <div
          role="note"
          className="mt-4 flex items-start gap-3 rounded-md border border-ocean/18 bg-cloud px-4 py-3 text-support text-ink-secondary"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-tidal-deep" aria-hidden="true" />
          <div className="space-y-1 leading-relaxed">
            <p>
              <strong className="text-ink">Dukungan temporal bersama &amp; batas interpretasi:</strong>{" "}
              Ketiga model (<strong>Model GMW 2023</strong>, <strong>Model CGMD 2023</strong>, dan{" "}
              <strong>SMR gabungan bukti</strong>) berbagi gerbang keberadaan{" "}
              <strong className="text-ink">GMW 2025</strong> tingkat unit serta masker piksel valid bersama 30 m.
            </p>
            <p>
              <strong className="text-ink">Kesesuaian antarmodel bukan bukti akurasi independen.</strong>{" "}
              Tanpa sampel rujukan lapangan yang terverifikasi secara independen, perbandingan ini tidak menetapkan produk mana yang lebih tepat secara ekologis.
            </p>
          </div>
        </div>
      </section>

      <AccessibleTabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as AnalisisTabKey)}
        className="space-y-5"
      >
        <AccessibleTabsList className="w-full flex-wrap justify-start">
          <AccessibleTabsTrigger value="model">
            Perbandingan Model (Stage 6F.1 · 756 Unit)
          </AccessibleTabsTrigger>
          <AccessibleTabsTrigger value="sensitivitas">
            Sensitivitas 243 Skenario (Stage 6F.2)
          </AccessibleTabsTrigger>
          <AccessibleTabsTrigger value="multiskala">
            Ketangguhan Multiskala &amp; MAUP (Stage 6F.3)
          </AccessibleTabsTrigger>
        </AccessibleTabsList>

        <AccessibleTabsContent value="model" className="space-y-6">

      {/* Golden Stage 6F.1 Adequate Scope Strip (756 units) */}
      <section aria-label="Ringkasan Metrik Patokan Stage 6F.1 (Cakupan Memadai 756 Unit)" className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-panel font-bold text-ink">
            Ringkasan Perbandingan Pada Cakupan Data Cukup Bersama (756 Unit · 6.172,25 ha)
          </h2>
          <span className="font-mono text-support text-ink-secondary smr-tabular">
            36 fragmen batas berdata belum cukup dipisahkan dari penyebut perbandingan model
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-lg border border-ocean/14 bg-white p-4 shadow-glass-sm">
            <Metric
              label="Kesesuaian 3 Model"
              value={`${formatNumberId(adequateComparisons756.all_three_agree_adequate_units)} / 756`}
              unit="unit"
              qualifier={`${formatPercentId(adequateAgreementPct)} unit sama di ketiga model; ${formatNumberId(adequateComparisons756.any_model_differs_adequate_units)} unit berbeda`}
            />
          </div>

          <button
            type="button"
            onClick={() => setSelectedPair("GMW23__SMR23")}
            aria-pressed={selectedPair === "GMW23__SMR23"}
            className={cn(
              "rounded-lg border bg-white p-4 text-left shadow-glass-sm transition-colors focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal",
              selectedPair === "GMW23__SMR23"
                ? "border-tidal ring-1 ring-tidal"
                : "border-ocean/14 hover:border-ocean/35"
            )}
          >
            <Metric
              label="GMW23 vs SMR23"
              value={`${formatNumberId(adequateComparisons756.GMW23_vs_SMR23.changed_units)} / 756`}
              unit="unit berbeda"
              qualifier={`${formatPercentId(
                adequateComparisons756.GMW23_vs_SMR23.changed_unit_pct
              )} unit · ${formatAreaHa(adequateComparisons756.GMW23_vs_SMR23.changed_area_ha, {
                areaType: "unit",
              })}`}
            />
          </button>

          <button
            type="button"
            onClick={() => setSelectedPair("CGMD23__SMR23")}
            aria-pressed={selectedPair === "CGMD23__SMR23"}
            className={cn(
              "rounded-lg border bg-white p-4 text-left shadow-glass-sm transition-colors focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal",
              selectedPair === "CGMD23__SMR23"
                ? "border-tidal ring-1 ring-tidal"
                : "border-ocean/14 hover:border-ocean/35"
            )}
          >
            <Metric
              label="CGMD23 vs SMR23"
              value={`${formatNumberId(adequateComparisons756.CGMD23_vs_SMR23.changed_units)} / 756`}
              unit="unit berbeda"
              qualifier={`${formatPercentId(
                adequateComparisons756.CGMD23_vs_SMR23.changed_unit_pct
              )} unit · ${formatAreaHa(adequateComparisons756.CGMD23_vs_SMR23.changed_area_ha, {
                areaType: "unit",
              })}`}
            />
          </button>

          <button
            type="button"
            onClick={() => setSelectedPair("GMW23__CGMD23")}
            aria-pressed={selectedPair === "GMW23__CGMD23"}
            className={cn(
              "rounded-lg border bg-white p-4 text-left shadow-glass-sm transition-colors focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal",
              selectedPair === "GMW23__CGMD23"
                ? "border-tidal ring-1 ring-tidal"
                : "border-ocean/14 hover:border-ocean/35"
            )}
          >
            <Metric
              label="GMW23 vs CGMD23"
              value={`${formatNumberId(adequateComparisons756.GMW23_vs_CGMD23.changed_units)} / 756`}
              unit="unit berbeda"
              qualifier={`${formatPercentId(
                adequateComparisons756.GMW23_vs_CGMD23.changed_unit_pct
              )} unit · ${formatAreaHa(adequateComparisons756.GMW23_vs_CGMD23.changed_area_ha, {
                areaType: "unit",
              })}`}
            />
          </button>

          <div className="rounded-lg border border-ocean/14 bg-white p-4 shadow-glass-sm">
            <Metric
              label="Gabungan vs Irisan Aset"
              value={`${formatNumberId(assetReviewUnion.smr_total)} / ${formatNumberId(
                assetReviewUnion.both_gmw_and_cgmd
              )}`}
              unit="unit"
              qualifier={`${formatNumberId(assetReviewUnion.smr_total)} gabungan SMR; ${formatNumberId(
                assetReviewUnion.both_gmw_and_cgmd
              )} irisan GMW∩CGMD; +${formatNumberId(
                assetReviewUnion.cgmd_only_not_flagged_by_gmw
              )} CGMD saja; +${formatNumberId(assetReviewUnion.gmw_only_not_flagged_by_cgmd)} GMW saja`}
            />
          </div>
        </div>
      </section>

      {/* Interactive Filter Toolbar */}
      <section
        aria-label="Pengaturan Cakupan, Wilayah, dan Basis Metrik"
        className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-ocean/14 bg-white px-5 py-4 shadow-glass-sm"
      >
        <SegmentedControl
          label="Cakupan Penyebut"
          value={scope}
          onValueChange={setScope}
          options={SCOPE_OPTIONS}
        />
        <SegmentedControl
          label="Wilayah Kajian"
          value={desa}
          onValueChange={setDesa}
          options={VILLAGE_OPTIONS}
        />
        <SegmentedControl
          label="Basis Metrik"
          value={metricMode}
          onValueChange={setMetricMode}
          options={METRIC_OPTIONS}
        />
      </section>

      {/* Section A: Category Distribution by Model */}
      <ModelComparisonChart
        rows={filteredCategoryRows}
        scope={scope}
        desa={desa}
        metricMode={metricMode}
        denominatorUnits={denominatorUnits}
        denominatorAreaHa={denominatorAreaHa}
      />

      {/* Section B: Pairwise Disagreement & Transition Matrix */}
      <section aria-label="Pemilihan Pasangan Model dan Matriks Transisi" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-ocean/14 bg-white px-5 py-4 shadow-glass-sm">
          <SegmentedControl
            label="Pasangan Perbandingan Berpasangan"
            value={selectedPair}
            onValueChange={setSelectedPair}
            options={PAIR_OPTIONS}
          />

          {activeChangeRow ? (
            <div className="flex flex-wrap items-center gap-4 text-support">
              <div>
                <div className="font-semibold text-ink-secondary">Unit Berbeda Kategori</div>
                <div className="font-mono font-bold text-ink smr-tabular">
                  {formatNumberId(activeChangeRow.changed_units)} /{" "}
                  {formatNumberId(activeChangeRow.denominator_units)} unit (
                  {formatPercentId(activeChangeRow.changed_unit_share * 100)})
                </div>
              </div>
              <div>
                <div className="font-semibold text-ink-secondary">Luas Unit Terpotong Berbeda</div>
                <div className="font-mono font-bold text-ink smr-tabular">
                  {formatNumberId(activeChangeRow.changed_unit_area_ha, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  /{" "}
                  {formatNumberId(activeChangeRow.denominator_area_ha, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  ha ({formatPercentId(activeChangeRow.changed_area_share * 100)})
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <TransitionMatrixGrid
          fromModel={pairMeta.from}
          toModel={pairMeta.to}
          scope={scope}
          desa={desa}
          metricMode={metricMode}
          denominatorUnits={denominatorUnits}
          denominatorAreaHa={denominatorAreaHa}
          transitions={activeTransitions}
        />
      </section>

      {/* Section C: Asset-Review Union vs Overlap + Phase 6 Scope Note */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-panel font-bold text-ink">
                Mengapa SMR Menandai 28 Unit Pemeriksaan Aset (Bukan 14)?
              </h2>
              <p className="text-support text-ink-secondary">
                Gabungan bukti SMR menyatukan temuan tumpang tindih aset dari GMW 2023 dan CGMD 2023 agar sinyal yang hanya tertangkap satu produk tidak terlewat sebelum verifikasi lapangan.
              </p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/verifikasi">
                <Layers className="h-4 w-4" aria-hidden="true" />
                <span>Tinjau 28 Unit di Verifikasi</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <div
            aria-label="Komposisi 28 unit gabungan pemeriksaan aset"
            className="flex h-5 w-full overflow-hidden rounded-full border border-ocean/18"
          >
            <div
              style={{ width: `${(assetReviewUnion.both_gmw_and_cgmd / assetReviewUnion.smr_total) * 100}%` }}
              className="bg-[#A94343]"
              title={`Irisan bersama GMW23 & CGMD23: ${assetReviewUnion.both_gmw_and_cgmd} unit`}
            />
            <div
              style={{
                width: `${
                  (assetReviewUnion.cgmd_only_not_flagged_by_gmw / assetReviewUnion.smr_total) * 100
                }%`,
              }}
              className="bg-[#58A68C]"
              title={`Hanya ditandai CGMD23 (terlewat GMW23): ${assetReviewUnion.cgmd_only_not_flagged_by_gmw} unit`}
            />
            <div
              style={{
                width: `${
                  (assetReviewUnion.gmw_only_not_flagged_by_cgmd / assetReviewUnion.smr_total) * 100
                }%`,
              }}
              className="bg-[#3C6E7C]"
              title={`Hanya ditandai GMW23 (terlewat CGMD23): ${assetReviewUnion.gmw_only_not_flagged_by_cgmd} unit`}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-[#A94343]/30 bg-[#FCF1F1] p-3">
              <div className="text-support font-bold text-[#732424]">Irisan Bersama (Overlap)</div>
              <div className="mt-1 font-mono text-panel font-bold text-[#732424] smr-tabular">
                {formatNumberId(assetReviewUnion.both_gmw_and_cgmd)} unit
              </div>
              <p className="mt-1 text-support text-ink-secondary">
                Ditandai oleh GMW 2023 dan CGMD 2023 sekaligus.
              </p>
            </div>
            <div className="rounded-md border border-[#2D806C]/30 bg-[#EEF7F4] p-3">
              <div className="text-support font-bold text-[#195446]">Tertangkap CGMD23 Saja</div>
              <div className="mt-1 font-mono text-panel font-bold text-[#195446] smr-tabular">
                {formatNumberId(assetReviewUnion.cgmd_only_not_flagged_by_gmw)} unit
              </div>
              <p className="mt-1 text-support text-ink-secondary">
                Tidak terflag sebagai aset pada model tunggal GMW23.
              </p>
            </div>
            <div className="rounded-md border border-ocean/20 bg-cloud p-3">
              <div className="text-support font-bold text-ink">Tertangkap GMW23 Saja</div>
              <div className="mt-1 font-mono text-panel font-bold text-ink smr-tabular">
                {formatNumberId(assetReviewUnion.gmw_only_not_flagged_by_cgmd)} unit
              </div>
              <p className="mt-1 text-support text-ink-secondary">
                Tidak terflag sebagai aset pada model tunggal CGMD23.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
            <h2 className="text-panel font-bold text-ink">Definisi Tiga Model &amp; Batas Tahap</h2>
            <ul className="mt-3 space-y-2 text-support leading-relaxed text-ink-secondary">
              {(["SMR23", "GMW23", "CGMD23"] as const).map((m) => (
                <li key={m}>
                  <strong className="text-ink">{MODEL_LABELS_ID[m].label}:</strong>{" "}
                  {MODEL_LABELS_ID[m].note}.
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2 rounded-xs border border-ocean/12 bg-cloud px-3 py-2.5 text-support text-ink-secondary">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveTab("sensitivitas")}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Jelajahi 243 Skenario (Stage 6F.2)</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveTab("multiskala")}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Buka Multiskala 150/300/600 m (Stage 6F.3)</span>
              </Button>
            </div>
          </div>

          <SourceMetadata
            datasetVersion={manifestMeta.datasetVersion}
            releaseDate={manifestMeta.releaseDate}
            authoritativeCrs={manifestMeta.authoritativeCrs}
          />
        </div>
      </section>
        </AccessibleTabsContent>

        <AccessibleTabsContent value="sensitivitas" className="space-y-6">
          <SensitivityExplorer
            key={urlHydrated ? "sens-hyd" : "sens-ssr"}
            meta={sensitivityMeta}
            initialScenarioId={urlScenarioId}
            initialScope={urlScenarioScope}
            onScenarioChange={(scId, scScope) => {
              setUrlScenarioId(scId);
              setUrlScenarioScope(scScope);
            }}
          />
        </AccessibleTabsContent>

        <AccessibleTabsContent value="multiskala" className="space-y-6">
          <MultiscaleRobustnessPanel
            key={urlHydrated ? "ms-hyd" : "ms-ssr"}
            data={multiscaleData}
            initialProtocol={urlProtocol}
            onProtocolChange={setUrlProtocol}
          />
        </AccessibleTabsContent>
      </AccessibleTabs>
    </div>
  );
}
