export const TOUR_STEPS_ORDER = [
  "welcome",
  "step1_layer",
  "step2_legend",
  "step3_select_unit",
  "step4_rationale",
  "step5_evidence",
  "complete",
] as const;

export type TourStepId = (typeof TOUR_STEPS_ORDER)[number];

export interface TourStepConfig {
  id: TourStepId;
  stepNumber: number | null;
  eyebrow: string;
  title: string;
  body: string;
  primaryCtaLabel: string;
  actionRequired: boolean;
  desktopTargetSelector: string | null;
  mobileTargetSelector: string | null;
}

export const TOUR_CANONICAL_UNIT_ID = "TB_300_980_33197";
export const TOUR_STORAGE_KEY = "smr-tour-status";

export type TourPersistenceStatus = "completed" | "dismissed";

export const TOUR_STEP_CONFIGS: Record<TourStepId, TourStepConfig> = {
  welcome: {
    id: "welcome",
    stepNumber: null,
    eyebrow: "Panduan interaktif",
    title: "Kenali MARIS dalam 5 langkah.",
    body: "Pelajari wilayah pesisir Kuala Karang dan Tanjung Bunga, cara membaca hasil metodologi Spatial Mangrove Reconciliation (SMR), memilih petak prioritas TB_300_980_33197, serta syarat verifikasi sebelum intervensi. Tur ini dapat dilewati kapan saja tanpa mengubah preferensi peta Anda.",
    primaryCtaLabel: "Mulai tur",
    actionRequired: false,
    desktopTargetSelector: null,
    mobileTargetSelector: null,
  },
  step1_layer: {
    id: "step1_layer",
    stepNumber: 1,
    eyebrow: "Langkah 1 dari 5",
    title: "Kenali wilayah kajian pesisir",
    body: "Dua desa pilot (792 petak analisis 300 m, seluas 6.181,68 ha) dipetakan di atas konteks geografis Teluk Pakedai. Nyalakan lapisan Petak analisis pada panel untuk menampilkan hasil skrining.",
    primaryCtaLabel: "Aktifkan lapisan",
    actionRequired: true,
    desktopTargetSelector: '[data-tour="layer-screening-toggle"]',
    mobileTargetSelector: '[data-tour="layer-screening-toggle"]',
  },
  step2_legend: {
    id: "step2_legend",
    stepNumber: 2,
    eyebrow: "Langkah 2 dari 5",
    title: "Pahami warna pada peta",
    body: "Merah menandai Periksa lahan produktif (28 petak) dan hijau menandai Periksa habitat mangrove (144 petak). Sebanyak 324 petak Belum ditemukan indikasi tetap tidak dinyatakan aman dari kendala lapangan.",
    primaryCtaLabel: "Saya paham",
    actionRequired: false,
    desktopTargetSelector: '[data-tour="category-legend"]',
    mobileTargetSelector: '[data-tour="category-legend"]',
  },
  step3_select_unit: {
    id: "step3_select_unit",
    stepNumber: 3,
    eyebrow: "Langkah 3 dari 5",
    title: "Periksa lokasi prioritas nyata",
    body: "Pilih petak contoh TB_300_980_33197 di Desa Tanjung Bunga langsung dari peta, kolom pencarian, atau tombol di bawah untuk meninjau indikasi tumpang tindih lahan.",
    primaryCtaLabel: "Pilih TB_300_980_33197",
    actionRequired: true,
    desktopTargetSelector: '[data-tour="demo-unit-selector"]',
    mobileTargetSelector: '[data-tour="demo-unit-selector"]',
  },
  step4_rationale: {
    id: "step4_rationale",
    stepNumber: 4,
    eyebrow: "Langkah 4 dari 5",
    title: "Bandingkan bukti dan alasan prioritas",
    body: "Inspektor lokasi merangkum perbandingan model GMW 2023, CGMD 2023, dan SMR bersama referensi lahan terpetakan. Kategori menunjukkan urutan pemeriksaan, bukan kerusakan terkonfirmasi ataupun kesiapan intervensi.",
    primaryCtaLabel: "Lanjut",
    actionRequired: false,
    desktopTargetSelector: '[data-tour="inspector-rationale"]',
    mobileTargetSelector: '[data-tour="inspector-rationale"]',
  },
  step5_evidence: {
    id: "step5_evidence",
    stepNumber: 5,
    eyebrow: "Langkah 5 dari 5",
    title: "Identifikasi syarat verifikasi",
    body: "Buka bagian Data Teknis untuk memeriksa bukti piksel 30 m, median NDVI citra 2025–2026, simulasi ekonomi, serta status pra-intervensi sebelum menuju ruang bukti /verifikasi.",
    primaryCtaLabel: "Buka data teknis",
    actionRequired: true,
    desktopTargetSelector: '[data-tour="inspector-technical-trigger"]',
    mobileTargetSelector: '[data-tour="inspector-technical-trigger"]',
  },
  complete: {
    id: "complete",
    stepNumber: null,
    eyebrow: "Panduan selesai",
    title: "Siap menjelajahi pesisir.",
    body: "Anda kini dapat membandingkan GMW 2023 vs CGMD 2023, mencoba resolusi 150/300/600 m, atau membuka lembar bukti Sentinel-2 lengkap di /verifikasi. Seluruh lokasi masih berada pada tahap pra-intervensi sebelum survei lapangan.",
    primaryCtaLabel: "Jelajahi peta",
    actionRequired: false,
    desktopTargetSelector: null,
    mobileTargetSelector: null,
  },
};

