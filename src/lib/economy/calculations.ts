/**
 * Pure Stage 6G economic calculations.
 * Preserves unrounded planar hectares (EPSG:32749) during calculation;
 * callers format/round only at display time.
 */

export const STAGE6G_RICE_YIELD_KG_GKG_PER_HA = 2894;
export const STAGE6G_MILL_PRICE_IDR_PER_KG = 7831;
export const STAGE6G_HARVESTS_PER_YEAR = 1;

export type SupportedActiveFraction = 0.25 | 0.5 | 1.0;

export const SUPPORTED_ACTIVE_FRACTIONS: readonly SupportedActiveFraction[] = [0.25, 0.5, 1.0];

export const SUPPORTED_MARGINAL_COSTS_IDR = [250_000, 500_000, 1_000_000] as const;

export interface ConditionalGrossCalculation {
  lbsHa: number | null;
  fraction: SupportedActiveFraction;
  gkgKg: number | null;
  gkgTon: number | null;
  grossIdr: number | null;
  status: "CONDITIONAL_MILL_EQUIVALENT" | "NO_MAPPED_LBS_NOT_ZERO_PRODUCTION";
}

export function computeConditionalRiceGross(
  lbsHa: number | null | undefined,
  fraction: SupportedActiveFraction,
  yieldKgPerHa = STAGE6G_RICE_YIELD_KG_GKG_PER_HA,
  priceIdrPerKg = STAGE6G_MILL_PRICE_IDR_PER_KG,
  harvestsPerYear = STAGE6G_HARVESTS_PER_YEAR
): ConditionalGrossCalculation {
  if (lbsHa === null || lbsHa === undefined || !Number.isFinite(lbsHa) || lbsHa <= 0) {
    return {
      lbsHa: lbsHa ?? null,
      fraction,
      gkgKg: null,
      gkgTon: null,
      grossIdr: null,
      status: "NO_MAPPED_LBS_NOT_ZERO_PRODUCTION",
    };
  }

  const gkgKg = lbsHa * fraction * yieldKgPerHa * harvestsPerYear;
  const gkgTon = gkgKg / 1000;
  const grossIdr = gkgKg * priceIdrPerKg;

  return {
    lbsHa,
    fraction,
    gkgKg,
    gkgTon,
    grossIdr,
    status: "CONDITIONAL_MILL_EQUIVALENT",
  };
}

export interface VerificationBreakEvenResult {
  extraUnits: number;
  marginalCostIdr: number;
  actionableFindingsK: number;
  totalIncrementalCostIdr: number;
  requiredNetValuePerFindingIdr: number | null;
  status: "ILLUSTRATIVE_ASSUMPTION_NOT_LOCAL_QUOTE" | "UNDEFINED_NULL";
}

export function computeVerificationBreakEven(
  extraUnits: number,
  marginalCostIdr: number,
  actionableFindingsK: number
): VerificationBreakEvenResult {
  const safeExtra = Math.max(0, Math.trunc(extraUnits));
  const safeCost = Math.max(0, marginalCostIdr);
  const safeK = Math.max(0, Math.trunc(actionableFindingsK));
  const totalIncrementalCostIdr = safeExtra * safeCost;

  if (safeExtra === 0 || safeK === 0) {
    return {
      extraUnits: safeExtra,
      marginalCostIdr: safeCost,
      actionableFindingsK: safeK,
      totalIncrementalCostIdr,
      requiredNetValuePerFindingIdr: null,
      status: "UNDEFINED_NULL",
    };
  }

  return {
    extraUnits: safeExtra,
    marginalCostIdr: safeCost,
    actionableFindingsK: safeK,
    totalIncrementalCostIdr,
    requiredNetValuePerFindingIdr: totalIncrementalCostIdr / safeK,
    status: "ILLUSTRATIVE_ASSUMPTION_NOT_LOCAL_QUOTE",
  };
}

export function computeScaleInflationRatio(
  ha600: number | null | undefined,
  ha150: number | null | undefined
): number | null {
  if (
    ha600 === null ||
    ha600 === undefined ||
    ha150 === null ||
    ha150 === undefined ||
    !Number.isFinite(ha600) ||
    !Number.isFinite(ha150) ||
    ha150 <= 0
  ) {
    return null;
  }
  return ha600 / ha150;
}
