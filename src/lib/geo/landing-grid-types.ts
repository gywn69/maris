import type { ScreeningCategory } from "@/lib/schemas";

export const LANDING_CATEGORY_INDEX: readonly ScreeningCategory[] = [
  "ASSET_REVIEW",
  "HABITAT_REVIEW",
  "WEAK_REVIEW",
  "INSUFFICIENT",
  "NO_SIGNAL",
];

/**
 * Tuple-packed 300 m grid cell for ultra-lean RSC Flight serialization:
 * `[geom (rect tuple [x,y,w,h] or SVG path string), gmwIdx, cgmdIdx, smrIdx, flagsBitmask]`
 * flags bitmask: 1 = mangrove23, 2 = disagree23, 4 = productiveAsset
 */
export type CompactLandingSvgCell = readonly [
  string | readonly [number, number, number, number],
  number,
  number,
  number,
  number,
];
