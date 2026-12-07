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
  gridOpacityPct: number,
  isDarkBasemap = false
): ExpressionSpecification {
  const scale = Math.max(0.2, Math.min(1.35, gridOpacityPct / 72));
  const clamp = (base: number) => Number(Math.min(0.94, base * scale).toFixed(3));
  return [
    "match",
    ["get", model],
    "ASSET_REVIEW",
    clamp(0.86),
    "HABITAT_REVIEW",
    clamp(isDarkBasemap ? 0.72 : 0.68),
    "WEAK_REVIEW",
    clamp(isDarkBasemap ? 0.66 : 0.62),
    "INSUFFICIENT",
    clamp(isDarkBasemap ? 0.6 : 0.58),
    "NO_SIGNAL",
    clamp(isDarkBasemap ? 0.07 : 0.14),
    clamp(0.2),
  ];
}

export function buildGridLineColorExpression(
  model: ScreeningModel,
  isDarkBasemap = false
): ExpressionSpecification {
  if (isDarkBasemap) {
    return [
      "match",
      ["get", model],
      "ASSET_REVIEW",
      "#FFD2D2",
      "HABITAT_REVIEW",
      "#B8ECE0",
      "WEAK_REVIEW",
      "#F7DFAC",
      "INSUFFICIENT",
      "#CBD5E1",
      "#9CB6B1",
    ];
  }
  return [
    "match",
    ["get", model],
    "ASSET_REVIEW",
    "#732424",
    "HABITAT_REVIEW",
    "#195446",
    "WEAK_REVIEW",
    "#6E4E12",
    "INSUFFICIENT",
    "#475569",
    "#5A7276",
  ];
}

export function buildGridLineWidthExpression(
  model: ScreeningModel
): ExpressionSpecification {
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    10.5,
    ["match", ["get", model], "ASSET_REVIEW", 0.9, "INSUFFICIENT", 0.7, 0.2],
    12.5,
    ["match", ["get", model], "ASSET_REVIEW", 1.25, "INSUFFICIENT", 0.9, 0.45],
    14.5,
    ["match", ["get", model], "ASSET_REVIEW", 1.65, "INSUFFICIENT", 1.15, 0.75],
  ];
}

export function buildGridLineOpacityExpression(
  model: ScreeningModel,
  isDarkBasemap = false
): ExpressionSpecification {
  const noSigLow = isDarkBasemap ? 0.12 : 0.14;
  const noSigMid = isDarkBasemap ? 0.24 : 0.26;
  const noSigHigh = isDarkBasemap ? 0.36 : 0.38;
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    10.5,
    [
      "match",
      ["get", model],
      "ASSET_REVIEW",
      0.84,
      "INSUFFICIENT",
      0.68,
      "NO_SIGNAL",
      noSigLow,
      0.28,
    ],
    13,
    [
      "match",
      ["get", model],
      "ASSET_REVIEW",
      0.94,
      "INSUFFICIENT",
      0.82,
      "NO_SIGNAL",
      noSigMid,
      0.48,
    ],
    15,
    [
      "match",
      ["get", model],
      "ASSET_REVIEW",
      0.96,
      "INSUFFICIENT",
      0.88,
      "NO_SIGNAL",
      noSigHigh,
      0.64,
    ],
  ];
}

export function buildDisagreementFilterExpression(
  leftModel: ScreeningModel,
  rightModel: ScreeningModel
): FilterSpecification {
  return [
    "all",
    ["==", ["get", "adequate"], true],
    ["!=", ["get", leftModel], ["get", rightModel]],
  ] as FilterSpecification;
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
