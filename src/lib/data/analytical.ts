import {
  getDatasetManifest,
  getPilotSummary,
  getSingleUnitDetail,
  getVerificationRegister,
} from "@/lib/data/repository";
import type {
  PilotVillage,
  ScreeningCategory,
  ScreeningModel,
  VerificationPriority,
  VillageFilter,
} from "@/lib/schemas";

export interface AnalyticalManifestMeta {
  datasetVersion: string;
  releaseDate: string;
  authoritativeCrs: string;
  areaPolicy: string;
  sourcePeriods: Record<string, string>;
  holdGates: Record<string, string>;
  unavailableLayers: Array<{
    id: string;
    label_id: string;
    available: boolean;
    reason_id: string;
  }>;
}

export interface VillagePilotSummary {
  desa: PilotVillage;
  desa_id: string;
  area_ha: number;
  units_by_scale: {
    "150": number;
    "300": number;
    "600": number;
  };
}

export interface PilotScopeSummary {
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  villages: VillagePilotSummary[];
  total_area_ha: number;
  units_by_scale: {
    "150": number;
    "300": number;
    "600": number;
  };
}

export interface Baseline300mSummary {
  total_units: number;
  adequate_units: number;
  adequate_area_ha: number;
  insufficient_units: number;
  insufficient_area_ha: number;
  categories_smr23: Record<ScreeningCategory, number>;
  priorities_stage6e: Record<VerificationPriority, number>;
  decision_routes: {
    DEFER_VERIFY: number;
    NOT_SCREENED_SCOPE_PROXY: number;
  };
  intervention_status: {
    NOT_AUTHORIZED: number;
  };
}

export type BenchmarkScope = "ALL" | "COMMON_ADEQUATE";

export interface Stage6f1CategoryRow {
  scope: BenchmarkScope;
  desa: VillageFilter;
  model: ScreeningModel;
  category: ScreeningCategory;
  units: number;
  unit_area_ha: number;
  mapped_productive_ha: number;
  disagreement_nominal_ha: number;
  unit_share: number;
  area_share: number;
}

export interface Stage6f1ChangeRow {
  scope: BenchmarkScope;
  desa: VillageFilter;
  from_model: ScreeningModel;
  to_model: ScreeningModel;
  denominator_units: number;
  denominator_area_ha: number;
  changed_units: number;
  changed_unit_area_ha: number;
  changed_unit_share: number;
  changed_area_share: number;
}

export interface Stage6f1TransitionRow {
  scope: BenchmarkScope;
  desa: VillageFilter;
  from_model: ScreeningModel;
  to_model: ScreeningModel;
  from_category: ScreeningCategory;
  to_category: ScreeningCategory;
  units: number;
  unit_area_ha: number;
}

export interface Stage6bVillageQcRow {
  desa: string;
  kode_desa: string;
  status: string;
  year: number;
  grid_area_ha: number;
  s2_valid_pct: number;
  s2_candidate_days: number;
  dw_screened_ha: number;
  dw_screened_pct: number;
  dw_candidate_days: number;
}

export interface RingkasanPageData {
  manifestMeta: AnalyticalManifestMeta;
  pilotScope: PilotScopeSummary;
  baseline300m: Baseline300mSummary;
  villageCategoryRows: Stage6f1CategoryRow[];
  stage6bQc: Stage6bVillageQcRow[];
}

export interface AnalisisPageData {
  manifestMeta: AnalyticalManifestMeta;
  modelsAll792: Record<ScreeningModel, Record<ScreeningCategory, number>>;
  adequateComparisons756: {
    GMW23_vs_SMR23: { changed_units: number; changed_area_ha: number; changed_unit_pct: number };
    CGMD23_vs_SMR23: { changed_units: number; changed_area_ha: number; changed_unit_pct: number };
    GMW23_vs_CGMD23: { changed_units: number; changed_area_ha: number; changed_unit_pct: number };
    all_three_agree_adequate_units: number;
    any_model_differs_adequate_units: number;
    all_three_agree_total_units: number;
  };
  assetReviewUnion: {
    smr_total: number;
    both_gmw_and_cgmd: number;
    cgmd_only_not_flagged_by_gmw: number;
    gmw_only_not_flagged_by_cgmd: number;
  };
  categorySummary: Stage6f1CategoryRow[];
  changeSummary: Stage6f1ChangeRow[];
  nonZeroTransitions: Stage6f1TransitionRow[];
}

