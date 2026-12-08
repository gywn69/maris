import { z } from "zod";

export const SCALE_VALUES = [150, 300, 600] as const;
export type ScaleMeters = (typeof SCALE_VALUES)[number];

export const ScaleSchema = z.preprocess((val) => {
  if (typeof val === "string") {
    const cleaned = val.trim().toLowerCase().replace(/m$/, "");
    return Number(cleaned);
  }
  return val;
}, z.union([z.literal(150), z.literal(300), z.literal(600)]));

export const ProtocolSchema = z.preprocess(
  (val) => (typeof val === "string" ? val.trim().toLowerCase() : val),
  z.enum(["absolute", "relative"])
);
export type ProtocolType = z.infer<typeof ProtocolSchema>;

export const ModelSchema = z.enum(["SMR23", "GMW23", "CGMD23"]);
export type ScreeningModel = z.infer<typeof ModelSchema>;

export const VillageSchema = z.enum(["Kuala Karang", "Tanjung Bunga"]);
export type PilotVillage = z.infer<typeof VillageSchema>;

export const VillageFilterSchema = z.enum(["ALL", "Kuala Karang", "Tanjung Bunga"]);
export type VillageFilter = z.infer<typeof VillageFilterSchema>;

export const ScreeningCategorySchema = z.enum([
  "ASSET_REVIEW",
  "HABITAT_REVIEW",
  "WEAK_REVIEW",
  "INSUFFICIENT",
  "NO_SIGNAL",
]);
export type ScreeningCategory = z.infer<typeof ScreeningCategorySchema>;

export const VerificationPrioritySchema = z.enum([
  "P1_ASSET_DISAGREEMENT",
  "P1B_ASSET_CONSENSUS",
  "P3_HABITAT_REVIEW",
  "P2_CONFLICT_OR_WEAK",
  "P2_INSUFFICIENT_DATA",
  "P4_NO_SCREEN_SIGNAL",
]);
export type VerificationPriority = z.infer<typeof VerificationPrioritySchema>;

export const UnitIdSchema = z
  .string()
  .trim()
  .regex(/^(KK|TB)_(150|300|600)_\d{1,6}_\d{1,7}$/, "Format ID unit spasial tidak valid.");

export const ScenarioIdSchema = z
  .string()
  .trim()
  .regex(/^S(00[1-9]|0[1-9]\d|1\d\d|2[0-3]\d|24[0-3])$/, "ID skenario harus berada pada rentang S001 hingga S243.");

export const ScenarioScopeSchema = z.enum([
  "ALL",
  "BASE_ADEQUATE",
  "FIXED_ADEQUATE",
  "SCENARIO_ADEQUATE",
]);
export type ScenarioScope = z.infer<typeof ScenarioScopeSchema>;

export const UnitsQuerySchema = z.object({
  scale: ScaleSchema.default(300),
  protocol: ProtocolSchema.default("absolute"),
  desa: VillageFilterSchema.default("ALL"),
  model: ModelSchema.default("SMR23"),
  category: ScreeningCategorySchema.optional(),
});

export const UnitDetailQuerySchema = z.object({
  scale: ScaleSchema.default(300),
  protocol: ProtocolSchema.default("absolute"),
});

export const ScenarioQuerySchema = z.object({
  scope: ScenarioScopeSchema.default("FIXED_ADEQUATE"),
});

