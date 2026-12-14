import type * as maplibregl from "maplibre-gl";
import type { LayerSpecification, SourceSpecification, StyleSpecification } from "maplibre-gl";

export type BasemapId = "satelit" | "terang" | "topografi" | "gelap" | "luring";

export interface BasemapOption {
  id: BasemapId;
  label: string;
  roleLabel: string;
  availability: "online" | "offline";
  availabilityLabel: string;
  recommendedForCompare: boolean;
  isDark: boolean;
  backgroundHex: string;
  esriStyleId: string | null;
  attributionShort: string;
  attributionFull: string;
  thumbnailTileUrl: string | null;
  fallbackGradient: string;
  palettePreview: {
    water: string;
    land: string;
    river: string;
    gridTint: string;
  };
  layerIds: readonly string[];
}

export function getArcGisApiKey(): string | null {
  const raw = process.env.NEXT_PUBLIC_ARCGIS_API_KEY;
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Online Esri basemaps are enabled by default for the deployed web experience,
 * unless explicitly disabled via `NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS=1`
 * or `NEXT_PUBLIC_SMR_OFFLINE_DEFAULT=1`. When `NEXT_PUBLIC_ARCGIS_API_KEY`
 * is present, `withArcGisToken()` attaches it automatically.
 */
export function isOnlineEsriEnabled(): boolean {
  if (
    process.env.NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS === "1" ||
    process.env.NEXT_PUBLIC_SMR_OFFLINE_DEFAULT === "1"
  ) {
    return false;
  }
  return true;
}

export function hasAuthorizedEsriBasemap(): boolean {
  return isOnlineEsriEnabled();
}

export function getDefaultBasemapId(): BasemapId {
  return isOnlineEsriEnabled() ? "satelit" : "luring";
}

export function withArcGisToken(url: string): string {
  const token = getArcGisApiKey();
  if (!token) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}token=${encodeURIComponent(token)}`;
}

// Teluk Pakedai (z=11, lon=109.133, lat=-0.418 -> x=1644, y=1026)
export const BASEMAP_OPTIONS: readonly BasemapOption[] = [
  {
    id: "satelit",
    label: "Satelit",
    roleLabel: "Eksplorasi geografis",
    availability: "online",
    availabilityLabel: "Daring",
    recommendedForCompare: false,
    isDark: true,
    backgroundHex: "#0E2730",
    esriStyleId: "World_Imagery + Boundaries",
    attributionShort: "Esri, Maxar, Earthstar Geographics",
    attributionFull:
      "Peta dasar kontekstual: Esri World Imagery, Maxar, Earthstar Geographics, dan komunitas GIS",
    thumbnailTileUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/11/1026/1644",
    fallbackGradient:
      "linear-gradient(145deg, #0E2730 0%, #17433E 52%, #1D584B 100%)",
    palettePreview: {
      water: "#0E2730",
      land: "#254C3B",
      river: "#153D47",
      gridTint: "#58A68C",
    },
    layerIds: ["bm-satelit-base", "bm-satelit-ref"],
  },
  {
    id: "terang",
    label: "Peta terang",
    roleLabel: "Disarankan u/ analisis",
    availability: "online",
    availabilityLabel: "Daring",
    recommendedForCompare: true,
    isDark: false,
    backgroundHex: "#E3ECE9",
    esriStyleId: "World_Light_Gray_Canvas",
    attributionShort: "Esri, HERE, Garmin, © OpenStreetMap",
    attributionFull:
      "Peta dasar kontekstual: Esri Light Gray Canvas, HERE, Garmin, © kontributor OpenStreetMap",
    thumbnailTileUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/11/1026/1644",
    fallbackGradient:
      "linear-gradient(145deg, #D9E5E2 0%, #EDF2F0 58%, #E2ECE9 100%)",
    palettePreview: {
      water: "#DCE6E4",
      land: "#F2F5F4",
      river: "#C9DBD8",
      gridTint: "#176B70",
    },
    layerIds: ["bm-terang-base", "bm-terang-ref"],
  },
  {
    id: "topografi",
    label: "Topografi",
    roleLabel: "Sungai & rupa bumi",
    availability: "online",
    availabilityLabel: "Daring",
    recommendedForCompare: false,
    isDark: false,
    backgroundHex: "#DDE8E3",
    esriStyleId: "World_Topo_Map",
    attributionShort: "Esri, HERE, Garmin, USGS, © OSM",
    attributionFull:
      "Peta dasar kontekstual: Esri World Topographic Map, HERE, Garmin, USGS, © kontributor OpenStreetMap",
    thumbnailTileUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/11/1026/1644",
    fallbackGradient:
      "linear-gradient(145deg, #CFE2DC 0%, #E7EFEA 55%, #D7E5DE 100%)",
    palettePreview: {
      water: "#C6DFE6",
      land: "#E5EDE4",
      river: "#8EC0CF",
      gridTint: "#2D806C",
    },
    layerIds: ["bm-topografi-base"],
  },
  {
    id: "gelap",
    label: "Peta gelap",
    roleLabel: "Kontras presentasi",
    availability: "online",
    availabilityLabel: "Daring",
    recommendedForCompare: false,
    isDark: true,
    backgroundHex: "#151D22",
    esriStyleId: "World_Dark_Gray_Canvas",
    attributionShort: "Esri, HERE, Garmin, © OpenStreetMap",
    attributionFull:
      "Peta dasar kontekstual: Esri Dark Gray Canvas, HERE, Garmin, © kontributor OpenStreetMap",
    thumbnailTileUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/11/1026/1644",
    fallbackGradient:
      "linear-gradient(145deg, #151D22 0%, #1F2B32 55%, #11191E 100%)",
    palettePreview: {
      water: "#121A1F",
      land: "#222E35",
      river: "#19262E",
      gridTint: "#B7D5CB",
    },
    layerIds: ["bm-gelap-base", "bm-gelap-ref"],
  },
  {
    id: "luring",
    label: "Peta vektor",
    roleLabel: "Ringan & hemat kuota",
    availability: "offline",
    availabilityLabel: "Vektor",
    recommendedForCompare: false,
    isDark: false,
    backgroundHex: "#B6D4DB",
    esriStyleId: null,
    attributionShort: "© OpenStreetMap · Protomaps",
    attributionFull:
      "Peta vektor regional: Protomaps / © kontributor OpenStreetMap (ODbL) & konteks sungai BIG/RBI",
    thumbnailTileUrl: null,
    fallbackGradient:
      "linear-gradient(145deg, #CFE2DF 0%, #EAF2F0 58%, #D8E9E6 100%)",
    palettePreview: {
      water: "#B6D4DB",
      land: "#E8EFEA",
      river: "#7EAEC0",
      gridTint: "#176B70",
    },
    layerIds: [
      "bm-luring-earth",
      "bm-luring-landcover",
      "bm-luring-landuse",
      "bm-luring-water",
      "bm-luring-waterways",
      "bm-luring-buildings",
      "bm-luring-roads-minor",
      "bm-luring-roads-major",
      "bm-luring-boundaries",
    ],
  },
] as const;

export const BASEMAP_MAP: Record<BasemapId, BasemapOption> = {
  satelit: BASEMAP_OPTIONS[0]!,
  terang: BASEMAP_OPTIONS[1]!,
  topografi: BASEMAP_OPTIONS[2]!,
  gelap: BASEMAP_OPTIONS[3]!,
  luring: BASEMAP_OPTIONS[4]!,
};

export function isValidBasemapId(value: string | null | undefined): value is BasemapId {
  return (
    value === "satelit" ||
    value === "terang" ||
    value === "topografi" ||
    value === "gelap" ||
    value === "luring"
  );
}

export function getBasemapAuthSummary(): {
  hasArcGisApiKey: boolean;
  onlineEsriEnabled: boolean;
  badgeLabel: string;
  noteId: string;
} {
  const hasKey = Boolean(getArcGisApiKey());
  const onlineEnabled = isOnlineEsriEnabled();
  return {
    hasArcGisApiKey: hasKey,
    onlineEsriEnabled: onlineEnabled,
    badgeLabel: onlineEnabled ? "5 peta dasar" : "Peta vektor",
    noteId: onlineEnabled
      ? "Peta dasar memberi orientasi geografis; analisis skrining tetap mengacu pada komposit Sentinel-2, GMW, CGMD, dan BIG/RBI."
      : "Peta dasar daring sedang dinonaktifkan; tampilan menggunakan peta vektor regional Protomaps / OpenStreetMap (ODbL 1.0).",
  };
}

export function getLocalPmtilesUrl(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/basemap/teluk-pakedai.pmtiles`;
  }
  return "/basemap/teluk-pakedai.pmtiles";
}

