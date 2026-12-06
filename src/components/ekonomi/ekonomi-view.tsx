"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Calculator,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  Layers,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { Metric } from "@/components/ui/metric";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { SourceMetadata } from "@/components/ui/source-metadata";
import { UnavailableDataState } from "@/components/ui/states";
import type { EconomyContextRow, EkonomiPageData } from "@/lib/data/analytical";
import {
  computeConditionalRiceGross,
  computeScaleInflationRatio,
  computeVerificationBreakEven,
  SUPPORTED_MARGINAL_COSTS_IDR,
  type SupportedActiveFraction,
} from "@/lib/economy/calculations";
import { formatCurrencyIdr, formatNumberId } from "@/lib/formatters";
import { SCREENING_CATEGORIES, type ScreeningCategory } from "@/lib/schemas";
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

const BREAK_EVEN_MODEL_OPTIONS: ReadonlyArray<{ value: "GMW23" | "CGMD23"; label: string }> = [
  { value: "GMW23", label: "Dibanding GMW 2023 (+8 unit)" },
  { value: "CGMD23", label: "Dibanding CGMD 2023 (+6 unit)" },
];

const MARGINAL_COST_OPTIONS = SUPPORTED_MARGINAL_COSTS_IDR.map((c) => ({
  value: String(c),
  label: formatCurrencyIdr(c, { compact: false }),
  mono: true,
}));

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
        label: "Baseline SMR 300 m · Perlu Pemeriksaan Aset (28 unit)",
        noteId: "6 dari 28 unit aset SMR 300 m beririsan dengan poligon LBS BIG di Tanjung Bunga (9,021485 ha).",
        mapHref: "/peta?scale=300&model=SMR23&category=ASSET_REVIEW&assets=1",
        row: findVC("ALL", "ASSET_REVIEW"),
      },
      {
        key: "all_300",
        label: "Seluruh Wilayah Kajian 300 m (792 unit · 59 unit ber-LBS)",
        noteId: "Seluruh 231,218842 ha LBS terpetakan berada di Desa Tanjung Bunga; belum membuktikan sawah aktif.",
        mapHref: "/peta?scale=300&assets=1",
        row: findVC("ALL", "ALL"),
      },
      {
        key: "tb_all",
        label: "Desa Tanjung Bunga · Seluruh Unit (501 unit)",
        noteId: "Satu-satunya desa pilot dengan poligon LBS BIG terpetakan (231,218842 ha).",
        mapHref: "/peta?desa=Tanjung+Bunga&assets=1",
        row: findVC("Tanjung Bunga", "ALL"),
      },
      {
        key: "kk_all",
        label: "Desa Kuala Karang · Seluruh Unit (291 unit · 0 ha LBS)",
        noteId: "Tidak terdapat poligon LBS BIG pada grid Kuala Karang (status null — bukan Rp0 produksi aktual).",
        mapHref: "/peta?desa=Kuala+Karang&assets=1",
        row: findVC("Kuala Karang", "ALL"),
      },
      {
        key: "scale_150_asset",
        label: "Skala 150 m · Perlu Pemeriksaan Aset (47 unit)",
        noteId: "Agregasi grid 150 m menghasilkan 1,973171 ha LBS di dalam unit berflag aset.",
        mapHref: "/peta?scale=150&model=SMR23&category=ASSET_REVIEW&assets=1",
        row: findScale(150),
      },
      {
        key: "scale_600_asset",
        label: "Skala 600 m · Perlu Pemeriksaan Aset (20 unit)",
        noteId: "Agregasi grid 600 m membengkakkan luas LBS dalam sel penuh menjadi 63,107773 ha (rasio ~31,98× vs 150 m).",
        mapHref: "/peta?scale=600&model=SMR23&category=ASSET_REVIEW&assets=1",
        row: findScale(600),
      },
      {
        key: "gmw_300_asset",
        label: "Model GMW 2023 · Perlu Pemeriksaan Aset (20 unit)",
        noteId: "Model tunggal GMW 2023 hanya menangkap 3 unit ber-LBS (2,823497 ha).",
        mapHref: "/peta?scale=300&model=GMW23&category=ASSET_REVIEW&assets=1",
        row: findModel("GMW23", "ASSET_REVIEW"),
      },
      {
        key: "cgmd_300_asset",
        label: "Model CGMD 2023 · Perlu Pemeriksaan Aset (22 unit)",
        noteId: "Model tunggal CGMD 2023 mencakup 4 unit ber-LBS (7,349759 ha).",
        mapHref: "/peta?scale=300&model=CGMD23&category=ASSET_REVIEW&assets=1",
        row: findModel("CGMD23", "ASSET_REVIEW"),
      },
      {
        key: "smr_300_habitat",
        label: "SMR 300 m · Perlu Pemeriksaan Habitat (144 unit · 0 ha LBS)",
        noteId: "Kelompok prioritas habitat tidak beririsan dengan poligon LBS (null — bukan nol produksi).",
        mapHref: "/peta?scale=300&model=SMR23&category=HABITAT_REVIEW&assets=1",
        row: findVC("ALL", "HABITAT_REVIEW"),
      },
    ];
  }, [economyByVillageCategory, modelEconomyComparison, scaleEconomyContext]);

  const [selectedPresetKey, setSelectedPresetKey] = React.useState("smr_300_asset");
  const [fractionStr, setFractionStr] = React.useState("1");
  const [breakEvenBaseline, setBreakEvenBaseline] = React.useState<"GMW23" | "CGMD23">("GMW23");
  const [marginalCostStr, setMarginalCostStr] = React.useState("250000");
  const [kFindings, setKFindings] = React.useState<number>(4);
  const [villageTableFilter, setVillageTableFilter] = React.useState<"ALL" | "Tanjung Bunga" | "Kuala Karang">("ALL");
  const [frozenOpen, setFrozenOpen] = React.useState(false);

  const activePreset =
    presets.find((p) => p.key === selectedPresetKey) ?? presets[0]!;
  const activeFraction = Number(fractionStr) as SupportedActiveFraction;

  const grossCalc = React.useMemo(
    () =>
      computeConditionalRiceGross(
        activePreset.row?.lbs_big_ha ?? null,
        activeFraction,
        Number(formulaContract.variables.Y ?? 2894),
        Number(formulaContract.variables.P ?? 7831),
        Number(formulaContract.variables.H ?? 1)
      ),
    [activePreset.row?.lbs_big_ha, activeFraction, formulaContract.variables]
  );

  // Break-even extra units derived strictly from Stage 6G context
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

  return (
    <div className="min-w-0 w-full space-y-6 py-2">
      {/* 1. Editorial Header & Strict Scope Separation */}
      <section className="rounded-lg border border-ocean/14 bg-white p-6 shadow-glass-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <EvidenceStatus tone="technical_pass" label="Kontrak Formula Stage 6G Terkunci" />
              <EvidenceStatus
                tone="hold"
                label="Pendapatan Bersih, NPV, BCR & Kerugian Dihindari: HOLD (null)"
              />
            </div>
            <h1 className="text-page font-bold text-ink">
              Konteks Ekonomi Bersyarat &amp; Titik Impas Verifikasi (Stage 6G)
            </h1>
            <p className="max-w-3xl text-body leading-relaxed text-ink-secondary">
              Mengaitkan prioritas pemeriksaan lahan produktif dengan{" "}
              <strong>nilai bruto bersyarat setara penggilingan</strong> untuk Lahan Baku Sawah (LBS) terpetakan di wilayah pilot.{" "}
              <strong>Aset produktif terpetakan (BIG/RBI) bukan bukti lahan sedang digarap aktif atau hak tenurial di lapangan.</strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="md" asChild>
              <a href="/api/v1/export?source=economy_context">
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Unduh CSV Konteks Ekonomi</span>
              </a>
            </Button>
            <Button variant="primary" size="md" asChild>
              <Link href="/peta?scale=300&model=SMR23&category=ASSET_REVIEW&assets=1">
                <Layers className="h-4 w-4" aria-hidden="true" />
                <span>Buka 28 Unit Aset di Peta</span>
              </Link>
            </Button>
          </div>
        </div>

        {/* Golden Overview Metrics */}
        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <Metric
            label="Total Luas LBS Terpetakan (BIG)"
            value={formatNumberId(totalMappedLbsHa, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
            unit="ha"
            qualifier={`${formatNumberId(totalMappedLbsHa, { minimumFractionDigits: 6, maximumFractionDigits: 6 })} ha eksak (EPSG:32749); seluruhnya di Desa Tanjung Bunga.`}
          />
          <Metric
            label="LBS Unit Prioritas Aset 300 m"
            value={formatNumberId(scale300?.lbs_big_ha ?? 0, {
              minimumFractionDigits: 6,
              maximumFractionDigits: 6,
            })}
            unit="ha"
            qualifier={`Dari ${formatNumberId(scale300?.mapped_lbs_units ?? 6)} unit ber-LBS (total 28 unit aset); nilai bruto 100%: ${formatCurrencyIdr(scale300?.gross_idr_100 ?? 0)}.`}
          />
          <Metric
            label="LBS Aset Lintas Skala (150 / 300 / 600)"
            value="1,97 / 9,02 / 63,11"
            unit="ha"
            qualifier={`Rasio pembesaran sel penuh ~${formatNumberId(scaleInflationRatio ?? 31.98, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}×; irisan piksel raster tetap 0,18 ha nominal.`}
          />
          <Metric
            label="Skenario Bruto Wilayah (25% / 50% / 100%)"
            value={formatCurrencyIdr(conditionalGrossTotalsIdr.active_50_pct)}
            qualifier={`Rentang bersyarat: ${formatCurrencyIdr(conditionalGrossTotalsIdr.active_25_pct)} s.d. ${formatCurrencyIdr(conditionalGrossTotalsIdr.active_100_pct)} (1 panen/thn).`}
          />
        </div>
      </section>

      {/* 2. Section 1 — Conditional Gross Production-Value Calculator + Adjacent Limitations */}
      <section
        aria-label="Kalkulator Nilai Produksi Bruto Padi Bersyarat"
        className="grid grid-cols-1 gap-5 lg:grid-cols-12"
      >
        <div className="space-y-4 rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ocean/12 pb-3">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-tidal" aria-hidden="true" />
              <h2 className="text-panel font-bold text-ink">
                Kalkulator Nilai Bruto Bersyarat ({formulaContract.expression})
              </h2>
            </div>
            <span className="font-mono text-[12px] text-ink-secondary">
              Presisi penuh sebelum pembulatan tampilan
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <Select
              label="Pilih Cakupan / Kelompok Unit (Stage 6G)"
              value={selectedPresetKey}
              onValueChange={setSelectedPresetKey}
              options={presets.map((p) => ({
                value: p.key,
                label: p.label,
              }))}
            />

            <SegmentedControl
              label="Pilih Skenario Fraksi Lahan Aktif (Domain Terdukung Stage 6G)"
              value={fractionStr}
              onValueChange={setFractionStr}
              options={FRACTION_OPTIONS}
            />
          </div>

          <p className="text-support text-ink-secondary">{activePreset.noteId}</p>

          {/* Output Card: Distinguishes Conditional Gross vs Explicit Null */}
          {grossCalc.status === "CONDITIONAL_MILL_EQUIVALENT" && grossCalc.grossIdr !== null ? (
            <div
              data-testid="economy-calc-output"
              className="rounded-lg border border-tidal/30 bg-cloud p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-support font-semibold text-tidal-deep">
                    Nilai Produksi Bruto Bersyarat (Setara Penggilingan)
                  </div>
                  <div
                    data-testid="economy-gross-idr-value"
                    className="mt-1 font-mono text-[28px] font-bold leading-tight text-ink smr-tabular"
                  >
                    Rp
                    {formatNumberId(grossCalc.grossIdr, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                  <div className="mt-1 font-mono text-support text-ink-secondary smr-tabular">
                    Setara <strong className="text-ink">{formatNumberId(grossCalc.gkgTon ?? 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ton GKG/tahun</strong> · dari{" "}
                    <strong className="text-ink">
                      {formatNumberId(grossCalc.lbsHa ?? 0, { minimumFractionDigits: 6, maximumFractionDigits: 6 })} ha
                    </strong>{" "}
                    LBS tersimpan (f = {formatNumberId(activeFraction, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                  </div>
                </div>

                <Button variant="outline" size="sm" asChild>
                  <Link href={activePreset.mapHref}>
                    <span>Lihat Konteks di Peta</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>

              <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-ocean/14 pt-3 text-[12px] sm:grid-cols-3">
                <div>
                  <dt className="text-ink-secondary">Produktivitas Regional (Y)</dt>
                  <dd className="font-mono font-semibold text-ink">
                    {formatNumberId(Number(formulaContract.variables.Y))} kg GKG/ha (BPS 2023)
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-secondary">Harga Penggilingan (P)</dt>
                  <dd className="font-mono font-semibold text-ink">
                    {formatCurrencyIdr(Number(formulaContract.variables.P))}/kg (Bapanas Jan 2026)
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-secondary">Frekuensi Panen (H)</dt>
                  <dd className="font-mono font-semibold text-ink">
                    {formatNumberId(Number(formulaContract.variables.H))} panen / tahun
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div
              data-testid="economy-calc-null-state"
              className="rounded-lg border border-ocean/18 bg-[#F4F7F6] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-mono text-support font-bold text-ink">
                    Nilai Moneter: null (Tidak ada LBS terpetakan — bukan Rp0 produksi aktual)
                  </div>
                  <p className="text-support leading-relaxed text-ink-secondary">
                    Konteks <strong className="text-ink">{activePreset.label}</strong> memiliki{" "}
                    <span className="font-mono">lbs_big_ha = 0,000000 ha</span> (status{" "}
                    <span className="font-mono">NO_MAPPED_LBS_NOT_ZERO_PRODUCTION</span>). Ketidakhadiran poligon LBS tidak berarti tidak ada penghidupan pesisir atau tambak non-LBS di lokasi tersebut.
                  </p>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link href={activePreset.mapHref}>
                    <span>Cek Peta</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Adjacent Methodological Limitations Box (never separated from calculator results) */}
        <aside className="space-y-4 rounded-lg border border-[#C99A43]/55 bg-[#FCF7EC] p-5 text-[#5C400D] lg:col-span-5">
          <div className="flex items-center gap-2 font-bold text-[#6E4E12]">
            <ShieldAlert className="h-5 w-5 shrink-0 text-[#8F6414]" aria-hidden="true" />
            <h2 className="text-panel">Asumsi &amp; Batas Tafsir Wajib (Stage 6G)</h2>
          </div>
          <p className="text-support leading-relaxed">
            Angka bruto di samping bersifat <strong>bersyarat</strong> dan hanya menggambarkan nilai kasar penggilingan regional jika fraksi asumsi <span className="font-mono">f</span> berproduksi satu kali panen:
          </p>
          <ul className="list-disc space-y-2 pl-5 text-support leading-relaxed">
            {formulaContract.scientific_limitations_id.map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
          <div className="rounded-md border border-[#C99A43]/40 bg-white/80 p-3 text-[12px] leading-snug text-ink">
            <strong>Larangan klaim:</strong> Jangan pernah menafsirkan angka ini sebagai produksi survei lapangan, kerugian terkonfirmasi, pendapatan bersih petani, kompensasi lahan, maupun manfaat ekonomi restorasi.
          </div>
        </aside>
      </section>

      {/* 3. Section 2 — Scale Aggregation Effect (150/300/600m) & Model/Village Summaries */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Scale Aggregation Chart (150 vs 300 vs 600m) */}
        <div className="space-y-4 rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-panel font-bold text-ink">
                Efek Skala Grid Terhadap Luas LBS Unit Aset (150 / 300 / 600 m)
              </h2>
              <p className="mt-1 text-support text-ink-secondary">
                Menunjukkan bagaimana ukuran grid memengaruhi cakupan LBS unit terflag aset, sedangkan irisan piksel raster LBS–konflik mangrove tetap{" "}
                <strong className="font-mono text-ink">0,18 ha nominal</strong> pada ketiga skala.
              </p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/analisis?tab=multiskala">
                <span>Bandingkan di Analisis Multiskala</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <div className="space-y-3">
            {scaleEconomyContext.map((sc) => {
              const barPct = ((sc.gross_idr_100 ?? 0) / maxScaleGross100) * 100;
              return (
                <div key={sc.scale_m} className="space-y-1 rounded-md border border-ocean/10 bg-cloud/50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-support">
                    <span className="font-mono font-bold text-ink">
                      Skala {sc.scale_m} m ({formatNumberId(sc.units)} unit aset · {formatNumberId(sc.mapped_lbs_units)} unit LBS)
                    </span>
                    <span className="font-mono font-bold text-tidal-deep smr-tabular">
                      {formatCurrencyIdr(sc.gross_idr_100 ?? 0)} (f=100%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-ocean/10">
                    <div
                      className="h-full rounded-full bg-tidal"
                      style={{ width: `${Math.max(2, barPct)}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 text-[12px] text-ink-secondary">
                    <span>
                      LBS dalam unit aset:{" "}
                      <strong className="font-mono text-ink">
                        {formatNumberId(sc.lbs_big_ha, { minimumFractionDigits: 6, maximumFractionDigits: 6 })} ha
                      </strong>
                    </span>
                    <span>
                      Irisan raster LBS×konflik:{" "}
                      <strong className="font-mono text-ink">
                        {formatNumberId(sc.lbs_big_mang_conflict23_ha, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha nominal
                      </strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Model Comparison & Incremental Additional Units */}
        <div className="space-y-4 rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm lg:col-span-6">
          <h2 className="text-panel font-bold text-ink">
            Konteks Ekonomi Tambahan Unit Aset SMR vs Model Tunggal (300 m)
          </h2>
          <p className="text-support text-ink-secondary">
            Unit aset tambahan yang terdeteksi SMR dibanding GMW 2023 dan CGMD 2023 memuat poligon LBS BIG yang akan terlewat jika hanya memakai model tunggal.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {additionalAssetReviewEconomy.map((addRow) => (
              <div
                key={addRow.baseline}
                className="rounded-md border border-ocean/14 bg-cloud/60 p-3.5 space-y-1.5"
              >
                <div className="font-mono text-support font-bold text-ink">
                  SMR vs {addRow.baseline}: +{formatNumberId(addRow.units)} unit aset
                </div>
                <div className="text-[12px] text-ink-secondary">
                  LBS BIG terpetakan (<span className="font-mono">{formatNumberId(addRow.mapped_lbs_units)}</span> unit):{" "}
                  <strong className="font-mono text-ink">
                    {formatNumberId(addRow.lbs_big_ha, { minimumFractionDigits: 4, maximumFractionDigits: 4 })} ha
                  </strong>
                </div>
                <div className="font-mono text-body font-bold text-tidal-deep smr-tabular">
                  {formatCurrencyIdr(addRow.gross_idr_100 ?? 0)}{" "}
                  <span className="text-[11px] font-normal text-ink-secondary">(bruto 100%)</span>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-ocean/12 pt-3">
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
              className="overflow-x-auto rounded-md border border-ocean/12 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
            >
              <table className="w-full min-w-[540px] border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-ocean/14 bg-cloud font-semibold text-ink">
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
                        : SCREENING_CATEGORIES[r.category as ScreeningCategory]?.shortLabelId ??
                          r.category;
                    return (
                      <tr key={`${r.desa}-${r.category}`} className="border-b border-ocean/10 last:border-none">
                        <td className="px-2.5 py-1.5 font-medium text-ink">
                          {r.desa === "ALL" ? "Seluruh Wilayah" : r.desa}
                        </td>
                        <td className="px-2.5 py-1.5 text-ink-secondary">{catLabel}</td>
                        <td className="px-2.5 py-1.5 text-right font-mono smr-tabular">
                          {formatNumberId(r.units)}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono smr-tabular">
                          {formatNumberId(r.lbs_big_ha, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono smr-tabular">
                          {r.gross_idr_100 === null ? (
                            <span className="text-ink-secondary">null (0 ha LBS)</span>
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

      {/* 4. Section 3 — Verification Break-Even Explorer (with k = 0 Undefined Semantics) */}
      <section className="rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ocean/12 pb-3">
          <div className="space-y-1">
            <h2 className="text-panel font-bold text-ink">
              Analisis Titik Impas Verifikasi Tambahan ({formulaContract.break_even_formula.expression})
            </h2>
            <p className="max-w-3xl text-support text-ink-secondary">
              Menghitung nilai bersih minimum per temuan yang dapat ditindaklanjuti (<span className="font-mono">k</span>) agar asumsi biaya pemeriksaan tambahan mencapai titik impas. Domain <span className="font-mono">k</span> adalah bilangan bulat{" "}
              <span className="font-mono">0..{extraUnits}</span>; saat <span className="font-mono">k = 0</span> hasil dibiarkan tak terdefinisi (<span className="font-mono">null</span>).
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
                Jumlah Temuan yang Dapat Ditindaklanjuti (<span className="font-mono">k</span> · bilangan bulat 0..{extraUnits})
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih nilai k temuan yang dapat ditindaklanjuti">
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
                Total Biaya Tambahan Asumsi ({formatNumberId(extraUnits)} unit × {formatCurrencyIdr(marginalCostIdr, { compact: false })})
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
                    <p className="mt-1 leading-snug">
                      {formulaContract.break_even_formula.k_zero_note_id}
                    </p>
                  </div>
                ) : (
                  <div data-testid="breakeven-defined-state" className="mt-1">
                    <div className="font-mono text-[26px] font-bold text-tidal-deep smr-tabular">
                      {formatCurrencyIdr(breakEvenResult.requiredNetValuePerFindingIdr, { compact: false })} / temuan
                    </div>
                    <p className="mt-1 text-[12px] text-ink-secondary">
                      Menunjukkan ambang matematis semata berdasarkan {incrementalVerificationBreakEven.length} kombinasi patokan Stage 6G (asumsi ilustratif, bukan penawaran biaya survei lokal).
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Section 4 — Explicitly Unavailable / HOLD Metrics & Frozen Parameters Disclosure */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <UnavailableDataState
            layerName="Pendapatan Bersih (net_income_idr)"
            reason="Status HOLD (null): biaya input usahatani lokal, sewa lahan, dan tenaga kerja tidak tersedia."
          />
          <UnavailableDataState
            layerName="Net Present Value Lokal (local_npv_idr)"
            reason="Status HOLD (null): tidak ada data arus kas multipriode maupun tingkat diskonto tervalidasi."
          />
          <UnavailableDataState
            layerName="Benefit-Cost Ratio (BCR)"
            reason="Status HOLD (null): manfaat restorasi dan biaya intervensi fisik belum disetujui atau diukur."
          />
          <UnavailableDataState
            layerName="Kerugian yang Dihindari (avoided_loss_idr)"
            reason="Status HOLD (null): laju perubahan garis pantai Stage 5C belum tervalidasi di lapangan."
          />
        </div>

        {/* Progressive Technical Disclosure: 39 Frozen Parameters + 11 Source Manifests */}
        <div className="rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-panel font-bold text-ink">
                Parameter Terkunci Stage 6G ({formatNumberId(baselineParametersFrozen.length)} Entri) &amp; Daftar Sumber ({formatNumberId(sourceManifestFrozen.length)})
              </h2>
              <p className="text-support text-ink-secondary">
                Menggunakan harga patokan historis dan proksi kabupaten terkunci, bukan API harga pasar waktu-nyata.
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
              <span>{frozenOpen ? "Sembunyikan Parameter Terkunci" : "Tampilkan Parameter & Sumber"}</span>
              {frozenOpen ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </div>

          {frozenOpen ? (
            <div className="mt-4 space-y-4 border-t border-ocean/12 pt-4">
              <div
                tabIndex={0}
                role="region"
                aria-label="Tabel parameter terkunci Stage 6G"
                className="overflow-x-auto rounded-md border border-ocean/12 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
              >
                <table className="w-full min-w-[680px] border-collapse text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-ocean/14 bg-cloud font-semibold text-ink">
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
                        <td className="px-3 py-2 text-right font-mono font-bold text-ink smr-tabular">
                          {formatNumberId(param.value)}
                        </td>
                        <td className="px-3 py-2 text-ink-secondary">{param.unit}</td>
                        <td className="px-3 py-2 text-ink-secondary">
                          <span className="font-mono text-[11px] font-semibold text-ink">{param.status}</span> · {param.limitation}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-md border border-ocean/12 bg-cloud/60 p-3 text-[12px]">
                <div className="font-bold text-ink">Sumber Rujukan Terkunci ({sourceManifestFrozen.length})</div>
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

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ocean/14 bg-white p-4 shadow-glass-sm">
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
