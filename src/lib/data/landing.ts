import {
  getDatasetManifest,
  getPilotSummary,
  getUnitsGeoJson,
} from "@/lib/data/repository";
import type { ScreeningCategory } from "@/lib/schemas";

export interface LandingSvgCell {
  id: string;
  d: string;
  gmw23: ScreeningCategory;
  cgmd23: ScreeningCategory;
  smr23: ScreeningCategory;
  hasMangrove23: boolean;
  hasDisagreement23: boolean;
  hasProductiveAsset: boolean;
}

export interface LandingCategoryStat {
  category: ScreeningCategory;
  units: number;
  unitAreaHa: number;
  unitShare: number;
  areaShare: number;
}

export interface LandingPageData {
  datasetVersion: string;
  releaseDate: string;
  imagery2026RgbUrl: string;
  totalAreaHa: number;
  totalUnits: number;
  adequateUnits: number;
  adequateAreaHa: number;
  insufficientUnits: number;
  insufficientAreaHa: number;
  gmwVsCgmdDiffUnits: number;
  gmwVsCgmdDiffAreaHa: number;
  gmwVsCgmdDiffPct: number;
  categoriesSmr23: Record<ScreeningCategory, number>;
  categoryStatsAll: LandingCategoryStat[];
  svgViewBox: string;
  cells: LandingSvgCell[];
}

function collectLonLatRings(geometry: { type: string; coordinates: unknown }): number[][][] {
  if (geometry.type === "Polygon") {
    return geometry.coordinates as number[][][];
  }
  if (geometry.type === "MultiPolygon") {
    const polys = geometry.coordinates as number[][][][];
    return polys.flat();
  }
  return [];
}

function projectToSvgPaths(
  features: Array<{ id: string; geometry: { type: string; coordinates: unknown } }>
): { viewBox: string; pathsById: Map<string, string> } {
  const width = 260;
  const height = 540;
  const pad = 12;

  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (const feat of features) {
    for (const ring of collectLonLatRings(feat.geometry)) {
      for (const pt of ring) {
        const lon = pt[0] ?? 0;
        const lat = pt[1] ?? 0;
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
    }
  }

  const midLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const lonScale = Math.cos(midLatRad);
  const spanX = Math.max(1e-6, (maxLon - minLon) * lonScale);
  const spanY = Math.max(1e-6, maxLat - minLat);

  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
  const drawW = spanX * scale;
  const drawH = spanY * scale;
  const offsetX = (width - drawW) / 2;
  const offsetY = (height - drawH) / 2;

  const pathsById = new Map<string, string>();
  for (const feat of features) {
    const rings = collectLonLatRings(feat.geometry);
    const parts: string[] = [];
    for (const ring of rings) {
      if (ring.length < 3) continue;
      const cmds = ring.map((pt, idx) => {
        const x = offsetX + ((pt[0] ?? 0) - minLon) * lonScale * scale;
        const y = offsetY + (maxLat - (pt[1] ?? 0)) * scale;
        return `${idx === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
      });
      cmds.push("Z");
      parts.push(cmds.join(""));
    }
    pathsById.set(feat.id, parts.join(""));
  }

  return { viewBox: `0 0 ${width} ${height}`, pathsById };
}

export async function loadLandingData(): Promise<LandingPageData> {
  const [manifest, summary, geojson] = await Promise.all([
    getDatasetManifest(),
    getPilotSummary(),
    getUnitsGeoJson(300, "absolute"),
  ]);

  const pilotScope = summary.pilot_scope as {
    total_area_ha: number;
  };
  const baseline = summary.baseline_300m as {
    total_units: number;
    adequate_units: number;
    adequate_area_ha: number;
    insufficient_units: number;
    insufficient_area_ha: number;
    categories_smr23: Record<ScreeningCategory, number>;
  };
  const f1 = summary.stage6f1_benchmark as {
    common_adequate_756_comparisons: {
      GMW23_vs_CGMD23: {
        changed_units: number;
        changed_area_ha: number;
        changed_unit_pct: number;
      };
    };
    category_summary: Array<{
      scope: string;
      desa: string;
      model: string;
      category: ScreeningCategory;
      units: number;
      unit_area_ha: number;
      unit_share: number;
      area_share: number;
    }>;
  };

  const categoryOrder: ScreeningCategory[] = [
    "ASSET_REVIEW",
    "HABITAT_REVIEW",
    "WEAK_REVIEW",
    "INSUFFICIENT",
    "NO_SIGNAL",
  ];

  const smrRows = f1.category_summary.filter(
    (r) => r.scope === "ALL" && r.desa === "ALL" && r.model === "SMR23"
  );
  const categoryStatsAll: LandingCategoryStat[] = categoryOrder.map((cat) => {
    const found = smrRows.find((r) => r.category === cat);
    return {
      category: cat,
      units: found?.units ?? baseline.categories_smr23[cat] ?? 0,
      unitAreaHa: found?.unit_area_ha ?? 0,
      unitShare: found?.unit_share ?? 0,
      areaShare: found?.area_share ?? 0,
    };
  });

  const { viewBox, pathsById } = projectToSvgPaths(geojson.features);

  const cells: LandingSvgCell[] = geojson.features.map((feat) => {
    const p = feat.properties;
    const mangGmw = Number(p.mang_gmw23_ha ?? 0);
    const mangCgmd = Number(p.mang_cgmd23_ha ?? 0);
    const mangDisagree = Number(p.mang_disagree23_ha ?? 0);
    const prodUnion = Number(p.productive_union_ha ?? 0);

    return {
      id: feat.id,
      d: pathsById.get(feat.id) ?? "",
      gmw23: p.GMW23 as ScreeningCategory,
      cgmd23: p.CGMD23 as ScreeningCategory,
      smr23: p.SMR23 as ScreeningCategory,
      hasMangrove23: mangGmw > 0 || mangCgmd > 0,
      hasDisagreement23: mangDisagree > 0,
      hasProductiveAsset: prodUnion > 0,
    };
  });

  const s2Rgb = manifest.available_layers.imagery_overlays.s2_2026_rgb;

  return {
    datasetVersion: manifest.dataset_version,
    releaseDate: manifest.release_date,
    imagery2026RgbUrl:
      s2Rgb?.webp_url ?? `/datasets/${manifest.dataset_version}/imagery/s2_2026_rgb.webp`,
    totalAreaHa: pilotScope.total_area_ha,
    totalUnits: baseline.total_units,
    adequateUnits: baseline.adequate_units,
    adequateAreaHa: baseline.adequate_area_ha,
    insufficientUnits: baseline.insufficient_units,
    insufficientAreaHa: baseline.insufficient_area_ha,
    gmwVsCgmdDiffUnits: f1.common_adequate_756_comparisons.GMW23_vs_CGMD23.changed_units,
    gmwVsCgmdDiffAreaHa: f1.common_adequate_756_comparisons.GMW23_vs_CGMD23.changed_area_ha,
    gmwVsCgmdDiffPct: f1.common_adequate_756_comparisons.GMW23_vs_CGMD23.changed_unit_pct,
    categoriesSmr23: baseline.categories_smr23,
    categoryStatsAll,
    svgViewBox: viewBox,
    cells,
  };
}
