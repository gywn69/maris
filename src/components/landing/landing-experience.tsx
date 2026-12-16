"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUpRight,
  BarChart3,
  Calculator,
  ChevronDown,
  ClipboardCheck,
  Compass,
  FileText,
  Layers,
  ShieldAlert,
} from "lucide-react";
import { useReducedMotion } from "motion/react";
import { LandingReconciliationSim } from "@/components/landing/landing-reconciliation-sim";
import {
  LandingSpatialStage,
  type DisagreementModelView,
  type LandingStagePhase,
} from "@/components/landing/landing-spatial-stage";
import { SpatialGridSvg } from "@/components/landing/spatial-grid-svg";
import { Button } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { LandingPageData } from "@/lib/data/landing";
import { formatAreaHa, formatIsoDateId, formatNumberId, formatPercentId } from "@/lib/formatters";
import { MAP_CATEGORY_LABELS_ID } from "@/lib/geo/map-labels";
import { SCREENING_CATEGORIES } from "@/lib/schemas";
import { cn } from "@/lib/utils";

interface CaraKerjaStep {
  id: string;
  phase: LandingStagePhase;
  num: string;
  title: string;
  summary: string;
  caveat: string;
}

const CARA_KERJA_STEPS: readonly CaraKerjaStep[] = [
  {
    id: "step-mangrove",
    phase: "step-0",
    num: "01",
    title: "Bukti sumber mangrove 2023",
    summary:
      "Menyatukan sinyal keberadaan mangrove dari GMW v4 dan CGMD pada masker piksel valid bersama 30 m serta dukungan temporal GMW 2025 tingkat unit.",
    caveat: "Raster mentah 30 m Stage 5 tidak dibundel; hasil ditampilkan per petak skrining.",
  },
  {
    id: "step-vegetation",
    phase: "step-1",
    num: "02",
    title: "Kondisi vegetasi komposit 2025 dan 2026",
    summary:
      "Menampilkan komposit tahunan Sentinel-2 10 m untuk melihat tutupan vegetasi terkini secara visual sebagai pendukung pemeriksaan silang.",
    caveat: "Komposit tahunan mencerminkan agregasi musiman, bukan pemantauan waktu nyata.",
  },
  {
    id: "step-disagreement",
    phase: "step-2",
    num: "03",
    title: "Kesesuaian dan ketidakpastian antarsumber",
    summary:
      "Menandai unit ketika kedua sumber mangrove 2023 saling berbeda atau sinyalnya masih lemah agar ketidakpastian data tidak disembunyikan.",
    caveat: "Perbedaan antarsumber menandai kebutuhan cek ulang, bukan pembuktian kerusakan.",
  },
  {
    id: "step-assets",
    phase: "step-3",
    num: "04",
    title: "Aset produktif terpetakan (BIG dan RBI)",
    summary:
      "Menyilangkan petak analisis dengan poligon referensi lahan baku sawah (LBS), tambak, dan perkebunan agar potensi tumpang tindih lahan masyarakat terdeteksi sejak awal.",
    caveat: "Referensi terpetakan belum membuktikan status aktif, hak guna, atau tenurial di lapangan.",
  },
  {
    id: "step-screening",
    phase: "step-4",
    num: "05",
    title: "Urutan skrining dan syarat verifikasi",
    summary:
      "Menggabungkan seluruh bukti ke dalam lima kategori prioritas pemeriksaan lapangan agar tim mengetahui lokasi mana yang perlu diperiksa terlebih dahulu.",
    caveat: "Validasi habitat, hidrologi, dan tenurial berstatus HOLD (belum ada izin intervensi).",
  },
];

const METRIC_TOGGLE_OPTIONS: ReadonlyArray<{ value: "units" | "area"; label: string }> = [
  { value: "units", label: "Statistik Unit (792)" },
  { value: "area", label: "Statistik Luas (6.181,68 ha)" },
];

const DISAGREEMENT_VIEW_OPTIONS: ReadonlyArray<{
  value: DisagreementModelView;
  label: string;
}> = [
  { value: "diff", label: "148 Petak Berbeda" },
  { value: "gmw23", label: "Model GMW 2023" },
  { value: "cgmd23", label: "Model CGMD 2023" },
];

