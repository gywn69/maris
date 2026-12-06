"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Compass, Layers, MapPin, ShieldAlert } from "lucide-react";
import {
  CategoryDistributionChart,
  type CategoryDistributionRow,
} from "@/components/charts/category-distribution-chart";
import { VillageSplitBar } from "@/components/charts/village-split-bar";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { GlassSurface } from "@/components/ui/glass-surface";
import { Metric } from "@/components/ui/metric";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SourceMetadata } from "@/components/ui/source-metadata";
import type { RingkasanPageData, Stage6f1CategoryRow } from "@/lib/data/analytical";
import { formatAreaHa, formatNumberId, formatPercentId } from "@/lib/formatters";
import type { ScreeningCategory, VillageFilter } from "@/lib/schemas";

const CATEGORY_ORDER: readonly ScreeningCategory[] = [
  "ASSET_REVIEW",
  "HABITAT_REVIEW",
  "WEAK_REVIEW",
  "INSUFFICIENT",
  "NO_SIGNAL",
];

const VILLAGE_OPTIONS: ReadonlyArray<{ value: VillageFilter; label: string }> = [
  { value: "ALL", label: "Semua Wilayah (792)" },
  { value: "Kuala Karang", label: "Kuala Karang (291)" },
  { value: "Tanjung Bunga", label: "Tanjung Bunga (501)" },
];

const METRIC_MODE_OPTIONS: ReadonlyArray<{ value: "units" | "area"; label: string }> = [
  { value: "units", label: "Berbasis Unit" },
  { value: "area", label: "Berbasis Luas (ha)" },
];

function toDistributionRows(
  rows: readonly Stage6f1CategoryRow[],
  desa: VillageFilter
): CategoryDistributionRow[] {
  const byCat = new Map<ScreeningCategory, Stage6f1CategoryRow>();
  for (const r of rows) {
    if (r.desa === desa) {
      byCat.set(r.category, r);
    }
  }
  return CATEGORY_ORDER.map((cat) => {
    const found = byCat.get(cat);
    return {
      category: cat,
      units: found?.units ?? 0,
      unitAreaHa: found?.unit_area_ha ?? 0,
      unitShare: found?.unit_share ?? 0,
      areaShare: found?.area_share ?? 0,
      mappedProductiveHa: found?.mapped_productive_ha ?? 0,
    };
  });
}

