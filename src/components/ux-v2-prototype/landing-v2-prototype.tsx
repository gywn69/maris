"use client";

import * as React from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { ArrowRight, Compass, Layers, ShieldAlert } from "lucide-react";
import {
  SpatialGridSvg,
  type SpatialGridMode,
} from "@/components/landing/spatial-grid-svg";
import { buildUnifiedPrototypeStyle } from "@/components/ux-v2-prototype/basemap-config";
import type { LandingPageData } from "@/lib/data/landing";
import { formatAreaHa, formatNumberId, formatPercentId } from "@/lib/formatters";
import { SCREENING_CATEGORIES } from "@/lib/schemas";
import { cn } from "@/lib/utils";

interface NarrativeLayerStep {
  num: string;
  title: string;
  summary: string;
  caveat: string;
  mode: SpatialGridMode | "imagery";
}

const INTEGRATED_STEPS: readonly NarrativeLayerStep[] = [
  {
    num: "01",
    title: "Sinyal mangrove dua sumber 2023",
    summary:
      "Menggabungkan indikasi mangrove dari GMW v4 dan CGMD 2023 pada cakupan piksel 30 m bersama dukungan tahun 2025 tingkat petak.",
    caveat: "Perbandingan disajikan per petak analisis karena raster mentah tidak dibundel.",
    mode: "layer_mangrove",
  },
  {
    num: "02",
    title: "Kondisi vegetasi Sentinel-2 2026",
    summary:
      "Menyajikan komposit tahunan 10 m untuk melihat tutupan kanopi, alur sungai, dan tambak secara visual.",
    caveat: "Komposit tahunan mencerminkan rata-rata musiman, bukan pemantauan waktu-nyata.",
    mode: "imagery",
  },
  {
    num: "03",
    title: "Ketidaksepakatan dan ketidakpastian",
    summary:
      "Menandai petak ketika kedua peta mangrove saling berbeda sehingga kebutuhan verifikasi tidak tertutup angka tunggal.",
    caveat: "Perbedaan antarpeta berarti perlu dicek ulang, bukan bukti kerusakan.",
    mode: "layer_disagreement",
  },
  {
    num: "04",
    title: "Pertemuan dengan lahan produktif",
    summary:
      "Menyilangkan hasil skrining dengan rujukan sawah baku, tambak, dan perkebunan agar potensi irisan lahan warga terdeteksi sejak awal.",
    caveat: "Peta rujukan tidak membuktikan status garapan aktif atau kepemilikan lahan.",
    mode: "layer_assets",
  },
];