export function buildUnifiedMapStyle(
  initialBasemap: BasemapId = getDefaultBasemapId(),
  options?: {
    hasLocalPmtiles?: boolean;
  }
): StyleSpecification {
  const onlineEnabled = isOnlineEsriEnabled();
  const effectiveBasemap: BasemapId = onlineEnabled ? initialBasemap : "luring";
  const initialOpt = BASEMAP_MAP[effectiveBasemap];
  const vis = (id: BasemapId): "visible" | "none" =>
    id === effectiveBasemap ? "visible" : "none";
  const hasLocalPmtiles = options?.hasLocalPmtiles ?? true;

  const sources: Record<string, SourceSpecification> = {};
  if (onlineEnabled) {
    sources["src-satelit-base"] = {
      type: "raster",
      tiles: [
        withArcGisToken(
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        ),
      ],
      tileSize: 256,
      maxzoom: 18,
      attribution: "Esri, Maxar, Earthstar Geographics",
    };
    sources["src-satelit-ref"] = {
      type: "raster",
      tiles: [
        withArcGisToken(
          "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
        ),
      ],
      tileSize: 256,
      maxzoom: 18,
    };
    sources["src-terang-base"] = {
      type: "raster",
      tiles: [
        withArcGisToken(
          "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
        ),
      ],
      tileSize: 256,
      maxzoom: 16,
      attribution: "Esri, HERE, Garmin, © OpenStreetMap",
    };
    sources["src-terang-ref"] = {
      type: "raster",
      tiles: [
        withArcGisToken(
          "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
        ),
      ],
      tileSize: 256,
      maxzoom: 16,
    };
    sources["src-topografi-base"] = {
      type: "raster",
      tiles: [
        withArcGisToken(
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}"
        ),
      ],
      tileSize: 256,
      maxzoom: 18,
      attribution: "Esri, HERE, Garmin, USGS, © OpenStreetMap",
    };
    sources["src-gelap-base"] = {
      type: "raster",
      tiles: [
        withArcGisToken(
          "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
        ),
      ],
      tileSize: 256,
      maxzoom: 16,
      attribution: "Esri, HERE, Garmin, © OpenStreetMap",
    };
    sources["src-gelap-ref"] = {
      type: "raster",
      tiles: [
        withArcGisToken(
          "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
        ),
      ],
      tileSize: 256,
      maxzoom: 16,
    };
  }

  if (hasLocalPmtiles) {
    sources["src-luring-pmtiles"] = {
      type: "vector",
      url: `pmtiles://${getLocalPmtilesUrl()}`,
      attribution: "© OpenStreetMap contributors (ODbL 1.0) · Protomaps",
    };
  }

  const layers: LayerSpecification[] = [
    {
      id: "smr-basemap-bg",
      type: "background",
      paint: {
        "background-color": initialOpt.backgroundHex,
      },
    },
  ];

  if (onlineEnabled) {
    layers.push(
      {
        id: "bm-satelit-base",
        type: "raster",
        source: "src-satelit-base",
        layout: { visibility: vis("satelit") },
        paint: {
          "raster-opacity": 1,
          "raster-saturation": -0.1,
          "raster-contrast": 0.04,
        },
      },
      {
        id: "bm-satelit-ref",
        type: "raster",
        source: "src-satelit-ref",
        layout: { visibility: vis("satelit") },
        paint: { "raster-opacity": 0.92 },
      },
      {
        id: "bm-terang-base",
        type: "raster",
        source: "src-terang-base",
        layout: { visibility: vis("terang") },
        paint: { "raster-opacity": 1 },
      },
      {
        id: "bm-terang-ref",
        type: "raster",
        source: "src-terang-ref",
        layout: { visibility: vis("terang") },
        paint: { "raster-opacity": 0.95 },
      },
      {
        id: "bm-topografi-base",
        type: "raster",
        source: "src-topografi-base",
        layout: { visibility: vis("topografi") },
        paint: {
          "raster-opacity": 1,
          "raster-saturation": -0.14,
        },
      },
      {
        id: "bm-gelap-base",
        type: "raster",
        source: "src-gelap-base",
        layout: { visibility: vis("gelap") },
        paint: { "raster-opacity": 1 },
      },
      {
        id: "bm-gelap-ref",
        type: "raster",
        source: "src-gelap-ref",
        layout: { visibility: vis("gelap") },
        paint: { "raster-opacity": 0.9 },
      }
    );
  }

  if (hasLocalPmtiles) {
    layers.push(
      {
        id: "bm-luring-earth",
        type: "fill",
        source: "src-luring-pmtiles",
        "source-layer": "earth",
        filter: ["==", ["geometry-type"], "Polygon"],
        layout: { visibility: vis("luring") },
        paint: {
          "fill-color": "#E8EFEA",
        },
      },
      {
        id: "bm-luring-landcover",
        type: "fill",
        source: "src-luring-pmtiles",
        "source-layer": "landcover",
        filter: ["==", ["geometry-type"], "Polygon"],
        layout: { visibility: vis("luring") },
        paint: {
          "fill-color": [
            "match",
            ["get", "kind"],
            "forest",
            "#D2E4D9",
            "wetland",
            "#CDE0D8",
            "farmland",
            "#E5ECD9",
            "#E0EAE4",
          ],
          "fill-opacity": 0.78,
        },
      },
      {
        id: "bm-luring-landuse",
        type: "fill",
        source: "src-luring-pmtiles",
        "source-layer": "landuse",
        filter: ["==", ["geometry-type"], "Polygon"],
        layout: { visibility: vis("luring") },
        paint: {
          "fill-color": [
            "match",
            ["get", "kind"],
            "residential",
            "#DCE4E1",
            "farmland",
            "#E5ECD9",
            "#DFEAE5",
          ],
          "fill-opacity": 0.45,
        },
      },
      {
        id: "bm-luring-water",
        type: "fill",
        source: "src-luring-pmtiles",
        "source-layer": "water",
        filter: ["==", ["geometry-type"], "Polygon"],
        layout: { visibility: vis("luring") },
        paint: {
          "fill-color": "#B6D4DB",
        },
      },
      {
        id: "bm-luring-waterways",
        type: "line",
        source: "src-luring-pmtiles",
        "source-layer": "water",
        filter: ["==", ["geometry-type"], "LineString"],
        layout: { visibility: vis("luring") },
        paint: {
          "line-color": "#7EAEC0",
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.9, 14, 2.2],
        },
      },
      {
        id: "bm-luring-buildings",
        type: "fill",
        minzoom: 13,
        source: "src-luring-pmtiles",
        "source-layer": "buildings",
        filter: ["==", ["geometry-type"], "Polygon"],
        layout: { visibility: vis("luring") },
        paint: {
          "fill-color": "#CFDAD6",
          "fill-opacity": 0.65,
        },
      },
      {
        id: "bm-luring-roads-minor",
        type: "line",
        source: "src-luring-pmtiles",
        "source-layer": "roads",
        filter: ["!in", "kind", "highway", "major_road"],
        layout: { visibility: vis("luring") },
        paint: {
          "line-color": "#ADC2BE",
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.75, 14, 1.5],
        },
      },
      {
        id: "bm-luring-roads-major",
        type: "line",
        source: "src-luring-pmtiles",
        "source-layer": "roads",
        filter: ["in", "kind", "highway", "major_road"],
        layout: { visibility: vis("luring") },
        paint: {
          "line-color": "#7A9893",
          "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1.0, 14, 2.4],
        },
      },
      {
        id: "bm-luring-boundaries",
        type: "line",
        source: "src-luring-pmtiles",
        "source-layer": "boundaries",
        layout: { visibility: vis("luring") },
        paint: {
          "line-color": "#607E79",
          "line-width": 1.1,
          "line-dasharray": [3, 2],
        },
      }
    );
  }

  return {
    version: 8,
    name: "SMR Coastal Screening Basemap Style",
    sources,
    layers,
  };
}

