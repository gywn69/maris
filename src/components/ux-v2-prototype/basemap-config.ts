import type * as maplibregl from "maplibre-gl";
import type { StyleSpecification } from "maplibre-gl";

export type BasemapId = "satelit" | "terang" | "topografi" | "gelap";

export interface BasemapOption {
  id: BasemapId;
  label: string;
  roleLabel: string;
  isDark: boolean;
  backgroundHex: string;
  esriStyleId: string;
  attributionShort: string;
  attributionFull: string;
  thumbnailTileUrl: string;
  fallbackGradient: string;
  layerIds: readonly string[];
}

// Teluk Pakedai (z=11, lon=109.133, lat=-0.418 -> x=1644, y=1026)
export const BASEMAP_OPTIONS: readonly BasemapOption[] = [
  {
    id: "satelit",
    label: "Satelit",
    roleLabel: "Eksplorasi visual",
    isDark: true,
    backgroundHex: "#0E2730",
    esriStyleId: "World_Imagery + Boundaries",
    attributionShort: "Esri, Maxar, Earthstar Geographics",
    attributionFull:
      "Peta dasar: Esri World Imagery, Maxar, Earthstar Geographics, dan komunitas GIS (konteks geografis saja)",
    thumbnailTileUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/11/1026/1644",
    fallbackGradient:
      "linear-gradient(145deg, #0E2730 0%, #17433E 52%, #1D584B 100%)",
    layerIds: ["bm-satelit-base", "bm-satelit-ref"],
  },
  {
    id: "terang",
    label: "Peta terang",
    roleLabel: "Overlay analitis",
    isDark: false,
    backgroundHex: "#E3ECE9",
    esriStyleId: "World_Light_Gray_Canvas",
    attributionShort: "Esri, HERE, Garmin, © OpenStreetMap",
    attributionFull:
      "Peta dasar: Esri Light Gray Canvas, HERE, Garmin, © kontributor OpenStreetMap",
    thumbnailTileUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/11/1026/1644",
    fallbackGradient:
      "linear-gradient(145deg, #D9E5E2 0%, #EDF2F0 58%, #E2ECE9 100%)",
    layerIds: ["bm-terang-base", "bm-terang-ref"],
  },
  {
    id: "topografi",
    label: "Topografi",
    roleLabel: "Sungai & rupa bumi",
    isDark: false,
    backgroundHex: "#DDE8E3",
    esriStyleId: "World_Topo_Map",
    attributionShort: "Esri, HERE, Garmin, USGS, © OSM",
    attributionFull:
      "Peta dasar: Esri World Topographic Map, HERE, Garmin, USGS, © kontributor OpenStreetMap",
    thumbnailTileUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/11/1026/1644",
    fallbackGradient:
      "linear-gradient(145deg, #CFE2DC 0%, #E7EFEA 55%, #D7E5DE 100%)",
    layerIds: ["bm-topografi-base"],
  },
  {
    id: "gelap",
    label: "Peta gelap",
    roleLabel: "Mode presentasi",
    isDark: true,
    backgroundHex: "#151D22",
    esriStyleId: "World_Dark_Gray_Canvas",
    attributionShort: "Esri, HERE, Garmin, © OpenStreetMap",
    attributionFull:
      "Peta dasar: Esri Dark Gray Canvas, HERE, Garmin, © kontributor OpenStreetMap",
    thumbnailTileUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/11/1026/1644",
    fallbackGradient:
      "linear-gradient(145deg, #151D22 0%, #1F2B32 55%, #11191E 100%)",
    layerIds: ["bm-gelap-base", "bm-gelap-ref"],
  },
] as const;

export const BASEMAP_MAP: Record<BasemapId, BasemapOption> = {
  satelit: BASEMAP_OPTIONS[0]!,
  terang: BASEMAP_OPTIONS[1]!,
  topografi: BASEMAP_OPTIONS[2]!,
  gelap: BASEMAP_OPTIONS[3]!,
};

export const ESRI_VECTOR_AUTH_STATUS = {
  hasArcGisApiKey: false,
  noteId:
    "Pratinjau daring menggunakan layanan ubin raster resmi ArcGIS Online. Paket vektor modern @esri/maplibre-arcgis membutuhkan kunci API berbatas domain (NEXT_PUBLIC_ARCGIS_API_KEY); mode luring menggunakan arsip regional lokal tanpa permintaan jaringan eksternal.",
};

export function buildUnifiedPrototypeStyle(
  initialBasemap: BasemapId = "satelit"
): StyleSpecification {
  const initialOpt = BASEMAP_MAP[initialBasemap];
  const vis = (id: BasemapId): "visible" | "none" =>
    id === initialBasemap ? "visible" : "none";

  return {
    version: 8,
    name: "SMR UX V2 Esri Prototype Style",
    sources: {
      "src-satelit-base": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 18,
        attribution: "Esri, Maxar, Earthstar Geographics",
      },
      "src-satelit-ref": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 18,
      },
      "src-terang-base": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 16,
        attribution: "Esri, HERE, Garmin, © OpenStreetMap",
      },
      "src-terang-ref": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 16,
      },
      "src-topografi-base": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 18,
        attribution: "Esri, HERE, Garmin, USGS, © OpenStreetMap",
      },
      "src-gelap-base": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 16,
        attribution: "Esri, HERE, Garmin, © OpenStreetMap",
      },
      "src-gelap-ref": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 16,
      },
    },
    layers: [
      {
        id: "smr-basemap-bg",
        type: "background",
        paint: {
          "background-color": initialOpt.backgroundHex,
        },
      },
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
      },
    ],
  };
}

/**
 * Switches active Esri basemap layers in-place without resetting MapLibre style,
 * camera, selected unit, active model, or research overlays.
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

  // Adapt outside-pilot mask & grid border contrast so screening units remain clear
  if (map.getLayer("smr-outside-mask")) {
    map.setPaintProperty(
      "smr-outside-mask",
      "fill-color",
      opt.isDark ? "rgba(10, 26, 33, 0.34)" : "rgba(244, 247, 246, 0.42)"
    );
  }
  if (map.getLayer("smr-aoi-outline")) {
    map.setPaintProperty(
      "smr-aoi-outline",
      "line-color",
      opt.isDark ? "rgba(235, 246, 243, 0.85)" : "rgba(16, 47, 58, 0.72)"
    );
  }
  if (map.getLayer("smr-units-grid")) {
    map.setPaintProperty(
      "smr-units-grid",
      "line-color",
      opt.isDark
        ? ["match", ["get", "SMR23"], "ASSET_REVIEW", "#FFB4B4", "rgba(255,255,255,0.42)"]
        : ["match", ["get", "SMR23"], "ASSET_REVIEW", "#732424", "rgba(16,47,58,0.28)"]
    );
  }
}

interface AoiFeatureCollection {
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
