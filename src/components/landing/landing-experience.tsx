"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Compass, Layers, ShieldAlert } from "lucide-react";
import { LandingHeroBackdrop } from "@/components/landing/landing-hero-backdrop";
import {
  SpatialGridSvg,
  type SpatialGridMode,
} from "@/components/landing/spatial-grid-svg";
import {
  AccessibleTabs,
  AccessibleTabsContent,
  AccessibleTabsList,
  AccessibleTabsTrigger,
} from "@/components/ui/accessible-tabs";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { LandingPageData } from "@/lib/data/landing";
import { formatAreaHa, formatIsoDateId, formatNumberId, formatPercentId } from "@/lib/formatters";
import { MAP_CATEGORY_LABELS_ID } from "@/lib/geo/map-labels";
import { useScrollScene } from "@/lib/motion/use-scroll-scene";
import { SCREENING_CATEGORIES, type ScreeningCategory } from "@/lib/schemas";
import { cn } from "@/lib/utils";

interface CaraKerjaStep {
  id: string;
  num: string;
  title: string;
  summary: string;
  caveat: string;
  visualType: "grid" | "imagery";
  gridMode?: SpatialGridMode;
  visualCaption: string;
}

const CARA_KERJA_STEPS: readonly CaraKerjaStep[] = [
  {
    id: "step-mangrove",
    num: "01",
    title: "Bukti sumber mangrove 2023",
    summary:
      "Menyatukan sinyal keberadaan mangrove dari dua produk global (GMW v4 dan CGMD) pada masker piksel valid bersama 30 m serta dukungan temporal GMW 2025 tingkat unit.",
    caveat: "Raster mentah 30 m Stage 5 tidak dibundel; hasil ditampilkan per unit skrining.",
    visualType: "grid",
    gridMode: "layer_mangrove",
    visualCaption: "Unit dengan sinyal mangrove pada salah satu atau kedua sumber 2023.",
  },
  {
    id: "step-vegetation",
    num: "02",
    title: "Kondisi vegetasi komposit 2025 dan 2026",
    summary:
      "Menampilkan komposit tahunan Sentinel-2 10 m untuk melihat tutupan vegetasi terkini secara visual sebagai pendukung pemeriksaan silang.",
    caveat: "Komposit tahunan mencerminkan agregasi musiman, bukan pemantauan waktu nyata.",
    visualType: "imagery",
    visualCaption: "Komposit ilmiah Sentinel-2 2026 warna asli 10 m dipotong tepat pada wilayah kajian.",
  },
  {
    id: "step-disagreement",
    num: "03",
    title: "Kesesuaian dan ketidakpastian antarsumber",
    summary:
      "Menandai unit ketika kedua sumber mangrove 2023 saling berbeda atau sinyalnya masih lemah agar ketidakpastian data tidak disembunyikan.",
    caveat: "Perbedaan antarsumber menandai kebutuhan cek ulang, bukan pembuktian kerusakan.",
    visualType: "grid",
    gridMode: "layer_disagreement",
    visualCaption: "Unit dengan perbedaan antarproduk mangrove 2023 (Stage 6D dan 6F.1).",
  },
  {
    id: "step-assets",
    num: "04",
    title: "Aset produktif terpetakan (BIG dan RBI)",
    summary:
      "Menyilangkan petak analisis dengan poligon referensi lahan baku sawah (LBS), tambak, dan perkebunan agar potensi tumpang tindih lahan masyarakat terdeteksi sejak awal.",
    caveat: "Referensi terpetakan belum membuktikan status aktif, hak guna, atau tenurial di lapangan.",
    visualType: "grid",
    gridMode: "layer_assets",
    visualCaption: "Unit yang memuat referensi aset produktif terpetakan (BIG/RBI).",
  },
  {
    id: "step-screening",
    num: "05",
    title: "Urutan skrining dan syarat verifikasi",
    summary:
      "Menggabungkan seluruh bukti ke dalam lima kategori prioritas pemeriksaan lapangan agar tim mengetahui lokasi mana yang perlu diperiksa terlebih dahulu.",
    caveat: "Validasi habitat, hidrologi, dan tenurial berstatus HOLD (belum ada izin intervensi).",
    visualType: "grid",
    gridMode: "smr23",
    visualCaption: "Hasil akhir 5 kategori skrining SMR pada baseline 792 unit (300 m).",
  },
];

