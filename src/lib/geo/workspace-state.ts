import {
  getDefaultBasemapId,
  isValidBasemapId,
  type BasemapId,
} from "@/components/map/basemap-config";
import {
  ModelSchema,
  ProtocolSchema,
  ScaleSchema,
  ScenarioIdSchema,
  ScreeningCategorySchema,
  UnitIdSchema,
  VillageFilterSchema,
  type ProtocolType,
  type ScaleMeters,
  type ScreeningCategory,
  type ScreeningModel,
  type VillageFilter,
} from "@/lib/schemas";

export const IMAGERY_KEYS = [
  "s2_2026_rgb",
  "s2_2026_nir",
  "s2_2025_rgb",
  "s2_2025_nir",
  "s2_delta_ndvi_2025_2026",
  "none",
] as const;

export type ImageryLayerKey = (typeof IMAGERY_KEYS)[number];

export const IMAGERY_OPTIONS_ID: ReadonlyArray<{
  value: ImageryLayerKey;
  label: string;
  shortLabel: string;
}> = [
  {
    value: "s2_2026_rgb",
    label: "Sentinel-2 2026 · Warna Asli (RGB)",
    shortLabel: "S2 2026 RGB",
  },
  {
    value: "s2_2026_nir",
    label: "Sentinel-2 2026 · Inframerah Semu (NIR)",
    shortLabel: "S2 2026 NIR",
  },
  {
    value: "s2_2025_rgb",
    label: "Sentinel-2 2025 · Warna Asli (RGB)",
    shortLabel: "S2 2025 RGB",
  },
  {
    value: "s2_2025_nir",
    label: "Sentinel-2 2025 · Inframerah Semu (NIR)",
    shortLabel: "S2 2025 NIR",
  },
  {
    value: "s2_delta_ndvi_2025_2026",
    label: "Selisih NDVI 2025 ke 2026 (10 m)",
    shortLabel: "Δ NDVI 25-26",
  },
  {
    value: "none",
    label: "Tanpa Citra Satelit",
    shortLabel: "Tanpa Citra",
  },
] as const;

export type CompareTabType = "model" | "temporal" | "raw_unavailable";
export type CompareLayoutType = "swipe" | "side_by_side";

export interface MapWorkspaceState {
  basemap: BasemapId;
  desa: VillageFilter;
  scale: ScaleMeters;
  protocol: ProtocolType;
  model: ScreeningModel;
  category: ScreeningCategory | null;
  unit: string | null;
  imagery: ImageryLayerKey;
  showScreeningGrid: boolean;
  gridOpacity: number;
  imageryOpacity: number;
  showProductiveAssets: boolean;
  showScaleOverlay: boolean;
  compare: boolean;
  compareTab: CompareTabType;
  compareLayout: CompareLayoutType;
  compareLeftModel: ScreeningModel;
  compareRightModel: ScreeningModel;
  compareLeftImagery: Exclude<ImageryLayerKey, "none">;
  compareRightImagery: Exclude<ImageryLayerKey, "none">;
  highlightDiffOnly: boolean;
  fallbackList: boolean;
  scenario: string | null;
}

export const DEFAULT_WORKSPACE_STATE: MapWorkspaceState = {
  basemap: getDefaultBasemapId(),
  desa: "ALL",
  scale: 300,
  protocol: "absolute",
  model: "SMR23",
  category: null,
  unit: null,
  imagery: "none",
  showScreeningGrid: true,
  gridOpacity: 72,
  imageryOpacity: 88,
  showProductiveAssets: false,
  showScaleOverlay: false,
  compare: false,
  compareTab: "model",
  compareLayout: "swipe",
  compareLeftModel: "SMR23",
  compareRightModel: "CGMD23",
  compareLeftImagery: "s2_2025_rgb",
  compareRightImagery: "s2_2026_rgb",
  highlightDiffOnly: false,
  fallbackList: false,
  scenario: null,
};

export function extractUnitScale(unitId: string): ScaleMeters | null {
  const match = /^(?:KK|TB)_(150|300|600)_\d+_\d+$/.exec(unitId.trim());
  if (!match) return null;
  return Number(match[1]) as ScaleMeters;
}

export function isValidImageryKey(val: string | null | undefined): val is ImageryLayerKey {
  return Boolean(val && (IMAGERY_KEYS as readonly string[]).includes(val));
}

