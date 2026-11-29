import {
  DatasetUnavailableError,
  getDatasetManifest,
  getPilotSummary,
  getSingleUnitDetail,
} from "@/lib/data/repository";
import type { ScreeningCategory, ScreeningModel } from "@/lib/schemas";

export interface ShowcaseInitialData {
  datasetVersion: string;
  releaseDate: string;
  totalAreaHa: number;
  unitsByScale: Record<"150" | "300" | "600", number>;
  modelCounts300m: Record<ScreeningModel, Record<ScreeningCategory, number>>;
  unavailableLayers: Array<{
    id: string;
    label_id: string;
    reason_id: string;
  }>;
  demoUnit: {
    unit_id: string;
    review_id: string;
    desa: string;
    area_ha: number;
    verification_priority: string;
    priority_label_id: string;
    decision_reason_id: string;
    verification_needed_id: string;
    mang_gmw23_ha: number;
    mang_cgmd23_ha: number;
    perkebunan_rbi_ha: number;
    perkebunan_rbi_mang_conflict23_ha: number;
    mangrove_valid30_px: number;
    grid_30m_px: number;
    lbs_big_ha: number;
    gross_idr_50: number | null;
    ndvi_median_2025: number;
    ndvi_median_2026: number;
    ndvi_median_diff: number;
  };
}

export async function loadShowcaseData(): Promise<ShowcaseInitialData | null> {
  try {
    const [manifest, summary, demoDetail] = await Promise.all([
      getDatasetManifest(),
      getPilotSummary(),
      getSingleUnitDetail("TB_300_980_33197", 300, "absolute"),
    ]);

    const pilotScope = summary.pilot_scope as {
      total_area_ha: number;
      units_by_scale: Record<"150" | "300" | "600", number>;
    };
    const benchmark = summary.stage6f1_benchmark as {
      models_all_792: Record<ScreeningModel, Record<ScreeningCategory, number>>;
    };
    const s6e = demoDetail.stage6e as Record<string, string>;
    const s6e5 = demoDetail.stage6e5_visual_review as Record<string, number | string>;
    const econ = demoDetail.economy_proxy as Record<string, number | null>;

    return {
      datasetVersion: manifest.dataset_version,
      releaseDate: manifest.release_date,
      totalAreaHa: pilotScope.total_area_ha,
      unitsByScale: pilotScope.units_by_scale,
      modelCounts300m: benchmark.models_all_792,
      unavailableLayers: manifest.available_layers.unavailable_layers,
      demoUnit: {
        unit_id: String(demoDetail.unit_id),
        review_id: String(s6e5.review_id),
        desa: String(demoDetail.desa),
        area_ha: Number(demoDetail.area_ha),
        verification_priority: String(s6e.verification_priority),
        priority_label_id: String(s6e.priority_label_id),
        decision_reason_id: String(s6e.decision_reason_id),
        verification_needed_id: String(s6e.verification_needed_id),
        mang_gmw23_ha: Number(demoDetail.mang_gmw23_ha),
        mang_cgmd23_ha: Number(demoDetail.mang_cgmd23_ha),
        perkebunan_rbi_ha: Number(demoDetail.perkebunan_rbi_ha),
        perkebunan_rbi_mang_conflict23_ha: Number(
          demoDetail.perkebunan_rbi_mang_conflict23_ha
        ),
        mangrove_valid30_px: Number(demoDetail.mangrove_valid30_px),
        grid_30m_px: Number(demoDetail.grid_30m_px),
        lbs_big_ha: Number(demoDetail.lbs_big_ha),
        gross_idr_50: econ.gross_idr_50 ?? null,
        ndvi_median_2025: Number(s6e5.ndvi_median_2025),
        ndvi_median_2026: Number(s6e5.ndvi_median_2026),
        ndvi_median_diff: Number(s6e5.ndvi_median_difference),
      },
    };
  } catch (err) {
    if (err instanceof DatasetUnavailableError) {
      return null;
    }
    throw err;
  }
}
