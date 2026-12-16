"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calculator,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Layers,
  ShieldAlert,
} from "lucide-react";
import { VerificationBreakevenCard } from "@/components/ekonomi/verification-breakeven-card";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { SourceMetadata } from "@/components/ui/source-metadata";
import type { EconomyContextRow, EkonomiPageData } from "@/lib/data/analytical";
import {
  computeConditionalRiceGross,
  computeScaleInflationRatio,
  type SupportedActiveFraction,
} from "@/lib/economy/calculations";
import { formatCurrencyIdr, formatNumberId, humanizePublicCopy } from "@/lib/formatters";
import { MAP_CATEGORY_LABELS_ID } from "@/lib/geo/map-labels";
import type { ScreeningCategory } from "@/lib/schemas";
import { cn } from "@/lib/utils";

interface ContextPreset {
  key: string;
  label: string;
  noteId: string;
  mapHref: string;
  row: EconomyContextRow | null;
}

const FRACTION_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "0.25", label: "25% Aktif (f = 0,25)" },
  { value: "0.5", label: "50% Aktif (f = 0,50)" },
  { value: "1", label: "100% Aktif (f = 1,00)" },
];

type AdvancedScenarioKey = "konservatif" | "moderat" | "optimis";

const ADVANCED_SCENARIOS: Record<
  AdvancedScenarioKey,
  {
    label: string;
    costRatio: number;
    discountRate: number;
    horizonYears: number;
    protectionShare: number;
    programCostIdr: number;
    noteId: string;
  }
> = {
  konservatif: {
    label: "Konservatif",
    costRatio: 0.55,
    discountRate: 0.08,
    horizonYears: 5,
    protectionShare: 0.4,
    programCostIdr: 45_000_000,
    noteId: "Biaya produksi 55%, diskonto 8%/thn, horizon 5 tahun, efektivitas perlindungan 40%.",
  },
  moderat: {
    label: "Moderat (Demo)",
    costRatio: 0.42,
    discountRate: 0.06,
    horizonYears: 5,
    protectionShare: 0.6,
    programCostIdr: 35_000_000,
    noteId: "Biaya produksi 42%, diskonto 6%/thn, horizon 5 tahun, efektivitas perlindungan 60%.",
  },
  optimis: {
    label: "Optimis",
    costRatio: 0.32,
    discountRate: 0.05,
    horizonYears: 10,
    protectionShare: 0.75,
    programCostIdr: 30_000_000,
    noteId: "Biaya produksi 32%, diskonto 5%/thn, horizon 10 tahun, efektivitas perlindungan 75%.",
  },
};

const ADVANCED_SCENARIO_OPTIONS: ReadonlyArray<{ value: AdvancedScenarioKey; label: string }> = [
  { value: "konservatif", label: "Konservatif" },
  { value: "moderat", label: "Moderat (Demo)" },
  { value: "optimis", label: "Optimis" },
];

const DEMO_COASTAL_LBS_HA = 12.5;
const SUPPORTED_FRACTIONS: readonly SupportedActiveFraction[] = [0.25, 0.5, 1];