/**
 * Offline-first dark-oceanic regional MapLibre style for the Landing Hero (`/`),
 * uniting licensed local PMTiles regional vector context with the Sentinel-2 2026
 * study-area composite and authoritative pilot boundary outline without external requests.
 */
export function buildLandingRegionalMapStyle(
  imageryUrl: string,
  imageryCoordinates: [[number, number], [number, number], [number, number], [number, number]] | undefined,
  datasetVersion: string
): StyleSpecification {
  const sources: Record<string, SourceSpecification> = {
    "src-landing-pmtiles": {
      type: "vector",
      url: `pmtiles://${getLocalPmtilesUrl()}`,
      attribution: "© OpenStreetMap contributors (ODbL 1.0) · Protomaps",
    },
    "src-landing-aoi": {
      type: "geojson",
      data: `/datasets/${datasetVersion}/reference/pilot_aoi.geojson`,
    },
  };

  if (imageryCoordinates) {
    sources["src-landing-s2"] = {
      type: "image",
      url: imageryUrl,
      coordinates: imageryCoordinates,
    };
  }

  const layers: LayerSpecification[] = [
    {
      id: "landing-bg-water",
      type: "background",
      paint: { "background-color": "#0A2029" },
    },
    {
      id: "landing-pmtiles-earth",
      type: "fill",
      source: "src-landing-pmtiles",
      "source-layer": "earth",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": "#16363E" },
    },
    {
      id: "landing-pmtiles-landcover",
      type: "fill",
      source: "src-landing-pmtiles",
      "source-layer": "landcover",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: {
        "fill-color": [
          "match",
          ["get", "kind"],
          "forest",
          "#1B4540",
          "wetland",
          "#19403F",
          "#173A41",
        ],
        "fill-opacity": 0.85,
      },
    },
    {
      id: "landing-pmtiles-water-poly",
      type: "fill",
      source: "src-landing-pmtiles",
      "source-layer": "water",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": "#0A2029" },
    },
    {
      id: "landing-pmtiles-water-line",
      type: "line",
      source: "src-landing-pmtiles",
      "source-layer": "water",
      filter: ["==", ["geometry-type"], "LineString"],
      paint: {
        "line-color": "#1E5162",
        "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.9, 14, 1.8],
      },
    },
    {
      id: "landing-pmtiles-roads",
      type: "line",
      source: "src-landing-pmtiles",
      "source-layer": "roads",
      paint: {
        "line-color": "#2C5961",
        "line-width": 0.9,
        "line-opacity": 0.75,
      },
    },
    {
      id: "landing-pmtiles-boundaries",
      type: "line",
      source: "src-landing-pmtiles",
      "source-layer": "boundaries",
      paint: {
        "line-color": "#3F7076",
        "line-width": 1.0,
        "line-dasharray": [3, 2],
      },
    },
  ];

  if (imageryCoordinates) {
    layers.push({
      id: "landing-s2-composite",
      type: "raster",
      source: "src-landing-s2",
      paint: {
        "raster-opacity": 0.94,
        "raster-fade-duration": 0,
      },
    });
  }

  layers.push({
    id: "landing-aoi-outline",
    type: "line",
    source: "src-landing-aoi",
    paint: {
      "line-color": "#B7D5CB",
      "line-width": 1.6,
      "line-opacity": 0.85,
    },
  });

  return {
    version: 8,
    name: "SMR Landing Regional Offline Backdrop Style",
    sources,
    layers,
  };
}

