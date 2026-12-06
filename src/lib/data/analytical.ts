import {
  getDatasetManifest,
  getEconomyContext,
  getPilotSummary,
  getScenariosIndex,
  getSingleUnitDetail,
  getVerificationRegister,
} from "@/lib/data/repository";
import type {
  PilotVillage,
  ScaleMeters,
  ScenarioScope,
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

export type TemporalGateOption = "REQUIRED_2025" | "OPTIONAL_2025_PRESENCE" | "2023_ONLY";

export interface ScenarioLookupEntry {
  id: string;
  mp: number;
  cov: number;
  frac: number;
  agr: number;
  tmp: TemporalGateOption;
}

export interface ScenarioSummaryRow {
  scenario_id: string;
  min_pixels: number;
  coverage: number;
  fraction: number;
  agreement: number;
  temporal: TemporalGateOption;
  is_baseline: boolean;
  parameters_changed: number;
  scope: ScenarioScope;
  denominator_units: number;
  denominator_ha: number;
  GMW23_changed_vs_base_units: number;
  GMW23_changed_vs_base_ha: number;
  CGMD23_changed_vs_base_units: number;
  CGMD23_changed_vs_base_ha: number;
  ASSET_REVIEW: number;
  HABITAT_REVIEW: number;
  WEAK_REVIEW: number;
  INSUFFICIENT: number;
  NO_SIGNAL: number;
  SMR23_changed_vs_base_units: number;
  SMR23_changed_vs_base_ha: number;
  GMW23_vs_SMR23_units: number;
  GMW23_vs_SMR23_ha: number;
  GMW23_vs_SMR23_pct: number;
  CGMD23_vs_SMR23_units: number;
  CGMD23_vs_SMR23_ha: number;
  CGMD23_vs_SMR23_pct: number;
  GMW23_vs_CGMD23_units: number;
  GMW23_vs_CGMD23_ha: number;
  GMW23_vs_CGMD23_pct: number;
}

export interface StabilityClassSummaryRow {
  stability_class: "INVARIANT" | "MATCH_GE75" | "MATCH_LT75" | "NOT_FIXED_ADEQUATE";
  units: number;
  unit_area_ha: number;
}

export interface FixedScopeRangeRow {
  temporal: TemporalGateOption;
  habitat_min: number;
  habitat_max: number;
  gmw_change_min: number;
  gmw_change_max: number;
  cgmd_change_min: number;
  cgmd_change_max: number;
}

export interface SensitivityMetaPayload {
  experimentDesign: {
    total_parameter_combinations: number;
    effective_combinations_observed: number;
    coverage_inert_reason_id: string;
    factors: {
      min_pixels: number[];
      coverage: number[];
      fraction: number[];
      agreement: number[];
      temporal: TemporalGateOption[];
    };
    baseline_setting: {
      min_pixels: number;
      coverage: number;
      fraction: number;
      agreement: number;
      temporal: TemporalGateOption;
    };
    denominators: {
      ALL: { units: number; area_ha: number };
      BASE_ADEQUATE: { units: number; area_ha: number };
      FIXED_ADEQUATE: { units: number; area_ha: number };
      SCENARIO_ADEQUATE: { note_id: string };
    };
  };
  stage6f2Summary: {
    total_scenarios: number;
    effective_combinations: number;
    fixed_adequate_units: number;
    fixed_adequate_area_ha: number;
    invariant_units: number;
    invariant_unit_pct: number;
    invariant_area_ha: number;
    invariant_area_pct: number;
    match_ge75_units: number;
    match_lt75_units: number;
    not_fixed_adequate_units: number;
  };
  totalSummaryRecords: number;
  stabilitySummary: StabilityClassSummaryRow[];
  fixedScopeRanges: FixedScopeRangeRow[];
  baselineAssetReviewCount: number;
  baselineAssetReviewInvariantCount: number;
  baselineScenarioId: string;
  baselineByScope: Record<ScenarioScope, ScenarioSummaryRow>;
  oneAtATime: ScenarioSummaryRow[];
  scenarioLookup: ScenarioLookupEntry[];
}

export type Stage6f3Protocol = "ABSOLUTE" | "RELATIVE";

export interface MultiscaleCommonAdequateSummary {
  denominator_ha: number;
  smr23_stable_ha: number;
  smr23_stable_pct: number;
  smr23_changed_ha: number;
}

export interface MultiscaleDataSupportRow {
  protocol: Stage6f3Protocol;
  scale_m: ScaleMeters;
  min_pixels: number;
  total_units: number;
  adequate_units: number;
  adequate_ha: number;
  inadequate_ha: number;
}

export interface MultiscaleAssetFootprintRow {
  protocol: Stage6f3Protocol;
  scale_m: ScaleMeters;
  flagged_units: number;
  flagged_unit_area_ha: number;
  mapped_productive_union_in_flagged_units_ha: number;
  total_mangrove_disagreement_nominal_ha: number;
}

export interface MultiscaleCategoryRow {
  protocol: Stage6f3Protocol;
  scale_m: ScaleMeters;
  min_pixels: number;
  scope: "ALL" | "ADEQUATE";
  model: ScreeningModel;
  category: ScreeningCategory;
  units: number;
  area_ha: number;
  area_pct: number;
  denominator_ha: number;
  denominator_units: number;
}

export interface MultiscalePairwiseAgreementRow {
  protocol: Stage6f3Protocol;
  scope: "ALL" | "ALL_SCALES_ADEQUATE";
  desa: VillageFilter;
  model: ScreeningModel;
  scale_a: ScaleMeters;
  scale_b: ScaleMeters;
  denominator_ha: number;
  agreement_ha: number;
  agreement_pct: number;
  changed_ha: number;
}

export interface MultiscaleThreeScaleStabilityRow {
  protocol: Stage6f3Protocol;
  scope: "ALL" | "ALL_SCALES_ADEQUATE";
  desa: VillageFilter;
  model: ScreeningModel;
  denominator_ha: number;
  stable_ha: number;
  stable_pct: number;
  changed_ha: number;
}

export interface MultiscaleProtocolComparisonRow {
  scale_m: ScaleMeters;
  model: ScreeningModel;
  changed_ha: number;
  changed_on_joint_support_ha: number;
  joint_support_ha: number;
}

export interface MultiscaleModelBenchmarkRow {
  protocol: Stage6f3Protocol;
  scale_m: ScaleMeters;
  scope: "ALL" | "ADEQUATE";
  model_a: ScreeningModel;
  model_b: ScreeningModel;
  changed_units: number;
  changed_ha: number;
  changed_area_pct: number;
  denominator_ha: number;
}

export interface MultiscalePageData {
  unitsByScale: { "150": number; "300": number; "600": number };
  totalDisagreementNominalHa: number;
  totalDisagreementPixels30m: number;
  absoluteCommonAdequate: MultiscaleCommonAdequateSummary;
  relativeCommonAdequate: MultiscaleCommonAdequateSummary;
  dataSupport: MultiscaleDataSupportRow[];
  assetFootprint: MultiscaleAssetFootprintRow[];
  categorySummary: MultiscaleCategoryRow[];
  pairwiseAreaAgreement: MultiscalePairwiseAgreementRow[];
  threeScaleStability: MultiscaleThreeScaleStabilityRow[];
  protocolComparison: MultiscaleProtocolComparisonRow[];
  modelBenchmarkByScale: MultiscaleModelBenchmarkRow[];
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
  sensitivityMeta: SensitivityMetaPayload;
  multiscaleData: MultiscalePageData;
}

export interface EconomyContextRow {
  desa?: string;
  model?: ScreeningModel;
  scale_m?: ScaleMeters;
  category: string;
  units: number;
  unit_footprint_ha: number;
  mapped_lbs_units: number;
  lbs_big_ha: number;
  tambak_rbi_ha: number;
  productive_union_ha: number;
  lbs_big_mang_conflict23_ha: number;
  lbs_big_mang_both23_ha: number;
  gross_status: "CONDITIONAL_MILL_EQUIVALENT" | "NO_MAPPED_LBS_NOT_ZERO_PRODUCTION";
  gkg_ton_25: number | null;
  gross_idr_25: number | null;
  gkg_ton_50: number | null;
  gross_idr_50: number | null;
  gkg_ton_100: number | null;
  gross_idr_100: number | null;
}

export interface EconomyAdditionalAssetRow {
  baseline: ScreeningModel;
  comparison: string;
  units: number;
  unit_footprint_ha: number;
  mapped_lbs_units: number;
  lbs_big_ha: number;
  tambak_rbi_ha: number;
  productive_union_ha: number;
  lbs_big_mang_conflict23_ha: number;
  lbs_big_mang_both23_ha: number;
  gross_status: string;
  gkg_ton_25: number | null;
  gross_idr_25: number | null;
  gkg_ton_50: number | null;
  gross_idr_50: number | null;
  gkg_ton_100: number | null;
  gross_idr_100: number | null;
}

export interface EconomyBreakEvenRow {
  baseline: ScreeningModel;
  incremental_units: number;
  assumed_marginal_cost_per_unit_idr: number;
  incremental_review_cost_idr: number;
  assumed_actionable_findings: number;
  required_net_value_per_finding_idr: number;
  status: string;
}

export interface EconomyFrozenParameterRow {
  id: string;
  geography: string;
  reference_period: string;
  variable: string;
  value: number;
  unit: string;
  source_id: string;
  source: string;
  status: string;
  limitation: string;
}

export interface EkonomiPageData {
  manifestMeta: AnalyticalManifestMeta;
  formulaContract: {
    expression: string;
    variables: Record<string, string | number>;
    break_even_formula: {
      expression: string;
      k_domain: string;
      k_zero_behavior: string;
      k_zero_note_id: string;
    };
    scientific_limitations_id: string[];
  };
  totalMappedLbsHa: number;
  conditionalGrossTotalsIdr: {
    active_25_pct: number;
    active_50_pct: number;
    active_100_pct: number;
  };
  riceScenarioSummary6c3: Array<{
    grid_m: number;
    active_fraction_assumption: number;
    harvests_per_year_assumption: number;
    mapped_lbs_ha: number;
    conditional_gkg_ton_year: number;
    conditional_gross_mill_value_idr_year: number;
    status: string;
  }>;
  economyByVillageCategory: EconomyContextRow[];
  modelEconomyComparison: EconomyContextRow[];
  additionalAssetReviewEconomy: EconomyAdditionalAssetRow[];
  scaleEconomyContext: EconomyContextRow[];
  incrementalVerificationBreakEven: EconomyBreakEvenRow[];
  baselineParametersFrozen: EconomyFrozenParameterRow[];
  sourceManifestFrozen: Array<{ source_id: string; url_or_file: string }>;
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
  const [manifest, summary, scenariosIndex] = await Promise.all([
    getDatasetManifest(),
    getPilotSummary(),
    getScenariosIndex(),
  ]);

  const f1 = summary.stage6f1_benchmark as {
    models_all_792: AnalisisPageData["modelsAll792"];
    common_adequate_756_comparisons: AnalisisPageData["adequateComparisons756"];
    asset_review_union: AnalisisPageData["assetReviewUnion"];
    category_summary: Stage6f1CategoryRow[];
    change_summary: Stage6f1ChangeRow[];
    transition_matrix: Stage6f1TransitionRow[];
  };

  const nonZeroTransitions = f1.transition_matrix.filter((row) => row.units > 0);

  // Stage 6F.2 Sensitivity metadata (keep RSC compact: omit full 792-row unit_stability table)
  const scenarioSummary = (scenariosIndex.scenario_summary ?? []) as ScenarioSummaryRow[];
  const fixedRows = scenarioSummary.filter((r) => r.scope === "FIXED_ADEQUATE");
  const scenarioLookup: ScenarioLookupEntry[] = fixedRows.map((r) => ({
    id: r.scenario_id,
    mp: r.min_pixels,
    cov: r.coverage,
    frac: r.fraction,
    agr: r.agreement,
    tmp: r.temporal,
  }));

  const baselineRows = scenarioSummary.filter((r) => r.is_baseline);
  const baselineScenarioId = baselineRows[0]?.scenario_id ?? "S121";
  const baselineByScope = Object.fromEntries(
    baselineRows.map((r) => [r.scope, r])
  ) as Record<ScenarioScope, ScenarioSummaryRow>;

  const unitStability = (scenariosIndex.unit_stability ?? []) as Array<{
    SMR23?: string;
    stability_class?: string;
  }>;
  const baselineAssetUnits = unitStability.filter((u) => u.SMR23 === "ASSET_REVIEW");
  const baselineAssetReviewInvariantCount = baselineAssetUnits.filter(
    (u) => u.stability_class === "INVARIANT"
  ).length;

  const sensitivityMeta: SensitivityMetaPayload = {
    experimentDesign:
      scenariosIndex.experiment_design as SensitivityMetaPayload["experimentDesign"],
    stage6f2Summary:
      summary.stage6f2_sensitivity as SensitivityMetaPayload["stage6f2Summary"],
    totalSummaryRecords: scenarioSummary.length,
    stabilitySummary:
      (scenariosIndex.stability_summary ?? []) as StabilityClassSummaryRow[],
    fixedScopeRanges:
      (scenariosIndex.fixed_scope_ranges ?? []) as FixedScopeRangeRow[],
    baselineAssetReviewCount: baselineAssetUnits.length,
    baselineAssetReviewInvariantCount,
    baselineScenarioId,
    baselineByScope,
    oneAtATime: (scenariosIndex.one_at_a_time ?? []) as ScenarioSummaryRow[],
    scenarioLookup,
  };

  // Stage 6F.3 Multiscale & MAUP metadata (omit 651 KB area_transition_matrix & 130 KB category_iou)
  const pilotScope = summary.pilot_scope as PilotScopeSummary;
  const f3 = summary.stage6f3_multiscale as {
    total_mangrove_disagreement_nominal_ha_all_scales: number;
    total_mangrove_disagreement_pixels_30m: number;
    absolute_all_scales_adequate: MultiscaleCommonAdequateSummary;
    relative_all_scales_adequate: MultiscaleCommonAdequateSummary;
    data_support: MultiscaleDataSupportRow[];
    asset_footprint: MultiscaleAssetFootprintRow[];
    category_summary: MultiscaleCategoryRow[];
    pairwise_area_agreement: MultiscalePairwiseAgreementRow[];
    three_scale_stability: MultiscaleThreeScaleStabilityRow[];
    protocol_comparison: MultiscaleProtocolComparisonRow[];
    model_benchmark_by_scale: MultiscaleModelBenchmarkRow[];
  };

  const multiscaleData: MultiscalePageData = {
    unitsByScale: pilotScope.units_by_scale,
    totalDisagreementNominalHa: f3.total_mangrove_disagreement_nominal_ha_all_scales,
    totalDisagreementPixels30m: f3.total_mangrove_disagreement_pixels_30m,
    absoluteCommonAdequate: f3.absolute_all_scales_adequate,
    relativeCommonAdequate: f3.relative_all_scales_adequate,
    dataSupport: f3.data_support,
    assetFootprint: f3.asset_footprint,
    categorySummary: f3.category_summary,
    pairwiseAreaAgreement: f3.pairwise_area_agreement,
    threeScaleStability: f3.three_scale_stability,
    protocolComparison: f3.protocol_comparison,
    modelBenchmarkByScale: f3.model_benchmark_by_scale,
  };

  return {
    manifestMeta: buildManifestMeta(manifest),
    modelsAll792: f1.models_all_792,
    adequateComparisons756: f1.common_adequate_756_comparisons,
    assetReviewUnion: f1.asset_review_union,
    categorySummary: f1.category_summary,
    changeSummary: f1.change_summary,
    nonZeroTransitions,
    sensitivityMeta,
    multiscaleData,
  };
}

export async function loadEkonomiData(): Promise<EkonomiPageData> {
  const [manifest, rawEconomy] = await Promise.all([
    getDatasetManifest(),
    getEconomyContext(),
  ]);

  return {
    manifestMeta: buildManifestMeta(manifest),
    formulaContract: rawEconomy.formula_contract as EkonomiPageData["formulaContract"],
    totalMappedLbsHa: Number(rawEconomy.total_mapped_lbs_ha ?? 0),
    conditionalGrossTotalsIdr:
      rawEconomy.conditional_gross_totals_idr as EkonomiPageData["conditionalGrossTotalsIdr"],
    riceScenarioSummary6c3:
      (rawEconomy.rice_scenario_summary_6c3 ?? []) as EkonomiPageData["riceScenarioSummary6c3"],
    economyByVillageCategory:
      (rawEconomy.economy_by_village_category ?? []) as EconomyContextRow[],
    modelEconomyComparison:
      (rawEconomy.model_economy_comparison ?? []) as EconomyContextRow[],
    additionalAssetReviewEconomy:
      (rawEconomy.additional_asset_review_economy ?? []) as EconomyAdditionalAssetRow[],
    scaleEconomyContext:
      (rawEconomy.scale_economy_context ?? []) as EconomyContextRow[],
    incrementalVerificationBreakEven:
      (rawEconomy.incremental_verification_break_even ?? []) as EconomyBreakEvenRow[],
    baselineParametersFrozen:
      (rawEconomy.baseline_parameters_frozen ?? []) as EconomyFrozenParameterRow[],
    sourceManifestFrozen:
      (rawEconomy.source_manifest_frozen ?? []) as EkonomiPageData["sourceManifestFrozen"],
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
