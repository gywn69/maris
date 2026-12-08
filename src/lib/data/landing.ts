import {
  getDatasetManifest,
  getPilotSummary,
  getUnitsGeoJson,
} from "@/lib/data/repository";
import {
  LANDING_CATEGORY_INDEX,
  type CompactLandingSvgCell,
} from "@/lib/geo/landing-grid-types";
import type { ScreeningCategory } from "@/lib/schemas";

export { LANDING_CATEGORY_INDEX, type CompactLandingSvgCell };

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
  imagery2026RgbMobileUrl: string;
  imagery2026Coordinates?: [
    [number, number],
    [number, number],
    [number, number],
    [number, number],
  ];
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
  cells: CompactLandingSvgCell[];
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

type ProjectedGeometry = {
  r?: [number, number, number, number];
  d?: string;
};

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function tryExtractAxisAlignedRect(
  pts: Array<[number, number]>
): [number, number, number, number] | null {
  // Closed rectangle ring has 5 vertices where first == last and adjacent edges are axis-aligned
  if (pts.length !== 5) return null;
  const xs = new Set(pts.map((p) => round1(p[0])));
  const ys = new Set(pts.map((p) => round1(p[1])));
  if (xs.size !== 2 || ys.size !== 2) return null;
  const xArr = Array.from(xs).sort((a, b) => a - b);
  const yArr = Array.from(ys).sort((a, b) => a - b);
  const w = round1((xArr[1] ?? 0) - (xArr[0] ?? 0));
  const h = round1((yArr[1] ?? 0) - (yArr[0] ?? 0));
  if (w <= 0 || h <= 0) return null;
  return [xArr[0] ?? 0, yArr[0] ?? 0, w, h];
}

function projectToSvgPaths(
  features: Array<{ id: string; geometry: { type: string; coordinates: unknown } }>
): { viewBox: string; geomById: Map<string, ProjectedGeometry> } {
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

  const geomById = new Map<string, ProjectedGeometry>();
  for (const feat of features) {
    const rings = collectLonLatRings(feat.geometry);
    if (rings.length === 1 && rings[0]) {
      const projected = rings[0].map((pt): [number, number] => [
        offsetX + ((pt[0] ?? 0) - minLon) * lonScale * scale,
        offsetY + (maxLat - (pt[1] ?? 0)) * scale,
      ]);
      const rect = tryExtractAxisAlignedRect(projected);
      if (rect) {
        geomById.set(feat.id, { r: rect });
        continue;
      }
    }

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
    geomById.set(feat.id, { d: parts.join("") });
  }

  return { viewBox: `0 0 ${width} ${height}`, geomById };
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

  const { viewBox, geomById } = projectToSvgPaths(geojson.features);

  const catIndexMap = new Map<string, number>(
    LANDING_CATEGORY_INDEX.map((c, idx) => [c, idx])
  );

  const cells: CompactLandingSvgCell[] = geojson.features.map((feat) => {
    const p = feat.properties;
    const mangGmw = Number(p.mang_gmw23_ha ?? 0);
    const mangCgmd = Number(p.mang_cgmd23_ha ?? 0);
    const mangDisagree = Number(p.mang_disagree23_ha ?? 0);
    const prodUnion = Number(p.productive_union_ha ?? 0);
    const geom = geomById.get(feat.id);

    const flags =
      (mangGmw > 0 || mangCgmd > 0 ? 1 : 0) |
      (mangDisagree > 0 ? 2 : 0) |
      (prodUnion > 0 ? 4 : 0);

    return [
      geom?.r ?? geom?.d ?? "",
      catIndexMap.get(String(p.GMW23)) ?? 4,
      catIndexMap.get(String(p.CGMD23)) ?? 4,
      catIndexMap.get(String(p.SMR23)) ?? 4,
      flags,
    ];
  });

  const s2Rgb = manifest.available_layers.imagery_overlays.s2_2026_rgb;

  return {
    datasetVersion: manifest.dataset_version,
    releaseDate: manifest.release_date,
    imagery2026RgbUrl:
      s2Rgb?.webp_url ?? `/datasets/${manifest.dataset_version}/imagery/s2_2026_rgb.webp`,
    imagery2026RgbMobileUrl: "/imagery/s2_2026_rgb_mobile.webp",
    imagery2026Coordinates: s2Rgb?.maplibre_coordinates,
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