export function parseWorkspaceSearchParams(
  params: URLSearchParams | Record<string, string | string[] | undefined>
): {
  state: MapWorkspaceState;
  scaleMismatchUnit: string | null;
  scenarioScaleMismatch: string | null;
  scenarioMismatchReason: "scale" | "protocol" | null;
  startTour: boolean;
} {
  const getParam = (key: string): string | undefined => {
    if (params instanceof URLSearchParams) {
      return params.get(key) ?? undefined;
    }
    const raw = params[key];
    return Array.isArray(raw) ? raw[0] : raw;
  };

  const scaleRes = ScaleSchema.safeParse(getParam("scale"));
  const scale: ScaleMeters = scaleRes.success ? scaleRes.data : DEFAULT_WORKSPACE_STATE.scale;

  const protocolRes = ProtocolSchema.safeParse(getParam("protocol"));
  const protocol: ProtocolType = protocolRes.success
    ? protocolRes.data
    : DEFAULT_WORKSPACE_STATE.protocol;

  const desaRes = VillageFilterSchema.safeParse(getParam("desa"));
  const desa: VillageFilter = desaRes.success ? desaRes.data : DEFAULT_WORKSPACE_STATE.desa;

  const modelRes = ModelSchema.safeParse(getParam("model"));
  const model: ScreeningModel = modelRes.success ? modelRes.data : DEFAULT_WORKSPACE_STATE.model;

  const catRes = ScreeningCategorySchema.safeParse(getParam("category"));
  const category: ScreeningCategory | null = catRes.success ? catRes.data : null;

  let unit: string | null = null;
  let scaleMismatchUnit: string | null = null;
  const rawUnit = getParam("unit");
  if (rawUnit) {
    const unitRes = UnitIdSchema.safeParse(rawUnit);
    if (unitRes.success) {
      const unitScale = extractUnitScale(unitRes.data);
      if (unitScale === scale) {
        unit = unitRes.data;
      } else {
        scaleMismatchUnit = unitRes.data;
      }
    }
  }

  const rawBasemap = getParam("basemap");
  const rawOffline = getParam("offline");
  const onlineBasemapsLocked =
    process.env.NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS === "1";
  const basemap: BasemapId =
    onlineBasemapsLocked
      ? "luring"
      : isValidBasemapId(rawBasemap)
        ? rawBasemap
        : rawOffline === "1"
          ? "luring"
          : getDefaultBasemapId();

  const rawImagery = getParam("imagery");
  const imagery: ImageryLayerKey = isValidImageryKey(rawImagery)
    ? rawImagery
    : DEFAULT_WORKSPACE_STATE.imagery;

  const compare = getParam("compare") === "1" || getParam("compare") === "true";

  const rawTab = getParam("compareTab");
  const compareTab: CompareTabType =
    rawTab === "model" || rawTab === "temporal" || rawTab === "raw_unavailable"
      ? rawTab
      : "model";

  const rawLayout = getParam("compareLayout");
  const compareLayout: CompareLayoutType =
    rawLayout === "side_by_side" ? "side_by_side" : "swipe";

  const leftMdl = ModelSchema.safeParse(getParam("leftModel"));
  const rightMdl = ModelSchema.safeParse(getParam("rightModel"));

  const rawLeftImg = getParam("leftImagery");
  const rawRightImg = getParam("rightImagery");
  const rawTour = getParam("tour");
  const startTour = rawTour === "1" || rawTour === "true";

  const scRes = ScenarioIdSchema.safeParse(getParam("scenario"));
  const scenarioSupported = scale === 300 && protocol === "absolute";
  const scenario = scenarioSupported && scRes.success ? scRes.data : null;
  const scenarioScaleMismatch = !scenarioSupported && scRes.success ? scRes.data : null;
  const scenarioMismatchReason: "scale" | "protocol" | null =
    !scenarioScaleMismatch
      ? null
      : scale !== 300
        ? "scale"
        : "protocol";

  return {
    scaleMismatchUnit,
    scenarioScaleMismatch,
    scenarioMismatchReason,
    startTour,
    state: {
      ...DEFAULT_WORKSPACE_STATE,
      basemap,
      desa,
      scale,
      protocol,
      model,
      category,
      unit,
      imagery,
      showProductiveAssets: getParam("assets") === "1",
      showScaleOverlay: getParam("overlay") === "1",
      compare,
      compareTab,
      compareLayout,
      compareLeftModel: leftMdl.success
        ? leftMdl.data
        : DEFAULT_WORKSPACE_STATE.compareLeftModel,
      compareRightModel: rightMdl.success
        ? rightMdl.data
        : DEFAULT_WORKSPACE_STATE.compareRightModel,
      compareLeftImagery:
        isValidImageryKey(rawLeftImg) && rawLeftImg !== "none" ? rawLeftImg : "s2_2025_rgb",
      compareRightImagery:
        isValidImageryKey(rawRightImg) && rawRightImg !== "none" ? rawRightImg : "s2_2026_rgb",
      highlightDiffOnly: getParam("diffOnly") === "1",
      fallbackList: getParam("list") === "1",
      scenario,
    },
  };
}

export function serializeWorkspaceSearchParams(state: MapWorkspaceState): string {
  const sp = new URLSearchParams();
  if (state.basemap !== getDefaultBasemapId()) sp.set("basemap", state.basemap);
  if (state.desa !== "ALL") sp.set("desa", state.desa);
  if (state.scale !== 300) sp.set("scale", String(state.scale));
  if (state.protocol !== "absolute") sp.set("protocol", state.protocol);
  if (state.model !== "SMR23") sp.set("model", state.model);
  if (state.category) sp.set("category", state.category);
  if (state.unit) sp.set("unit", state.unit);
  if (state.imagery !== DEFAULT_WORKSPACE_STATE.imagery) sp.set("imagery", state.imagery);
  if (state.showProductiveAssets) sp.set("assets", "1");
  if (state.showScaleOverlay) sp.set("overlay", "1");
  if (state.scenario && state.scale === 300 && state.protocol === "absolute") {
    sp.set("scenario", state.scenario);
  }
  if (state.compare) {
    sp.set("compare", "1");
    if (state.compareTab !== "model") sp.set("compareTab", state.compareTab);
    if (state.compareLayout !== "swipe") sp.set("compareLayout", state.compareLayout);
    if (state.compareLeftModel !== DEFAULT_WORKSPACE_STATE.compareLeftModel) {
      sp.set("leftModel", state.compareLeftModel);
    }
    if (state.compareRightModel !== DEFAULT_WORKSPACE_STATE.compareRightModel) {
      sp.set("rightModel", state.compareRightModel);
    }
    if (state.compareLeftImagery !== "s2_2025_rgb") sp.set("leftImagery", state.compareLeftImagery);
    if (state.compareRightImagery !== "s2_2026_rgb") {
      sp.set("rightImagery", state.compareRightImagery);
    }
    if (state.highlightDiffOnly) sp.set("diffOnly", "1");
  }
  if (state.fallbackList) sp.set("list", "1");
  return sp.toString();
}
