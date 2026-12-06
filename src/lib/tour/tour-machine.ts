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
  stepNumber: number | null; // 1..5 for interactive steps, null for welcome/complete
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
    eyebrow: "PANDUAN INTERAKTIF",
    title: "Kenali SMR dalam 5 langkah.",
    body: "Pelajari cara mengaktifkan lapisan skrining, membaca arti warna, memilih unit contoh TB_300_980_33197, dan menelusuri bukti teknisnya. Tur ini opsional dan dapat dilewati kapan saja.",
    primaryCtaLabel: "Mulai tur",
    actionRequired: false,
    desktopTargetSelector: null,
    mobileTargetSelector: null,
  },
  step1_layer: {
    id: "step1_layer",
    stepNumber: 1,
    eyebrow: "LANGKAH 1 DARI 5",
    title: "Aktifkan prioritas pemeriksaan",
    body: "Nyalakan kotak centang Grid keputusan pada panel kontrol (atau tekan tombol di bawah) untuk menampilkan 792 unit skrining 300 m di atas citra Sentinel-2.",
    primaryCtaLabel: "Aktifkan lapisan",
    actionRequired: true,
    desktopTargetSelector: '[data-tour="layer-screening-toggle"]',
    mobileTargetSelector: '[data-tour="layer-screening-toggle"]',
  },
  step2_legend: {
    id: "step2_legend",
    stepNumber: 2,
    eyebrow: "LANGKAH 2 DARI 5",
    title: "Pahami warna pada peta",
    body: "Merah menandai Perlu pemeriksaan aset (28 unit) dan hijau menandai Perlu pemeriksaan habitat (144 unit). Lokasi tanpa indikasi (324 unit) bukan berarti aman atau bebas kendala.",
    primaryCtaLabel: "Saya paham",
    actionRequired: false,
    desktopTargetSelector: '[data-tour="category-legend"]',
    mobileTargetSelector: '[data-tour="category-legend"]',
  },
  step3_select_unit: {
    id: "step3_select_unit",
    stepNumber: 3,
    eyebrow: "LANGKAH 3 DARI 5",
    title: "Pilih lokasi contoh",
    body: "Pilih unit kanonis TB_300_980_33197 di Desa Tanjung Bunga langsung pada peta, daftar tabel, atau tombol bantu di bawah untuk memeriksa tumpang tindih aset dan perbedaan sumber mangrove.",
    primaryCtaLabel: "Pilih TB_300_980_33197",
    actionRequired: true,
    desktopTargetSelector: '[data-tour="demo-unit-selector"]',
    mobileTargetSelector: '[data-tour="demo-unit-selector"]',
  },
  step4_rationale: {
    id: "step4_rationale",
    stepNumber: 4,
    eyebrow: "LANGKAH 4 DARI 5",
    title: "Baca alasan pemeriksaan",
    body: "Panel Detail Lokasi menjelaskan alasan prioritas P1 dalam bahasa Indonesia yang jelas serta apa yang harus diverifikasi terlebih dahulu. Ini urutan pemeriksaan, bukan izin intervensi.",
    primaryCtaLabel: "Lanjut",
    actionRequired: false,
    desktopTargetSelector: '[data-tour="inspector-rationale"]',
    mobileTargetSelector: '[data-tour="inspector-rationale"]',
  },
  step5_evidence: {
    id: "step5_evidence",
    stepNumber: 5,
    eyebrow: "LANGKAH 5 DARI 5",
    title: "Telusuri bukti pendukung",
    body: "Buka panel Data Teknis, Bukti Mangrove, NDVI & Ekonomi (klik langsung bagiannya atau tekan tombol di bawah) untuk memeriksa angka raster nominal 30 m, median NDVI 6E.5, dan nilai moneter null.",
    primaryCtaLabel: "Buka data teknis",
    actionRequired: true,
    desktopTargetSelector: '[data-tour="inspector-technical-trigger"]',
    mobileTargetSelector: '[data-tour="inspector-technical-trigger"]',
  },
  complete: {
    id: "complete",
    stepNumber: null,
    eyebrow: "PANDUAN SELESAI",
    title: "Siap menjelajahi pesisir.",
    body: "Sekarang Anda dapat membandingkan model (GMW 2023 vs CGMD 2023), berpindah resolusi 150/300/600 m, mengunduh CSV tersaring, atau membuka register /verifikasi. Panduan ini selalu dapat diulang dari tombol Panduan.",
    primaryCtaLabel: "Jelajahi peta",
    actionRequired: false,
    desktopTargetSelector: null,
    mobileTargetSelector: null,
  },
};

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