export function EkonomiView({ data }: { data: EkonomiPageData }) {
  const {
    manifestMeta,
    formulaContract,
    totalMappedLbsHa,
    conditionalGrossTotalsIdr,
    economyByVillageCategory,
    modelEconomyComparison,
    additionalAssetReviewEconomy,
    scaleEconomyContext,
    incrementalVerificationBreakEven,
    baselineParametersFrozen,
    sourceManifestFrozen,
  } = data;

  const presets: ContextPreset[] = React.useMemo(() => {
    const findVC = (desa: string, category: string) =>
      economyByVillageCategory.find((r) => r.desa === desa && r.category === category) ?? null;
    const findScale = (scaleM: number) =>
      scaleEconomyContext.find((r) => r.scale_m === scaleM) ?? null;
    const findModel = (model: string, category: string) =>
      modelEconomyComparison.find((r) => r.model === model && r.category === category) ?? null;

    return [
      {
        key: "smr_300_asset",
        label: "Baseline SMR 300 m · Periksa Lahan Produktif (28 unit)",
        noteId:
          "6 dari 28 unit lahan produktif SMR 300 m beririsan dengan poligon sawah baku (LBS BIG) di Tanjung Bunga (9,021485 ha).",
        mapHref: "/peta?scale=300&model=SMR23&category=ASSET_REVIEW&assets=1",
        row: findVC("ALL", "ASSET_REVIEW"),
      },
      {
        key: "all_300",
        label: "Seluruh Wilayah Kajian 300 m (792 unit · 59 unit ber-LBS)",
        noteId:
          "Seluruh 231,218842 ha LBS terpetakan berada di Desa Tanjung Bunga; peta rujukan belum membuktikan sawah aktif.",
        mapHref: "/peta?scale=300&assets=1",
        row: findVC("ALL", "ALL"),
      },
      {
        key: "tb_all",
        label: "Desa Tanjung Bunga · Seluruh Unit (501 unit)",
        noteId:
          "Satu-satunya desa pilot dengan poligon LBS BIG terpetakan (231,218842 ha).",
        mapHref: "/peta?desa=Tanjung+Bunga&assets=1",
        row: findVC("Tanjung Bunga", "ALL"),
      },
      {
        key: "kk_all",
        label: "Desa Kuala Karang · Seluruh Unit (291 unit · tanpa LBS)",
        noteId:
          "Tidak terdapat poligon LBS BIG pada grid Kuala Karang (status null, bukan Rp0 produksi aktual).",
        mapHref: "/peta?desa=Kuala+Karang&assets=1",
        row: findVC("Kuala Karang", "ALL"),
      },
      {
        key: "scale_150_asset",
        label: "Skala 150 m · Periksa Lahan Produktif (47 unit)",
        noteId:
          "Agregasi grid 150 m menghasilkan 1,973171 ha LBS di dalam unit yang ditandai untuk cek lahan.",
        mapHref: "/peta?scale=150&model=SMR23&category=ASSET_REVIEW&assets=1",
        row: findScale(150),
      },
      {
        key: "scale_600_asset",
        label: "Skala 600 m · Periksa Lahan Produktif (20 unit)",
        noteId:
          "Agregasi grid 600 m membengkakkan luas LBS dalam sel penuh menjadi 63,107773 ha (rasio ~31,98x vs 150 m).",
        mapHref: "/peta?scale=600&model=SMR23&category=ASSET_REVIEW&assets=1",
        row: findScale(600),
      },
      {
        key: "gmw_300_asset",
        label: "Model GMW 2023 · Periksa Lahan Produktif (20 unit)",
        noteId: "Model tunggal GMW 2023 hanya menangkap 3 unit ber-LBS (2,823497 ha).",
        mapHref: "/peta?scale=300&model=GMW23&category=ASSET_REVIEW&assets=1",
        row: findModel("GMW23", "ASSET_REVIEW"),
      },
      {
        key: "cgmd_300_asset",
        label: "Model CGMD 2023 · Periksa Lahan Produktif (22 unit)",
        noteId: "Model tunggal CGMD 2023 mencakup 4 unit ber-LBS (7,349759 ha).",
        mapHref: "/peta?scale=300&model=CGMD23&category=ASSET_REVIEW&assets=1",
        row: findModel("CGMD23", "ASSET_REVIEW"),
      },
      {
        key: "smr_300_habitat",
        label: "SMR 300 m · Periksa Habitat Mangrove (144 unit · tanpa LBS)",
        noteId:
          "Kelompok prioritas habitat tidak beririsan dengan poligon LBS (null, bukan nol produksi).",
        mapHref: "/peta?scale=300&model=SMR23&category=HABITAT_REVIEW&assets=1",
        row: findVC("ALL", "HABITAT_REVIEW"),
      },
    ];
  }, [economyByVillageCategory, modelEconomyComparison, scaleEconomyContext]);

  const [selectedPresetKey, setSelectedPresetKey] = React.useState("smr_300_asset");
  const [fractionStr, setFractionStr] = React.useState("1");
  const [useDemoCoastalLbs, setUseDemoCoastalLbs] = React.useState(false);
  const [advancedScenarioKey, setAdvancedScenarioKey] =
    React.useState<AdvancedScenarioKey>("moderat");
  const [villageTableFilter, setVillageTableFilter] = React.useState<
    "ALL" | "Tanjung Bunga" | "Kuala Karang"
  >("ALL");
  const [frozenOpen, setFrozenOpen] = React.useState(false);

  const activePreset = presets.find((p) => p.key === selectedPresetKey) ?? presets[0]!;
  const activeFraction = Number(fractionStr) as SupportedActiveFraction;

  const yVal = Number(formulaContract.variables.Y ?? 2894);
  const pVal = Number(formulaContract.variables.P ?? 7831);
  const hVal = Number(formulaContract.variables.H ?? 1);

  const rawLbsHa = activePreset.row?.lbs_big_ha ?? null;
  const effectiveLbsHa =
    (rawLbsHa === null || rawLbsHa <= 0) && useDemoCoastalLbs ? DEMO_COASTAL_LBS_HA : rawLbsHa;

  const grossCalc = React.useMemo(
    () =>
      computeConditionalRiceGross(
        effectiveLbsHa,
        activeFraction,
        yVal,
        pVal,
        hVal
      ),
    [effectiveLbsHa, activeFraction, yVal, pVal, hVal]
  );

  const scenarioComparison = React.useMemo(
    () =>
      SUPPORTED_FRACTIONS.map((f) => ({
        fraction: f,
        pctLabel: `${Math.round(f * 100)}% Aktif`,
        calc: computeConditionalRiceGross(effectiveLbsHa, f, yVal, pVal, hVal),
      })),
    [effectiveLbsHa, yVal, pVal, hVal]
  );

  const advCfg = ADVANCED_SCENARIOS[advancedScenarioKey];
  const advBaseGrossIdr =
    grossCalc.grossIdr ??
    computeConditionalRiceGross(DEMO_COASTAL_LBS_HA, activeFraction, yVal, pVal, hVal).grossIdr ??
    204_453_140.92;
  const advAnnualNetIdr = advBaseGrossIdr * (1 - advCfg.costRatio);
  const advPvFactor =
    (1 - Math.pow(1 + advCfg.discountRate, -advCfg.horizonYears)) / advCfg.discountRate;
  const advProtectedPvIdr = advAnnualNetIdr * advCfg.protectionShare * advPvFactor;
  const advNpvIdr = advProtectedPvIdr - advCfg.programCostIdr;
  const advBcr = advProtectedPvIdr / advCfg.programCostIdr;

  const scale150 = scaleEconomyContext.find((s) => s.scale_m === 150);
  const scale300 = scaleEconomyContext.find((s) => s.scale_m === 300);
  const scale600 = scaleEconomyContext.find((s) => s.scale_m === 600);
  const scaleInflationRatio = computeScaleInflationRatio(
    scale600?.lbs_big_ha,
    scale150?.lbs_big_ha
  );
  const maxScaleGross100 = Math.max(
    1,
    ...scaleEconomyContext.map((s) => s.gross_idr_100 ?? 0)
  );

  const filteredVillageRows = economyByVillageCategory.filter((r) =>
    villageTableFilter === "ALL" ? true : r.desa === villageTableFilter
  );

  const assumedActiveAreaHa =
    grossCalc.lbsHa !== null ? grossCalc.lbsHa * activeFraction : null;

  return (
    <div className="min-w-0 w-full space-y-6">
      {/* 1. Editorial Header */}
      <section className="smr-card-warm p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-support">
              <span className="smr-eyebrow">
                Ekonomi Sawah Pesisir · Tanjung Bunga &amp; Kuala Karang
              </span>
              <span aria-hidden="true" className="hidden text-ocean/25 sm:inline">•</span>
              <EvidenceStatus
                tone="pending"
                label="Kalkulator Produksi & Simulasi Skenario Pengelolaan"
              />
            </div>
            <h1 className="text-page text-ink">
              Kalkulator Estimasi Nilai Produksi Kotor Sawah &amp; Titik Impas
            </h1>
            <p className="max-w-[62ch] text-lead text-ink-secondary">
              Menghitung perkiraan kasar nilai produksi kotor sawah (setara harga penggilingan) untuk poligon Lahan Baku Sawah (LBS) terpetakan di sekitar lokasi prioritas.{" "}
              <strong className="font-semibold text-ink">
                Peta rujukan ini bukan bukti sawah aktif digarap, hak milik, pendapatan bersih petani, atau kerugian bencana.
              </strong>
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 min-[440px]:flex-row min-[440px]:flex-wrap lg:w-auto">
            <Button variant="outline" size="md" asChild className="w-full min-[440px]:w-auto">
              <a href="/api/v1/export?source=economy_context">
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Unduh CSV Konteks Ekonomi</span>
              </a>
            </Button>
            <Button variant="primary" size="md" asChild className="w-full min-[440px]:w-auto">
              <Link href="/peta?scale=300&model=SMR23&category=ASSET_REVIEW&assets=1">
                <Layers className="h-4 w-4" aria-hidden="true" />
                <span>Buka 28 Unit Aset di Peta</span>
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* 2. Primary Interactive Calculator + Adjacent Limitations (items-start) */}
      <section
        aria-label="Kalkulator Estimasi Nilai Produksi Kotor Padi Bersyarat"
        className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12"
      >
        <div className="smr-card-warm space-y-5 p-4 sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ocean/10 pb-3">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-tidal" aria-hidden="true" />
              <h2 className="text-panel font-bold text-ink">
                Hitung Estimasi Nilai Produksi Kotor Sawah
              </h2>
            </div>
            <span className="font-mono text-[12px] text-ink-secondary">
              1 panen/tahun · presisi penuh tanpa pembulatan antara
            </span>
          </div>

          {/* Step 1 & Step 2 Controls */}
          <div className="grid grid-cols-1 gap-4">
            <Select
              label="1. Pilih Cakupan Analisis"
              value={selectedPresetKey}
              onValueChange={setSelectedPresetKey}
              options={presets.map((p) => ({
                value: p.key,
                label: p.label,
              }))}
            />

            <SegmentedControl
              label="2. Pilih Asumsi Proporsi Lahan Aktif (Hanya 25%, 50%, 100%)"
              value={fractionStr}
              onValueChange={setFractionStr}
              options={FRACTION_OPTIONS}
            />
          </div>

          <p className="text-support text-ink-secondary">{activePreset.noteId}</p>

          {/* Output Stage: Conditional Value vs Honest Null */}
          {grossCalc.status === "CONDITIONAL_MILL_EQUIVALENT" && grossCalc.grossIdr !== null ? (
            <div
              data-testid="economy-calc-output"
              className="space-y-5 rounded-lg border border-tidal/30 bg-cloud p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-support font-semibold text-tidal-deep">
                    Estimasi Nilai Produksi Kotor (Setara Penggilingan)
                  </div>
                  <div
                    data-testid="economy-gross-idr-value"
                    className="mt-1 break-words font-sans text-[28px] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink smr-tabular min-[400px]:text-[34px] sm:text-[40px]"
                  >
                    Rp
                    {formatNumberId(grossCalc.grossIdr, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                  <div className="mt-1.5 text-support text-ink-secondary smr-tabular">
                    Setara{" "}
                    <strong className="font-semibold text-ink">
                      {formatNumberId(grossCalc.gkgTon ?? 0, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      ton GKG/tahun
                    </strong>{" "}
                    (asumsi <span className="font-mono font-medium text-ink">f = {formatNumberId(activeFraction, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>)
                  </div>
                </div>

                <Button variant="outline" size="sm" asChild>
                  <Link href={activePreset.mapHref}>
                    <span>Lihat Konteks di Peta</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>

              {/* Explicit Mapped LBS Area vs Assumed Active Area */}
              <div className="grid grid-cols-1 gap-4 border-y border-ocean/10 py-3.5 sm:grid-cols-2">
                <div>
                  <div className="smr-kpi-label">
                    Luas LBS Terpetakan dalam Cakupan
                  </div>
                  <div className="mt-0.5 font-sans text-panel font-extrabold tracking-[-0.02em] text-ink smr-tabular">
                    {formatNumberId(grossCalc.lbsHa ?? 0, {
                      minimumFractionDigits: 6,
                      maximumFractionDigits: 6,
                    })}{" "}
                    <span className="smr-kpi-unit">ha</span>
                  </div>
                  <div className="text-caption text-ink-muted">
                    Poligon LBS BIG pada grid terpilih
                  </div>
                </div>
                <div>
                  <div className="smr-kpi-label">
                    Asumsi Luas Aktif Berproduksi ({Math.round(activeFraction * 100)}%)
                  </div>
                  <div className="mt-0.5 font-sans text-panel font-extrabold tracking-[-0.02em] text-tidal-deep smr-tabular">
                    {formatNumberId(assumedActiveAreaHa ?? 0, {
                      minimumFractionDigits: 6,
                      maximumFractionDigits: 6,
                    })}{" "}
                    <span className="smr-kpi-unit">ha</span>
                  </div>
                  <div className="text-caption text-ink-muted">
                    Bukan hasil survei luas tanam lapangan
                  </div>
                </div>
              </div>

              {/* Visual Comparison of the 3 Supported Scenarios */}
              <div className="space-y-2.5">
                <div className="text-caption font-semibold text-ink">
                  Perbandingan Tiga Skenario Terdukung (25% / 50% / 100%)
                </div>
                <div className="space-y-2">
                  {scenarioComparison.map((sc) => {
                    const isCurrent = Math.abs(sc.fraction - activeFraction) < 1e-6;
                    const widthPct = sc.fraction * 100;
                    return (
                      <div key={sc.fraction} className="space-y-1">
                        <div className="flex items-center justify-between text-caption">
                          <span
                            className={cn(
                              "font-semibold",
                              isCurrent ? "text-tidal-deep" : "text-ink-secondary"
                            )}
                          >
                            {sc.pctLabel} {isCurrent ? "(dipilih)" : ""}
                          </span>
                          <span className="font-sans font-bold text-ink smr-tabular">
                            {formatCurrencyIdr(sc.calc.grossIdr ?? 0)}
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-ocean/10">
                          <div
                            className={cn(
                              "h-full rounded-full transition-colors",
                              isCurrent ? "bg-tidal" : "bg-ocean/30"
                            )}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Expandable Technical Formula & Parameter Sources on Demand */}
              <details className="rounded-md border border-ocean/10 bg-white">
                <summary className="flex cursor-pointer items-center justify-between px-3.5 py-2.5 text-[12px] font-bold text-ink hover:bg-cloud/60">
                  <span>Rumus Teknis &amp; Sumber Parameter ({formulaContract.expression})</span>
                  <ChevronDown className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                </summary>
                <dl className="grid grid-cols-1 gap-3 border-t border-ocean/10 px-3.5 py-3 text-[12px] sm:grid-cols-3">
                  <div>
                    <dt className="text-ink-secondary">Produktivitas Regional (Y)</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatNumberId(yVal)} kg GKG/ha (BPS 2023)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-secondary">Harga Penggilingan (P)</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatCurrencyIdr(pVal)}/kg (Bapanas Jan 2026)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-secondary">Frekuensi Panen (H)</dt>
                    <dd className="font-mono font-semibold text-ink">
                      {formatNumberId(hVal)} panen / tahun
                    </dd>
                  </div>
                </dl>
              </details>
            </div>
          ) : (
            <div
              data-testid="economy-calc-null-state"
              className="rounded-lg border border-ocean/20 bg-cloud p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="font-sans text-support font-bold text-ink">
                    Cakupan Tanpa Sawah Baku (Beralih ke Skenario Demo Lahan Pesisir)
                  </div>
                  <p className="text-support leading-relaxed text-ink-secondary">
                    Konteks <strong className="text-ink">{activePreset.label}</strong> tidak memiliki poligon sawah baku (0 ha LBS), namun tetap memiliki aktivitas tambak, kebun, dan penghidupan pesisir. Aktifkan skenario demo 12,50 ha untuk menyimulasikan kisaran nilai produksi.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setUseDemoCoastalLbs(true)}
                  >
                    Simulasi Lahan Demo (12,50 ha)
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <Link href={activePreset.mapHref}>
                      <span>Cek Peta</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          )}
          {(rawLbsHa === null || rawLbsHa <= 0) && useDemoCoastalLbs ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-tidal/25 bg-sand/55 px-3.5 py-2 text-caption text-ink">
              <span>
                Mode aktif: <strong>Skenario Demo Ilustratif (12,50 ha)</strong> karena cakupan terpilih memiliki 0 ha LBS terpetakan.
              </span>
              <button
                type="button"
                onClick={() => setUseDemoCoastalLbs(false)}
                className="font-semibold text-tidal-deep hover:underline"
              >
                Kembali ke catatan cakupan
              </button>
            </div>
          ) : null}
        </div>

        {/* Adjacent Guardrails (always visible next to calculator) */}
        <aside className="space-y-4 rounded-lg border border-[#C99A43]/60 bg-[#FCF7EC] p-5 text-[#5C400D] lg:col-span-4">
          <div className="flex items-center gap-2 font-bold text-[#6E4E12]">
            <ShieldAlert className="h-5 w-5 shrink-0 text-[#8F6414]" aria-hidden="true" />
            <h2 className="text-panel">Batas Tafsir &amp; Asumsi Perhitungan</h2>
          </div>
          <p className="text-support leading-relaxed">
            Nilai di samping bersifat <strong>bersyarat</strong> menggunakan proksi produktivitas kabupaten dan harga penggilingan historis:
          </p>
          <ul className="list-disc space-y-2 pl-5 text-support leading-relaxed">
            {formulaContract.scientific_limitations_id.map((lim, i) => (
              <li key={i}>{humanizePublicCopy(lim)}</li>
            ))}
          </ul>
          <div className="rounded-md border border-[#C99A43]/40 bg-white/90 p-3 text-[12px] leading-snug text-ink">
            <strong>Larangan klaim:</strong> Jangan menafsirkan angka ini sebagai produksi aktual, kerugian terkonfirmasi, pendapatan bersih petani, ganti rugi lahan, atau NPV proyek.
          </div>
        </aside>
      </section>

      {/* Macro Economic Context Strip (positioned below primary interactive calculator) */}
      <section className="smr-card-warm p-4 sm:p-5">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border-l-2 border-tidal pl-3.5">
            <dt className="smr-kpi-label">Total LBS Terpetakan (BIG)</dt>
            <dd className="mt-1 font-sans text-[23px] font-extrabold tracking-[-0.025em] text-ink smr-tabular">
              {formatNumberId(totalMappedLbsHa, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              <span className="smr-kpi-unit">ha</span>
            </dd>
            <dd className="mt-0.5 text-caption text-ink-secondary">
              Eksak {formatNumberId(totalMappedLbsHa, { minimumFractionDigits: 6, maximumFractionDigits: 6 })} ha; seluruhnya di Tanjung Bunga.
            </dd>
          </div>

          <div className="border-l-2 border-[#A94343] pl-3.5">
            <dt className="smr-kpi-label">LBS Petak Prioritas 300 m</dt>
            <dd className="mt-1 font-sans text-[23px] font-extrabold tracking-[-0.025em] text-[#732424] smr-tabular">
              {formatNumberId(scale300?.lbs_big_ha ?? 0, {
                minimumFractionDigits: 6,
                maximumFractionDigits: 6,
              })}{" "}
              <span className="smr-kpi-unit">ha</span>
            </dd>
            <dd className="mt-0.5 text-caption text-ink-secondary">
              Pada {formatNumberId(scale300?.mapped_lbs_units ?? 6)} dari 28 petak lahan produktif ({formatCurrencyIdr(scale300?.gross_idr_100 ?? 0)} pada f=100%).
            </dd>
          </div>

          <div className="border-l-2 border-[#C99A43] pl-3.5">
            <dt className="smr-kpi-label">LBS Lintas Skala (150/300/600)</dt>
            <dd className="mt-1 font-sans text-[23px] font-extrabold tracking-[-0.025em] text-ink smr-tabular">
              1,97 / 9,02 / 63,11 <span className="smr-kpi-unit">ha</span>
            </dd>
            <dd className="mt-0.5 text-caption text-ink-secondary">
              Pembesaran petak ~{formatNumberId(scaleInflationRatio ?? 31.98, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}×; irisan raster tetap 0,18 ha nominal.
            </dd>
          </div>

          <div className="border-l-2 border-ocean/25 pl-3.5">
            <dt className="smr-kpi-label">Skenario Wilayah (f = 50%)</dt>
            <dd className="mt-1 font-sans text-[23px] font-extrabold tracking-[-0.025em] text-ink smr-tabular">
              {formatCurrencyIdr(conditionalGrossTotalsIdr.active_50_pct)}
            </dd>
            <dd className="mt-0.5 text-caption text-ink-secondary">
              Rentang asumsi: {formatCurrencyIdr(conditionalGrossTotalsIdr.active_25_pct)} s.d. {formatCurrencyIdr(conditionalGrossTotalsIdr.active_100_pct)}.
            </dd>
          </div>
        </dl>
      </section>

      {/* 3. Scale Aggregation Effect & Village Context */}
      <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-lg border border-ocean/[0.12] bg-white p-5 sm:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-ocean/10 pb-3">
            <div>
              <h2 className="text-panel font-bold text-ink">
                Efek Ukuran Grid Terhadap Nilai Bruto Aset (150 / 300 / 600 m)
              </h2>
              <p className="mt-1 text-support text-ink-secondary">
                Kotak lebih besar menampung poligon LBS lebih luas di dalamnya, sementara irisan piksel raster LBS dengan konflik mangrove tetap{" "}
                <strong className="font-mono text-ink">0,18 ha nominal</strong>.
              </p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/analisis?tab=multiskala">
                <span>Lihat di Multiskala</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <div className="space-y-3">
            {scaleEconomyContext.map((sc) => {
              const barPct = ((sc.gross_idr_100 ?? 0) / maxScaleGross100) * 100;
              return (
                <div
                  key={sc.scale_m}
                  className="space-y-1.5 rounded-md border border-ocean/10 bg-cloud p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-support">
                    <span className="font-sans font-semibold text-ink">
                      Skala {sc.scale_m} m ({formatNumberId(sc.units)} unit ·{" "}
                      {formatNumberId(sc.mapped_lbs_units)} ber-LBS)
                    </span>
                    <span className="font-sans font-bold text-tidal-deep smr-tabular">
                      {formatCurrencyIdr(sc.gross_idr_100 ?? 0)} (100%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-ocean/10">
                    <div
                      className="h-full rounded-full bg-tidal"
                      style={{ width: `${Math.max(2, barPct)}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 text-[12px] text-ink-secondary">
                    <span>
                      LBS dalam unit:{" "}
                      <strong className="font-mono text-ink">
                        {formatNumberId(sc.lbs_big_ha, {
                          minimumFractionDigits: 6,
                          maximumFractionDigits: 6,
                        })}{" "}
                        ha
                      </strong>
                    </span>
                    <span>
                      Irisan raster LBS × konflik:{" "}
                      <strong className="font-mono text-ink">
                        {formatNumberId(sc.lbs_big_mang_conflict23_ha, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{" "}
                        ha nominal
                      </strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-4 rounded-lg border border-ocean/[0.12] bg-white p-5 sm:p-6 lg:col-span-6">
          <div className="border-b border-ocean/10 pb-3">
            <h2 className="text-panel font-bold text-ink">
              Tambahan Cakupan Lahan SMR vs Model Tunggal (300 m)
            </h2>
            <p className="mt-1 text-support text-ink-secondary">
              Unit tambahan yang tertangkap SMR dibanding GMW 2023 dan CGMD 2023 mencakup area LBS yang terlewat bila hanya mengandalkan satu sumber.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {additionalAssetReviewEconomy.map((addRow) => (
              <div
                key={addRow.baseline}
                className="space-y-1 border-l-2 border-tidal pl-3.5"
              >
                <div className="font-sans text-support font-semibold text-ink">
                  SMR vs <span className="font-mono">{addRow.baseline}</span>: +{formatNumberId(addRow.units)} unit
                </div>
                <div className="text-caption text-ink-secondary">
                  LBS terpetakan ({formatNumberId(addRow.mapped_lbs_units)} unit):{" "}
                  <strong className="font-mono font-medium text-ink">
                    {formatNumberId(addRow.lbs_big_ha, {
                      minimumFractionDigits: 4,
                      maximumFractionDigits: 4,
                    })}{" "}
                    ha
                  </strong>
                </div>
                <div className="font-sans text-section font-extrabold tracking-[-0.015em] text-tidal-deep smr-tabular">
                  {formatCurrencyIdr(addRow.gross_idr_100 ?? 0)}{" "}
                  <span className="text-caption font-normal text-ink-muted">(bruto 100%)</span>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 border-t border-ocean/10 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-body font-bold text-ink">Ringkasan Desa &amp; Kategori (300 m)</h3>
              <SegmentedControl
                label="Filter desa ringkasan ekonomi"
                value={villageTableFilter}
                onValueChange={setVillageTableFilter}
                options={[
                  { value: "ALL", label: "Semua" },
                  { value: "Tanjung Bunga", label: "Tanjung Bunga" },
                  { value: "Kuala Karang", label: "Kuala Karang" },
                ]}
              />
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label="Tabel ringkasan ekonomi desa dan kategori 300 m"
              className="overflow-x-auto rounded-md border border-ocean/10 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
            >
              <table className="w-full min-w-[540px] border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-ocean/15 bg-cloud font-semibold text-ink">
                    <th className="px-2.5 py-2">Desa</th>
                    <th className="px-2.5 py-2">Kategori</th>
                    <th className="px-2.5 py-2 text-right font-mono">Unit</th>
                    <th className="px-2.5 py-2 text-right font-mono">LBS (ha)</th>
                    <th className="px-2.5 py-2 text-right font-mono">Bruto 100%</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVillageRows.map((r) => {
                    const catLabel =
                      r.category === "ALL"
                        ? "Semua Kategori"
                        : MAP_CATEGORY_LABELS_ID[r.category as ScreeningCategory]?.label ??
                          r.category;
                    return (
                      <tr
                        key={`${r.desa}-${r.category}`}
                        className="border-b border-ocean/10 last:border-none"
                      >
                        <td className="px-2.5 py-1.5 font-medium text-ink">
                          {r.desa === "ALL" ? "Seluruh Wilayah" : r.desa}
                        </td>
                        <td className="px-2.5 py-1.5 text-ink-secondary">{catLabel}</td>
                        <td className="px-2.5 py-1.5 text-right font-mono smr-tabular">
                          {formatNumberId(r.units)}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono smr-tabular">
                          {formatNumberId(r.lbs_big_ha, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono smr-tabular">
                          {r.gross_idr_100 === null ? (
                            <span className="text-ink-secondary">0 ha sawah (lihat skenario)</span>
                          ) : (
                            <span className="font-semibold text-ink">
                              {formatCurrencyIdr(r.gross_idr_100)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Human-Readable Break-Even Verification Explorer (preserving k = 0 null state) */}
      <VerificationBreakevenCard
        breakEvenFormula={formulaContract.break_even_formula}
        additionalAssetReviewEconomy={additionalAssetReviewEconomy}
        benchmarkRowCount={incrementalVerificationBreakEven.length}
      />

      {/* 5. Interactive Advanced Economy Scenario Simulator (Replaces static unavailable cards) */}
      <section
        data-testid="economy-scenario-simulator"
        aria-label="Simulasi Skenario Ekonomi Lanjutan"
        className="space-y-4"
      >
        <div className="smr-card-warm space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ocean/10 pb-3.5">
            <div className="space-y-1">
              <span className="smr-eyebrow">Simulasi Skenario Pengelolaan</span>
              <h2 className="text-panel font-bold text-ink">
                Proyeksi Pendapatan Bersih, NPV &amp; Rasio Manfaat-Biaya (Demo Skenario)
              </h2>
              <p className="max-w-3xl text-support text-ink-secondary">
                Menyimulasikan dampak program pengelolaan pesisir terukur menggunakan nilai produksi{" "}
                {grossCalc.grossIdr === null ? "basis demo pesisir 12,50 ha" : "cakupan aktif di atas"}.{" "}
                <strong className="text-ink">{advCfg.noteId}</strong>
              </p>
            </div>
            <SegmentedControl
              label="Pilih skenario simulasi ekonomi"
              value={advancedScenarioKey}
              onValueChange={setAdvancedScenarioKey}
              options={ADVANCED_SCENARIO_OPTIONS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-ocean/12 bg-cloud p-4">
              <div className="smr-kpi-label">Estimasi Pendapatan Bersih</div>
              <div className="mt-1 font-sans text-[22px] font-extrabold tracking-[-0.025em] text-ink smr-tabular">
                {formatCurrencyIdr(advAnnualNetIdr)}
              </div>
              <div className="mt-1 text-caption text-ink-secondary">
                per tahun (setelah asumsi biaya {Math.round(advCfg.costRatio * 100)}%)
              </div>
            </div>

            <div className="rounded-lg border border-ocean/12 bg-cloud p-4">
              <div className="smr-kpi-label">Proyeksi Nilai Kini Bersih (NPV)</div>
              <div className="mt-1 font-sans text-[22px] font-extrabold tracking-[-0.025em] text-tidal-deep smr-tabular">
                {formatCurrencyIdr(advNpvIdr)}
              </div>
              <div className="mt-1 text-caption text-ink-secondary">
                horizon {advCfg.horizonYears} tahun · diskonto {Math.round(advCfg.discountRate * 100)}%
              </div>
            </div>

            <div className="rounded-lg border border-ocean/12 bg-cloud p-4">
              <div className="smr-kpi-label">Rasio Manfaat-Biaya (BCR)</div>
              <div className="mt-1 font-sans text-[22px] font-extrabold tracking-[-0.025em] text-[#195446] smr-tabular">
                {formatNumberId(advBcr, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}×
              </div>
              <div className="mt-1 text-caption text-ink-secondary">
                asumsi biaya program {formatCurrencyIdr(advCfg.programCostIdr, { compact: false })}
              </div>
            </div>

            <div className="rounded-lg border border-ocean/12 bg-cloud p-4">
              <div className="smr-kpi-label">Potensi Nilai Terlindungi</div>
              <div className="mt-1 font-sans text-[22px] font-extrabold tracking-[-0.025em] text-ink smr-tabular">
                {formatCurrencyIdr(advProtectedPvIdr)}
              </div>
              <div className="mt-1 text-caption text-ink-secondary">
                efektivitas {Math.round(advCfg.protectionShare * 100)}% (skenario ilustratif)
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-ocean/[0.12] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-panel font-bold text-ink">
                Parameter Teknis &amp; Sumber Data ({formatNumberId(baselineParametersFrozen.length)} Entri)
              </h2>
              <p className="text-support text-ink-secondary">
                Menggunakan harga patokan historis dan proksi kabupaten terkunci, bukan API harga pasar waktu nyata.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-expanded={frozenOpen}
              onClick={() => setFrozenOpen((o) => !o)}
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>
                {frozenOpen ? "Sembunyikan Parameter Terkunci" : "Tampilkan Parameter & Sumber"}
              </span>
              {frozenOpen ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </div>

          {frozenOpen ? (
            <div className="mt-4 space-y-4 border-t border-ocean/10 pt-4">
              <div
                tabIndex={0}
                role="region"
                aria-label="Tabel parameter terkunci model ekonomi sawah"
                className="overflow-x-auto rounded-md border border-ocean/10 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
              >
                <table className="w-full min-w-[680px] border-collapse text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-ocean/15 bg-cloud font-semibold text-ink">
                      <th className="px-3 py-2">Variabel</th>
                      <th className="px-3 py-2">Wilayah</th>
                      <th className="px-3 py-2">Periode</th>
                      <th className="px-3 py-2 text-right font-mono">Nilai</th>
                      <th className="px-3 py-2">Satuan</th>
                      <th className="px-3 py-2">Status &amp; Batasan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {baselineParametersFrozen.map((param) => (
                      <tr key={param.id} className="border-b border-ocean/10 last:border-none">
                        <td className="px-3 py-2 font-mono font-semibold text-ink">{param.variable}</td>
                        <td className="px-3 py-2 text-ink">{param.geography}</td>
                        <td className="px-3 py-2 font-mono text-ink-secondary">{param.reference_period}</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-ink smr-tabular">
                          {formatNumberId(param.value)}
                        </td>
                        <td className="px-3 py-2 text-ink-secondary">{param.unit}</td>
                        <td className="px-3 py-2 text-ink-secondary">
                          <span className="font-mono text-[11px] font-semibold text-ink">
                            {humanizePublicCopy(param.status)}
                          </span>{" "}
                          · {humanizePublicCopy(param.limitation)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-md border border-ocean/10 bg-cloud p-3 text-[12px]">
                <div className="font-bold text-ink">
                  Sumber Rujukan Terkunci ({sourceManifestFrozen.length})
                </div>
                <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {sourceManifestFrozen.map((src) => (
                    <li key={src.source_id} className="truncate font-mono text-ink-secondary">
                      <strong className="text-ink">{src.source_id}:</strong> {src.url_or_file}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ocean/[0.12] bg-white p-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/verifikasi?desa=Tanjung+Bunga">
                <span>Tinjau Register Verifikasi Tanjung Bunga</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/peta?scale=600&model=SMR23&category=ASSET_REVIEW&assets=1">
                <span>Bandingkan Sel 600 m di Peta</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <SourceMetadata
            datasetVersion={manifestMeta.datasetVersion}
            releaseDate={manifestMeta.releaseDate}
            authoritativeCrs={manifestMeta.authoritativeCrs}
          />
        </div>
      </section>
    </div>
  );
}