const ROLE_CARDS = [
  {
    title: "Ringkasan eksekutif",
    desc: "Pahami temuan pokok 2 desa pilot dan perbedaan basis unit versus luas.",
    href: "/ringkasan",
    cta: "Buka ringkasan",
    Icon: FileText,
  },
  {
    title: "Antrian verifikasi",
    desc: "Tinjau daftar 28 lokasi prioritas aset dan 44 rekaman citra Sentinel-2.",
    href: "/verifikasi",
    cta: "Cek antrian bukti",
    Icon: ClipboardCheck,
  },
  {
    title: "Analisis & sensitivitas",
    desc: "Uji perbandingan 3 model, 243 skenario aturan, serta efek skala 150/300/600 m.",
    href: "/analisis",
    cta: "Buka lab analisis",
    Icon: BarChart3,
  },
  {
    title: "Konteks ekonomi sawah",
    desc: "Hitung ilustrasi nilai produksi bruto sawah dan titik impas survei lapangan.",
    href: "/ekonomi",
    cta: "Buka kalkulator",
    Icon: Calculator,
  },
] as const;

const FAQ_ITEMS = [
  {
    q: "Apakah kategori merah berarti konflik lahan atau kerusakan pasti?",
    a: "Bukan. Warna merah (Periksa lahan produktif) menandai irisan indikatif antara bukti mangrove dengan poligon referensi aset produktif BIG/RBI. Kepemilikan lahan, pemanfaatan aktif saat ini, dan status ekologi tetap wajib diperiksa di lapangan.",
  },
  {
    q: "Jika suatu petak tidak ada indikasi, apakah berarti lokasi tersebut aman untuk proyek?",
    a: "Tidak. Tidak ditemukan indikasi dalam skrining berarti belum ada sinyal pada cakupan data 2023, GMW 2025, dan aset rujukan, bukan bukti keamanan ekologi, hidrologi, ataupun kepemilikan.",
  },
  {
    q: "Mengapa 36 unit berdata kurang tidak digabung langsung dengan 756 unit cukup?",
    a: "Karena ke-36 unit itu adalah potongan kecil di tepi sungai atau batas desa (hanya 0,15% luas daratan, 9,43 ha) yang piksel valid 30 m-nya kurang dari 10 piksel. Memisahkan keduanya mencegah bias jumlah sel.",
  },
  {
    q: "Bagaimana jika di lapangan hanya salah satu sumber peta yang tepat?",
    a: "Justru karena itu SMR menyajikan keduanya secara transparan. Melalui halaman Peta dan Analisis, pengelola dapat membandingkan GMW 2023, CGMD 2023, dan gabungan SMR sebelum menyusun agenda survei.",
  },
  {
    q: "Apakah data proyek ini sudah memiliki izin intervensi fisik?",
    a: "Belum. Seluruh 792 unit saat ini berstatus belum diotorisasi (NOT_AUTHORIZED), dan validasi lapangan independen masih berstatus HOLD hingga pemeriksaan tapak dan konsultasi pemangku kepentingan selesai.",
  },
] as const;