const METRIC_TOGGLE_OPTIONS: ReadonlyArray<{ value: "units" | "area"; label: string }> = [
  { value: "units", label: "Statistik Unit (792)" },
  { value: "area", label: "Statistik Luas (6.181,68 ha)" },
];

export function LandingExperience({ data }: { data: LandingPageData }) {
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const closingRef = React.useRef<HTMLElement | null>(null);
  const scroll = useScrollScene(closingRef, rootRef);

  const [activeCaraKerjaIdx, setActiveCaraKerjaIdx] = React.useState(0);
  const [temuanBasis, setTemuanBasis] = React.useState<"units" | "area">("units");
  const [revealedSections, setRevealedSections] = React.useState<Record<string, boolean>>({});

  const stepRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const sceneRefs = React.useRef<Record<string, HTMLElement | null>>({});

  React.useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
      return;
    }

    const stepObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idxAttr = entry.target.getAttribute("data-step-index");
            if (idxAttr !== null) {
              setActiveCaraKerjaIdx(Number(idxAttr));
            }
          }
        }
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: 0.1 }
    );

    for (const el of stepRefs.current) {
      if (el) stepObserver.observe(el);
    }

    const revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute("data-reveal-id");
            if (id) {
              setRevealedSections((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
            }
          }
        }
      },
      { threshold: 0.08 }
    );

    for (const el of Object.values(sceneRefs.current)) {
      if (el) revealObserver.observe(el);
    }

    return () => {
      stepObserver.disconnect();
      revealObserver.disconnect();
    };
  }, []);

  const activeStep = CARA_KERJA_STEPS[activeCaraKerjaIdx] ?? CARA_KERJA_STEPS[0]!;

  const getRevealClass = (id: string) => {
    if (scroll.reducedMotion) return "opacity-100 translate-y-0";
    return revealedSections[id]
      ? "opacity-100 translate-y-0 transition-all duration-300 ease-out"
      : "opacity-95 translate-y-2 transition-all duration-300 ease-out";
  };

  return (
    <div ref={rootRef} className="w-full overflow-x-clip">
      {/* ====================================================================
          SCENE 1: PENGENALAN ("From Coastline to Decision" Full-Bleed Hero)
         ==================================================================== */}
      <section
        id="pengenalan"
        data-scene="1"
        aria-label="Pengenalan SMR"
        className="relative flex min-h-[calc(100svh-4px)] flex-col justify-between overflow-hidden bg-[#0A2029] pb-14 pt-20 text-white sm:min-h-[680px] sm:pb-14 sm:pt-28 lg:min-h-[92dvh] lg:pb-14 lg:pt-32"
      >
        <LandingHeroBackdrop
          datasetVersion={data.datasetVersion}
          imagery2026RgbUrl={data.imagery2026RgbUrl}
          imagery2026RgbMobileUrl={data.imagery2026RgbMobileUrl}
          imagery2026Coordinates={data.imagery2026Coordinates}
        />

        <div className="relative z-10 mx-auto my-auto grid w-full max-w-[1440px] grid-cols-1 items-end gap-6 px-3.5 sm:gap-8 sm:px-6 lg:grid-cols-12">
          <div className="space-y-5 sm:space-y-6 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] font-semibold tracking-wide text-[#CFE3DC] sm:text-[12px]">
              <span className="uppercase">Teluk Pakedai · Kubu Raya, Kalbar</span>
              <span aria-hidden="true" className="hidden text-white/40 sm:inline">
                |
              </span>
              <span className="text-[#F7DF9C]">Belum diverifikasi secara independen</span>
            </div>

            <h1 className="max-w-2xl font-sans text-[clamp(1.85rem,6.8vw,3.85rem)] font-bold leading-[1.08] tracking-[-0.03em] text-white">
              Memahami pesisir. Menjaga masa depan.
            </h1>

            <p className="max-w-xl text-[15px] leading-[1.6] text-[#E6F1ED] sm:text-[18px]">
              Spatial Mangrove Reconciliation (SMR) memadukan data mangrove dan peta lahan produktif di{" "}
              <strong className="font-semibold text-white">Desa Kuala Karang</strong> dan{" "}
              <strong className="font-semibold text-white">Desa Tanjung Bunga</strong> untuk menyusun urutan pemeriksaan lapangan yang transparan, sebelum keputusan intervensi diambil.
            </p>

            <div className="flex flex-col gap-2.5 pt-1 min-[420px]:flex-row min-[420px]:flex-wrap min-[420px]:items-center">
              <Link
                href="/peta"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-sm bg-white px-5 py-3 text-body font-bold text-[#102F3A] shadow-glass-md transition-colors hover:bg-[#E8F2EE] focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-white min-[420px]:w-auto"
              >
                <span>Jelajahi peta</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#permasalahan"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-sm border border-white/30 bg-[#0A2029]/60 px-5 py-3 text-body font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-white min-[420px]:w-auto"
              >
                <span>Kenali SMR</span>
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <dl className="grid max-w-xl grid-cols-3 gap-2 rounded-md border border-white/15 bg-[#0A2029]/65 p-3 backdrop-blur-sm sm:gap-4 sm:rounded-none sm:border-x-0 sm:border-b-0 sm:border-t sm:border-white/20 sm:bg-transparent sm:p-0 sm:pt-5 sm:backdrop-blur-none">
              <div>
                <dt className="text-[11px] font-medium text-[#B7D5CB] sm:text-[12px]">Wilayah pilot</dt>
                <dd className="mt-1 whitespace-nowrap font-mono text-[13.5px] font-bold text-white smr-tabular min-[390px]:text-[15px] sm:text-[22px]">
                  2 desa
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-[#B7D5CB] sm:text-[12px]">Luas kajian</dt>
                <dd className="mt-1 whitespace-nowrap font-mono text-[13.5px] font-bold text-white smr-tabular min-[390px]:text-[15px] sm:text-[22px]">
                  {formatNumberId(data.totalAreaHa, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  ha
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-[#B7D5CB] sm:text-[12px]">Petak analisis</dt>
                <dd className="mt-1 whitespace-nowrap font-mono text-[13.5px] font-bold text-white smr-tabular min-[390px]:text-[15px] sm:text-[22px]">
                  {formatNumberId(data.totalUnits)} unit
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Bottom Scroll Cue */}
        <div className="relative z-10 mx-auto mb-9 mt-6 flex w-full max-w-[1440px] items-center justify-between px-3.5 sm:mb-0 sm:mt-8 sm:px-6">
          <a
            href="#permasalahan"
            className="inline-flex min-h-[44px] items-center gap-2 text-[13px] font-medium text-[#D5E6E0] transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Gulir untuk menelusuri alur bukti skrining</span>
          </a>
        </div>
      </section>

      {/* ====================================================================
          SCENE 2: PERMASALAHAN (Editorial Top Header + Full-Width Comparison Stage)
         ==================================================================== */}
      <section
        id="permasalahan"
        data-scene="2"
        data-reveal-id="scene2"
        ref={(el) => {
          sceneRefs.current.scene2 = el;
        }}
        aria-label="Permasalahan perbedaan sumber data"
        className={cn("border-b border-ocean/10 bg-cloud py-12 sm:py-20 lg:py-24", getRevealClass("scene2"))}
      >
        <div className="mx-auto max-w-[1440px] space-y-8 px-3.5 sm:space-y-10 sm:px-6">
          <div className="grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <span className="text-support font-bold uppercase tracking-wider text-tidal-deep">
                01 / Permasalahan
              </span>
              <h2 className="text-page font-bold leading-tight text-ink sm:text-[36px]">
                Satu wilayah. Informasi berbeda.
              </h2>
              <p className="max-w-2xl text-body leading-relaxed text-ink-secondary">
                Pemilihan sumber peta mangrove dapat mengubah lokasi yang dianggap prioritas. Mengandalkan satu sumber saja berisiko melewatkan tumpang tindih lahan masyarakat maupun area yang memerlukan pengecekan ulang.
              </p>
            </div>

            <div className="border-l-2 border-tidal pl-5 lg:col-span-5">
              <div className="font-mono text-[32px] font-bold leading-none text-ink smr-tabular">
                {formatNumberId(data.gmwVsCgmdDiffUnits)} dari 756
              </div>
              <p className="mt-2 text-body font-medium text-ink">
                unit berdata cukup ({formatPercentId(data.gmwVsCgmdDiffPct)} unit ·{" "}
                <span className="font-mono">
                  {formatAreaHa(data.gmwVsCgmdDiffAreaHa, { areaType: "unit" })}
                </span>
                ) berbeda kategori antara Model GMW 2023 dan Model CGMD 2023.
              </p>
              <p className="mt-2 text-support leading-relaxed text-ink-secondary">
                Keduanya memakai dukungan temporal bersama{" "}
                <strong className="text-ink">GMW 2025</strong>; perbedaan antarmodel bukan bukti kerusakan atau akurasi lapangan.
              </p>
            </div>
          </div>

          {/* Full-width identical-scale grid comparison */}
          <div className="space-y-4">
            <div className="hidden grid-cols-2 gap-6 md:grid">
              <div className="rounded-lg border border-ocean/[0.12] bg-white p-5">
                <div className="mb-3 flex items-baseline justify-between border-b border-ocean/10 pb-2.5">
                  <h3 className="text-section font-bold text-ink">Model GMW 2023</h3>
                  <span className="font-mono text-[12px] text-ink-secondary">Grid 300 m · GMW v4</span>
                </div>
                <SpatialGridSvg
                  viewBox={data.svgViewBox}
                  cells={data.cells}
                  mode="gmw23"
                  ariaLabel="Peta grid keputusan 300 m berdasarkan Model GMW 2023"
                  className="mx-auto max-h-[380px]"
                  deferUntilMounted
                />
              </div>

              <div className="rounded-lg border border-ocean/[0.12] bg-white p-5">
                <div className="mb-3 flex items-baseline justify-between border-b border-ocean/10 pb-2.5">
                  <h3 className="text-section font-bold text-ink">Model CGMD 2023</h3>
                  <span className="font-mono text-[12px] text-ink-secondary">Grid 300 m · CGMD</span>
                </div>
                <SpatialGridSvg
                  viewBox={data.svgViewBox}
                  cells={data.cells}
                  mode="cgmd23"
                  ariaLabel="Peta grid keputusan 300 m berdasarkan Model CGMD 2023"
                  className="mx-auto max-h-[380px]"
                  deferUntilMounted
                />
              </div>
            </div>

            <div className="md:hidden">
              <AccessibleTabs defaultValue="gmw">
                <AccessibleTabsList className="w-full justify-center">
                  <AccessibleTabsTrigger value="gmw">Model GMW 2023</AccessibleTabsTrigger>
                  <AccessibleTabsTrigger value="cgmd">Model CGMD 2023</AccessibleTabsTrigger>
                </AccessibleTabsList>
                <AccessibleTabsContent value="gmw">
                  <div className="rounded-lg border border-ocean/[0.12] bg-white p-4">
                    <SpatialGridSvg
                      viewBox={data.svgViewBox}
                      cells={data.cells}
                      mode="gmw23"
                      ariaLabel="Peta grid keputusan 300 m berdasarkan Model GMW 2023"
                      className="mx-auto max-h-[340px]"
                      deferUntilMounted
                    />
                  </div>
                </AccessibleTabsContent>
                <AccessibleTabsContent value="cgmd">
                  <div className="rounded-lg border border-ocean/[0.12] bg-white p-4">
                    <SpatialGridSvg
                      viewBox={data.svgViewBox}
                      cells={data.cells}
                      mode="cgmd23"
                      ariaLabel="Peta grid keputusan 300 m berdasarkan Model CGMD 2023"
                      className="mx-auto max-h-[340px]"
                      deferUntilMounted
                    />
                  </div>
                </AccessibleTabsContent>
              </AccessibleTabs>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-ocean/10 pt-4">
              <div className="flex flex-wrap items-center gap-3 text-support text-ink-secondary">
                <span className="font-semibold text-ink">Kategori skrining:</span>
                {(Object.keys(SCREENING_CATEGORIES) as ScreeningCategory[]).map((cat) => {
                  const meta = SCREENING_CATEGORIES[cat];
                  return (
                    <span key={cat} className="inline-flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="h-3 w-3 rounded-[3px]"
                        style={{
                          backgroundColor: meta.swatchHex,
                          border: meta.borderHex
                            ? `1px solid ${meta.borderHex}`
                            : "1px solid rgba(16,47,58,0.22)",
                        }}
                      />
                      <span>{MAP_CATEGORY_LABELS_ID[cat].label}</span>
                    </span>
                  );
                })}
              </div>

              <Button variant="outline" size="md" asChild className="w-full min-[440px]:w-auto">
                <Link href="/analisis">
                  <span>Lihat Matriks Perbandingan Lengkap</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SCENE 3: CARA KERJA (Reversed Sticky Layer Reveal: Canvas Left, Steps Right)
         ==================================================================== */}
      <section
        id="cara-kerja"
        data-scene="3"
        data-reveal-id="scene3"
        ref={(el) => {
          sceneRefs.current.scene3 = el;
        }}
        aria-label="Cara kerja penggabungan bukti"
        className={cn("border-b border-ocean/10 bg-white py-12 sm:py-20 lg:py-24", getRevealClass("scene3"))}
      >
        <div className="mx-auto max-w-[1440px] px-3.5 sm:px-6">
          <div className="max-w-2xl space-y-2">
            <span className="text-support font-bold uppercase tracking-wider text-tidal-deep">
              02 / Cara Kerja
            </span>
            <h2 className="text-page font-bold leading-tight text-ink sm:text-[36px]">
              Mempertemukan berbagai bukti.
            </h2>
            <p className="text-body leading-relaxed text-ink-secondary">
              SMR menyusun bukti secara bertahap pada setiap kotak grid 300 m sebelum menyarankan urutan pemeriksaan lapangan. Pilih langkah berikut untuk melihat lapisan bukti yang dipertemukan.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 items-start gap-8 sm:mt-10 lg:grid-cols-12 lg:gap-10">
            {/* Sticky Visual Frame on Left (plus inline interactive mobile controls) */}
            <div className="lg:sticky lg:top-20 lg:col-span-6">
              <div className="rounded-lg border border-ocean/[0.12] bg-cloud p-3.5 sm:p-5">
                {/* Mobile 5-step horizontal selector right above the canvas */}
                <div
                  role="tablist"
                  aria-label="Pilih lapisan cara kerja"
                  className="mb-3 grid grid-cols-5 gap-1.5 lg:hidden"
                >
                  {CARA_KERJA_STEPS.map((step, idx) => {
                    const isActive = idx === activeCaraKerjaIdx;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setActiveCaraKerjaIdx(idx)}
                        className={cn(
                          "flex min-h-[44px] cursor-pointer flex-col items-center justify-center rounded-sm border font-mono text-[12px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                          isActive
                            ? "border-tidal bg-tidal text-white shadow-xs"
                            : "border-ocean/15 bg-white text-ink hover:border-tidal/40"
                        )}
                      >
                        <span>{step.num}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mb-3 flex items-center justify-between gap-2 border-b border-ocean/10 pb-2.5">
                  <span className="font-mono text-support font-bold text-tidal-deep">
                    Lapisan {activeStep.num} / 05
                  </span>
                  <span className="text-right text-support font-semibold text-ink">
                    {activeStep.title}
                  </span>
                </div>

                <div className="flex min-h-[280px] items-center justify-center rounded-md border border-ocean/10 bg-white p-3 sm:min-h-[430px] sm:p-4">
                  {activeStep.visualType === "imagery" ? (
                    <img
                      src={data.imagery2026RgbUrl}
                      alt="Komposit tahunan Sentinel-2 2026 10 m wilayah kajian Teluk Pakedai"
                      width={776}
                      height={1613}
                      loading="lazy"
                      className="max-h-[300px] w-auto object-contain transition-opacity duration-200 sm:max-h-[390px]"
                    />
                  ) : (
                    <SpatialGridSvg
                      viewBox={data.svgViewBox}
                      cells={data.cells}
                      mode={activeStep.gridMode ?? "smr23"}
                      ariaLabel={`${activeStep.title}: ${activeStep.visualCaption}`}
                      className="max-h-[300px] transition-opacity duration-200 sm:max-h-[390px]"
                      deferUntilMounted
                    />
                  )}
                </div>

                <p className="mt-3 text-support leading-snug text-ink-secondary">
                  {activeStep.visualCaption}
                </p>

                {/* Mobile Active Step Narrative + Prev/Next */}
                <div className="mt-3.5 space-y-2.5 rounded-md border border-ocean/12 bg-white p-3.5 lg:hidden">
                  <h3 className="text-[16px] font-bold text-ink">{activeStep.title}</h3>
                  <p className="text-[13.5px] leading-relaxed text-ink-secondary">
                    {activeStep.summary}
                  </p>
                  <p className="text-[12.5px] leading-snug text-ink-secondary">
                    <strong className="font-semibold text-ink">Batasan:</strong> {activeStep.caveat}
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={activeCaraKerjaIdx === 0}
                      onClick={() => setActiveCaraKerjaIdx((i) => Math.max(0, i - 1))}
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm border border-ocean/20 bg-cloud px-3 text-[13px] font-semibold text-ink transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Sebelumnya
                    </button>
                    <button
                      type="button"
                      disabled={activeCaraKerjaIdx === CARA_KERJA_STEPS.length - 1}
                      onClick={() =>
                        setActiveCaraKerjaIdx((i) => Math.min(CARA_KERJA_STEPS.length - 1, i + 1))
                      }
                      className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm bg-tidal px-3 text-[13px] font-semibold text-white transition-colors hover:bg-tidal-deep disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Berikutnya
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Five Scroll-Tracked & Clickable Narrative Steps on Desktop */}
            <div className="hidden divide-y divide-ocean/10 border-y border-ocean/10 lg:col-span-6 lg:block">
              {CARA_KERJA_STEPS.map((step, idx) => {
                const isActive = idx === activeCaraKerjaIdx;
                return (
                  <button
                    key={step.id}
                    ref={(el) => {
                      stepRefs.current[idx] = el;
                    }}
                    data-step-index={idx}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveCaraKerjaIdx(idx)}
                    className={cn(
                      "w-full cursor-pointer border-l-[3px] px-5 py-5 text-left transition-colors focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-[-2px] focus-visible:outline-tidal",
                      isActive
                        ? "border-l-tidal bg-cloud"
                        : "border-l-transparent bg-white hover:bg-cloud/60"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xs font-mono text-[12px] font-bold",
                          isActive
                            ? "bg-tidal text-white"
                            : "bg-cloud text-tidal-deep"
                        )}
                      >
                        {step.num}
                      </span>
                      <h3 className="text-panel font-bold text-ink">{step.title}</h3>
                    </div>
                    <p className="mt-2.5 text-body leading-relaxed text-ink-secondary">
                      {step.summary}
                    </p>
                    <p className="mt-2 text-support text-ink-secondary">
                      <strong className="font-semibold text-ink">Batasan:</strong> {step.caveat}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SCENE 4: TEMUAN UTAMA (792 units, 6,181.68 ha, 28/144/260/36/324)
         ==================================================================== */}
      <section
        id="temuan"
        data-scene="4"
        data-reveal-id="scene4"
        ref={(el) => {
          sceneRefs.current.scene4 = el;
        }}
        aria-label="Temuan utama skrining baseline"
        className={cn("bg-cloud py-12 sm:py-20 lg:py-24", getRevealClass("scene4"))}
      >
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-8 px-3.5 sm:gap-10 sm:px-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <span className="text-support font-bold uppercase tracking-wider text-tidal-deep">
              03 / Temuan Utama
            </span>
            <h2 className="text-page font-bold leading-tight text-ink sm:text-[36px]">
              Dari data menjadi prioritas pemeriksaan.
            </h2>

            <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2 border-b border-ocean/10 pb-4">
              <div>
                <span className="font-mono text-[30px] font-bold text-ink smr-tabular">
                  {formatNumberId(data.totalUnits)}
                </span>{" "}
                <span className="text-body font-medium text-ink-secondary">unit spasial (300 m)</span>
              </div>
              <div>
                <span className="font-mono text-[30px] font-bold text-ink smr-tabular">
                  {formatNumberId(data.totalAreaHa, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>{" "}
                <span className="text-body font-medium text-ink-secondary">
                  ha (EPSG:32749)
                </span>
              </div>
            </div>

            <SegmentedControl
              label="Pilih basis tampilan statistik (unit dan luas tidak disamakan)"
              value={temuanBasis}
              onValueChange={setTemuanBasis}
              options={METRIC_TOGGLE_OPTIONS}
            />

            <div className="space-y-3 rounded-lg border border-ocean/[0.12] bg-white p-5">
              {data.categoryStatsAll.map((row) => {
                const meta = SCREENING_CATEGORIES[row.category];
                const humanLabel = MAP_CATEGORY_LABELS_ID[row.category].label;
                const sharePct =
                  (temuanBasis === "units" ? row.unitShare : row.areaShare) * 100;
                const valueDisplay =
                  temuanBasis === "units"
                    ? `${formatNumberId(row.units)} unit (${formatPercentId(sharePct)})`
                    : `${formatNumberId(row.unitAreaHa, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })} ha (${formatPercentId(sharePct)})`;

                return (
                  <div key={row.category} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-body">
                      <span className="inline-flex items-center gap-2 font-semibold text-ink">
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 shrink-0 rounded-[3px]"
                          style={{
                            backgroundColor: meta.swatchHex,
                            border: meta.borderHex
                              ? `1px solid ${meta.borderHex}`
                              : "1px solid rgba(16,47,58,0.22)",
                          }}
                        />
                        <span>{humanLabel}</span>
                      </span>
                      <span className="font-mono text-support font-bold text-ink smr-tabular">
                        {valueDisplay}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-ocean/10">
                      <div
                        className="h-full rounded-full transition-[width] duration-200"
                        style={{
                          width: `${Math.max(1.5, sharePct)}%`,
                          backgroundColor: meta.swatchHex,
                          border: meta.borderHex ? `1px solid ${meta.borderHex}` : undefined,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              role="note"
              className="flex items-start gap-2.5 rounded-md border border-[#C99A43]/60 bg-[#FCF7EC] px-4 py-3 text-support text-[#5C400D]"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8F6414]" aria-hidden="true" />
              <p className="leading-relaxed">
                <strong>Tidak ada indikasi dalam skrining bukan berarti aman.</strong> Kategori adalah urutan prioritas pemeriksaan, bukan izin intervensi; 36 unit kurang mewakili 4,55% unit namun hanya 0,15% luas wilayah.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 min-[440px]:flex-row min-[440px]:flex-wrap">
              <Button variant="primary" size="md" asChild className="w-full min-[440px]:w-auto">
                <Link href="/peta?category=ASSET_REVIEW">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  <span>Lihat 28 Unit Aset di Peta</span>
                </Link>
              </Button>
              <Button variant="outline" size="md" asChild className="w-full min-[440px]:w-auto">
                <Link href="/ringkasan">
                  <span>Buka Ringkasan Lengkap</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-lg border border-ocean/[0.12] bg-white p-5">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-ocean/10 pb-2.5">
                <span className="text-section font-bold text-ink">Hasil Skrining SMR (300 m)</span>
                <span className="font-mono text-[12px] text-ink-secondary smr-tabular">
                  {formatNumberId(data.totalUnits)} unit ·{" "}
                  {formatNumberId(data.totalAreaHa, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  ha
                </span>
              </div>

              <SpatialGridSvg
                viewBox={data.svgViewBox}
                cells={data.cells}
                mode="smr23"
                ariaLabel="Peta hasil skrining SMR 300 m untuk 792 unit kajian Teluk Pakedai"
                className="mx-auto max-h-[450px]"
                deferUntilMounted
              />

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ocean/10 pt-3">
                <div>
                  <span className="font-mono text-panel font-bold text-[#732424]">
                    28 unit aset
                  </span>
                  <p className="text-support text-ink-secondary">
                    Prioritas pemeriksaan awal; bukan luas konflik aktual atau izin intervensi.
                  </p>
                </div>
                <Link
                  href="/verifikasi"
                  className="inline-flex items-center gap-1 text-support font-semibold text-tidal-deep underline-offset-4 hover:underline"
                >
                  <span>Buka antrian verifikasi</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SCENE 5: NILAI DAN MANFAAT (Dark Closing Callout, NO Footer)
         ==================================================================== */}
      <section
        id="nilai"
        data-scene="5"
        ref={(el) => {
          closingRef.current = el;
        }}
        aria-label="Nilai dan manfaat bagi masyarakat serta pemangku kepentingan"
        className="relative overflow-hidden bg-[#0E2730] py-12 text-white sm:py-20 lg:py-24"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_65%,rgba(88,166,140,0.16)_0%,transparent_55%)]"
        />

        <div className="relative mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-8 px-3.5 sm:gap-10 sm:px-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <span className="text-support font-bold uppercase tracking-wider text-[#B7D5CB]">
              04 / Nilai dan Manfaat
            </span>
            <h2 className="text-page font-bold leading-tight text-white sm:text-[38px]">
              Menjaga ekosistem. Memahami penghidupan.
            </h2>
            <p className="max-w-2xl text-section leading-relaxed text-[#E3EFEA]">
              Skrining berbasis bukti membantu berbagai pihak menyepakati titik mulai pemeriksaan lapangan sebelum keputusan tata ruang atau intervensi fisik diambil.
            </p>

            <div className="grid grid-cols-1 gap-x-8 gap-y-5 border-y border-white/15 py-6 sm:grid-cols-2">
              <div>
                <h3 className="text-body font-bold text-white">Pemahaman Masyarakat</h3>
                <p className="mt-1 text-support leading-relaxed text-[#CFE3DC]">
                  Menjelaskan posisi potensi tumpang tindih lahan produktif secara terbuka tanpa label risiko sepihak.
                </p>
              </div>
              <div>
                <h3 className="text-body font-bold text-white">Perencanaan Verifikasi</h3>
                <p className="mt-1 text-support leading-relaxed text-[#CFE3DC]">
                  Memfokuskan survei awal pada 28 unit prioritas aset dan bukti citra bertanggal sebelum penilaian lanjutan.
                </p>
              </div>
              <div>
                <h3 className="text-body font-bold text-white">Koordinasi Pemangku Kepentingan</h3>
                <p className="mt-1 text-support leading-relaxed text-[#CFE3DC]">
                  Menyediakan rujukan spasial bersama bagi pengelola pesisir, peneliti, dan pendamping lokal.
                </p>
              </div>
              <div>
                <h3 className="text-body font-bold text-white">Dukungan Keputusan Pemerintah</h3>
                <p className="mt-1 text-support leading-relaxed text-[#CFE3DC]">
                  Menjaga kehati-hatian perencanaan dengan memisahkan skrining awal dari persetujuan intervensi.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-1 min-[440px]:flex-row min-[440px]:flex-wrap min-[440px]:items-center">
              <Link
                href="/peta"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-sm bg-white px-5 py-3 text-body font-bold text-[#102F3A] shadow-glass-md transition-colors hover:bg-[#E8F2EE] focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-white min-[440px]:w-auto"
              >
                <span>Jelajahi peta</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/peta?tour=1"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-sm border border-white/40 bg-white/10 px-5 py-3 text-body font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-white min-[440px]:w-auto"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Ikuti panduan interaktif</span>
              </Link>
            </div>

            <div className="space-y-1 text-support text-[#B7D5CB]">
              <p>
                Belum ada intervensi yang disetujui, dilaksanakan, atau terbukti efektif (792/792 unit{" "}
                <span className="font-mono text-white">NOT_AUTHORIZED</span>). Tidak ada klaim manfaat ekonomi maupun kerugian yang dihindari pada ringkasan ini.
              </p>
              <p className="font-mono text-[12px] text-[#B7D5CB]/90">
                Paket data {data.datasetVersion} ({formatIsoDateId(data.releaseDate)}) · Sentinel-2 2026 10 m · GMW/CGMD 2023 · BIG/RBI
              </p>
            </div>
          </div>

          <div className="relative flex flex-col items-center justify-center lg:col-span-5">
            <div
              style={{
                transform: "translate3d(0, var(--smr-closing-bg-y, 0px), 0)",
                willChange: scroll.isDesktopParallax ? "transform" : undefined,
              }}
            >
              <img
                src={data.imagery2026RgbUrl}
                srcSet={`${data.imagery2026RgbMobileUrl} 360w, ${data.imagery2026RgbUrl} 776w`}
                sizes="(max-width: 640px) 260px, 340px"
                alt="Siluet komposit tahunan Sentinel-2 2026 wilayah Teluk Pakedai"
                width={776}
                height={1613}
                loading="lazy"
                decoding="async"
                className="max-h-[440px] w-auto select-none object-contain opacity-95 drop-shadow-[0_16px_32px_rgba(0,0,0,0.35)]"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <EvidenceStatus tone="technical_pass" label="Pemeriksaan teknis sistem: Lulus" />
              <EvidenceStatus tone="hold" label="Belum diverifikasi secara independen" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
