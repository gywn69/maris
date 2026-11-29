import type { ExpressionSpecification, FilterSpecification, StyleSpecification } from "maplibre-gl";
import {
  SCREENING_CATEGORIES,
  type ScreeningCategory,
  type ScreeningModel,
  type VillageFilter,
} from "@/lib/schemas";

export const STUDY_AREA_BOUNDS: [number, number, number, number] = [
  109.097968,
  -0.490635,
  109.168049,
  -0.344964,
];

export const VILLAGE_CAMERA_BOUNDS: Record<
  Exclude<VillageFilter, "ALL">,
  [number, number, number, number]
> = {
  "Kuala Karang": [109.09805, -0.49063, 109.1398, -0.415],
  "Tanjung Bunga": [109.0995, -0.432, 109.16801, -0.345],
};

export const VILLAGE_LABEL_MARKERS: ReadonlyArray<{
  desa: string;
  coordinates: [number, number];
}> = [
  { desa: "Desa Tanjung Bunga", coordinates: [109.1265, -0.3715] },
  { desa: "Desa Kuala Karang", coordinates: [109.1185, -0.456] },
] as const;

/**
 * Offline-compatible base MapLibre style with coastal estuarine backdrop (#D4E6E2).
 * Makes zero external network requests for tiles, sprites, or font glyphs.
 */
export function createOfflineMapStyle(): StyleSpecification {
  return {
    version: 8,
    name: "SMR Coastal Screening Offline Style",
    sources: {},
    layers: [
      {
        id: "smr-coastal-backdrop",
        type: "background",
        paint: {
          "background-color": "#d4e6e2",
        },
      },
    ],
  };
}

export function buildCategoryColorExpression(model: ScreeningModel): ExpressionSpecification {
  return [
    "match",
    ["get", model],
    "ASSET_REVIEW",
    SCREENING_CATEGORIES.ASSET_REVIEW.swatchHex,
    "HABITAT_REVIEW",
    SCREENING_CATEGORIES.HABITAT_REVIEW.swatchHex,
    "WEAK_REVIEW",
    SCREENING_CATEGORIES.WEAK_REVIEW.swatchHex,
    "INSUFFICIENT",
    SCREENING_CATEGORIES.INSUFFICIENT.swatchHex,
    "NO_SIGNAL",
    SCREENING_CATEGORIES.NO_SIGNAL.swatchHex,
    "#D8E1DF",
  ];
}

export function buildCategoryFillOpacityExpression(
  model: ScreeningModel,
  gridOpacityPct: number
): ExpressionSpecification {
  const scale = Math.max(0, Math.min(1.4, gridOpacityPct / 68));
  const clamp = (base: number) => Number(Math.min(0.95, base * scale).toFixed(3));
  return [
    "match",
    ["get", model],
    "ASSET_REVIEW",
    clamp(0.82),
    "HABITAT_REVIEW",
    clamp(0.66),
    "WEAK_REVIEW",
    clamp(0.6),
    "INSUFFICIENT",
    clamp(0.54),
    "NO_SIGNAL",
    clamp(0.16),
    clamp(0.25),
  ];
}

export function buildUnitFilterExpression(
  desa: VillageFilter,
  model: ScreeningModel,
  category: ScreeningCategory | null
): FilterSpecification | null {
  const clauses: FilterSpecification[] = [];
  if (desa !== "ALL") {
    clauses.push(["==", ["get", "desa"], desa]);
  }
  if (category) {
    clauses.push(["==", ["get", model], category]);
  }
  if (clauses.length === 0) return null;
  if (clauses.length === 1) return clauses[0] ?? null;
  return ["all", ...clauses] as FilterSpecification;
}

export function detectWebglSupport(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return true;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    return Boolean(gl && window.WebGLRenderingContext);
  } catch {
    return false;
  }
}