export interface AssetReview28Record {
  unit_id: string;
  desa: PilotVillage;
  area_ha: number;
  productive_union_ha: number;
  verification_priority: "P1_ASSET_DISAGREEMENT" | "P1B_ASSET_CONSENSUS";
  GMW23: ScreeningCategory;
  CGMD23: ScreeningCategory;
  SMR23: ScreeningCategory;
  asset_not_flagged_GMW23: number;
  asset_not_flagged_CGMD23: number;
  priority_label_id: string;
  lbs_big_ha: number;
  tambak_rbi_ha: number;
  perkebunan_rbi_ha: number;
  lbs_big_mang_conflict23_ha: number;
  tambak_rbi_mang_conflict23_ha: number;
  perkebunan_rbi_mang_conflict23_ha: number;
  decision_route: string;
  intervention_status: string;
  decision_reason_id: string;
  verification_needed_id: string;
  in_visual_crosscheck_44: boolean;
  review_id: string;
  sample_role: string;
  atlas_page: number;
}

export interface VisualCrosscheck44Record {
  review_id: string;
  unit_id: string;
  desa: PilotVillage;
  priority: VerificationPriority;
  sample_role: "ALL_MAPPED_ASSET_DISAGREEMENT" | "DESCRIPTIVE_COMPARATOR";
  unit_area_ha: number;
  unit_pixel_centers: number;
  valid_px_2025: number;
  ndvi_median_2025: number;
  valid_px_2026: number;
  ndvi_median_2026: number;
  common_valid_px: number;
  common_fraction: number;
  atlas_page: number;
  visual_review_status: string;
  visual_notes: string;
  imagery_period: string;
  acquisition_dates: string;
  independent_label: string;
  independent_verification: string;
  decision_route_changed: boolean;
  ndvi_median_difference: number;
  followup: string;
  priority_label_id: string;
  atlas_url: string;
  ndvi_mean26_stage6d: number;
  ndvi_delta_mean_stage6d: number;
  decision_reason_id: string;
  verification_needed_id: string;
}

export interface VerifikasiRegisterPayload {
  scope_separation_note_id: string;
  counts: {
    baseline_asset_review_total: number;
    baseline_p1_asset_disagreement: number;
    baseline_p1b_asset_consensus: number;
    visual_crosscheck_total: number;
    visual_crosscheck_p1_all_mapped_disagreement: number;
    visual_crosscheck_descriptive_comparators: number;
    atlas_pages: number;
  };
  baseline_asset_review_28: AssetReview28Record[];
  visual_crosscheck_44: VisualCrosscheck44Record[];
}

export interface VerifikasiPageData {
  manifestMeta: AnalyticalManifestMeta;
  register: VerifikasiRegisterPayload;
  canonicalDemoDetail: Record<string, unknown>;
}

function buildManifestMeta(manifest: Awaited<ReturnType<typeof getDatasetManifest>>): AnalyticalManifestMeta {
  return {
    datasetVersion: manifest.dataset_version,
    releaseDate: manifest.release_date,
    authoritativeCrs: manifest.crs.authoritative_planar_crs,
    areaPolicy: manifest.crs.area_policy,
    sourcePeriods: manifest.source_periods,
    holdGates: manifest.scientific_hold_gates,
    unavailableLayers: manifest.available_layers.unavailable_layers,
  };
}

