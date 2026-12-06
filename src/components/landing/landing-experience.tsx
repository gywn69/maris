"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Compass, Layers, ShieldAlert } from "lucide-react";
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
import { GlassSurface } from "@/components/ui/glass-surface";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { LandingPageData } from "@/lib/data/landing";
import { formatAreaHa, formatIsoDateId, formatNumberId, formatPercentId } from "@/lib/formatters";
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
    visualCaption: "Unit yang memiliki sinyal mangrove pada salah satu atau kedua sumber 2023.",
  },
  {
    id: "step-vegetation",
    num: "02",
    title: "Kondisi vegetasi komposit 2025–2026",
    summary:
      "Menampilkan komposit tahunan Sentinel-2 10 m untuk melihat konteks tutupan vegetasi terkini secara visual sebagai pendukung pemeriksaan silang.",
    caveat: "Komposit tahunan mencerminkan agregasi musiman, bukan pemantauan waktu-nyata.",
    visualType: "imagery",
    visualCaption: "Komposit Sentinel-2 2026 warna asli 10 m dipotong tepat pada wilayah kajian.",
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
    visualCaption: "Unit dengan perbedaan antarproduk mangrove 2023 (Stage 6D / 6F.1).",
  },
  {
    id: "step-assets",
    num: "04",
    title: "Aset produktif terpetakan (BIG/RBI)",
    summary:
      "Menyilangkan grid keputusan dengan poligon referensi lahan baku sawah (LBS), tambak, dan perkebunan agar potensi tumpang tindih lahan masyarakat terdeteksi sejak awal.",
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

  // Observe Scene 3 narrative steps & section reveals via IntersectionObserver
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
    <div ref={rootRef} className="w-full">
      {/* ====================================================================
          SCENE 1 — PENGENALAN (Deep Ocean Atmospheric Hero + Sentinel-2 Parallax)
         ==================================================================== */}
      <section
        id="pengenalan"
        data-scene="1"
        aria-label="Pengenalan SMR"
        className="relative overflow-hidden bg-[#102F3A] pb-14 pt-28 text-white sm:pb-20 sm:pt-32"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_30%,rgba(88,166,140,0.18)_0%,transparent_55%),radial-gradient(ellipse_at_15%_80%,rgba(23,107,112,0.32)_0%,transparent_58%)]"
        />

        <div className="relative mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
          {/* Left Editorial Foreground */}
          <div className="space-y-6 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-xs border border-white/25 bg-white/10 px-2.5 py-1 text-support font-semibold tracking-wide text-[#B7D5CB]">
                TELUK PAKEDAI · KALIMANTAN BARAT
              </span>
              <span className="inline-flex items-center rounded-xs border border-[#C99A43]/60 bg-[#FCF7EC] px-2.5 py-1 text-support font-semibold text-[#6E4E12]">
                Validasi Independen: HOLD
              </span>
            </div>

            <h1 className="font-sans text-display font-bold leading-[1.06] tracking-[-0.03em] text-white">
              Memahami pesisir. Menjaga masa depan.
            </h1>

            <p className="max-w-xl text-section leading-relaxed text-[#E3EFEA]">
              SMR (<em>Spatial Mangrove Reconciliation</em>) memetakan kesesuaian sumber data mangrove dan referensi lahan produktif untuk menyusun urutan pemeriksaan lapangan yang jujur di Desa Kuala Karang dan Desa Tanjung Bunga.
            </p>

            {/* Primary CTA immediately accessible without completing the story */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/peta"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-sm bg-white px-5 py-3 text-body font-bold text-[#102F3A] shadow-glass-md transition-colors hover:bg-[#E8F2EE] focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span>Jelajahi peta</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#permasalahan"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-sm border border-white/35 bg-white/10 px-5 py-3 text-body font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span>Kenali SMR</span>
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            {/* Verified Baseline Figures */}
            <dl className="grid grid-cols-3 gap-4 border-t border-white/18 pt-6">
              <div>
                <dt className="text-support font-medium text-[#B7D5CB]">Wilayah pilot</dt>
                <dd className="mt-1 font-mono text-panel font-bold text-white smr-tabular">
                  2 desa
                </dd>
              </div>
              <div>
                <dt className="text-support font-medium text-[#B7D5CB]">Luas kajian</dt>
                <dd className="mt-1 font-mono text-panel font-bold text-white smr-tabular">
                  {formatNumberId(data.totalAreaHa, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  ha
                </dd>
              </div>
              <div>
                <dt className="text-support font-medium text-[#B7D5CB]">Unit 300 m</dt>
                <dd className="mt-1 font-mono text-panel font-bold text-white smr-tabular">
                  {formatNumberId(data.totalUnits)} unit
                </dd>
              </div>
            </dl>
          </div>

          {/* Right Spatial Sentinel-2 2026 Composite + Subtle Depth Parallax */}
          <div className="relative flex items-center justify-center lg:col-span-6">
            <div
              style={{
                transform: "translate3d(0, var(--smr-hero-bg-y, 0px), 0)",
                willChange: scroll.isDesktopParallax ? "transform" : undefined,
              }}
              className="relative flex w-full max-w-[460px] items-center justify-center"
            >
              <img
                src={data.imagery2026RgbUrl}
                srcSet={`${data.imagery2026RgbMobileUrl} 360w, ${data.imagery2026RgbUrl} 776w`}
                sizes="(max-width: 640px) 260px, 340px"
                alt="Komposit tahunan Sentinel-2 2026 10 m wilayah kajian Desa Kuala Karang dan Tanjung Bunga di Teluk Pakedai"
                width={776}
                height={1613}
                fetchPriority="high"
                decoding="sync"
                className="max-h-[540px] w-auto select-none object-contain drop-shadow-[0_18px_40px_rgba(0,0,0,0.35)]"
              />
            </div>

            <GlassSurface
              variant="coachmark"
              radius="md"
              padded
              style={{
                transform: "translate3d(0, var(--smr-hero-fg-y, 0px), 0)",
                willChange: scroll.isDesktopParallax ? "transform" : undefined,
              }}
              className="absolute bottom-3 left-2 right-2 max-w-sm space-y-1 sm:left-auto sm:right-4"
            >
              <div className="text-support font-bold text-ink">Citra Sentinel-2 · 2026 (10 m)</div>
              <p className="text-[12px] leading-snug text-ink-secondary">
                Komposit tahunan dipotong pada batas wilayah kajian Kuala Karang dan Tanjung Bunga; bukan citra seluruh pesisir.
              </p>
            </GlassSurface>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SCENE 2 — PERMASALAHAN (GMW23 vs CGMD23 Decision-Grid Comparison)
         ==================================================================== */}
      <section
        id="permasalahan"
        data-scene="2"
        data-reveal-id="scene2"
        ref={(el) => {
          sceneRefs.current.scene2 = el;
        }}
        aria-label="Permasalahan perbedaan sumber data"
        className={cn("bg-cloud py-16 sm:py-24", getRevealClass("scene2"))}
      >
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            <span className="text-support font-bold uppercase tracking-wider text-tidal-deep">
              01 / Permasalahan
            </span>
            <h2 className="text-page font-bold leading-tight text-ink sm:text-[36px]">
              Satu wilayah. Informasi berbeda.
            </h2>
            <p className="text-body leading-relaxed text-ink-secondary">
              Pemilihan sumber peta mangrove dapat mengubah lokasi yang dianggap prioritas. Karena perbedaan metode pemetaan antarproduk, mengandalkan satu sumber saja berisiko melewatkan tumpang tindih lahan masyarakat maupun area yang memerlukan pengecekan ulang.
            </p>

            <div className="rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
              <div className="font-mono text-[30px] font-bold leading-none text-ink smr-tabular">
                {formatNumberId(data.gmwVsCgmdDiffUnits)} dari 756
              </div>
              <p className="mt-2 text-body font-medium text-ink">
                unit berdata cukup ({formatPercentId(data.gmwVsCgmdDiffPct)} unit ·{" "}
                <span className="font-mono">
                  {formatAreaHa(data.gmwVsCgmdDiffAreaHa, { areaType: "unit" })}
                </span>
                ) berbeda kategori antara Model GMW 2023 dan Model CGMD 2023.
              </p>
              <p className="mt-3 border-t border-ocean/12 pt-3 text-support leading-relaxed text-ink-secondary">
                Tampilan grid adalah perbandingan kategori keputusan pada dukungan temporal bersama{" "}
                <strong className="text-ink">GMW 2025</strong> (bukan raster luasan mangrove mentah). Perbedaan antarmodel tidak membuktikan kerusakan lingkungan maupun akurasi lapangan.
              </p>
            </div>

            <div>
              <Button variant="outline" size="md" asChild>
                <Link href="/analisis">
                  <span>Lihat Matriks Perbandingan Lengkap</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            {/* Desktop side-by-side identical-scale comparison */}
            <div className="hidden grid-cols-2 gap-4 md:grid">
              <div className="rounded-lg border border-ocean/14 bg-white p-4 shadow-glass-sm">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-section font-bold text-ink">Model GMW 2023</h3>
                  <span className="font-mono text-[12px] text-ink-secondary">Grid 300 m</span>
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

              <div className="rounded-lg border border-ocean/14 bg-white p-4 shadow-glass-sm">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-section font-bold text-ink">Model CGMD 2023</h3>
                  <span className="font-mono text-[12px] text-ink-secondary">Grid 300 m</span>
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

            {/* Mobile accessible tabs for GMW23 vs CGMD23 */}
            <div className="md:hidden">
              <AccessibleTabs defaultValue="gmw">
                <AccessibleTabsList className="w-full justify-center">
                  <AccessibleTabsTrigger value="gmw">Model GMW 2023</AccessibleTabsTrigger>
                  <AccessibleTabsTrigger value="cgmd">Model CGMD 2023</AccessibleTabsTrigger>
                </AccessibleTabsList>
                <AccessibleTabsContent value="gmw">
                  <div className="rounded-lg border border-ocean/14 bg-white p-4 shadow-glass-sm">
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
                  <div className="rounded-lg border border-ocean/14 bg-white p-4 shadow-glass-sm">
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

            {/* Shared Category Legend */}
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-ocean/12 bg-white px-4 py-2.5 text-support text-ink-secondary">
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
                    <span>{meta.shortLabelId}</span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SCENE 3 — CARA KERJA (Sticky Progressive Evidence Layer Reveal)
         ==================================================================== */}
      <section
        id="cara-kerja"
        data-scene="3"
        data-reveal-id="scene3"
        ref={(el) => {
          sceneRefs.current.scene3 = el;
        }}
        aria-label="Cara kerja penggabungan bukti"
        className={cn("bg-white py-16 sm:py-24", getRevealClass("scene3"))}
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
          <div className="max-w-2xl space-y-2">
            <span className="text-support font-bold uppercase tracking-wider text-tidal-deep">
              02 / Cara Kerja
            </span>
            <h2 className="text-page font-bold leading-tight text-ink sm:text-[36px]">
              Mempertemukan berbagai bukti.
            </h2>
            <p className="text-body leading-relaxed text-ink-secondary">
              SMR menyusun bukti secara bertahap pada setiap kotak grid 300 m sebelum menyarankan urutan pemeriksaan lapangan. Pilih atau gulir langkah berikut untuk melihat lapisan bukti yang dipertemukan.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Sticky Visual Frame */}
            <div className="lg:sticky lg:top-24 lg:col-span-6">
              <div className="rounded-lg border border-ocean/14 bg-cloud p-5 shadow-glass-sm">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="font-mono text-support font-bold text-tidal-deep">
                    Lapisan {activeStep.num} / 05
                  </span>
                  <span className="text-support font-semibold text-ink">
                    {activeStep.title}
                  </span>
                </div>

                <div className="flex min-h-[340px] items-center justify-center rounded-md border border-ocean/10 bg-white p-4 sm:min-h-[420px]">
                  {activeStep.visualType === "imagery" ? (
                    <img
                      src={data.imagery2026RgbUrl}
                      alt="Komposit tahunan Sentinel-2 2026 10 m wilayah kajian Teluk Pakedai"
                      width={776}
                      height={1613}
                      loading="lazy"
                      className="max-h-[380px] w-auto object-contain transition-opacity duration-200"
                    />
                  ) : (
                    <SpatialGridSvg
                      viewBox={data.svgViewBox}
                      cells={data.cells}
                      mode={activeStep.gridMode ?? "smr23"}
                      ariaLabel={`${activeStep.title}: ${activeStep.visualCaption}`}
                      className="max-h-[380px] transition-opacity duration-200"
                      deferUntilMounted
                    />
                  )}
                </div>

                <p className="mt-3 text-support leading-snug text-ink-secondary">
                  {activeStep.visualCaption}
                </p>
              </div>
            </div>

            {/* Five Scroll-Tracked & Clickable Narrative Steps */}
            <div className="space-y-4 lg:col-span-6">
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
                      "w-full rounded-lg border p-5 text-left transition-colors focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal",
                      isActive
                        ? "border-tidal bg-cloud shadow-glass-sm"
                        : "border-ocean/12 bg-white hover:border-ocean/30"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xs font-mono text-support font-bold",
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
                    <p className="mt-2 rounded-xs bg-white/80 px-3 py-1.5 text-support text-ink-secondary">
                      <strong className="text-ink">Batasan:</strong> {step.caveat}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SCENE 4 — TEMUAN UTAMA (792 units, 6,181.68 ha, 28/144/260/36/324)
         ==================================================================== */}
      <section
        id="temuan"
        data-scene="4"
        data-reveal-id="scene4"
        ref={(el) => {
          sceneRefs.current.scene4 = el;
        }}
        aria-label="Temuan utama skrining baseline"
        className={cn("bg-cloud py-16 sm:py-24", getRevealClass("scene4"))}
      >
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <span className="text-support font-bold uppercase tracking-wider text-tidal-deep">
              03 / Temuan Utama
            </span>
            <h2 className="text-page font-bold leading-tight text-ink sm:text-[36px]">
              Dari data menjadi prioritas pemeriksaan.
            </h2>

            <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
              <div>
                <span className="font-mono text-[32px] font-bold text-ink smr-tabular">
                  {formatNumberId(data.totalUnits)}
                </span>{" "}
                <span className="text-body font-medium text-ink-secondary">unit spasial (300 m)</span>
              </div>
              <div>
                <span className="font-mono text-[32px] font-bold text-ink smr-tabular">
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

            {/* Exact 5-Category Distribution List */}
            <div className="space-y-2.5 rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
              {data.categoryStatsAll.map((row) => {
                const meta = SCREENING_CATEGORIES[row.category];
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
                  <div key={row.category} className="space-y-1">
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
                        <span>{meta.labelId}</span>
                      </span>
                      <span className="font-mono text-support font-bold text-ink smr-tabular">
                        {valueDisplay}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-ocean/8">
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
              className="flex items-start gap-2.5 rounded-md border border-[#C99A43]/55 bg-[#FCF7EC] px-4 py-3 text-support text-[#5C400D]"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8F6414]" aria-hidden="true" />
              <p className="leading-relaxed">
                <strong>Tidak ada indikasi dalam skrining bukan berarti aman.</strong> Kategori adalah urutan prioritas pemeriksaan, bukan izin intervensi; 36 unit kurang mewakili 4,55% unit namun hanya 0,15% luas wilayah.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button variant="primary" size="md" asChild>
                <Link href="/peta?category=ASSET_REVIEW">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  <span>Lihat 28 Unit Aset di Peta</span>
                </Link>
              </Button>
              <Button variant="outline" size="md" asChild>
                <Link href="/ringkasan">
                  <span>Buka Ringkasan Lengkap</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-lg border border-ocean/14 bg-white p-5 shadow-glass-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-section font-bold text-ink">Hasil Skrining SMR (300 m)</span>
                <span className="font-mono text-[12px] text-ink-secondary">
                  {formatNumberId(data.totalUnits)} unit · {formatNumberId(data.totalAreaHa, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha
                </span>
              </div>

              <SpatialGridSvg
                viewBox={data.svgViewBox}
                cells={data.cells}
                mode="smr23"
                ariaLabel="Peta hasil skrining SMR 300 m untuk 792 unit kajian Teluk Pakedai"
                className="mx-auto max-h-[440px]"
                deferUntilMounted
              />

              <GlassSurface
                variant="inspector"
                radius="md"
                padded
                className="mt-3 flex flex-wrap items-center justify-between gap-2 sm:absolute sm:bottom-5 sm:right-5 sm:mt-0 sm:max-w-[240px]"
              >
                <div>
                  <div className="font-mono text-panel font-bold text-[#732424]">
                    28 unit aset
                  </div>
                  <p className="text-[12px] leading-snug text-ink-secondary">
                    Prioritas pemeriksaan awal; bukan luas konflik aktual atau izin intervensi.
                  </p>
                </div>
              </GlassSurface>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SCENE 5 — NILAI DAN MANFAAT (Stakeholder Support & Final CTAs, NO Footer)
         ==================================================================== */}
      <section
        id="nilai"
        data-scene="5"
        ref={(el) => {
          closingRef.current = el;
        }}
        aria-label="Nilai dan manfaat bagi masyarakat serta pemangku kepentingan"
        className="relative overflow-hidden bg-[#102F3A] py-16 text-white sm:py-24"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_65%,rgba(88,166,140,0.16)_0%,transparent_55%)]"
        />

        <div className="relative mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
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

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="rounded-md border border-white/15 bg-white/8 p-4">
                <h3 className="text-body font-bold text-white">Pemahaman Masyarakat</h3>
                <p className="mt-1 text-support leading-relaxed text-[#CFE3DC]">
                  Menjelaskan posisi potensi tumpang tindih lahan produktif secara terbuka tanpa label risiko sepihak.
                </p>
              </div>
              <div className="rounded-md border border-white/15 bg-white/8 p-4">
                <h3 className="text-body font-bold text-white">Perencanaan Verifikasi</h3>
                <p className="mt-1 text-support leading-relaxed text-[#CFE3DC]">
                  Memfokuskan survei awal pada 28 unit prioritas aset dan bukti citra bertanggal sebelum penilaian lanjutan.
                </p>
              </div>
              <div className="rounded-md border border-white/15 bg-white/8 p-4">
                <h3 className="text-body font-bold text-white">Koordinasi Pemangku Kepentingan</h3>
                <p className="mt-1 text-support leading-relaxed text-[#CFE3DC]">
                  Menyediakan rujukan spasial bersama bagi pengelola pesisir, peneliti, dan pendamping lokal.
                </p>
              </div>
              <div className="rounded-md border border-white/15 bg-white/8 p-4">
                <h3 className="text-body font-bold text-white">Dukungan Keputusan Pemerintah</h3>
                <p className="mt-1 text-support leading-relaxed text-[#CFE3DC]">
                  Menjaga kehati-hatian perencanaan dengan memisahkan skrining awal dari persetujuan intervensi.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/peta"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-sm bg-white px-5 py-3 text-body font-bold text-[#102F3A] shadow-glass-md transition-colors hover:bg-[#E8F2EE] focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span>Jelajahi peta</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/peta?tour=1"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-sm border border-white/40 bg-white/12 px-5 py-3 text-body font-semibold text-white transition-colors hover:bg-white/22 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Ikuti panduan interaktif</span>
              </Link>
            </div>

            <div className="space-y-1 border-t border-white/15 pt-4 text-support text-[#B7D5CB]">
              <p>
                Belum ada intervensi yang disetujui, dilaksanakan, atau terbukti efektif (792/792 unit{" "}
                <span className="font-mono text-white">NOT_AUTHORIZED</span>). Tidak ada klaim manfaat ekonomi maupun kerugian yang dihindari pada ringkasan ini.
              </p>
              <p className="font-mono text-[12px] text-[#B7D5CB]/90">
                Paket data {data.datasetVersion} ({formatIsoDateId(data.releaseDate)}) · Sentinel-2 2026 10 m · GMW/CGMD 2023 · BIG/RBI
              </p>
            </div>
          </div>

          {/* Closing Visual Context */}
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
              <EvidenceStatus tone="technical_pass" label="QC Teknis Stage 6E: PASS" />
              <EvidenceStatus tone="hold" label="Validasi Independen: HOLD" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