/**
 * Online coastal satellite + pilot AOI boundary style for the Landing Hero (`/`).
 */
export function buildLandingOnlineMapStyle(datasetVersion: string): StyleSpecification {
  return {
    version: 8,
    name: "SMR Landing Coastal Satellite Backdrop Style",
    sources: {
      "src-landing-sat-base": {
        type: "raster",
        tiles: [
          withArcGisToken(
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          ),
        ],
        tileSize: 256,
        maxzoom: 18,
      },
      "src-landing-sat-ref": {
        type: "raster",
        tiles: [
          withArcGisToken(
            "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
          ),
        ],
        tileSize: 256,
        maxzoom: 18,
      },
      "src-landing-aoi": {
        type: "geojson",
        data: `/datasets/${datasetVersion}/reference/pilot_aoi.geojson`,
      },
    },
    layers: [
      {
        id: "landing-bg-ocean",
        type: "background",
        paint: { "background-color": "#0A2029" },
      },
      {
        id: "landing-sat-base",
        type: "raster",
        source: "src-landing-sat-base",
        paint: {
          "raster-saturation": -0.08,
          "raster-brightness-max": 0.92,
          "raster-fade-duration": 0,
        },
      },
      {
        id: "landing-sat-ref",
        type: "raster",
        source: "src-landing-sat-ref",
        paint: {
          "raster-opacity": 0.72,
          "raster-fade-duration": 0,
        },
      },
      {
        id: "landing-aoi-glow",
        type: "line",
        source: "src-landing-aoi",
        paint: {
          "line-color": "#58A68C",
          "line-width": 5,
          "line-opacity": 0.28,
        },
      },
      {
        id: "landing-aoi-outline",
        type: "line",
        source: "src-landing-aoi",
        paint: {
          "line-color": "#D4EFE6",
          "line-width": 1.8,
          "line-opacity": 0.9,
        },
      },
    ],
  };
}

