import { type NextRequest, NextResponse } from "next/server";
import { ZodError, z } from "zod";
import {
  getDatasetManifest,
  getEconomyContext,
  getScenarioById,
  getUnitsDetailMap,
  getVerificationRegister,
} from "@/lib/data/repository";
import { handleApiError, searchParamsToObject } from "@/lib/data/api-response";
import { serializeCsv } from "@/lib/formatters";
import { ExportQuerySchema, SCREENING_CATEGORIES, type ScreeningCategory } from "@/lib/schemas";

export async function GET(request: NextRequest) {
  try {
    const query = ExportQuerySchema.parse(searchParamsToObject(request.nextUrl.searchParams));
    const manifest = await getDatasetManifest();

    let headers: string[] = [];
    const rows: Array<Record<string, unknown>> = [];
    let filename = "";

    if (query.source === "units") {
      if (query.scenario && (query.scale !== 300 || query.protocol !== "absolute")) {
        throw new ZodError([
          {
            code: z.ZodIssueCode.custom,
            path: ["scenario"],
            message:
              "Skenario sensitivitas Stage 6F.2 hanya tersedia pada skala 300 m dengan protokol absolut.",
          },
        ]);
      }

      const [detailsMap, scenarioShard] = await Promise.all([
        getUnitsDetailMap(query.scale, query.protocol),
        query.scenario ? getScenarioById(query.scenario) : Promise.resolve(null),
      ]);
      const scenarioUnits = (scenarioShard?.units ?? null) as Record<
        string,
        {
          adequate: boolean;
          GMW23: string;
          CGMD23: string;
          SMR23: string;
        }
      > | null;

      headers = [
        "dataset_version",
        "unit_id",
        "desa",
        "scale_m",
        "protocol",
        "scenario_id",
        "area_type",
        "area_ha",
        "adequate",
        "model_selected",
        "category_code",
        "category_label_id",
        "baseline_SMR23",
        "GMW23",
        "CGMD23",
        "SMR23",
        "verification_priority",
        "decision_route",
        "baseline_context_scope",
        "intervention_status",
        "lbs_big_ha",
        "productive_union_ha",
        "mangrove_valid30_px",
        "mang_disagree23_nominal_ha",
        "gross_idr_50_conditional",
        "decision_reason_id",
        "verification_needed_id",
      ];

      for (const rec of Object.values(detailsMap)) {
        if (query.unitId && rec.unit_id !== query.unitId) continue;
        if (query.desa !== "ALL" && rec.desa !== query.desa) continue;
        const uid = String(rec.unit_id ?? "");
        const scOverride = scenarioUnits?.[uid] ?? null;
        const effGmw = String(scOverride?.GMW23 ?? rec.GMW23 ?? "");
        const effCgmd = String(scOverride?.CGMD23 ?? rec.CGMD23 ?? "");
        const effSmr = String(scOverride?.SMR23 ?? rec.SMR23 ?? "");
        const effAdequate = scOverride ? scOverride.adequate : rec.adequate;
        const effByModel: Record<string, string> = {
          GMW23: effGmw,
          CGMD23: effCgmd,
          SMR23: effSmr,
        };
        const selectedCat = effByModel[query.model] ?? effSmr;
        if (query.category && selectedCat !== query.category) continue;
        const s6e = (rec.stage6e ?? {}) as Record<string, unknown>;
        if (query.priority && s6e.verification_priority !== query.priority) continue;

        const catLabels = (rec.category_labels_id ?? {}) as Record<string, string>;
        const econ = (rec.economy_proxy ?? {}) as Record<string, unknown>;

        rows.push({
          dataset_version: manifest.dataset_version,
          unit_id: rec.unit_id,
          desa: rec.desa,
          scale_m: query.scale,
          protocol: query.protocol,
          scenario_id: query.scenario ?? "S121_BASELINE",
          area_type: "clipped_unit_planar_epsg32749_ha",
          area_ha: rec.area_ha,
          adequate: effAdequate,
          model_selected: query.model,
          category_code: selectedCat,
          category_label_id: query.scenario
            ? (SCREENING_CATEGORIES[selectedCat as ScreeningCategory]?.labelId ?? selectedCat)
            : (catLabels[query.model] ?? ""),
          baseline_SMR23: rec.SMR23,
          GMW23: effGmw,
          CGMD23: effCgmd,
          SMR23: effSmr,
          verification_priority: s6e.verification_priority ?? null,
          decision_route: s6e.decision_route ?? rec.decision_status ?? null,
          baseline_context_scope: query.scenario ? "BASELINE_S121_ONLY" : "MATCHES_BASELINE_S121",
          intervention_status: rec.intervention_status,
          lbs_big_ha: rec.lbs_big_ha,
          productive_union_ha: rec.productive_union_ha,
          mangrove_valid30_px: rec.mangrove_valid30_px,
          mang_disagree23_nominal_ha: rec.mang_disagree23_ha,
          gross_idr_50_conditional: econ.gross_idr_50 ?? null,
          decision_reason_id: s6e.decision_reason_id ?? null,
          verification_needed_id: s6e.verification_needed_id ?? null,
        });
      }
      const scSuffix = query.scenario ? `_${query.scenario}` : "";
      filename = query.unitId
        ? `smr_unit_${query.unitId}_${query.protocol}${scSuffix}.csv`
        : `smr_units_${query.scale}m_${query.protocol}_${query.model}${scSuffix}.csv`;
    } else if (query.source === "economy_context") {
      const economy = await getEconomyContext();
      headers = [
        "dataset_version",
        "context_group",
        "scope_or_model_or_scale",
        "desa",
        "category",
        "units",
        "unit_footprint_ha",
        "mapped_lbs_units",
        "lbs_big_ha",
        "gross_status",
        "gkg_ton_25",
        "gross_idr_25",
        "gkg_ton_50",
        "gross_idr_50",
        "gkg_ton_100",
        "gross_idr_100",
        "area_type",
        "caveat_id",
      ];
      const caveat =
        "Nilai bruto bersyarat setara penggilingan (A*f*2894*7831*1); bukan pendapatan bersih petani, NPV, atau kerugian dihindari.";

      const byVillageCat = (economy.economy_by_village_category ?? []) as Array<
        Record<string, unknown>
      >;
      for (const r of byVillageCat) {
        if (query.desa !== "ALL" && r.desa !== "ALL" && r.desa !== query.desa) continue;
        rows.push({
          dataset_version: manifest.dataset_version,
          context_group: "VILLAGE_CATEGORY_300M",
          scope_or_model_or_scale: "SMR23_300m",
          desa: r.desa,
          category: r.category,
          units: r.units,
          unit_footprint_ha: r.unit_footprint_ha,
          mapped_lbs_units: r.mapped_lbs_units,
          lbs_big_ha: r.lbs_big_ha,
          gross_status: r.gross_status,
          gkg_ton_25: r.gkg_ton_25 ?? null,
          gross_idr_25: r.gross_idr_25 ?? null,
          gkg_ton_50: r.gkg_ton_50 ?? null,
          gross_idr_50: r.gross_idr_50 ?? null,
          gkg_ton_100: r.gkg_ton_100 ?? null,
          gross_idr_100: r.gross_idr_100 ?? null,
          area_type: "clipped_unit_planar_epsg32749_ha",
          caveat_id: caveat,
        });
      }

      const byScale = (economy.scale_economy_context ?? []) as Array<Record<string, unknown>>;
      for (const r of byScale) {
        rows.push({
          dataset_version: manifest.dataset_version,
          context_group: "MULTISCALE_ASSET_REVIEW",
          scope_or_model_or_scale: `${r.scale_m}m`,
          desa: "ALL",
          category: r.category,
          units: r.units,
          unit_footprint_ha: r.unit_footprint_ha,
          mapped_lbs_units: r.mapped_lbs_units,
          lbs_big_ha: r.lbs_big_ha,
          gross_status: r.gross_status,
          gkg_ton_25: r.gkg_ton_25 ?? null,
          gross_idr_25: r.gross_idr_25 ?? null,
          gkg_ton_50: r.gkg_ton_50 ?? null,
          gross_idr_50: r.gross_idr_50 ?? null,
          gkg_ton_100: r.gkg_ton_100 ?? null,
          gross_idr_100: r.gross_idr_100 ?? null,
          area_type: "clipped_unit_planar_epsg32749_ha",
          caveat_id: caveat,
        });
      }

      const byModel = (economy.model_economy_comparison ?? []) as Array<Record<string, unknown>>;
      for (const r of byModel) {
        rows.push({
          dataset_version: manifest.dataset_version,
          context_group: "MODEL_COMPARISON_300M",
          scope_or_model_or_scale: r.model,
          desa: "ALL",
          category: r.category,
          units: r.units,
          unit_footprint_ha: r.unit_footprint_ha,
          mapped_lbs_units: r.mapped_lbs_units,
          lbs_big_ha: r.lbs_big_ha,
          gross_status: r.gross_status,
          gkg_ton_25: r.gkg_ton_25 ?? null,
          gross_idr_25: r.gross_idr_25 ?? null,
          gkg_ton_50: r.gkg_ton_50 ?? null,
          gross_idr_50: r.gross_idr_50 ?? null,
          gkg_ton_100: r.gkg_ton_100 ?? null,
          gross_idr_100: r.gross_idr_100 ?? null,
          area_type: "clipped_unit_planar_epsg32749_ha",
          caveat_id: caveat,
        });
      }

      filename =
        query.desa !== "ALL"
          ? `smr_konteks_ekonomi_${query.desa.toLowerCase().replace(/\s+/g, "_")}.csv`
          : "smr_konteks_ekonomi_stage6g.csv";
    } else {
      const register = await getVerificationRegister();
      if (query.source === "verification_asset28") {
        headers = [
          "dataset_version",
          "queue_scope",
          "unit_id",
          "desa",
          "area_type",
          "area_ha",
          "productive_union_ha",
          "lbs_big_ha",
          "tambak_rbi_ha",
          "perkebunan_rbi_ha",
          "verification_priority",
          "GMW23",
          "CGMD23",
          "SMR23",
          "decision_route",
          "intervention_status",
          "decision_reason_id",
          "verification_needed_id",
        ];
        for (const r of register.baseline_asset_review_28) {
          if (query.unitId && r.unit_id !== query.unitId) continue;
          if (query.desa !== "ALL" && r.desa !== query.desa) continue;
          if (query.priority && r.verification_priority !== query.priority) continue;
          rows.push({
            dataset_version: manifest.dataset_version,
            queue_scope: "STAGE6E_BASELINE_ASSET_REVIEW_28",
            unit_id: r.unit_id,
            desa: r.desa,
            area_type: "clipped_unit_planar_epsg32749_ha",
            area_ha: r.area_ha,
            productive_union_ha: r.productive_union_ha,
            lbs_big_ha: r.lbs_big_ha,
            tambak_rbi_ha: r.tambak_rbi_ha,
            perkebunan_rbi_ha: r.perkebunan_rbi_ha,
            verification_priority: r.verification_priority,
            GMW23: r.GMW23,
            CGMD23: r.CGMD23,
            SMR23: r.SMR23,
            decision_route: r.decision_route,
            intervention_status: r.intervention_status,
            decision_reason_id: r.decision_reason_id,
            verification_needed_id: r.verification_needed_id,
          });
        }
        filename = query.unitId
          ? `smr_prioritas_aset_${query.unitId}.csv`
          : "smr_prioritas_aset_28_300m.csv";
      } else {
        headers = [
          "dataset_version",
          "queue_scope",
          "review_id",
          "unit_id",
          "desa",
          "priority",
          "sample_role",
          "unit_area_ha",
          "ndvi_median_2025",
          "ndvi_median_2026",
          "ndvi_median_difference",
          "atlas_page",
          "visual_review_status",
          "independent_verification",
          "decision_route_changed",
          "visual_notes",
          "followup",
        ];
        for (const r of register.visual_crosscheck_44) {
          if (query.unitId && r.unit_id !== query.unitId) continue;
          if (query.desa !== "ALL" && r.desa !== query.desa) continue;
          if (query.priority && r.priority !== query.priority) continue;
          rows.push({
            dataset_version: manifest.dataset_version,
            queue_scope: "STAGE6E5_DEPENDENT_VISUAL_CROSSCHECK_44",
            review_id: r.review_id,
            unit_id: r.unit_id,
            desa: r.desa,
            priority: r.priority,
            sample_role: r.sample_role,
            unit_area_ha: r.unit_area_ha,
            ndvi_median_2025: r.ndvi_median_2025,
            ndvi_median_2026: r.ndvi_median_2026,
            ndvi_median_difference: r.ndvi_median_difference,
            atlas_page: r.atlas_page,
            visual_review_status: r.visual_review_status,
            independent_verification: r.independent_verification,
            decision_route_changed: r.decision_route_changed,
            visual_notes: r.visual_notes,
            followup: r.followup,
          });
        }
        filename = query.unitId
          ? `smr_audit_visual_${query.unitId}.csv`
          : "smr_pemeriksaan_visual_44_300m.csv";
      }
    }

    const csvText = serializeCsv(headers, rows);
    return new NextResponse(csvText, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-SMR-Dataset-Version": manifest.dataset_version,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
