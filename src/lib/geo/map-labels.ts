import { SCREENING_CATEGORIES, type ScreeningCategory } from "@/lib/schemas";

export interface MapCategoryLabelSpec {
  label: string;
  shortLabel: string;
  technicalLabel: string;
  technicalDefinition: string;
  actionSummary: string;
}

/**
 * Human-first Indonesian labels for the interactive /peta workspace.
 * Preserves exact original scientific category definitions in technicalLabel & technicalDefinition.
 */
export const MAP_CATEGORY_LABELS_ID: Record<ScreeningCategory, MapCategoryLabelSpec> = {
  ASSET_REVIEW: {
    label: "Periksa lahan produktif",
    shortLabel: "Periksa lahan produktif",
    technicalLabel: SCREENING_CATEGORIES.ASSET_REVIEW.labelId,
    technicalDefinition: SCREENING_CATEGORIES.ASSET_REVIEW.descriptionId,
    actionSummary:
      "Prioritas pemeriksaan lapangan karena ada irisan referensi lahan produktif dan sinyal mangrove. Intervensi fisik belum diizinkan.",
  },
  HABITAT_REVIEW: {
    label: "Periksa habitat mangrove",
    shortLabel: "Periksa habitat mangrove",
    technicalLabel: SCREENING_CATEGORIES.HABITAT_REVIEW.labelId,
    technicalDefinition: SCREENING_CATEGORIES.HABITAT_REVIEW.descriptionId,
    actionSummary:
      "Kesesuaian sumber mangrove kuat tanpa aset produktif terpetakan. Tetap memerlukan verifikasi habitat dan hidrologi lapangan.",
  },
  WEAK_REVIEW: {
    label: "Bukti belum meyakinkan",
    shortLabel: "Bukti belum meyakinkan",
    technicalLabel: SCREENING_CATEGORIES.WEAK_REVIEW.labelId,
    technicalDefinition: SCREENING_CATEGORIES.WEAK_REVIEW.descriptionId,
    actionSummary:
      "Sumber mangrove 2023 saling berbeda atau sinyalnya lemah. Perlu peninjauan citra musiman dan verifikasi konteks lapangan.",
  },
  INSUFFICIENT: {
    label: "Data belum cukup",
    shortLabel: "Data belum cukup",
    technicalLabel: SCREENING_CATEGORIES.INSUFFICIENT.labelId,
    technicalDefinition: SCREENING_CATEGORIES.INSUFFICIENT.descriptionId,
    actionSummary:
      "Jumlah pusat piksel valid 30 m atau cakupan pengamatan belum memenuhi ambang skrining pada skala ini.",
  },
  NO_SIGNAL: {
    label: "Belum ditemukan indikasi",
    shortLabel: "Belum ditemukan indikasi",
    technicalLabel: SCREENING_CATEGORIES.NO_SIGNAL.labelId,
    technicalDefinition: SCREENING_CATEGORIES.NO_SIGNAL.descriptionId,
    actionSummary:
      "Belum ditemukan indikasi mangrove maupun tambak terpetakan dalam skrining. Kondisi hidrologi dan pesisir tetap perlu dikonfirmasi.",
  },
};

export const NO_SIGNAL_SAFETY_WARNING =
  "Belum ditemukan indikasi dalam skrining bukan berarti lokasi aman atau bebas kendala lapangan.";

export const MAPPED_ASSET_NON_OWNERSHIP_NOTE =
  "Poligon aset rujukan (BIG/RBI) hanya indikasi peta referensi; tidak membuktikan kepemilikan, penggunaan lahan aktif, atau kelayakan intervensi.";

export const SHARED_TEMPORAL_SUPPORT_NOTE =
  "Semua label model 2023 (SMR, GMW 2023, CGMD 2023) memakai gerbang dukungan temporal bersama GMW 2025 pada baseline.";
