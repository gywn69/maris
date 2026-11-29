import type { NextRequest } from "next/server";
import { getDatasetManifest, getUnitsGeoJson } from "@/lib/data/repository";
import { handleApiError, jsonSuccess, searchParamsToObject } from "@/lib/data/api-response";
import { UnitsQuerySchema } from "@/lib/schemas";

export async function GET(request: NextRequest) {
  try {
    const params = UnitsQuerySchema.parse(searchParamsToObject(request.nextUrl.searchParams));
    const [manifest, fc] = await Promise.all([
      getDatasetManifest(),
      getUnitsGeoJson(params.scale, params.protocol),
    ]);

    const filtered = fc.features.filter((feat) => {
      const p = feat.properties;
      if (params.desa !== "ALL" && p.desa !== params.desa) {
        return false;
      }
      if (params.category && p[params.model] !== params.category) {
        return false;
      }
      return true;
    });

    let totalAreaHa = 0;
    const categoryCounts: Record<string, number> = {
      ASSET_REVIEW: 0,
      HABITAT_REVIEW: 0,
      WEAK_REVIEW: 0,
      INSUFFICIENT: 0,
      NO_SIGNAL: 0,
    };

    for (const feat of filtered) {
      const area = Number(feat.properties.area_ha ?? 0);
      totalAreaHa += area;
      const cat = String(feat.properties[params.model] ?? "");
      if (cat in categoryCounts) {
        categoryCounts[cat] = (categoryCounts[cat] ?? 0) + 1;
      }
    }

    return jsonSuccess(
      {
        dataset_version: manifest.dataset_version,
        crs: manifest.crs.web_geojson_crs,
        area_crs_authoritative: manifest.crs.authoritative_planar_crs,
        filters: params,
        meta: {
          unit_count: filtered.length,
          total_area_ha: totalAreaHa,
          category_counts_for_model: categoryCounts,
        },
        type: "FeatureCollection" as const,
        features: filtered,
      },
      manifest.dataset_version
    );
  } catch (err) {
    return handleApiError(err);
  }
}