export function getTourStepConfig(
  step: TourStepId,
  options?: { fallbackMode?: boolean }
): TourStepConfig {
  const base = TOUR_STEP_CONFIGS[step];
  if (!options?.fallbackMode) return base;

  if (step === "step1_layer") {
    return {
      ...base,
      title: "Pahami wilayah kajian dari mode daftar",
      body: "Peramban Anda sedang menampilkan mode daftar aksesibel tanpa kanvas WebGL. Dua desa pilot (792 petak analisis 300 m, seluas 6.181,68 ha) ditampilkan bersama pratinjau citra Sentinel-2 2026 dan tabel terstruktur.",
      primaryCtaLabel: "Lanjutkan ke kategori",
      actionRequired: false,
      desktopTargetSelector: '[data-testid="no-webgl-fallback"]',
      mobileTargetSelector: '[data-testid="no-webgl-fallback"]',
    };
  }
  if (step === "step2_legend") {
    return {
      ...base,
      title: "Pahami lima kategori pada tabel",
      body: "Pada mode tabel, warna kategori tampil di samping setiap baris petak. Merah menandai Periksa lahan produktif (28 petak) dan hijau menandai Periksa habitat mangrove (144 petak). Sebanyak 324 petak Belum ditemukan indikasi tetap tidak dinyatakan aman.",
      desktopTargetSelector: '[data-testid="no-webgl-fallback"]',
      mobileTargetSelector: '[data-testid="no-webgl-fallback"]',
    };
  }
  if (step === "step3_select_unit") {
    return {
      ...base,
      title: "Pilih lokasi prioritas dari tabel atau pencarian",
      body: "Pilih petak contoh TB_300_980_33197 langsung dari daftar tabel non-WebGL atau tombol di bawah untuk membuka detail lengkapnya di panel samping.",
      desktopTargetSelector: '[data-testid="no-webgl-fallback"]',
      mobileTargetSelector: '[data-testid="no-webgl-fallback"]',
    };
  }

  return base;
}

export function getNextTourStep(current: TourStepId): TourStepId {
  const idx = TOUR_STEPS_ORDER.indexOf(current);
  if (idx === -1 || idx >= TOUR_STEPS_ORDER.length - 1) return "complete";
  return TOUR_STEPS_ORDER[idx + 1]!;
}

export function getPrevTourStep(current: TourStepId): TourStepId {
  const idx = TOUR_STEPS_ORDER.indexOf(current);
  if (idx <= 0) return "welcome";
  return TOUR_STEPS_ORDER[idx - 1]!;
}

export function saveTourStatus(status: TourPersistenceStatus): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOUR_STORAGE_KEY, status);
  } catch {
    // ignore storage restrictions
  }
}

export function readTourStatus(): TourPersistenceStatus | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(TOUR_STORAGE_KEY);
    return val === "completed" || val === "dismissed" ? val : null;
  } catch {
    return null;
  }
}