export function LandingV2Prototype({ data }: { data: LandingPageData }) {
  const heroMapRef = React.useRef<HTMLDivElement | null>(null);
  const [heroMapIdle, setHeroMapIdle] = React.useState(false);
  const [activeLayerStep, setActiveLayerStep] = React.useState(0);
  const [metricBasis, setMetricBasis] = React.useState<"units" | "area">("units");

  // Non-interactive authentic Esri World Imagery coastal framing for Scene 1 Hero
  React.useEffect(() => {
    const el = heroMapRef.current;
    if (!el) return;

    maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
    const isNarrow = window.innerWidth < 1024;
    let map: maplibregl.Map | null = null;
    try {
      map = new maplibregl.Map({
        container: el,
        style: buildUnifiedPrototypeStyle("satelit"),
        center: isNarrow ? [109.133, -0.435] : [109.082, -0.415],
        zoom: isNarrow ? 10.6 : 11.1,
        interactive: false,
        attributionControl: false,
      });
    } catch {
      return;
    }

    map.on("load", () => {
      if (!map) return;
      map.addSource("hero-aoi", {
        type: "geojson",
        data: `/datasets/${data.datasetVersion}/reference/pilot_aoi.geojson`,
      });
      map.addLayer({
        id: "hero-aoi-fill",
        type: "fill",
        source: "hero-aoi",
        paint: {
          "fill-color": "#58A68C",
          "fill-opacity": 0.14,
        },
      });
      map.addLayer({
        id: "hero-aoi-line",
        type: "line",
        source: "hero-aoi",
        paint: {
          "line-color": "#B7D5CB",
          "line-width": 1.8,
          "line-opacity": 0.9,
        },
      });
    });

    map.on("idle", () => setHeroMapIdle(true));

    return () => {
      map?.remove();
    };
  }, [data.datasetVersion]);

  const currentStep = INTEGRATED_STEPS[activeLayerStep] ?? INTEGRATED_STEPS[0]!;

  return (
    <div
      className="min-h-screen bg-cloud text-ink selection:bg-tidal selection:text-white"
      data-hero-map-idle={heroMapIdle ? "true" : "false"}
    >
      {/* ================================================================= */}
      {/* SCENE 1 — REGIONAL INTRODUCTION (Full-bleed coastal geography)    */}
      {/* ================================================================= */}
      <section className="relative flex min-h-[820px] flex-col justify-between overflow-hidden bg-ocean text-white lg:h-[900px]">
        {/* Authentic Esri coastal imagery backdrop (wrapped to isolate .maplibregl-map relative positioning) */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
          <div ref={heroMapRef} className="h-full w-full" />
        </div>

        {/* Directional Deep Ocean atmospheric scrim so coast breathes on right */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(180deg,rgba(16,47,58,0.72)_0%,rgba(16,47,58,0.58)_42%,rgba(16,47,58,0.92)_100%)] lg:bg-[linear-gradient(90deg,rgba(16,47,58,0.92)_0%,rgba(16,47,58,0.76)_42%,rgba(16,47,58,0.20)_78%,rgba(16,47,58,0.36)_100%)]"
        />

        {/* Floating Dark Coastal Glass Navbar */}
        <header className="relative z-20 mx-auto w-full max-w-[1380px] px-4 pt-3 lg:px-8 lg:pt-4">
          <div className="v2-glass-dark flex h-[54px] items-center justify-between gap-4 rounded-md px-4">
            <Link href="/ux-v2-prototype/landing" className="flex items-center gap-2.5">
              <img
                src="/brand/Logo_SMR.png"
                alt="Logo SMR"
                width={26}
                height={31}
                className="h-[30px] w-[25px] shrink-0 object-contain"
              />
              <span className="text-[14px] font-bold tracking-tight text-white">SMR</span>
              <span className="hidden text-[12px] text-mist/80 sm:inline">
                Teluk Pakedai · Kalimantan Barat
              </span>
            </Link>

            <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
              {[
                { href: "/ux-v2-prototype/peta", label: "Peta Interaktif" },
                { href: "/ringkasan", label: "Ringkasan" },
                { href: "/analisis", label: "Analisis" },
                { href: "/ekonomi", label: "Ekonomi" },
                { href: "/verifikasi", label: "Verifikasi" },
                { href: "/tentang", label: "Tentang" },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-sm px-3 py-1.5 text-[13px] font-medium text-mist hover:bg-white/10 hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <Link
              href="/ux-v2-prototype/peta"
              className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-white px-3.5 text-[13px] font-bold text-ocean transition-colors hover:bg-mist"
            >
              Jelajahi peta
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </header>

        {/* Main Hero Editorial Copy */}
        <div className="relative z-10 mx-auto w-full max-w-[1380px] px-4 py-10 lg:px-8 lg:py-0">
          <div className="max-w-[600px] space-y-5">
            <p className="text-[13px] font-semibold tracking-wide text-mist">
              Kalimantan Barat · Kecamatan Teluk Pakedai
            </p>

            <h1 className="text-[38px] font-bold leading-[1.06] tracking-[-0.03em] text-white sm:text-[50px] lg:text-[60px]">
              Memahami pesisir.
              <br />
              Menjaga masa depan.
            </h1>

            <p className="max-w-[52ch] text-[15px] leading-relaxed text-white/90 lg:text-[16px]">
              Skrining keputusan pesisir yang mencocokkan dua peta mangrove global dengan lahan produktif warga di Desa Kuala Karang dan Desa Tanjung Bunga, agar pemeriksaan lapangan dimulai di lokasi yang tepat.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/ux-v2-prototype/peta"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-sm bg-white px-5 text-[14px] font-bold text-ocean shadow-glass-md transition-colors hover:bg-mist"
              >
                Jelajahi peta
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/peta?tour=1"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-sm border border-mist/40 bg-ocean/50 px-5 text-[14px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/15"
              >
                <Compass className="h-4 w-4 text-mist" aria-hidden="true" />
                Ikuti tur terpandu
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Hairline Baseline Metrics + Honest Basemap Attribution */}
        <div className="relative z-10 mx-auto w-full max-w-[1380px] px-4 pb-6 lg:px-8 lg:pb-8">
          <div className="flex flex-col justify-between gap-4 border-t border-white/20 pt-4 lg:flex-row lg:items-end">
            <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
              <div>
                <dt className="text-[11px] font-medium text-mist/80">Wilayah kajian pilot</dt>
                <dd className="text-[17px] font-bold text-white">2 desa pesisir</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-mist/80">Luas daratan terskrining</dt>
                <dd className="text-[17px] font-bold text-white smr-tabular">
                  {formatAreaHa(data.totalAreaHa)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-mist/80">Petak analisis 300 m</dt>
                <dd className="text-[17px] font-bold text-white smr-tabular">
                  {formatNumberId(data.totalUnits)} petak
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-mist/80">Status pemeriksaan</dt>
                <dd className="text-[14px] font-semibold text-mist">
                  Belum diverifikasi secara independen
                </dd>
              </div>
            </dl>

            <div className="text-[11px] text-mist/85 lg:text-right">
              Latar geografis: Esri World Imagery (konteks lokasi) · Bukti vegetasi kajian: Sentinel-2 2025/2026
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SCENE 2 — GEOGRAPHIC FOCUS (Kuala Karang & Tanjung Bunga)         */}
      {/* ================================================================= */}
      <section className="mx-auto max-w-[1380px] px-4 py-16 lg:px-8 lg:py-24">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-5 lg:col-span-6">
            <div className="text-[12px] font-bold uppercase tracking-wider text-tidal">
              Fokus geografis · Kubu Raya
            </div>
            <h2 className="text-[28px] font-bold leading-tight tracking-tight text-ink lg:text-[36px]">
              Dua desa muara di pesisir Teluk Pakedai
            </h2>
            <p className="max-w-[54ch] text-[15px] leading-relaxed text-ink-secondary">
              Muara Sungai Kapuas Kecil membentuk lanskap campuran antara hutan mangrove, kebun pesisir, tambak, dan sawah. Analisis dibatasi tegas pada dua desa pilot agar kesimpulan tidak ditarik melampaui wilayah yang diperiksa.
            </p>

            {/* Clean hairline-divided village specs (no repeated boxed cards) */}
            <div className="divide-y divide-ocean/15 border-y border-ocean/15">
              <div className="flex items-baseline justify-between gap-4 py-3.5">
                <div>
                  <div className="text-[15px] font-bold text-ink">Desa Tanjung Bunga</div>
                  <div className="text-[13px] text-ink-muted">
                    Bagian utara, memuat seluruh 231,22 ha rujukan sawah baku
                  </div>
                </div>
                <div className="text-right font-mono text-[13px] font-medium text-ink smr-tabular">
                  501 petak
                </div>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3.5">
                <div>
                  <div className="text-[15px] font-bold text-ink">Desa Kuala Karang</div>
                  <div className="text-[13px] text-ink-muted">
                    Bagian selatan muara dengan pertemuan kebun dan zona pasang surut
                  </div>
                </div>
                <div className="text-right font-mono text-[13px] font-medium text-ink smr-tabular">
                  291 petak
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <figure className="overflow-hidden rounded-md border border-ocean/15 bg-ocean shadow-sm">
              <div className="relative flex aspect-[16/10] items-center justify-center bg-[#0D262F] p-4">
                <img
                  src={data.imagery2026RgbUrl}
                  alt="Komposit tahunan Sentinel-2 2026 warna asli untuk Desa Tanjung Bunga dan Kuala Karang"
                  className="h-full w-auto max-w-full rounded-xs object-contain"
                />
              </div>
              <figcaption className="border-t border-white/10 bg-ocean px-4 py-3 text-[12px] text-mist">
                <span className="font-semibold text-white">Komposit tahunan Sentinel-2 2026 (10 m)</span> · Dipotong tepat pada batas wilayah kajian Kuala Karang dan Tanjung Bunga. Bukan citra tanggal tunggal.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SCENE 3 — DIFFERENT EVIDENCE (GMW 2023 vs CGMD 2023)              */}
      {/* ================================================================= */}
      <section className="border-y border-ocean/10 bg-white py-16 lg:py-24">
        <div className="mx-auto max-w-[1380px] px-4 lg:px-8">
          <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-4 lg:col-span-5">
              <div className="text-[12px] font-bold uppercase tracking-wider text-tidal">
                Bukti yang berbeda
              </div>
              <div className="text-[40px] font-bold leading-none tracking-tight text-ink smr-tabular lg:text-[48px]">
                {formatNumberId(data.gmwVsCgmdDiffUnits)}{" "}
                <span className="text-[22px] font-semibold text-ink-muted">
                  dari {formatNumberId(data.adequateUnits)} petak
                </span>
              </div>
              <h2 className="text-[24px] font-bold leading-snug text-ink lg:text-[28px]">
                Dua peta mangrove global memberi hasil berbeda di {formatPercentId(data.gmwVsCgmdDiffPct, 2)} lokasi
              </h2>
              <p className="text-[15px] leading-relaxed text-ink-secondary">
                Mengandalkan satu peta saja berisiko mengabaikan batas lahan warga atau menganggap area yang masih berbeda bukti sebagai kepastian. SMR menjaga perbedaan antara GMW 2023 dan CGMD 2023 tetap terlihat.
              </p>
              <p className="border-l-2 border-tidal/40 pl-3.5 text-[13px] text-ink-muted">
                Kedua perbandingan memakai dukungan tahun GMW 2025 yang sama pada tingkat petak dan belum diverifikasi melalui survei lapangan.
              </p>
            </div>

            <div className="rounded-md border border-ocean/15 bg-cloud p-5 lg:col-span-7">
              <div className="grid grid-cols-2 gap-4 sm:gap-6">
                <div>
                  <div className="mb-2 flex items-center justify-between border-b border-ocean/10 pb-1.5">
                    <span className="text-[13px] font-bold text-ink">Peta rujukan GMW 2023</span>
                    <span className="text-[11px] text-ink-muted">Sumber tunggal</span>
                  </div>
                  <div className="mx-auto max-w-[175px]">
                    <SpatialGridSvg
                      viewBox={data.svgViewBox}
                      cells={data.cells}
                      mode="gmw23"
                      ariaLabel="Pola kategori skrining menggunakan peta rujukan GMW 2023"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between border-b border-ocean/10 pb-1.5">
                    <span className="text-[13px] font-bold text-ink">Peta rujukan CGMD 2023</span>
                    <span className="text-[11px] text-ink-muted">Sumber tunggal</span>
                  </div>
                  <div className="mx-auto max-w-[175px]">
                    <SpatialGridSvg
                      viewBox={data.svgViewBox}
                      cells={data.cells}
                      mode="cgmd23"
                      ariaLabel="Pola kategori skrining menggunakan peta rujukan CGMD 2023"
                    />
                  </div>
                </div>
              </div>

              {/* Single shared legend strip */}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-ocean/15 pt-3 text-[12px] text-ink-secondary">
                {(
                  [
                    "ASSET_REVIEW",
                    "HABITAT_REVIEW",
                    "WEAK_REVIEW",
                    "INSUFFICIENT",
                    "NO_SIGNAL",
                  ] as const
                ).map((cat) => (
                  <span key={cat} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-[2px] border border-ocean/20"
                      style={{ backgroundColor: SCREENING_CATEGORIES[cat].swatchHex }}
                    />
                    {SCREENING_CATEGORIES[cat].shortLabelId}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SCENE 4 — INTEGRATED INTELLIGENCE (4 layers + category breakdown) */}
      {/* ================================================================= */}
      <section className="mx-auto max-w-[1380px] px-4 py-16 lg:px-8 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-6 lg:col-span-6">
            <div>
              <div className="text-[12px] font-bold uppercase tracking-wider text-tidal">
                Kecerdasan terpadu
              </div>
              <h2 className="mt-2 text-[28px] font-bold leading-tight text-ink lg:text-[34px]">
                Empat lapis bukti dalam satu petak analisis
              </h2>
            </div>

            <div className="divide-y divide-ocean/15 border-y border-ocean/15">
              {INTEGRATED_STEPS.map((step, idx) => {
                const active = idx === activeLayerStep;
                return (
                  <button
                    key={step.num}
                    type="button"
                    onClick={() => setActiveLayerStep(idx)}
                    className={cn(
                      "flex w-full items-start gap-4 px-2 py-4 text-left transition-colors",
                      active ? "bg-white/90" : "hover:bg-white/50"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 font-mono text-[13px] font-bold",
                        active ? "text-tidal" : "text-ink-muted"
                      )}
                    >
                      {step.num}
                    </span>
                    <div className="space-y-1">
                      <div className="text-[15px] font-bold text-ink">{step.title}</div>
                      <p className="text-[13.5px] leading-relaxed text-ink-secondary">
                        {step.summary}
                      </p>
                      {active ? (
                        <p className="pt-1 text-[12px] font-medium text-tidal">
                          Catatan batas: {step.caveat}
                        </p>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-6 lg:col-span-6">
            {/* Active Spatial Layer Preview */}
            <div className="rounded-md border border-ocean/15 bg-white p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-tidal" aria-hidden="true" />
                  <span className="text-[14px] font-bold text-ink">
                    {currentStep.title}
                  </span>
                </div>
                <span className="font-mono text-[12px] text-ink-muted">
                  Skala 300 m
                </span>
              </div>

              <div className="flex min-h-[280px] items-center justify-center rounded-sm bg-cloud/85 p-4">
                {currentStep.mode === "imagery" ? (
                  <img
                    src={data.imagery2026RgbUrl}
                    alt="Komposit Sentinel-2 2026 untuk wilayah pilot"
                    className="h-[260px] w-auto object-contain"
                  />
                ) : (
                  <div className="w-[150px]">
                    <SpatialGridSvg
                      viewBox={data.svgViewBox}
                      cells={data.cells}
                      mode={currentStep.mode}
                      ariaLabel={currentStep.title}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Category distribution bar (792 units / 6.181,68 ha) */}
            <div className="rounded-md border border-ocean/15 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[14px] font-bold text-ink">
                  Sebaran hasil skrining ({formatNumberId(data.totalUnits)} petak)
                </h3>
                <div className="inline-flex rounded-sm bg-ocean/10 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setMetricBasis("units")}
                    className={cn(
                      "rounded-[4px] px-2.5 py-1",
                      metricBasis === "units" ? "bg-white text-ink shadow-xs" : "text-ink-secondary"
                    )}
                  >
                    Jumlah petak
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetricBasis("area")}
                    className={cn(
                      "rounded-[4px] px-2.5 py-1",
                      metricBasis === "area" ? "bg-white text-ink shadow-xs" : "text-ink-secondary"
                    )}
                  >
                    Luas daratan (ha)
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                {data.categoryStatsAll.map((row) => {
                  const meta = SCREENING_CATEGORIES[row.category];
                  const pct = metricBasis === "units" ? row.unitShare * 100 : row.areaShare * 100;
                  return (
                    <div key={row.category} className="space-y-1">
                      <div className="flex items-center justify-between text-[12.5px]">
                        <span className="font-semibold text-ink">{meta.labelId}</span>
                        <span className="font-mono text-[12px] text-ink-secondary smr-tabular">
                          {metricBasis === "units"
                            ? `${formatNumberId(row.units)} petak (${formatPercentId(pct, 1)})`
                            : `${formatAreaHa(row.unitAreaHa)} (${formatPercentId(pct, 1)})`}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-ocean/10">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(2, pct)}%`,
                            backgroundColor:
                              row.category === "NO_SIGNAL" ? "#9EB0AC" : meta.swatchHex,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SCENE 5 — FROM EVIDENCE TO VERIFICATION                           */}
      {/* ================================================================= */}
      <section className="bg-ocean py-16 text-white lg:py-20">
        <div className="mx-auto max-w-[1380px] px-4 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
            <div className="space-y-4 lg:col-span-7">
              <div className="text-[12px] font-bold uppercase tracking-wider text-mist">
                Dari bukti ke verifikasi
              </div>
              <h2 className="text-[28px] font-bold leading-tight text-white lg:text-[38px]">
                Temuan awal siap dipakai tim lapangan, bukan izin tindakan
              </h2>
              <p className="max-w-[56ch] text-[15px] leading-relaxed text-white/85">
                Dari 792 petak analisis, 28 lokasi teridentifikasi sebagai prioritas pemeriksaan aset warga dan 144 petak memerlukan pemeriksaan habitat mangrove. Sebanyak 86,90% petak yang memenuhi kecukupan data tetap konsisten di 243 uji variasi ambang.
              </p>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/ux-v2-prototype/peta"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-sm bg-white px-5 text-[14px] font-bold text-ocean hover:bg-mist"
                >
                  Jelajahi peta interaktif
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/verifikasi"
                  className="inline-flex min-h-[46px] items-center rounded-sm border border-mist/40 px-5 text-[14px] font-semibold text-white hover:bg-white/10"
                >
                  Lihat daftar 28 lokasi aset
                </Link>
                <Link
                  href="/peta?tour=1"
                  className="inline-flex min-h-[46px] items-center rounded-sm px-4 text-[14px] font-semibold text-mist hover:text-white"
                >
                  Mulai tur terpandu
                </Link>
              </div>
            </div>

            <div className="space-y-3 rounded-md border border-white/15 bg-white/[0.06] p-5 lg:col-span-5">
              <div className="flex items-center gap-2 text-[13px] font-bold text-white">
                <ShieldAlert className="h-4 w-4 text-mist" aria-hidden="true" />
                Batas tafsir ilmiah yang tetap berlaku
              </div>
              <ul className="space-y-2 text-[13px] leading-relaxed text-white/85">
                <li>
                  • Seluruh 792 petak berstatus belum diizinkan untuk intervensi fisik sebelum verifikasi ekologi, hidrologi, dan tenurial selesai.
                </li>
                <li>
                  • Gambaran nilai panen padi bruto Rp204,45 juta pada 9,02 ha sawah rujukan bersyarat penuh dan belum menghitung keuntungan bersih atau NPV.
                </li>
                <li>
                  • Hasil tidak boleh ditafsirkan sebagai peta risiko bencana, bukti kepemilikan lahan, atau pemantauan satelit waktu-nyata.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