export async function loadRingkasanData(): Promise<RingkasanPageData> {
  const [manifest, summary] = await Promise.all([getDatasetManifest(), getPilotSummary()]);

  const pilotScope = summary.pilot_scope as PilotScopeSummary;
  const rawBaseline = summary.baseline_300m as Record<string, unknown>;
  // Omit rawBaseline.demo_unit intentionally: Stage 6E/6F.1 canonical unit data lives in register & details JSON.
  const baseline300m: Baseline300mSummary = {
    total_units: rawBaseline.total_units as number,
    adequate_units: rawBaseline.adequate_units as number,
    adequate_area_ha: rawBaseline.adequate_area_ha as number,
    insufficient_units: rawBaseline.insufficient_units as number,
    insufficient_area_ha: rawBaseline.insufficient_area_ha as number,
    categories_smr23: rawBaseline.categories_smr23 as Record<ScreeningCategory, number>,
    priorities_stage6e: rawBaseline.priorities_stage6e as Record<VerificationPriority, number>,
    decision_routes: rawBaseline.decision_routes as Baseline300mSummary["decision_routes"],
    intervention_status: rawBaseline.intervention_status as Baseline300mSummary["intervention_status"],
  };

  const f1 = summary.stage6f1_benchmark as {
    category_summary: Stage6f1CategoryRow[];
  };

  const villageCategoryRows = f1.category_summary.filter(
    (row) => row.scope === "ALL" && row.model === "SMR23"
  );

  const stage6bRaw = (summary.stage6b_village_statistics ?? {}) as {
    village_statistics?: Array<Record<string, unknown>>;
  };

  const stage6bQc: Stage6bVillageQcRow[] = (stage6bRaw.village_statistics ?? []).map((row) => ({
    desa: String(row.DESA ?? ""),
    kode_desa: String(row.KODE_DESA ?? ""),
    status: String(row.STATUS ?? ""),
    year: Number(row.year ?? 0),
    grid_area_ha: Number(row.grid_area_ha ?? 0),
    s2_valid_pct: Number(row.s2_valid_pct ?? 0),
    s2_candidate_days: Number(row.s2_candidate_days ?? 0),
    dw_screened_ha: Number(row.dw_screened_ha ?? 0),
    dw_screened_pct: Number(row.dw_screened_pct ?? 0),
    dw_candidate_days: Number(row.dw_candidate_days ?? 0),
  }));

  return {
    manifestMeta: buildManifestMeta(manifest),
    pilotScope,
    baseline300m,
    villageCategoryRows,
    stage6bQc,
  };
}

export async function loadAnalisisData(): Promise<AnalisisPageData> {
  const [manifest, summary] = await Promise.all([getDatasetManifest(), getPilotSummary()]);

  const f1 = summary.stage6f1_benchmark as {
    models_all_792: AnalisisPageData["modelsAll792"];
    common_adequate_756_comparisons: AnalisisPageData["adequateComparisons756"];
    asset_review_union: AnalisisPageData["assetReviewUnion"];
    category_summary: Stage6f1CategoryRow[];
    change_summary: Stage6f1ChangeRow[];
    transition_matrix: Stage6f1TransitionRow[];
  };

  const nonZeroTransitions = f1.transition_matrix.filter((row) => row.units > 0);

  return {
    manifestMeta: buildManifestMeta(manifest),
    modelsAll792: f1.models_all_792,
    adequateComparisons756: f1.common_adequate_756_comparisons,
    assetReviewUnion: f1.asset_review_union,
    categorySummary: f1.category_summary,
    changeSummary: f1.change_summary,
    nonZeroTransitions,
  };
}

export async function loadVerifikasiData(): Promise<VerifikasiPageData> {
  const [manifest, rawRegister, canonicalDemoDetail] = await Promise.all([
    getDatasetManifest(),
    getVerificationRegister(),
    getSingleUnitDetail("TB_300_980_33197", 300, "absolute"),
  ]);

  return {
    manifestMeta: buildManifestMeta(manifest),
    register: rawRegister as unknown as VerifikasiRegisterPayload,
    canonicalDemoDetail,
  };
}