export function RingkasanView({ data }: { data: RingkasanPageData }) {
  const [selectedDesa, setSelectedDesa] = React.useState<VillageFilter>("ALL");
  const [metricMode, setMetricMode] = React.useState<"units" | "area">("units");

  const { manifestMeta, pilotScope, baseline300m, villageCategoryRows, stage6bQc } = data;

  const activeRows = React.useMemo(
    () => toDistributionRows(villageCategoryRows, selectedDesa),
    [villageCategoryRows, selectedDesa]
  );

  const activeDenominatorUnits = React.useMemo(
    () => activeRows.reduce((sum, r) => sum + r.units, 0),
    [activeRows]
  );

  const activeDenominatorAreaHa = React.useMemo(
    () => activeRows.reduce((sum, r) => sum + r.unitAreaHa, 0),
    [activeRows]
  );

  const adequateUnitPct = (baseline300m.adequate_units / baseline300m.total_units) * 100;
  const insufficientUnitPct = (baseline300m.insufficient_units / baseline300m.total_units) * 100;
  const adequateAreaPct = (baseline300m.adequate_area_ha / pilotScope.total_area_ha) * 100;
  const insufficientAreaPct = (baseline300m.insufficient_area_ha / pilotScope.total_area_ha) * 100;

  return (
    <div className="min-w-0 w-full space-y-6 py-2">
      {/* Editorial Hero + Spatial Context Imagery */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-lg border border-ocean/14 bg-white p-6 shadow-glass-sm lg:col-span-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <EvidenceStatus tone="technical_pass" label="QC Teknis Stage 6E: PASS" />
              <EvidenceStatus tone="hold" label="Validasi Independen: HOLD" />
              <EvidenceStatus tone="not_authorized" label="Otorisasi Intervensi: NOT_AUTHORIZED" />
            </div>

            <div className="space-y-2">
              <p className="text-support font-bold uppercase tracking-wide text-tidal-deep">
                Kecamatan {pilotScope.kecamatan} · Kabupaten {pilotScope.kabupaten} ·{" "}
                {pilotScope.provinsi}
              </p>
              <h1 className="text-page font-bold leading-tight text-ink">
                Ringkasan Skrining Wilayah Pesisir Dua Desa Pilot
              </h1>
              <p className="text-body leading-relaxed text-ink-secondary">
                Halaman ini menyajikan ringkasan skrining keputusan pesisir pada{" "}
                <strong className="text-ink">Desa Kuala Karang</strong> dan{" "}
                <strong className="text-ink">Desa Tanjung Bunga</strong> untuk menyusun urutan pemeriksaan bukti awal. Skrining ini{" "}
                <strong className="text-ink">bukan</strong> peta risiko bencana, penentu kelayakan restorasi, persetujuan perubahan lahan, maupun pemantauan waktu-nyata.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-md border border-ocean/12 bg-cloud p-4 sm:grid-cols-3">
              <Metric
                label="Luas Wilayah Kajian"
                value={formatNumberId(pilotScope.total_area_ha, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
                unit="ha"
                qualifier={`Tepat ${formatNumberId(pilotScope.total_area_ha, {
                  minimumFractionDigits: 6,
                  maximumFractionDigits: 6,
                })} ha (EPSG:32749)`}
              />
              <Metric
                label="Unit Baseline 300 m"
                value={formatNumberId(baseline300m.total_units)}
                unit="unit"
                qualifier="Resolusi pelaporan utama (Stage 6E)"
              />
              <Metric
                label="Tunda & Periksa Bukti"
                value={formatNumberId(baseline300m.decision_routes.DEFER_VERIFY)}
                unit="unit"
                qualifier="792/792 belum diizinkan intervensi"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-ocean/10 pt-4">
            <Button variant="primary" size="md" asChild>
              <Link href="/peta">
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Buka Peta Interaktif (300 m)</span>
              </Link>
            </Button>
            <Button variant="outline" size="md" asChild>
              <Link href="/verifikasi">
                <Layers className="h-4 w-4" aria-hidden="true" />
                <span>Buka Antrian Verifikasi (28 Unit)</span>
              </Link>
            </Button>
            <Button variant="ghost" size="md" asChild>
              <Link href="/analisis">
                <span>Bandingkan Model Stage 6F.1</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        {/* Spatial Context Imagery with selective True Coastal Glass over real raster */}
        <aside
          aria-label="Konteks Citra Satelit Wilayah Kajian"
          className="relative flex min-h-[340px] flex-col justify-between overflow-hidden rounded-lg border border-ocean/16 bg-[radial-gradient(ellipse_at_25%_20%,#b7d5cb_0%,transparent_60%),radial-gradient(ellipse_at_80%_80%,#8dbdb2_0%,transparent_65%),#d4e6e2] p-4 shadow-glass-sm lg:col-span-5"
        >
          <div className="relative flex flex-1 items-center justify-center">
            <img
              src={`/datasets/${manifestMeta.datasetVersion}/imagery/s2_2026_rgb.webp`}
              alt="Komposit tahunan Sentinel-2 2026 warna asli 10 m untuk Desa Kuala Karang dan Desa Tanjung Bunga di Teluk Pakedai"
              width={776}
              height={1613}
              className="max-h-[330px] w-auto select-none object-contain drop-shadow-[0_10px_24px_rgba(16,47,58,0.16)]"
            />

            <GlassSurface
              variant="panel"
              radius="md"
              padded
              className="absolute bottom-2 left-2 right-2 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-support font-bold text-ink">
                  <MapPin className="h-4 w-4 text-tidal" aria-hidden="true" />
                  <span>Cakupan Spasial Teluk Pakedai</span>
                </span>
                <span className="font-mono text-support font-semibold text-tidal-deep smr-tabular">
                  150 m: {formatNumberId(pilotScope.units_by_scale["150"])} · 600 m:{" "}
                  {formatNumberId(pilotScope.units_by_scale["600"])}
                </span>
              </div>
              <p className="text-support leading-snug text-ink-secondary">
                Komposit Sentinel-2 2026 (10 m) dipotong pada wilayah pilot. Setiap sel grid 300 m dipotong tepat ke batas daratan wilayah kajian.
              </p>
            </GlassSurface>
          </div>

          <p className="mt-2 rounded-xs bg-white/85 px-2.5 py-1 text-[12px] font-medium text-ink-secondary">
            Citra: Sentinel-2 2026 komposit tahunan 10 m (Stage 6B V2) · Batas indikatif BIG/RBI
          </p>
        </aside>
      </section>

      {/* Unit vs Area Separation + No-Signal Safety Notice */}
      <section aria-label="Pemisahan Statistik Unit dan Luas Terpotong" className="space-y-3">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-panel font-bold text-ink">Statistik Berbasis Unit (Grid 300 m)</h2>
              <span className="font-mono text-support font-semibold text-tidal-deep smr-tabular">
                Penyebut: {formatNumberId(baseline300m.total_units)} unit
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-md bg-cloud p-3">
                <div className="text-support font-semibold text-ink-secondary">Data Memadai (Adequate)</div>
                <div className="mt-1 font-mono text-panel font-bold text-ink smr-tabular">
                  {formatNumberId(baseline300m.adequate_units)} unit
                </div>
                <div className="font-mono text-support text-ink-secondary smr-tabular">
                  {formatPercentId(adequateUnitPct)} dari 792 unit
                </div>
              </div>
              <div className="rounded-md bg-cloud p-3">
                <div className="text-support font-semibold text-ink-secondary">Data Belum Cukup</div>
                <div className="mt-1 font-mono text-panel font-bold text-ink smr-tabular">
                  {formatNumberId(baseline300m.insufficient_units)} unit
                </div>
                <div className="font-mono text-support text-ink-secondary smr-tabular">
                  {formatPercentId(insufficientUnitPct)} dari 792 unit
                </div>
              </div>
            </div>
            <p className="mt-3 text-support leading-relaxed text-ink-secondary">
              Proporsi unit menghitung jumlah sel grid 300 m tanpa menimbang ukuran potongan batas. Fragmen kecil di tepi sungai/pesisir dihitung 1 unit penuh dalam basis jumlah unit.
            </p>
          </div>

          <div className="rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-panel font-bold text-ink">
                Statistik Berbasis Luas Terpotong (EPSG:32749)
              </h2>
              <span className="font-mono text-support font-semibold text-tidal-deep smr-tabular">
                Penyebut: {formatNumberId(pilotScope.total_area_ha, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-md bg-cloud p-3">
                <div className="text-support font-semibold text-ink-secondary">Luas Data Memadai</div>
                <div className="mt-1 font-mono text-panel font-bold text-ink smr-tabular">
                  {formatNumberId(baseline300m.adequate_area_ha, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  ha
                </div>
                <div className="font-mono text-support text-ink-secondary smr-tabular">
                  {formatPercentId(adequateAreaPct)} dari total wilayah
                </div>
              </div>
              <div className="rounded-md bg-cloud p-3">
                <div className="text-support font-semibold text-ink-secondary">Luas Belum Cukup</div>
                <div className="mt-1 font-mono text-panel font-bold text-ink smr-tabular">
                  {formatNumberId(baseline300m.insufficient_area_ha, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  ha
                </div>
                <div className="font-mono text-support text-ink-secondary smr-tabular">
                  {formatPercentId(insufficientAreaPct)} dari total wilayah
                </div>
              </div>
            </div>
            <p className="mt-3 text-support leading-relaxed text-ink-secondary">
              36 unit berdata belum cukup mewakili{" "}
              <strong className="font-mono text-ink">4,55%</strong> jumlah unit, namun hanya{" "}
              <strong className="font-mono text-ink">0,15%</strong> dari luas daratan terpotong karena seluruhnya berupa fragmen tepi batas.
            </p>
          </div>
        </div>

        <div
          role="note"
          className="flex items-start gap-3 rounded-md border border-[#C99A43]/55 bg-[#FCF7EC] px-4 py-3 text-body text-[#5C400D]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#8F6414]" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Tidak ada indikasi dalam skrining bukan berarti aman.</strong> Sebanyak{" "}
            <strong className="font-mono smr-tabular">
              {formatNumberId(baseline300m.categories_smr23.NO_SIGNAL)}
            </strong>{" "}
            unit (<strong className="font-mono smr-tabular">40,91%</strong> unit) berkategori{" "}
            <em>Tidak ada indikasi dalam skrining</em> pada cakupan sempit sinyal mangrove 2023, GMW 2025, dan tambak terpetakan — lokasi tanpa sinyal maupun data belum cukup tetap tidak dinyatakan aman dari kendala ekologi, hidrologi, atau tenurial.
          </p>
        </div>
      </section>

      {/* Interactive 5-Category Distribution Section */}
      <section aria-label="Distribusi Lima Kategori Skrining Interaktif" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-ocean/14 bg-white px-5 py-4 shadow-glass-sm">
          <SegmentedControl
            label="Saring Wilayah"
            value={selectedDesa}
            onValueChange={setSelectedDesa}
            options={VILLAGE_OPTIONS}
          />
          <SegmentedControl
            label="Basis Pengukuran (Jangan Disamakan)"
            value={metricMode}
            onValueChange={setMetricMode}
            options={METRIC_MODE_OPTIONS}
          />
        </div>

        <CategoryDistributionChart
          title={
            selectedDesa === "ALL"
              ? "Distribusi Lima Kategori Skrining Baseline 300 m (Gabungan Dua Desa)"
              : `Distribusi Lima Kategori Skrining 300 m · Desa ${selectedDesa}`
          }
          questionCaption="Pertanyaan yang dijawab: Berapa banyak unit dan berapa hektar luas terpotong yang masuk ke masing-masing kategori prioritas skrining SMR?"
          rows={activeRows}
          metricMode={metricMode}
          denominatorUnits={activeDenominatorUnits}
          denominatorAreaHa={activeDenominatorAreaHa}
          desaFilter={selectedDesa}
          model="SMR23"
        />
      </section>

      {/* Village-Level Summaries */}
      <section aria-label="Ringkasan Tingkat Desa Pilot" className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-panel font-bold text-ink">Perbandingan Dua Desa Pilot</h2>
          <p className="text-support text-ink-secondary">
            Setiap desa menampilkan statistik unit (grid 300 m) dan luas terpotong (EPSG:32749) secara terpisah beserta tautan langsung ke peta tersaring.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {pilotScope.villages.map((village) => {
            const vRows = toDistributionRows(villageCategoryRows, village.desa);
            const vInsufficient = vRows.find((r) => r.category === "INSUFFICIENT")?.units ?? 0;
            const vAdequate = village.units_by_scale["300"] - vInsufficient;
            const vAsset = vRows.find((r) => r.category === "ASSET_REVIEW")?.units ?? 0;
            const vHabitat = vRows.find((r) => r.category === "HABITAT_REVIEW")?.units ?? 0;

            return (
              <article
                key={village.desa_id}
                className="flex flex-col justify-between space-y-4 rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-panel font-bold text-ink">Desa {village.desa}</h3>
                    <span className="font-mono text-support font-medium text-ink-secondary">
                      Kode Kemendagri {village.desa_id}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <Metric
                      label="Luas Terpotong"
                      value={formatNumberId(village.area_ha, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                      unit="ha"
                    />
                    <Metric
                      label="Total Unit 300 m"
                      value={formatNumberId(village.units_by_scale["300"])}
                      unit="unit"
                    />
                    <Metric
                      label="Data Cukup / Kurang"
                      value={`${formatNumberId(vAdequate)} / ${formatNumberId(vInsufficient)}`}
                      unit="unit"
                    />
                    <Metric
                      label="Aset / Habitat"
                      value={`${formatNumberId(vAsset)} / ${formatNumberId(vHabitat)}`}
                      unit="unit"
                    />
                  </div>

                  <VillageSplitBar
                    label={`Desa ${village.desa}`}
                    rows={vRows}
                    totalUnits={village.units_by_scale["300"]}
                    totalAreaHa={village.area_ha}
                  />

                  <p className="font-mono text-support text-ink-secondary smr-tabular">
                    Skala lain sebagai pembanding: 150 m ={" "}
                    {formatNumberId(village.units_by_scale["150"])} unit · 600 m ={" "}
                    {formatNumberId(village.units_by_scale["600"])} unit
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-ocean/10 pt-3">
                  <Button variant="outline" size="sm" asChild>
                    <Link
                      href={`/peta?scale=300&protocol=absolute&desa=${encodeURIComponent(
                        village.desa
                      )}`}
                    >
                      <span>Buka Peta Desa {village.desa}</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href={`/verifikasi?desa=${encodeURIComponent(village.desa)}`}>
                      <span>Prioritas Verifikasi ({formatNumberId(vAsset)} aset)</span>
                    </Link>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Data Sufficiency, Limitations & Provenance */}
      <section aria-label="Kecukupan Data dan Batasan Riset" className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 overflow-hidden rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm lg:col-span-7">
          <div className="space-y-1">
            <h2 className="text-panel font-bold text-ink">
              Kecukupan Pengamatan Satelit &amp; Lapisan Tidak Tersedia
            </h2>
            <p className="text-support text-ink-secondary">
              Ringkasan kontrol mutu komposit Sentinel-2 &amp; Dynamic World (Stage 6B V2) serta komponen riset yang sengaja ditahan hingga data primer tersedia.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-body">
              <caption className="sr-only">
                Kontrol mutu observasi Sentinel-2 dan Dynamic World tingkat desa tahun 2025 dan 2026
              </caption>
              <thead>
                <tr className="border-b border-ocean/16 text-support font-semibold text-ink-secondary">
                  <th scope="col" className="py-2 pr-3">
                    Desa &amp; Tahun
                  </th>
                  <th scope="col" className="px-3 py-2 text-right">
                    Sentinel-2 Valid
                  </th>
                  <th scope="col" className="px-3 py-2 text-right">
                    Hari Kandidat S2
                  </th>
                  <th scope="col" className="py-2 pl-3 text-right">
                    Cakupan Dynamic World Lolos Gate
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ocean/10">
                {stage6bQc.map((qc) => (
                  <tr key={`${qc.desa}-${qc.year}`}>
                    <th scope="row" className="py-2 pr-3 font-semibold text-ink">
                      {qc.desa} · <span className="font-mono">{qc.year}</span>
                    </th>
                    <td className="px-3 py-2 text-right font-mono smr-tabular">
                      {formatPercentId(qc.s2_valid_pct, 1)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono smr-tabular">
                      {formatNumberId(qc.s2_candidate_days)} hari
                    </td>
                    <td className="py-2 pl-3 text-right font-mono smr-tabular">
                      {formatPercentId(qc.dw_screened_pct, 2)} (
                      {formatAreaHa(qc.dw_screened_ha)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-2 border-t border-ocean/12 pt-3">
            <h3 className="text-section font-bold text-ink">
              Lapisan &amp; Validasi yang Ditahan (Unavailable / HOLD)
            </h3>
            <ul className="space-y-2 text-support text-ink-secondary">
              {manifestMeta.unavailableLayers.map((layer) => (
                <li
                  key={layer.id}
                  className="flex items-start gap-2 rounded-xs bg-cloud px-3 py-2"
                >
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#732424]" aria-hidden="true" />
                  <div>
                    <strong className="text-ink">{layer.label_id}:</strong> {layer.reason_id}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
            <h2 className="text-panel font-bold text-ink">Batasan Keputusan &amp; Gerbang HOLD</h2>
            <ul className="mt-3 space-y-2 text-support leading-relaxed text-ink-secondary">
              <li>
                • <strong className="text-ink">Dukungan temporal bersama:</strong> Label model 2023 (GMW23, CGMD23, SMR23) berbagi gerbang GMW 2025 tingkat unit.
              </li>
              <li>
                • <strong className="text-ink">Validasi lapangan &amp; akurasi:</strong>{" "}
                <span className="font-mono font-semibold text-ink">
                  {manifestMeta.holdGates.independent_accuracy_validation ?? "HOLD"}
                </span>{" "}
                — belum ada data rujukan lapangan independen.
              </li>
              <li>
                • <strong className="text-ink">Hidrologi, tenurial &amp; NPV ekonomi:</strong>{" "}
                <span className="font-mono font-semibold text-ink">HOLD</span> — kategori tidak menggantikan uji biofisik atau hak guna lahan.
              </li>
              <li>
                • <strong className="text-ink">Area nominal vs unit terpotong:</strong> Irisan piksel raster 30 m (kelipatan 0,09 ha) dilaporkan terpisah dari luas unit poligon EPSG:32749.
              </li>
            </ul>
          </div>

          <SourceMetadata
            datasetVersion={manifestMeta.datasetVersion}
            releaseDate={manifestMeta.releaseDate}
            authoritativeCrs={manifestMeta.authoritativeCrs}
            defaultOpen
          />
        </div>
      </section>
    </div>
  );
}