export function LandingExperience({ data }: { data: LandingPageData }) {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [isDesktopViewport, setIsDesktopViewport] = React.useState(false);
  const [activePhase, setActivePhase] = React.useState<LandingStagePhase>("hero");
  const [disagreementView, setDisagreementView] =
    React.useState<DisagreementModelView>("diff");
  const [activeCaraKerjaIdx, setActiveCaraKerjaIdx] = React.useState(0);
  const [temuanBasis, setTemuanBasis] = React.useState<"units" | "area">("units");

  const heroTriggerRef = React.useRef<HTMLDivElement | null>(null);
  const disagreementTriggerRef = React.useRef<HTMLDivElement | null>(null);
  const stepRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  React.useEffect(() => {
    const syncViewport = () => {
      setIsDesktopViewport(window.innerWidth >= 1024);
    };
    syncViewport();
    window.addEventListener("resize", syncViewport);
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const phaseAttr = entry.target.getAttribute("data-stage-phase") as LandingStagePhase | null;
          if (phaseAttr) {
            setActivePhase(phaseAttr);
            if (phaseAttr.startsWith("step-")) {
              const idx = Number(phaseAttr.replace("step-", ""));
              if (!Number.isNaN(idx)) setActiveCaraKerjaIdx(idx);
            }
          }
        }
      },
      { rootMargin: "-38% 0px -42% 0px", threshold: 0.05 }
    );

    if (heroTriggerRef.current) observer.observe(heroTriggerRef.current);
    if (disagreementTriggerRef.current) observer.observe(disagreementTriggerRef.current);
    for (const el of stepRefs.current) {
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  const activeStep = CARA_KERJA_STEPS[activeCaraKerjaIdx] ?? CARA_KERJA_STEPS[0]!;

  return (
    <div className="w-full overflow-x-clip bg-cloud text-ink">
      {/* ====================================================================
          UNIFIED SCROLLYTELLING CANVAS: SCENES 1, 2 & 3
         ==================================================================== */}
      <div className="relative w-full">
        {/* Desktop Sticky Full-Viewport Live Spatial Stage (SSR-reserved box prevents hydration CLS) */}
        <div
          aria-hidden="true"
          className="pointer-events-none sticky top-0 z-0 hidden h-[100dvh] w-full overflow-hidden bg-[#0A2029] lg:block"
        >
          {isDesktopViewport ? (
            <LandingSpatialStage
              datasetVersion={data.datasetVersion}
              activePhase={activePhase}
              disagreementModelView={disagreementView}
              imagery2026RgbUrl={data.imagery2026RgbUrl}
              imagery2026RgbMobileUrl={data.imagery2026RgbMobileUrl}
              imagery2026Coordinates={data.imagery2026Coordinates}
              svgViewBox={data.svgViewBox}
              cells={data.cells}
              reducedMotion={prefersReducedMotion}
            />
          ) : null}
        </div>

        {/* Foreground Scroll Narrative Track (overlaps sticky stage on desktop) */}
        <div className="relative z-10 lg:-mt-[100dvh]">
          {/* ----------------------------------------------------------------
              SCENE 1: PENGENALAN
             ---------------------------------------------------------------- */}
          <section
            id="pengenalan"
            data-scene="1"
            aria-label="Pengenalan SMR"
            className="relative mx-auto flex max-w-[1440px] flex-col justify-center px-3.5 pb-8 pt-24 sm:px-6 sm:pb-12 sm:pt-28 lg:min-h-[100dvh] lg:py-24"
          >
            <div
              ref={heroTriggerRef}
              data-stage-phase="hero"
              className="space-y-5 lg:w-[44%] xl:w-[41%]"
            >
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
                <span className="smr-eyebrow">
                  Teluk Pakedai · Kubu Raya, Kalbar
                </span>
                <span aria-hidden="true" className="hidden text-ocean/25 sm:inline">•</span>
                <EvidenceStatus
                  tone="hold"
                  label="Belum diverifikasi secara independen"
                />
              </div>

              <h1 className="font-sans text-display text-ink">
                <span>Memahami pesisir.</span>{" "}
                <span className="block text-tidal-deep">Menjaga masa depan.</span>
              </h1>

              <p className="max-w-[54ch] text-lead text-ink-secondary">
                <strong>MARIS</strong> (<em>Mangrove Assessment and Reconciliation Information System</em>) menggunakan metodologi <em>Spatial Mangrove Reconciliation</em> (SMR) pada{" "}
                <strong className="font-medium text-ink">Desa Kuala Karang</strong> dan{" "}
                <strong className="font-medium text-ink">Desa Tanjung Bunga</strong> untuk menyusun prioritas pemeriksaan lapangan secara transparan sebelum keputusan intervensi diambil.
              </p>

              <div className="flex flex-col gap-2.5 pt-1 min-[420px]:flex-row min-[420px]:flex-wrap min-[420px]:items-center">
                <Button variant="primary" size="lg" asChild className="w-full min-[420px]:w-auto">
                  <Link href="/peta">
                    <span>Jelajahi peta</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button variant="outline" size="lg" asChild className="w-full min-[420px]:w-auto">
                  <a href="#permasalahan">
                    <span>Kenali MARIS</span>
                  </a>
                </Button>
              </div>

              {/* 3-stat coastal summary bar */}
              <dl className="grid grid-cols-3 gap-2 rounded-xl border border-ocean/10 bg-white/95 p-3.5 shadow-[0_6px_22px_rgba(16,47,58,0.06)] sm:gap-4 sm:p-4">
                <div>
                  <dt className="smr-kpi-label">Wilayah pilot</dt>
                  <dd className="mt-1 whitespace-nowrap font-sans text-[18px] font-extrabold leading-tight tracking-[-0.025em] text-ink smr-tabular min-[390px]:text-[20px] sm:text-[24px]">
                    2{" "}
                    <span className="text-[12.5px] font-medium tracking-normal text-ink-muted sm:text-[14px]">
                      desa
                    </span>
                  </dd>
                </div>
                <div className="border-l border-ocean/10 pl-2.5 sm:pl-4">
                  <dt className="smr-kpi-label">Luas kajian</dt>
                  <dd className="mt-1 whitespace-nowrap font-sans text-[18px] font-extrabold leading-tight tracking-[-0.025em] text-ink smr-tabular min-[390px]:text-[20px] sm:text-[24px]">
                    {formatNumberId(data.totalAreaHa, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{" "}
                    <span className="text-[12.5px] font-medium tracking-normal text-ink-muted sm:text-[14px]">
                      ha
                    </span>
                  </dd>
                </div>
                <div className="border-l border-ocean/10 pl-2.5 sm:pl-4">
                  <dt className="smr-kpi-label">Petak analisis</dt>
                  <dd className="mt-1 whitespace-nowrap font-sans text-[18px] font-extrabold leading-tight tracking-[-0.025em] text-ink smr-tabular min-[390px]:text-[20px] sm:text-[24px]">
                    {formatNumberId(data.totalUnits)}{" "}
                    <span className="text-[12.5px] font-medium tracking-normal text-ink-muted sm:text-[14px]">
                      unit
                    </span>
                  </dd>
                </div>
              </dl>

              <a
                href="#permasalahan"
                className="inline-flex min-h-[44px] items-center gap-2 text-ui font-medium text-tidal-deep transition-colors hover:text-ink"
              >
                <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Gulir untuk menelusuri alur bukti skrining</span>
              </a>
            </div>
          </section>

          {/* Mobile Sticky Live Spatial Map Window above Scenes 2 & 3 */}
          {!isDesktopViewport ? (
            <div className="sticky top-[70px] z-20 mx-3.5 mb-5 lg:hidden">
              <div className="h-[31svh] min-h-[215px] max-h-[265px] overflow-hidden rounded-[22px] border border-ocean/15 shadow-[0_12px_28px_rgba(16,47,58,0.16)]">
                <LandingSpatialStage
                  datasetVersion={data.datasetVersion}
                  activePhase={activePhase}
                  disagreementModelView={disagreementView}
                  imagery2026RgbUrl={data.imagery2026RgbUrl}
                  imagery2026RgbMobileUrl={data.imagery2026RgbMobileUrl}
                  imagery2026Coordinates={data.imagery2026Coordinates}
                  svgViewBox={data.svgViewBox}
                  cells={data.cells}
                  reducedMotion={prefersReducedMotion}
                />
              </div>
            </div>
          ) : null}

          {/* ----------------------------------------------------------------
              SCENE 2: PERMASALAHAN (Narrative Card Driving Live Stage)
             ---------------------------------------------------------------- */}
          <section
            id="permasalahan"
            data-scene="2"
            aria-label="Permasalahan perbedaan sumber data"
            className="mx-auto max-w-[1440px] px-3.5 py-6 sm:px-6 lg:min-h-[82dvh] lg:py-20"
          >
            <div
              ref={disagreementTriggerRef}
              data-stage-phase="disagreement"
              className="smr-card-warm space-y-5 p-5 sm:p-7 lg:w-[44%] xl:w-[41%]"
            >
              <span className="inline-flex items-center rounded-full bg-[image:var(--g-estuary)] px-3.5 py-1 text-caption font-semibold text-white">
                Masalahnya
              </span>

              <h2 className="text-page text-ink">
                Satu wilayah. Informasi berbeda.
              </h2>

              <p className="text-body text-ink-secondary">
                Pemilihan sumber peta mangrove dapat mengubah lokasi yang dianggap prioritas. Mengandalkan satu peta saja berisiko melewatkan tumpang tindih lahan warga maupun area yang perlu cek ulang.
              </p>

              <div className="rounded-2xl border border-[#C99A43]/35 bg-[#FCF7EC] p-4 sm:p-5">
                <div className="font-sans text-[30px] font-extrabold leading-none tracking-[-0.03em] text-ink smr-tabular sm:text-[38px]">
                  {formatNumberId(data.gmwVsCgmdDiffUnits)} dari 756
                </div>
                <p className="mt-2 text-body font-normal leading-snug text-ink">
                  unit berdata cukup ({formatPercentId(data.gmwVsCgmdDiffPct)} unit ·{" "}
                  <span className="font-mono text-support font-medium text-ink">
                    {formatAreaHa(data.gmwVsCgmdDiffAreaHa, { areaType: "unit" })}
                  </span>
                  ) berbeda kategori antara Model GMW 2023 dan Model CGMD 2023.
                </p>
                <p className="mt-1.5 text-support leading-snug text-[#5C400D]">
                  Keduanya memakai dukungan temporal bersama <strong>GMW 2025</strong>; perbedaan antarmodel bukan bukti kerusakan atau akurasi lapangan.
                </p>
              </div>

              {/* Direct Stage Layer Switcher */}
              <div className="space-y-2">
                <div className="text-support font-medium text-ink-muted">
                  Sorot lapisan di peta:
                </div>
                <div
                  role="radiogroup"
                  aria-label="Pilih tampilan perbandingan di peta beranda"
                  className="grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-3"
                >
                  {DISAGREEMENT_VIEW_OPTIONS.map((opt) => {
                    const active = disagreementView === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setDisagreementView(opt.value);
                          setActivePhase("disagreement");
                        }}
                        className={cn(
                          "min-h-[44px] cursor-pointer rounded-full border px-3 py-1.5 text-center text-caption transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                          active
                            ? "border-ocean bg-[image:var(--g-estuary)] font-semibold text-white shadow-xs"
                            : "border-ocean/15 bg-cloud font-medium text-ink hover:border-tidal/45"
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Button variant="outline" size="md" asChild className="w-full sm:w-auto">
                <Link href="/analisis">
                  <span>Lihat Matriks Perbandingan Lengkap</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </section>

          {/* ----------------------------------------------------------------
              SCENE 3: CARA KERJA (5 Scrollytelling Step Cards Driving Stage)
             ---------------------------------------------------------------- */}
          <section
            id="cara-kerja"
            data-scene="3"
            aria-label="Cara kerja penggabungan bukti"
            className="mx-auto max-w-[1440px] px-3.5 pb-14 pt-6 sm:px-6 lg:pb-28 lg:pt-12"
          >
            <div className="space-y-5 lg:w-[44%] xl:w-[41%]">
              <div className="smr-card-warm space-y-2.5 p-5 sm:p-6">
                <span className="smr-eyebrow">
                  Cara kerja
                </span>
                <h2 className="text-page text-ink">
                  Mempertemukan berbagai bukti.
                </h2>
                <p className="text-body text-ink-secondary">
                  SMR menyusun bukti secara bertahap pada setiap petak 300 m sebelum menyarankan urutan pemeriksaan lapangan. Gulir atau pilih langkah untuk melihat lapisan bukti di peta.
                </p>

                {/* Mobile quick pill bar */}
                <div
                  role="tablist"
                  aria-label="Pilih lapisan cara kerja"
                  className="grid grid-cols-5 gap-1.5 pt-2 lg:hidden"
                >
                  {CARA_KERJA_STEPS.map((step, idx) => {
                    const active = idx === activeCaraKerjaIdx;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setActiveCaraKerjaIdx(idx);
                          setActivePhase(step.phase);
                        }}
                        className={cn(
                          "min-h-[44px] cursor-pointer rounded-full border font-mono text-caption font-semibold transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                          active
                            ? "border-ocean bg-[image:var(--g-estuary)] text-white shadow-xs"
                            : "border-ocean/15 bg-cloud text-ink"
                        )}
                      >
                        {step.num}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mobile active card preview */}
              <div className="smr-card-warm space-y-2.5 p-4 lg:hidden">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[image:var(--g-estuary)] px-2.5 py-0.5 font-mono text-caption font-semibold text-white">
                    Langkah {activeStep.num}
                  </span>
                  <span className="text-caption font-medium text-ink-muted">
                    {activeCaraKerjaIdx + 1} dari 5
                  </span>
                </div>
                <h3 className="text-panel text-ink">{activeStep.title}</h3>
                <p className="text-body text-ink-secondary">{activeStep.summary}</p>
                <p className="rounded-xl bg-sand/75 px-3 py-2 text-support text-ink-secondary">
                  <strong className="font-semibold text-ink">Batasan:</strong> {activeStep.caveat}
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={activeCaraKerjaIdx === 0}
                    onClick={() => {
                      const prevIdx = Math.max(0, activeCaraKerjaIdx - 1);
                      setActiveCaraKerjaIdx(prevIdx);
                      setActivePhase(CARA_KERJA_STEPS[prevIdx]!.phase);
                    }}
                  >
                    Sebelumnya
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={activeCaraKerjaIdx === CARA_KERJA_STEPS.length - 1}
                    onClick={() => {
                      const nextIdx = Math.min(CARA_KERJA_STEPS.length - 1, activeCaraKerjaIdx + 1);
                      setActiveCaraKerjaIdx(nextIdx);
                      setActivePhase(CARA_KERJA_STEPS[nextIdx]!.phase);
                    }}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>

              {/* Desktop Scroll-Tracked 5 Narrative Step Cards */}
              <div className="hidden space-y-12 py-4 lg:block">
                {CARA_KERJA_STEPS.map((step, idx) => {
                  const isActive = activePhase === step.phase || idx === activeCaraKerjaIdx;
                  return (
                    <button
                      key={step.id}
                      ref={(el) => {
                        stepRefs.current[idx] = el;
                      }}
                      data-step-index={idx}
                      data-stage-phase={step.phase}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        setActiveCaraKerjaIdx(idx);
                        setActivePhase(step.phase);
                      }}
                      className={cn(
                        "smr-card-warm w-full cursor-pointer p-6 text-left transition-all focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-tidal",
                        isActive
                          ? "ring-2 ring-tidal shadow-[0_14px_34px_rgba(16,47,58,0.12)]"
                          : "opacity-80 hover:opacity-100"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-caption font-semibold",
                            isActive
                              ? "bg-[image:var(--g-estuary)] text-white"
                              : "bg-sand text-ink"
                          )}
                        >
                          {step.num}
                        </span>
                        <h3 className="text-panel text-ink">{step.title}</h3>
                      </div>
                      <p className="mt-3 text-body text-ink-secondary">
                        {step.summary}
                      </p>
                      <p className="mt-3 rounded-xl bg-sand/70 px-3.5 py-2 text-support text-ink-secondary">
                        <strong className="font-semibold text-ink">Batasan:</strong> {step.caveat}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* ====================================================================
          INTERACTIVE RECONCILIATION MINI SIMULATION ("Show, Don't Tell")
         ==================================================================== */}
      <LandingReconciliationSim />

      {/* ====================================================================
          SCENE 4: TEMUAN UTAMA (792 units, 6,181.68 ha, 28/144/260/36/324)
         ==================================================================== */}
      <section
        id="temuan"
        data-scene="4"
        aria-label="Temuan utama skrining baseline"
        className="py-14 sm:py-20 lg:py-24"
      >
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-8 px-3.5 sm:gap-10 sm:px-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <span className="smr-eyebrow">
              Temuan utama
            </span>
            <h2 className="text-page text-ink">
              Dari data menjadi prioritas pemeriksaan.
            </h2>

            <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2 border-b border-ocean/10 pb-4">
              <div>
                <span className="font-sans text-[30px] font-extrabold tracking-[-0.03em] text-ink smr-tabular sm:text-[36px]">
                  {formatNumberId(data.totalUnits)}
                </span>{" "}
                <span className="text-ui font-medium text-ink-muted">unit spasial (300 m)</span>
              </div>
              <div>
                <span className="font-sans text-[30px] font-extrabold tracking-[-0.03em] text-ink smr-tabular sm:text-[36px]">
                  {formatNumberId(data.totalAreaHa, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>{" "}
                <span className="text-ui font-medium text-ink-muted">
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

            <div className="smr-card-warm space-y-3.5 p-5">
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
                    <div className="flex flex-wrap items-center justify-between gap-2 text-ui">
                      <span className="inline-flex items-center gap-2 font-medium text-ink">
                        <span
                          aria-hidden="true"
                          className="h-3 w-3 shrink-0 rounded-[4px]"
                          style={{
                            backgroundColor: meta.swatchHex,
                            border: meta.borderHex
                              ? `1px solid ${meta.borderHex}`
                              : "1px solid rgba(16,47,58,0.22)",
                          }}
                        />
                        <span>{humanLabel}</span>
                      </span>
                      <span className="font-sans text-support font-bold text-ink smr-tabular">
                        {valueDisplay}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-sand">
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
              className="flex items-start gap-2.5 rounded-2xl border border-[#C99A43]/50 bg-[#FCF7EC] px-4 py-3.5 text-support text-[#5C400D]"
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
            <div className="smr-card-warm p-5 sm:p-6">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-ocean/10 pb-3">
                <span className="text-section font-semibold text-ink">Hasil Skrining SMR (300 m)</span>
                <span className="font-sans text-caption font-medium text-ink-muted smr-tabular">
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
                className="mx-auto max-h-[440px]"
                deferUntilMounted
              />

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ocean/10 pt-3.5">
                <div>
                  <span className="font-sans text-panel font-extrabold tracking-[-0.02em] text-[#732424]">
                    28 unit aset
                  </span>
                  <p className="text-support text-ink-secondary">
                    Prioritas pemeriksaan awal; bukan luas konflik aktual atau izin intervensi.
                  </p>
                </div>
                <Link
                  href="/verifikasi"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-sand px-3.5 text-support font-semibold text-ink transition-colors hover:bg-mist"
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
          ROLE SELECTOR & PLAIN-INDONESIAN FAQ (CALDERA Interactive Cards)
         ==================================================================== */}
      <section
        id="peran-dan-tanya"
        aria-label="Pilih kebutuhan dan tanya jawab singkat"
        className="border-t border-ocean/10 bg-sand/35 py-14 sm:py-20"
      >
        <div className="mx-auto max-w-[1440px] space-y-14 px-3.5 sm:px-6">
          {/* 4 Tactile Role Cards */}
          <div>
            <div className="max-w-xl space-y-2">
              <span className="smr-eyebrow">
                Mulai sesuai kebutuhan
              </span>
              <h2 className="text-page text-ink">
                Pilih jalur pembacaan yang sesuai.
              </h2>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {ROLE_CARDS.map((card) => {
                const Icon = card.Icon;
                return (
                  <Link
                    key={card.href}
                    href={card.href}
                    className="smr-card-warm group flex flex-col justify-between p-5 transition-all hover:-translate-y-0.5 hover:border-tidal/45 hover:shadow-[0_14px_34px_rgba(16,47,58,0.1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
                  >
                    <div className="space-y-2.5">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sand text-tidal-deep transition-colors group-hover:bg-[image:var(--g-estuary)] group-hover:text-white">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <h3 className="text-[17.5px] font-bold tracking-[-0.015em] text-ink">{card.title}</h3>
                      <p className="text-ui leading-relaxed text-ink-secondary">
                        {card.desc}
                      </p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-support font-semibold text-tidal-deep group-hover:underline">
                      <span>{card.cta}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* 5 Accessible Collapsible FAQ Cards */}
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="space-y-2.5 lg:col-span-4">
              <span className="smr-eyebrow">
                Tanya jawab
              </span>
              <h2 className="text-page text-ink">
                Pertanyaan yang paling sering muncul.
              </h2>
              <p className="text-body text-ink-secondary">
                Penjelasan singkat untuk menjaga batas tafsir data sebelum survei lapangan dilakukan.
              </p>
            </div>

            <div className="space-y-2.5 lg:col-span-8">
              {FAQ_ITEMS.map((item, idx) => (
                <details
                  key={item.q}
                  open={idx === 0}
                  className="smr-card-warm group px-5 py-4"
                >
                  <summary className="flex min-h-[36px] cursor-pointer list-none items-center justify-between gap-3 text-section font-semibold text-ink">
                    <span>{item.q}</span>
                    <ChevronDown
                      className="h-4 w-4 shrink-0 text-ink-secondary transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-2.5 border-t border-ocean/10 pt-2.5 text-body text-ink-secondary">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SCENE 5: NILAI DAN MANFAAT (Floating Dark Estuary Callout Card, NO <footer>)
         ==================================================================== */}
      <section
        id="nilai"
        data-scene="5"
        aria-label="Nilai dan manfaat bagi masyarakat serta pemangku kepentingan"
        className="px-3.5 py-12 sm:px-6 sm:py-16 lg:py-20"
      >
        <div className="relative mx-auto max-w-[1440px] overflow-hidden rounded-[28px] bg-[image:var(--g-estuary)] p-6 text-white shadow-[0_22px_54px_rgba(16,47,58,0.2)] sm:p-10 lg:p-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_85%_70%,rgba(88,166,140,0.22)_0%,transparent_55%)]"
          />

          <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-6 lg:col-span-7">
              <span className="inline-flex items-center rounded-full bg-white/12 px-3.5 py-1 text-caption font-medium text-[#D5E6E0]">
                Nilai dan manfaat
              </span>
              <h2 className="font-sans text-[28px] font-extrabold leading-[1.08] tracking-[-0.03em] text-white sm:text-[40px]">
                Menjaga ekosistem. Memahami penghidupan.
              </h2>
              <p className="max-w-2xl text-lead text-[#E3EFEA]">
                Skrining berbasis bukti membantu berbagai pihak menyepakati titik mulai pemeriksaan lapangan sebelum keputusan tata ruang atau intervensi fisik diambil.
              </p>

              <div className="grid grid-cols-1 gap-x-8 gap-y-5 border-y border-white/15 py-6 sm:grid-cols-2">
                <div>
                  <h3 className="text-section font-bold text-white">Pemahaman Masyarakat</h3>
                  <p className="mt-1 text-ui leading-relaxed text-[#CFE3DC]">
                    Menjelaskan posisi potensi tumpang tindih lahan produktif secara terbuka tanpa label risiko sepihak.
                  </p>
                </div>
                <div>
                  <h3 className="text-section font-bold text-white">Perencanaan Verifikasi</h3>
                  <p className="mt-1 text-ui leading-relaxed text-[#CFE3DC]">
                    Memfokuskan survei awal pada 28 unit prioritas aset dan bukti citra bertanggal sebelum penilaian lanjutan.
                  </p>
                </div>
                <div>
                  <h3 className="text-section font-bold text-white">Koordinasi Pemangku Kepentingan</h3>
                  <p className="mt-1 text-ui leading-relaxed text-[#CFE3DC]">
                    Menyediakan rujukan spasial bersama bagi pengelola pesisir, peneliti, dan pendamping lokal.
                  </p>
                </div>
                <div>
                  <h3 className="text-section font-bold text-white">Dukungan Keputusan Pemerintah</h3>
                  <p className="mt-1 text-ui leading-relaxed text-[#CFE3DC]">
                    Menjaga kehati-hatian perencanaan dengan memisahkan skrining awal dari persetujuan intervensi.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-1 min-[440px]:flex-row min-[440px]:flex-wrap min-[440px]:items-center">
                <Link
                  href="/peta"
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-ui font-semibold text-[#102F3A] shadow-glass-md transition-colors hover:bg-[#E8F2EE] focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-white min-[440px]:w-auto"
                >
                  <span>Jelajahi peta</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/peta?tour=1"
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-white/35 bg-white/10 px-6 py-3 text-ui font-medium text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-white min-[440px]:w-auto"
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
                <p className="font-mono text-caption text-[#B7D5CB]/90">
                  Paket data {data.datasetVersion} ({formatIsoDateId(data.releaseDate)}) · Sentinel-2 2026 10 m · GMW/CGMD 2023 · BIG/RBI
                </p>
              </div>
            </div>

            <div className="relative flex flex-col items-center justify-center lg:col-span-5">
              <img
                src={data.imagery2026RgbUrl}
                srcSet={`${data.imagery2026RgbMobileUrl} 360w, ${data.imagery2026RgbUrl} 776w`}
                sizes="(max-width: 640px) 260px, 340px"
                alt="Siluet komposit tahunan Sentinel-2 2026 wilayah Teluk Pakedai"
                width={776}
                height={1613}
                loading="lazy"
                decoding="async"
                className="max-h-[410px] w-auto select-none object-contain opacity-95 drop-shadow-[0_16px_32px_rgba(0,0,0,0.35)]"
              />

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <EvidenceStatus tone="technical_pass" label="Pemeriksaan teknis sistem: Lulus" />
                <EvidenceStatus tone="hold" label="Belum diverifikasi secara independen" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