export const VerificationQuerySchema = z.object({
  queue: z.enum(["all", "asset28", "crosscheck44"]).default("all"),
  desa: VillageFilterSchema.default("ALL"),
  priority: VerificationPrioritySchema.optional(),
  page: z.coerce.number().int().min(1).max(100).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const ExportQuerySchema = z.object({
  source: z
    .enum(["units", "verification_asset28", "verification_crosscheck44", "economy_context"])
    .default("units"),
  scale: ScaleSchema.default(300),
  protocol: ProtocolSchema.default("absolute"),
  desa: VillageFilterSchema.default("ALL"),
  model: ModelSchema.default("SMR23"),
  category: ScreeningCategorySchema.optional(),
  priority: VerificationPrioritySchema.optional(),
  unitId: UnitIdSchema.optional(),
  scenario: ScenarioIdSchema.optional(),
});

export interface ScreeningCategoryMeta {
  code: ScreeningCategory;
  labelId: string;
  shortLabelId: string;
  descriptionId: string;
  swatchHex: string;
  surfaceHex: string;
  inkHex: string;
  borderHex?: string;
}

export const SCREENING_CATEGORIES: Record<ScreeningCategory, ScreeningCategoryMeta> = {
  ASSET_REVIEW: {
    code: "ASSET_REVIEW",
    labelId: "Perlu pemeriksaan aset",
    shortLabelId: "Periksa aset",
    descriptionId:
      "Aset produktif terpetakan beririsan dengan sinyal atau perbedaan produk mangrove 2023. Tunda intervensi hingga penggunaan lahan dan tenurial diperiksa.",
    swatchHex: "#A94343",
    surfaceHex: "#FCF1F1",
    inkHex: "#732424",
  },
  HABITAT_REVIEW: {
    code: "HABITAT_REVIEW",
    labelId: "Perlu pemeriksaan habitat",
    shortLabelId: "Periksa habitat",
    descriptionId:
      "Kesesuaian produk mangrove 2023 kuat disertai sinyal GMW 2025 tingkat unit tanpa aset produktif terpetakan. Tetap memerlukan verifikasi lapangan independen.",
    swatchHex: "#2D806C",
    surfaceHex: "#EEF7F4",
    inkHex: "#195446",
  },
  WEAK_REVIEW: {
    code: "WEAK_REVIEW",
    labelId: "Bukti belum kuat atau berbeda",
    shortLabelId: "Bukti lemah / berbeda",
    descriptionId:
      "Terdapat ketidaksepakatan antarsumber mangrove, sinyal lemah, atau referensi aset di dalam unit tanpa irisan piksel langsung.",
    swatchHex: "#C99A43",
    surfaceHex: "#FCF7EC",
    inkHex: "#6E4E12",
  },
  INSUFFICIENT: {
    code: "INSUFFICIENT",
    labelId: "Data belum cukup",
    shortLabelId: "Data belum cukup",
    descriptionId:
      "Dukungan jumlah piksel valid 30 m atau cakupan pengamatan belum memenuhi ambang skrining pada skala ini.",
    swatchHex: "#858C95",
    surfaceHex: "#F2F4F6",
    inkHex: "#3D444D",
  },
  NO_SIGNAL: {
    code: "NO_SIGNAL",
    labelId: "Tidak ada indikasi dalam skrining",
    shortLabelId: "Tanpa indikasi skrining",
    descriptionId:
      "Tidak terdeteksi sinyal mangrove 2023, GMW 2025, atau tambak terpetakan pada cakupan ini. Tidak ada indikasi bukan berarti aman.",
    swatchHex: "#D8E1DF",
    surfaceHex: "#F4F7F6",
    inkHex: "#244854",
    borderHex: "#6E827E",
  },
};

export const MODEL_LABELS_ID: Record<ScreeningModel, { label: string; note: string }> = {
  SMR23: {
    label: "SMR (gabungan bukti)",
    note: "Konsensus GMW 2023 + CGMD 2023 dengan gerbang dukungan temporal bersama GMW 2025",
  },
  GMW23: {
    label: "Model GMW 2023",
    note: "Sumber tunggal 2023 (GMW v4) dengan gerbang dukungan temporal bersama GMW 2025; bukan luasan raster mentah",
  },
  CGMD23: {
    label: "Model CGMD 2023",
    note: "Sumber tunggal 2023 (CGMD) dengan gerbang dukungan temporal bersama GMW 2025; bukan luasan raster mentah",
  },
};

export interface NavItemConfig {
  href: string;
  label: string;
  priority: "P0" | "P1";
  shortLabel?: string;
}

export const MAIN_NAV_ITEMS: readonly NavItemConfig[] = [
  { href: "/ringkasan", label: "Ringkasan", priority: "P0" },
  { href: "/peta", label: "Peta Interaktif", shortLabel: "Peta", priority: "P0" },
  { href: "/analisis", label: "Analisis Spasial", shortLabel: "Analisis", priority: "P0" },
  { href: "/ekonomi", label: "Potensi Ekonomi", shortLabel: "Ekonomi", priority: "P1" },
  { href: "/verifikasi", label: "Prioritas Verifikasi", shortLabel: "Verifikasi", priority: "P0" },
  { href: "/tentang", label: "Tentang SMR", shortLabel: "Tentang", priority: "P0" },
] as const;

export const UNIFIED_NAV_ITEMS: readonly NavItemConfig[] = [
  { href: "/", label: "Beranda", shortLabel: "Beranda", priority: "P0" },
  ...MAIN_NAV_ITEMS,
] as const;