/**
 * Switches active basemap layers in-place without resetting MapLibre style,
 * camera, selected unit, active model, scenario, comparison, or filters.
 */
export function applyBasemapVisibility(
  map: maplibregl.Map,
  basemapId: BasemapId
): void {
  const opt = BASEMAP_MAP[basemapId];
  if (map.getLayer("smr-basemap-bg")) {
    map.setPaintProperty("smr-basemap-bg", "background-color", opt.backgroundHex);
  }
  for (const candidate of BASEMAP_OPTIONS) {
    const visible = candidate.id === basemapId ? "visible" : "none";
    for (const layerId of candidate.layerIds) {
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, "visibility", visible);
      }
    }
  }

  if (map.getLayer("smr-outside-mask")) {
    map.setPaintProperty(
      "smr-outside-mask",
      "fill-color",
      opt.isDark ? "rgba(10, 26, 33, 0.34)" : "rgba(232, 239, 234, 0.24)"
    );
  }
  if (map.getLayer("smr-aoi-outline")) {
    map.setPaintProperty(
      "smr-aoi-outline",
      "line-color",
      opt.isDark ? "rgba(235, 246, 243, 0.85)" : "rgba(16, 47, 58, 0.72)"
    );
  }
}

export interface AoiFeatureCollection {
  type: "FeatureCollection";
  features: Array<{
    geometry: {
      type: string;
      coordinates: unknown;
    };
  }>;
}

/**
 * Builds a world-extent polygon with holes cut out for Kuala Karang & Tanjung Bunga
 * so outside geography remains visible for orientation while clearly distinguished.
 */
export function buildInvertedAoiMask(aoi: AoiFeatureCollection) {
  const holes: number[][][] = [];
  for (const feat of aoi.features) {
    if (feat.geometry.type === "Polygon") {
      const rings = feat.geometry.coordinates as number[][][];
      if (rings[0]) holes.push(rings[0]);
    } else if (feat.geometry.type === "MultiPolygon") {
      const polys = feat.geometry.coordinates as number[][][][];
      for (const poly of polys) {
        if (poly[0]) holes.push(poly[0]);
      }
    }
  }
  const outerRing: number[][] = [
    [95, -15],
    [125, -15],
    [125, 15],
    [95, 15],
    [95, -15],
  ];
  return {
    type: "FeatureCollection" as const,
    features: [
      {
        type: "Feature" as const,
        properties: {},
        geometry: {
          type: "Polygon" as const,
          coordinates: [outerRing, ...holes],
        },
      },
    ],
  };
}
