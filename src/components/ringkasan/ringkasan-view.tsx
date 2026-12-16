"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, ChevronDown, Compass, Layers, MapPin, ShieldAlert } from "lucide-react";
import {
  CategoryDistributionChart,
  type CategoryDistributionRow,
} from "@/components/charts/category-distribution-chart";
import { VillageSplitBar } from "@/components/charts/village-split-bar";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SourceMetadata } from "@/components/ui/source-metadata";
import type { RingkasanPageData, Stage6f1CategoryRow } from "@/lib/data/analytical";
import { formatAreaHa, formatNumberId, formatPercentId, humanizePublicCopy } from "@/lib/formatters";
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
    <div className="min-w-0 w-full space-y-8">
      {/* ====================================================================
          1. MAIN RESEARCH TAKEAWAY (Human-first executive viewport)
         ==================================================================== */}
      <section
        aria-label="Temuan Utama Wilayah Pilot"
        className="smr-card-warm grid grid-cols-1 gap-5 p-4 sm:gap-6 sm:p-7 lg:grid-cols-12"
      >
        <div className="flex flex-col justify-between space-y-5 lg:col-span-7">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-support">
              <span className="smr-eyebrow">
                {pilotScope.kecamatan} · {pilotScope.kabupaten}, {pilotScope.provinsi}
              </span>
              <span aria-hidden="true" className="hidden text-ocean/25 sm:inline">•</span>
              <EvidenceStatus tone="hold" label="Belum diverifikasi secara independen" />
            </div>

            <h1 className="text-page text-ink">
              Ringkasan Skrining Wilayah Pesisir Dua Desa Pilot
            </h1>

            <p className="max-w-[60ch] text-lead text-ink-secondary">
              Dari <strong className="font-semibold text-ink">792 unit</strong> grid kajian pada{" "}
              <strong className="font-medium text-ink">Desa Kuala Karang</strong> dan{" "}
              <strong className="font-medium text-ink">Desa Tanjung Bunga</strong>, skrining menandai{" "}
              <strong className="font-semibold text-[#732424]">28 unit</strong> untuk pemeriksaan tumpang tindih lahan produktif dan{" "}
              <strong className="font-semibold text-[#195446]">144 unit</strong> untuk pemeriksaan habitat mangrove. Hasil ini menyusun urutan cek lapangan,{" "}
              <strong className="font-semibold text-ink">bukan</strong> bukti kerusakan maupun izin intervensi.
            </p>
          </div>

          {/* Hairline 5-KPI Strip: explicitly separate evidence deferral (468) from authorization (0) */}
          <dl className="grid grid-cols-2 gap-4 border-y border-ocean/10 py-4 sm:grid-cols-3 xl:grid-cols-5">
            <div>
              <dt className="smr-kpi-label">Luas Wilayah Kajian</dt>
              <dd className="mt-1 font-sans text-[22px] font-extrabold leading-tight tracking-[-0.025em] text-ink smr-tabular sm:text-[26px]">
                {formatNumberId(pilotScope.total_area_ha, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{" "}
                <span className="smr-kpi-unit">ha</span>
              </dd>
            </div>
            <div>
              <dt className="smr-kpi-label">Petak Analisis 300 m</dt>
              <dd className="mt-1 font-sans text-[22px] font-extrabold leading-tight tracking-[-0.025em] text-ink smr-tabular sm:text-[26px]">
                {formatNumberId(baseline300m.total_units)}{" "}
                <span className="smr-kpi-unit">petak</span>
              </dd>
            </div>
            <div>
              <dt className="smr-kpi-label">Periksa Lahan Produktif</dt>
              <dd className="mt-1 font-sans text-[22px] font-extrabold leading-tight tracking-[-0.025em] text-[#732424] smr-tabular sm:text-[26px]">
                {formatNumberId(baseline300m.categories_smr23.ASSET_REVIEW)}{" "}
                <span className="smr-kpi-unit">petak</span>
              </dd>
            </div>
            <div>
              <dt className="smr-kpi-label">Perlu Pemeriksaan / Bukti Terbatas</dt>
              <dd className="mt-1 font-sans text-[20px] font-extrabold leading-tight tracking-[-0.02em] text-ink smr-tabular sm:text-[22px]">
                {formatNumberId(baseline300m.decision_routes.DEFER_VERIFY)} / 792
                <span className="mt-0.5 block text-caption font-normal tracking-normal text-ink-muted">
                  perlu pemeriksaan atau keterbatasan bukti
                </span>
              </dd>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <dt className="smr-kpi-label">Persetujuan Intervensi</dt>
              <dd className="mt-1 font-sans text-[20px] font-extrabold leading-tight tracking-[-0.02em] text-[#732424] smr-tabular sm:text-[22px]">
                0 / 792
                <span className="mt-0.5 block text-caption font-normal tracking-normal text-ink-muted">
                  petak mendapat persetujuan intervensi
                </span>
              </dd>
            </div>
          </dl>

          <p className="text-support leading-relaxed text-ink-secondary">
            <strong className="font-semibold text-ink">Kejelasan status keputusan:</strong>{" "}
            {formatNumberId(baseline300m.decision_routes.DEFER_VERIFY)}/792 petak memerlukan pemeriksaan atau memiliki keterbatasan bukti, dan 0/792 petak mendapat persetujuan intervensi.
          </p>

          <div className="flex flex-col gap-2.5 min-[440px]:flex-row min-[440px]:flex-wrap min-[440px]:items-center">
            <Button variant="primary" size="md" asChild className="w-full min-[440px]:w-auto">
              <Link href="/peta">
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Buka Peta Interaktif</span>
              </Link>
            </Button>
            <Button variant="outline" size="md" asChild className="w-full min-[440px]:w-auto">
              <Link href="/verifikasi">
                <Layers className="h-4 w-4" aria-hidden="true" />
                <span>Antrian Verifikasi (28 Unit)</span>
              </Link>
            </Button>
            <Button variant="ghost" size="md" asChild className="w-full min-[440px]:w-auto">
              <Link href="/analisis">
                <span>Bandingkan Model</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        {/* Clean Spatial Sentinel-2 Frame */}
        <aside
          aria-label="Konteks Citra Satelit Wilayah Kajian"
          className="flex flex-col justify-between overflow-hidden rounded-2xl border border-ocean/[0.1] bg-[#DCEBE7] p-4 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2 text-caption font-medium text-ink">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
              <span>Cakupan Pilot Teluk Pakedai</span>
            </span>
            <span className="font-mono text-ink-secondary">Sentinel-2 2026 (10 m)</span>
          </div>

          <div className="my-3 flex flex-1 items-center justify-center">
            <img
              src={`/datasets/${manifestMeta.datasetVersion}/imagery/s2_2026_rgb.webp`}
              alt="Komposit tahunan Sentinel-2 2026 warna asli 10 m untuk Desa Kuala Karang dan Desa Tanjung Bunga di Teluk Pakedai"
              width={776}
              height={1613}
              className="max-h-[240px] w-auto select-none object-contain drop-shadow-[0_10px_24px_rgba(16,47,58,0.16)] sm:max-h-[300px]"
            />
          </div>

          <p className="border-t border-ocean/10 pt-2.5 text-[12px] leading-snug text-ink-secondary">
            Komposit tahunan Sentinel-2 2026 dipotong tepat pada batas daratan Kuala Karang (291 unit) dan Tanjung Bunga (501 unit).
          </p>
        </aside>
      </section>

      {/* ====================================================================
          2. SAFETY WARNING + DATA-DRIVEN UNIT VS AREA DENOMINATORS
         ==================================================================== */}
      <section aria-label="Peringatan Keamanan dan Pemisahan Penyebut Unit vs Luas" className="space-y-4">
        <div
          role="note"
          className="flex items-start gap-3 rounded-2xl border border-[#C99A43]/55 bg-[#FCF7EC] px-4 py-3.5 text-body text-[#5C400D]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#8F6414]" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Tidak ada indikasi dalam skrining bukan berarti aman.</strong> Sebanyak{" "}
            <strong className="font-semibold smr-tabular">
              {formatNumberId(baseline300m.categories_smr23.NO_SIGNAL)} unit
            </strong>{" "}
            (<strong className="font-semibold smr-tabular">40,91%</strong> unit) berstatus{" "}
            <em>Belum ditemukan indikasi</em> pada cakupan sumber mangrove 2023, GMW 2025, dan aset terpetakan. Lokasi tersebut tetap belum diuji secara ekologi, hidrologi, atau tenurial.
          </p>
        </div>

        <div className="smr-card-warm grid grid-cols-1 divide-y divide-ocean/10 overflow-hidden md:grid-cols-2 md:divide-x md:divide-y-0">
          {/* Unit Denominator */}
          <div className="space-y-3 p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-panel text-ink">Basis Jumlah Kotak Grid</h2>
              <span className="font-sans text-support font-semibold text-tidal-deep smr-tabular">
                Penyebut: {formatNumberId(baseline300m.total_units)} unit
              </span>
            </div>

            <div
              aria-hidden="true"
              className="flex h-3 w-full overflow-hidden rounded-full bg-ocean/10"
            >
              <div
                style={{ width: `${adequateUnitPct}%` }}
                className="bg-[#2D806C]"
              />
              <div
                style={{ width: `${insufficientUnitPct}%` }}
                className="bg-[#858C95]"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 text-support">
              <div>
                <div className="smr-kpi-label">Data Cukup (Memadai)</div>
                <div className="mt-0.5 font-sans text-section font-bold tracking-[-0.015em] text-ink smr-tabular">
                  {formatNumberId(baseline300m.adequate_units)} unit ({formatPercentId(adequateUnitPct)})
                </div>
              </div>
              <div>
                <div className="smr-kpi-label">Data Belum Cukup</div>
                <div className="mt-0.5 font-sans text-section font-bold tracking-[-0.015em] text-ink smr-tabular">
                  {formatNumberId(baseline300m.insufficient_units)} unit ({formatPercentId(insufficientUnitPct)})
                </div>
              </div>
            </div>

            <p className="text-support text-ink-secondary">
              Menghitung jumlah sel grid 300 m apa adanya; potongan kecil di tepi sungai tetap dihitung 1 unit penuh.
            </p>
          </div>

          {/* Area Denominator */}
          <div className="space-y-3 p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-panel text-ink">Basis Luas Daratan Terpotong</h2>
              <span className="font-sans text-support font-semibold text-tidal-deep smr-tabular">
                Penyebut: {formatNumberId(pilotScope.total_area_ha, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha
              </span>
            </div>

            <div
              aria-hidden="true"
              className="flex h-3 w-full overflow-hidden rounded-full bg-ocean/10"
            >
              <div
                style={{ width: `${adequateAreaPct}%` }}
                className="bg-[#2D806C]"
              />
              <div
                style={{ width: `${Math.max(1.2, insufficientAreaPct)}%` }}
                className="bg-[#858C95]"
              />
            </div>

            <div className="grid grid-cols-2 gap-4 text-support">
              <div>
                <div className="smr-kpi-label">Luas Data Cukup</div>
                <div className="mt-0.5 font-sans text-section font-bold tracking-[-0.015em] text-ink smr-tabular">
                  {formatNumberId(baseline300m.adequate_area_ha, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  ha ({formatPercentId(adequateAreaPct)})
                </div>
              </div>
              <div>
                <div className="smr-kpi-label">Luas Belum Cukup</div>
                <div className="mt-0.5 font-sans text-section font-bold tracking-[-0.015em] text-ink smr-tabular">
                  {formatNumberId(baseline300m.insufficient_area_ha, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  ha ({formatPercentId(insufficientAreaPct)})
                </div>
              </div>
            </div>

            <p className="text-support text-ink-secondary">
              36 unit kurang menyumbang <strong className="font-semibold text-ink">4,55%</strong> jumlah kotak namun hanya{" "}
              <strong className="font-semibold text-ink">0,15%</strong> luas daratan karena berupa fragmen batas pesisir.
            </p>
          </div>
        </div>
      </section>

      {/* ====================================================================
          3. FIVE-CATEGORY SCREENING DISTRIBUTION
         ==================================================================== */}
      <CategoryDistributionChart
        title={
          selectedDesa === "ALL"
            ? "Distribusi Lima Kategori Skrining Baseline 300 m (Gabungan Dua Desa)"
            : `Distribusi Lima Kategori Skrining 300 m · Desa ${selectedDesa}`
        }
        questionCaption="Berapa banyak unit dan berapa hektar luas terpotong pada tiap prioritas pemeriksaan lapangan?"
        rows={activeRows}
        metricMode={metricMode}
        denominatorUnits={activeDenominatorUnits}
        denominatorAreaHa={activeDenominatorAreaHa}
        desaFilter={selectedDesa}
        model="SMR23"
        controlsSlot={
          <>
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
          </>
        }
      />

      {/* ====================================================================
          4. GEOGRAPHIC DISTRIBUTION ACROSS BOTH PILOT VILLAGES
         ==================================================================== */}
      <section aria-label="Ringkasan Tingkat Desa Pilot" className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-panel font-bold text-ink">Sebaran pada Dua Desa Pilot</h2>
          <p className="text-support text-ink-secondary">
            Statistik jumlah kotak dan luas terpotong dilaporkan terpisah untuk Desa Kuala Karang dan Desa Tanjung Bunga.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {pilotScope.villages.map((village) => {
            const vRows = toDistributionRows(villageCategoryRows, village.desa);
            const vInsufficient = vRows.find((r) => r.category === "INSUFFICIENT")?.units ?? 0;
            const vAdequate = village.units_by_scale["300"] - vInsufficient;
            const vAsset = vRows.find((r) => r.category === "ASSET_REVIEW")?.units ?? 0;
            const vHabitat = vRows.find((r) => r.category === "HABITAT_REVIEW")?.units ?? 0;

            return (
              <article
                key={village.desa_id}
                className="flex flex-col justify-between space-y-4 rounded-lg border border-ocean/[0.12] bg-white p-5 sm:p-6"
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ocean/10 pb-3">
                    <h3 className="text-panel text-ink">Desa {village.desa}</h3>
                    <span className="font-mono text-caption text-ink-muted">
                      Kode Kemendagri {village.desa_id}
                    </span>
                  </div>

                  <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <div>
                      <dt className="smr-kpi-label">Luas Terpotong</dt>
                      <dd className="mt-0.5 font-sans text-section font-extrabold tracking-[-0.02em] text-ink smr-tabular">
                        {formatNumberId(village.area_ha, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{" "}
                        <span className="font-medium text-ink-muted">ha</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="smr-kpi-label">Total Unit 300 m</dt>
                      <dd className="mt-0.5 font-sans text-section font-extrabold tracking-[-0.02em] text-ink smr-tabular">
                        {formatNumberId(village.units_by_scale["300"])}{" "}
                        <span className="font-medium text-ink-muted">unit</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="smr-kpi-label">Cukup / Kurang</dt>
                      <dd className="mt-0.5 font-sans text-section font-extrabold tracking-[-0.02em] text-ink smr-tabular">
                        {formatNumberId(vAdequate)} / {formatNumberId(vInsufficient)}
                      </dd>
                    </div>
                    <div>
                      <dt className="smr-kpi-label">Lahan / Habitat</dt>
                      <dd className="mt-0.5 font-sans text-section font-extrabold tracking-[-0.02em] text-ink smr-tabular">
                        {formatNumberId(vAsset)} / {formatNumberId(vHabitat)}
                      </dd>
                    </div>
                  </dl>

                  <VillageSplitBar
                    label={`Desa ${village.desa}`}
                    rows={vRows}
                    totalUnits={village.units_by_scale["300"]}
                    totalAreaHa={village.area_ha}
                  />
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
                      <span>Prioritas Verifikasi ({formatNumberId(vAsset)} unit)</span>
                    </Link>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ====================================================================
          5. PRIORITY VERIFICATION NEEDS & ACTION LINKS
         ==================================================================== */}
      <section
        aria-label="Prioritas Verifikasi dan Tautan Lanjutan"
        className="rounded-lg border border-ocean/[0.12] bg-white p-5 sm:p-6"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-5">
            <h2 className="text-panel font-bold text-ink">Prioritas Pemeriksaan Lapangan</h2>
            <p className="text-support leading-relaxed text-ink-secondary">
              Unit berprioritas tinggi bukan lokasi kerusakan terkonfirmasi ataupun lokasi yang sudah disetujui untuk intervensi fisik. Keduanya membutuhkan peninjauan bukti visual dan survei lapangan terlebih dahulu.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            <div className="flex flex-col justify-between rounded-md border border-[#A94343]/30 bg-[#FCF6F6] p-4">
              <div>
                <div className="font-sans text-panel font-extrabold tracking-[-0.02em] text-[#732424] smr-tabular">
                  {formatNumberId(baseline300m.categories_smr23.ASSET_REVIEW)} unit
                </div>
                <h3 className="mt-0.5 text-section text-ink">Periksa lahan produktif</h3>
                <p className="mt-1 text-support text-ink-secondary">
                  Sinyal mangrove beririsan dengan referensi sawah, tambak, atau kebun (BIG/RBI). Perlu cek hak guna dan aktivitas aktual sebelum tindakan apa pun.
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" asChild>
                  <Link href="/peta?category=ASSET_REVIEW">
                    <span>Saring di Peta</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/ekonomi">Konteks Ekonomi Sawah</Link>
                </Button>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-md border border-[#2D806C]/30 bg-[#F2F9F6] p-4">
              <div>
                <div className="font-sans text-panel font-extrabold tracking-[-0.02em] text-[#195446] smr-tabular">
                  {formatNumberId(baseline300m.categories_smr23.HABITAT_REVIEW)} unit
                </div>
                <h3 className="mt-0.5 text-section text-ink">Periksa habitat mangrove</h3>
                <p className="mt-1 text-support text-ink-secondary">
                  Dua produk 2023 konsisten menangkap sinyal mangrove tanpa tumpang tindih aset terpetakan. Perlu verifikasi kondisi tutupan, pasang surut, dan tenurial.
                </p>
              </div>
              <div className="mt-3">
                <Button variant="outline" size="sm" asChild>
                  <Link href="/peta?category=HABITAT_REVIEW">
                    <span>Saring di Peta</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          6. EXPANDABLE TECHNICAL CONTEXT (Progressive disclosure)
         ==================================================================== */}
      <details className="group rounded-lg border border-ocean/[0.12] bg-white">
        <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-body font-bold text-ink hover:bg-cloud/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal">
          <span>Konteks Teknis, Kontrol Mutu Satelit &amp; Batasan Cakupan</span>
          <ChevronDown
            className="h-4 w-4 shrink-0 text-ink-secondary transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <div className="space-y-6 border-t border-ocean/10 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <EvidenceStatus tone="technical_pass" label="Pemeriksaan Teknis: Lulus Uji Konsistensi" />
            <EvidenceStatus tone="hold" label="Survei Lapangan: Menunggu Verifikasi" />
            <EvidenceStatus tone="not_authorized" label="Keputusan Intervensi: 0/792 Disetujui" />
            <span className="font-mono text-support text-ink-secondary smr-tabular">
              Luas planar tepat: {formatNumberId(pilotScope.total_area_ha, {
                minimumFractionDigits: 6,
                maximumFractionDigits: 6,
              })}{" "}
              ha (EPSG:32749) · Resolusi lain: 150 m = {formatNumberId(pilotScope.units_by_scale["150"])} unit, 600 m = {formatNumberId(pilotScope.units_by_scale["600"])} unit
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="min-w-0 space-y-3 lg:col-span-7">
              <h3 className="text-section font-bold text-ink">
                Kontrol Mutu Pengamatan Satelit Sentinel-2
              </h3>
              <div className="overflow-x-auto rounded-md border border-ocean/10">
                <table className="w-full border-collapse text-left text-support">
                  <caption className="sr-only">
                    Kontrol mutu observasi Sentinel-2 dan Dynamic World tingkat desa tahun 2025 dan 2026
                  </caption>
                  <thead>
                    <tr className="border-b border-ocean/15 bg-cloud font-semibold text-ink-secondary">
                      <th scope="col" className="px-3 py-2">Desa &amp; Tahun</th>
                      <th scope="col" className="px-3 py-2 text-right">Sentinel-2 Valid</th>
                      <th scope="col" className="px-3 py-2 text-right">Hari Kandidat</th>
                      <th scope="col" className="px-3 py-2 text-right">Dynamic World Lolos Gate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ocean/10">
                    {stage6bQc.map((qc) => (
                      <tr key={`${qc.desa}-${qc.year}`}>
                        <th scope="row" className="px-3 py-2 font-semibold text-ink">
                          {qc.desa} · <span className="font-mono">{qc.year}</span>
                        </th>
                        <td className="px-3 py-2 text-right font-mono smr-tabular">
                          {formatPercentId(qc.s2_valid_pct, 1)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono smr-tabular">
                          {formatNumberId(qc.s2_candidate_days)} hari
                        </td>
                        <td className="px-3 py-2 text-right font-mono smr-tabular">
                          {formatPercentId(qc.dw_screened_pct, 2)} ({formatAreaHa(qc.dw_screened_ha)})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2 pt-2">
                <h4 className="text-support font-bold text-ink">
                  Cakupan Layer Tambahan &amp; Catatan Pengolahan
                </h4>
                <ul className="space-y-1.5 text-support text-ink-secondary">
                  {manifestMeta.unavailableLayers.map((layer) => (
                    <li
                      key={layer.id}
                      className="flex items-start gap-2 rounded-xs bg-cloud px-3 py-2"
                    >
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#732424]" aria-hidden="true" />
                      <div>
                        <strong className="text-ink">{humanizePublicCopy(layer.label_id)}:</strong> {humanizePublicCopy(layer.reason_id)}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-md border border-ocean/10 bg-cloud p-4">
                <h3 className="text-section font-bold text-ink">Batasan Metode &amp; Tata Kelola</h3>
                <ul className="mt-2.5 space-y-2 text-support leading-relaxed text-ink-secondary">
                  <li>
                    • <strong className="text-ink">Dukungan temporal bersama:</strong> Label model 2023 (GMW23, CGMD23, SMR23) berbagi gerbang GMW 2025 tingkat unit.
                  </li>
                  <li>
                    • <strong className="text-ink">Validasi lapangan &amp; akurasi:</strong>{" "}
                    <span className="font-semibold text-ink">
                      Menunggu verifikasi lapangan independen
                    </span>{" "}
                    (belum ada data rujukan lapangan independen).
                  </li>
                  <li>
                    • <strong className="text-ink">Hidrologi, tenurial &amp; evaluasi ekonomi lanjutan:</strong>{" "}
                    <span className="font-semibold text-ink">Belum diverifikasi di tapak</span> (kategori skrining tidak menggantikan uji biofisik atau hak guna lahan; simulasi tersedia di Kalkulator Ekonomi).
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
          </div>
        </div>
      </details>
    </div>
  );
}
