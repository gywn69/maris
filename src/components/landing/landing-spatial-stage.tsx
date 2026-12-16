"use client";

import * as React from "react";
import type * as maplibregl from "maplibre-gl";
import type { LayerSpecification, SourceSpecification, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  getLocalPmtilesUrl,
  hasAuthorizedEsriBasemap,
  withArcGisToken,
} from "@/components/map/basemap-config";
import {
  SpatialGridSvg,
  type SpatialGridMode,
} from "@/components/landing/spatial-grid-svg";
import { type CompactLandingSvgCell } from "@/lib/data/landing";
import { DEFAULT_DATASET_VERSION } from "@/lib/data/version";
import { VILLAGE_LABEL_MARKERS } from "@/lib/geo/map-style";
import { isExplicitOfflineActive, syncOfflineFromUrl } from "@/lib/offline/offline-mode";
import { cn } from "@/lib/utils";

export type LandingStagePhase =
  | "hero"
  | "disagreement"
  | "step-0"
  | "step-1"
  | "step-2"
  | "step-3"
  | "step-4";

export type DisagreementModelView = "diff" | "gmw23" | "cgmd23";

export interface LandingSpatialStageProps {
  datasetVersion?: string;
  activePhase: LandingStagePhase;
  disagreementModelView: DisagreementModelView;
  imagery2026RgbUrl: string;
  imagery2026RgbMobileUrl: string;
  imagery2026Coordinates?: [
    [number, number],
    [number, number],
    [number, number],
    [number, number],
  ];
  svgViewBox: string;
  cells: readonly CompactLandingSvgCell[];
  reducedMotion?: boolean;
  className?: string;
}

const HUD_PHASE_META: Record<
  LandingStagePhase,
  {
    badge: string;
    title: string;
    metric: string;
    dots?: ReadonlyArray<{ hex: string; label: string }>;
  }
> = {
  hero: {
    badge: "Wilayah Kajian · Teluk Pakedai",
    title: "Kuala Karang & Tanjung Bunga",
    metric: "792 petak · 6.181,68 ha",
    dots: [
      { hex: "#A94343", label: "Periksa lahan" },
      { hex: "#2D806C", label: "Periksa habitat" },
      { hex: "#C99A43", label: "Perlu cek ulang" },
    ],
  },
  disagreement: {
    badge: "Perbandingan Sumber 2023",
    title: "148 dari 756 petak berbeda kategori",
    metric: "19,58% unit · 1.225,53 ha",
    dots: [
      { hex: "#E0A83B", label: "Berbeda (GMW vs CGMD)" },
      { hex: "#2D806C", label: "Selaras" },
    ],
  },
  "step-0": {
    badge: "Lapisan 01 / 05",
    title: "Sinyal Mangrove GMW & CGMD 2023",
    metric: "Masker valid 30 m + GMW 2025",
    dots: [{ hex: "#2D806C", label: "Ada indikasi mangrove" }],
  },
  "step-1": {
    badge: "Lapisan 02 / 05",
    title: "Komposit Tahunan Sentinel-2 2026",
    metric: "Resolusi 10 m · Potongan AOI",
  },
  "step-2": {
    badge: "Lapisan 03 / 05",
    title: "Ketidakpastian & Perbedaan Sumber",
    metric: "260 unit bukti belum meyakinkan",
    dots: [{ hex: "#C99A43", label: "Perlu verifikasi tambahan" }],
  },
  "step-3": {
    badge: "Lapisan 04 / 05",
    title: "Aset Produktif BIG / RBI",
    metric: "231,22 ha sawah LBS + tambak & kebun",
    dots: [
      { hex: "#E3C08D", label: "Poligon aset rujukan" },
      { hex: "#176B70", label: "Petak beririsan aset" },
    ],
  },
  "step-4": {
    badge: "Lapisan 05 / 05",
    title: "Prioritas Skrining SMR (300 m)",
    metric: "28 prioritas lahan · 144 habitat · pra-intervensi",
    dots: [
      { hex: "#A94343", label: "28 Aset" },
      { hex: "#2D806C", label: "144 Habitat" },
      { hex: "#C99A43", label: "260 Lemah" },
    ],
  },
};

function supportsWebGL(): boolean {
  if (typeof document === "undefined") return false;
  if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      canvas.getContext("webgl2") ||
        canvas.getContext("webgl") ||
        canvas.getContext("experimental-webgl")
    );
  } catch {
    return false;
  }
}

function buildCategoryMatchExpression(prop: "SMR23" | "GMW23" | "CGMD23") {
  return [
    "match",
    ["get", prop],
    "ASSET_REVIEW",
    "#A94343",
    "HABITAT_REVIEW",
    "#2D806C",
    "WEAK_REVIEW",
    "#C99A43",
    "INSUFFICIENT",
    "#858C95",
    "#D8E1DF",
  ];
}

function getFallbackSvgMode(
  phase: LandingStagePhase,
  disagreementModelView: DisagreementModelView
): SpatialGridMode | "imagery" {
  if (phase === "step-1") return "imagery";
  if (phase === "step-0") return "layer_mangrove";
  if (phase === "step-2") return "layer_disagreement";
  if (phase === "step-3") return "layer_assets";
  if (phase === "disagreement") {
    if (disagreementModelView === "gmw23") return "gmw23";
    if (disagreementModelView === "cgmd23") return "cgmd23";
    return "layer_disagreement";
  }
  return "smr23";
}

function buildStageStyle(options: {
  online: boolean;
  datasetVersion: string;
  imageryUrl: string;
  imageryCoordinates?: [[number, number], [number, number], [number, number], [number, number]];
}): StyleSpecification {
  const { online, datasetVersion, imageryUrl, imageryCoordinates } = options;

  const sources: Record<string, SourceSpecification> = {
    "src-stage-aoi": {
      type: "geojson",
      data: `/datasets/${datasetVersion}/reference/pilot_aoi.geojson`,
    },
    "src-stage-units": {
      type: "geojson",
      data: `/datasets/${datasetVersion}/units/300m/absolute.geojson`,
    },
    "src-stage-assets": {
      type: "geojson",
      data: `/datasets/${datasetVersion}/reference/productive_assets.geojson`,
    },
  };

  // Always register local regional vector PMTiles so surrounding landmass, coastline, and rivers render both offline & online
  sources["src-stage-pmtiles"] = {
    type: "vector",
    url: `pmtiles://${getLocalPmtilesUrl()}`,
  };

  if (online) {
    sources["src-stage-sat-base"] = {
      type: "raster",
      tiles: [
        withArcGisToken(
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        ),
      ],
      tileSize: 256,
      maxzoom: 18,
    };
    sources["src-stage-sat-ref"] = {
      type: "raster",
      tiles: [
        withArcGisToken(
          "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
        ),
      ],
      tileSize: 256,
      maxzoom: 18,
    };
  }

  if (imageryCoordinates) {
    sources["src-stage-s2"] = {
      type: "image",
      url: imageryUrl,
      coordinates: imageryCoordinates,
    };
  }

  const layers: LayerSpecification[] = [
    {
      id: "stage-bg",
      type: "background",
      paint: { "background-color": "#0A2029" },
    },
    {
      id: "stage-pm-earth",
      type: "fill",
      source: "src-stage-pmtiles",
      "source-layer": "earth",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": "#163842" },
    },
    {
      id: "stage-pm-landcover",
      type: "fill",
      source: "src-stage-pmtiles",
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
        "fill-opacity": 0.82,
      },
    },
    {
      id: "stage-pm-water",
      type: "fill",
      source: "src-stage-pmtiles",
      "source-layer": "water",
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": "#0A2029" },
    },
    {
      id: "stage-pm-waterways",
      type: "line",
      source: "src-stage-pmtiles",
      "source-layer": "water",
      filter: ["==", ["geometry-type"], "LineString"],
      paint: { "line-color": "#266877", "line-width": 1.5, "line-opacity": 0.9 },
    },
    {
      id: "stage-pm-roads",
      type: "line",
      source: "src-stage-pmtiles",
      "source-layer": "roads",
      paint: { "line-color": "#376B71", "line-width": 0.9, "line-opacity": 0.72 },
    },
    {
      id: "stage-pm-boundaries",
      type: "line",
      source: "src-stage-pmtiles",
      "source-layer": "boundaries",
      paint: { "line-color": "#4C8288", "line-width": 1, "line-dasharray": [3, 2] },
    },
  ];

  if (online) {
    layers.push(
      {
        id: "stage-sat-base",
        type: "raster",
        source: "src-stage-sat-base",
        paint: {
          "raster-opacity": 0.82,
          "raster-saturation": -0.05,
          "raster-brightness-max": 0.94,
          "raster-fade-duration": 0,
        },
      },
      {
        id: "stage-sat-ref",
        type: "raster",
        source: "src-stage-sat-ref",
        paint: {
          "raster-opacity": 0.72,
          "raster-fade-duration": 0,
        },
      }
    );
  }

  if (imageryCoordinates) {
    layers.push({
      id: "stage-s2-composite",
      type: "raster",
      source: "src-stage-s2",
      paint: {
        "raster-opacity": 0.76,
        "raster-fade-duration": 200,
      },
    });
  }

  layers.push(
    {
      id: "stage-units-fill",
      type: "fill",
      source: "src-stage-units",
      paint: {
        "fill-color": buildCategoryMatchExpression("SMR23") as unknown as string,
        "fill-opacity": 0.36,
      },
    },
    {
      id: "stage-units-line",
      type: "line",
      source: "src-stage-units",
      paint: {
        "line-color": "rgba(255, 253, 248, 0.25)",
        "line-width": 0.65,
      },
    },
    {
      id: "stage-assets-fill",
      type: "fill",
      source: "src-stage-assets",
      paint: {
        "fill-color": "#E3C08D",
        "fill-opacity": 0,
      },
    },
    {
      id: "stage-assets-line",
      type: "line",
      source: "src-stage-assets",
      paint: {
        "line-color": "#FFF6E3",
        "line-width": 1.2,
        "line-opacity": 0,
      },
    },
    {
      id: "stage-aoi-glow",
      type: "line",
      source: "src-stage-aoi",
      paint: {
        "line-color": "#58A68C",
        "line-width": 5,
        "line-opacity": 0.24,
      },
    },
    {
      id: "stage-aoi-outline",
      type: "line",
      source: "src-stage-aoi",
      paint: {
        "line-color": "#F4F7F6",
        "line-width": 1.8,
        "line-opacity": 0.92,
      },
    }
  );

  return {
    version: 8,
    name: "MARIS Scrollytelling Coastal Stage",
    sources,
    layers,
  };
}

function applyStageChoreography(
  map: maplibregl.Map,
  phase: LandingStagePhase,
  disagreementView: DisagreementModelView,
  reducedMotion: boolean
) {
  const setPaint = (layerId: string, prop: string, value: unknown) => {
    try {
      if (map.getLayer(layerId)) {
        (
          map as unknown as {
            setPaintProperty: (l: string, p: string, v: unknown) => void;
          }
        ).setPaintProperty(layerId, prop, value);
      }
    } catch {
      // Ignore transitional style updates
    }
  };

  let fillColor: unknown = buildCategoryMatchExpression("SMR23");
  let fillOpacity: unknown = 0.34;
  let lineColor: unknown = "rgba(244, 247, 246, 0.24)";
  let s2Opacity = 0;
  let assetsOpacity = 0;
  let assetsLineOpacity = 0;

  if (phase === "hero") {
    s2Opacity = 0.76;
    fillColor = buildCategoryMatchExpression("SMR23");
    fillOpacity = 0.32;
    lineColor = "rgba(244, 247, 246, 0.28)";
  } else if (phase === "disagreement") {
    if (disagreementView === "diff") {
      fillColor = [
        "case",
        [
          "all",
          ["!=", ["get", "GMW23"], "INSUFFICIENT"],
          ["!=", ["get", "CGMD23"], "INSUFFICIENT"],
          ["!=", ["get", "GMW23"], ["get", "CGMD23"]],
        ],
        "#E0A83B",
        "#2D806C",
      ];
      fillOpacity = [
        "case",
        [
          "all",
          ["!=", ["get", "GMW23"], "INSUFFICIENT"],
          ["!=", ["get", "CGMD23"], "INSUFFICIENT"],
          ["!=", ["get", "GMW23"], ["get", "CGMD23"]],
        ],
        0.84,
        0.16,
      ];
      lineColor = [
        "case",
        ["!=", ["get", "GMW23"], ["get", "CGMD23"]],
        "rgba(255, 250, 235, 0.65)",
        "rgba(255, 253, 248, 0.14)",
      ];
    } else if (disagreementView === "gmw23") {
      fillColor = buildCategoryMatchExpression("GMW23");
      fillOpacity = 0.72;
    } else {
      fillColor = buildCategoryMatchExpression("CGMD23");
      fillOpacity = 0.72;
    }
  } else if (phase === "step-0") {
    fillColor = [
      "case",
      ["any", [">", ["get", "mang_gmw23_ha"], 0], [">", ["get", "mang_cgmd23_ha"], 0]],
      "#2D806C",
      "#163842",
    ];
    fillOpacity = [
      "case",
      ["any", [">", ["get", "mang_gmw23_ha"], 0], [">", ["get", "mang_cgmd23_ha"], 0]],
      0.78,
      0.16,
    ];
  } else if (phase === "step-1") {
    s2Opacity = 0.94;
    fillOpacity = 0.08;
    lineColor = "rgba(255, 253, 248, 0.25)";
  } else if (phase === "step-2") {
    fillColor = [
      "case",
      [">", ["get", "mang_disagree23_ha"], 0],
      "#C99A43",
      "#163842",
    ];
    fillOpacity = [
      "case",
      [">", ["get", "mang_disagree23_ha"], 0],
      0.78,
      0.16,
    ];
  } else if (phase === "step-3") {
    fillColor = [
      "case",
      [">", ["get", "productive_union_ha"], 0],
      "#176B70",
      "#163842",
    ];
    fillOpacity = [
      "case",
      [">", ["get", "productive_union_ha"], 0],
      0.66,
      0.14,
    ];
    assetsOpacity = 0.85;
    assetsLineOpacity = 0.95;
  } else if (phase === "step-4") {
    fillColor = buildCategoryMatchExpression("SMR23");
    fillOpacity = 0.74;
    lineColor = [
      "case",
      ["==", ["get", "SMR23"], "ASSET_REVIEW"],
      "rgba(255, 255, 255, 0.9)",
      "rgba(255, 253, 248, 0.25)",
    ];
  }

  setPaint("stage-s2-composite", "raster-opacity", s2Opacity);
  setPaint("stage-units-fill", "fill-color", fillColor);
  setPaint("stage-units-fill", "fill-opacity", fillOpacity);
  setPaint("stage-units-line", "line-color", lineColor);
  setPaint("stage-assets-fill", "fill-opacity", assetsOpacity);
  setPaint("stage-assets-line", "line-opacity", assetsLineOpacity);

  const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
  const duration = reducedMotion ? 0 : 950;

  let center: [number, number] = isDesktop ? [109.084, -0.418] : [109.133, -0.42];
  let zoom = isDesktop ? 10.95 : 10.45;
  let pitch = isDesktop ? 24 : 10;
  let bearing = isDesktop ? -6 : 0;

  if (phase === "disagreement") {
    center = isDesktop ? [109.092, -0.418] : [109.133, -0.418];
    zoom = isDesktop ? 11.2 : 10.6;
    pitch = isDesktop ? 28 : 12;
  } else if (phase === "step-1") {
    center = isDesktop ? [109.095, -0.418] : [109.133, -0.418];
    zoom = isDesktop ? 11.35 : 10.7;
    pitch = isDesktop ? 18 : 6;
  } else if (phase === "step-3") {
    // Focus gently onto Tanjung Bunga productive assets cluster
    center = isDesktop ? [109.106, -0.39] : [109.132, -0.388];
    zoom = isDesktop ? 11.95 : 11.25;
    pitch = isDesktop ? 32 : 14;
    bearing = isDesktop ? -10 : 0;
  } else if (phase === "step-4") {
    center = isDesktop ? [109.092, -0.418] : [109.133, -0.418];
    zoom = isDesktop ? 11.25 : 10.6;
    pitch = isDesktop ? 26 : 12;
  }

  try {
    map.easeTo({
      center,
      zoom,
      pitch,
      bearing,
      duration,
      essential: true,
    });
  } catch {
    // Ignore early camera error
  }
}

let stagePmtilesRegistered = false;

export function LandingSpatialStage({
  datasetVersion = DEFAULT_DATASET_VERSION,
  activePhase,
  disagreementModelView,
  imagery2026RgbUrl,
  imagery2026RgbMobileUrl,
  imagery2026Coordinates,
  svgViewBox,
  cells,
  reducedMotion = false,
  className,
}: LandingSpatialStageProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<maplibregl.Map | null>(null);
  const styleLoadedRef = React.useRef(false);

  const [useMapLibre, setUseMapLibre] = React.useState(false);
  const [mapReady, setMapReady] = React.useState(false);
  const [useOnlineTiles, setUseOnlineTiles] = React.useState(true);
  const [offlineTick, setOfflineTick] = React.useState(0);

  const phaseRef = React.useRef(activePhase);
  const diffViewRef = React.useRef(disagreementModelView);
  const reducedMotionRef = React.useRef(reducedMotion);
  phaseRef.current = activePhase;
  diffViewRef.current = disagreementModelView;
  reducedMotionRef.current = reducedMotion;

  React.useEffect(() => {
    const onOffline = () => setOfflineTick((t) => t + 1);
    window.addEventListener("smr:offline-change", onOffline);
    return () => window.removeEventListener("smr:offline-change", onOffline);
  }, []);

  React.useEffect(() => {
    syncOfflineFromUrl();
    if (!supportsWebGL()) {
      setUseMapLibre(false);
      setMapReady(false);
      return;
    }

    const canUseOnline =
      hasAuthorizedEsriBasemap() &&
      process.env.NEXT_PUBLIC_SMR_OFFLINE_DEFAULT !== "1" &&
      !isExplicitOfflineActive() &&
      useOnlineTiles;

    setUseMapLibre(true);
    setMapReady(false);
    styleLoadedRef.current = false;

    let cancelled = false;
    let mapInstance: maplibregl.Map | null = null;
    let tileErrorCount = 0;

    async function mountMap() {
      if (!containerRef.current || cancelled) return;
      try {
        const [maplibreglModule, pmtilesModule] = await Promise.all([
          import("maplibre-gl"),
          import("pmtiles"),
        ]);
        const maplibreglLib =
          (maplibreglModule as unknown as { default?: typeof maplibreglModule }).default ??
          maplibreglModule;
        if (cancelled || !containerRef.current) return;

        if (!stagePmtilesRegistered) {
          try {
            const protocol = new pmtilesModule.Protocol();
            maplibreglLib.addProtocol("pmtiles", protocol.tile);
            stagePmtilesRegistered = true;
          } catch {
            stagePmtilesRegistered = true;
          }
        }
        maplibreglLib.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");

        const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
        const map = new maplibreglLib.Map({
          container: containerRef.current,
          style: buildStageStyle({
            online: canUseOnline,
            datasetVersion,
            imageryUrl: imagery2026RgbUrl,
            imageryCoordinates: imagery2026Coordinates,
          }),
          center: isDesktop ? [109.084, -0.418] : [109.133, -0.42],
          zoom: isDesktop ? 10.95 : 10.45,
          pitch: isDesktop ? 24 : 10,
          bearing: isDesktop ? -6 : 0,
          interactive: false,
          attributionControl: false,
          fadeDuration: 0,
        });

        mapInstance = map;
        mapRef.current = map;

        // Add lightweight haloed geographic labels for pilot villages, river estuary, and Karimata coast
        const stageLabels: Array<{ text: string; coordinates: [number, number]; subtle?: boolean }> = [
          ...VILLAGE_LABEL_MARKERS.map((v) => ({ text: v.desa, coordinates: v.coordinates })),
          { text: "Selat Karimata", coordinates: [109.048, -0.432], subtle: true },
          { text: "Muara & Alur Sungai", coordinates: [109.152, -0.415], subtle: true },
        ];
        for (const lbl of stageLabels) {
          const badge = document.createElement("div");
          badge.className = lbl.subtle
            ? "pointer-events-none select-none rounded-full border border-white/20 bg-[#0A2029]/75 px-2 py-0.5 font-sans text-[11px] font-medium tracking-tight text-[#B7D5CB] backdrop-blur-[4px]"
            : "pointer-events-none select-none rounded-full border border-white/30 bg-[#0E2730]/85 px-2.5 py-0.5 font-sans text-[11.5px] font-bold tracking-tight text-white shadow-xs backdrop-blur-[4px]";
          badge.textContent = lbl.text;
          new maplibreglLib.Marker({ element: badge, anchor: "center" })
            .setLngLat(lbl.coordinates)
            .addTo(map);
        }

        map.once("load", () => {
          if (cancelled) return;
          styleLoadedRef.current = true;
          setMapReady(true);
          applyStageChoreography(
            map,
            phaseRef.current,
            diffViewRef.current,
            true
          );
        });

        map.on("error", () => {
          if (canUseOnline) {
            tileErrorCount += 1;
            if (!cancelled && tileErrorCount >= 5) {
              setUseOnlineTiles(false);
            }
          }
        });
      } catch {
        if (!cancelled) setUseMapLibre(false);
      }
    }

    mountMap();

    return () => {
      cancelled = true;
      styleLoadedRef.current = false;
      mapRef.current = null;
      if (mapInstance) {
        try {
          mapInstance.remove();
        } catch {
          // Safe unmount
        }
      }
    };
  }, [
    datasetVersion,
    imagery2026RgbUrl,
    imagery2026Coordinates,
    offlineTick,
    useOnlineTiles,
  ]);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    applyStageChoreography(map, activePhase, disagreementModelView, reducedMotion);
  }, [activePhase, disagreementModelView, reducedMotion]);

  const hud = HUD_PHASE_META[activePhase];
  const fallbackMode = getFallbackSvgMode(activePhase, disagreementModelView);

  return (
    <div
      className={cn(
        "relative h-full w-full overflow-hidden bg-[#0D2B35]",
        className
      )}
    >
      {/* Live interactive MapLibre canvas when WebGL is available */}
      <div
        ref={containerRef}
        aria-hidden="true"
        data-testid={useMapLibre ? "landing-map-backdrop" : undefined}
        data-map-ready={mapReady ? "true" : "false"}
        className={cn(
          "absolute inset-0 transition-opacity duration-300",
          useMapLibre && mapReady ? "opacity-100" : "opacity-0"
        )}
      />

      {/* Non-WebGL / Fast Initial Regional Coastal & Sentinel-2 Backdrop */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-0 flex items-center justify-end overflow-hidden bg-[#0A2029] p-4 transition-opacity duration-300 lg:pr-12",
          useMapLibre && mapReady ? "pointer-events-none opacity-0" : "opacity-100"
        )}
      >
        {/* Stylized Regional Coastline, Estuary Rivers & Landmass Context (Selat Karimata <-> Teluk Pakedai) */}
        <svg
          viewBox="0 0 900 720"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <rect width="900" height="720" fill="#0A2029" />
          <path
            d="M 410 -20 L 920 -20 L 920 740 L 395 740 C 378 665 405 600 416 520 C 430 430 402 360 418 270 C 434 180 398 110 410 -20 Z"
            fill="#163842"
          />
          <path
            d="M 420 215 Q 570 190 730 235 T 910 210 M 405 445 Q 585 415 745 470 T 910 455 M 418 575 Q 590 555 770 605"
            fill="none"
            stroke="#266877"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.7"
          />
          <path
            d="M 410 -20 C 398 110 434 180 418 270 C 402 360 430 430 416 520 C 405 600 378 665 395 740"
            fill="none"
            stroke="#58A68C"
            strokeWidth="2"
            opacity="0.45"
          />
        </svg>

        <div className="relative flex h-[86%] w-full max-w-[440px] items-center justify-center lg:mr-6">
          <img
            src={imagery2026RgbUrl}
            srcSet={`${imagery2026RgbMobileUrl} 360w, ${imagery2026RgbUrl} 776w`}
            sizes="(max-width: 1023px) 260px, 420px"
            alt=""
            width={776}
            height={1613}
            fetchPriority="high"
            className="h-full w-auto select-none object-contain opacity-85 drop-shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
          />
          {fallbackMode !== "imagery" ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-2">
              <SpatialGridSvg
                viewBox={svgViewBox}
                cells={cells}
                mode={fallbackMode}
                ariaLabel={hud.title}
                className="h-full w-auto object-contain opacity-80"
                deferUntilMounted
              />
            </div>
          ) : null}

          <span className="absolute left-3 top-[24%] rounded-full border border-white/25 bg-[#0E2730]/85 px-2.5 py-0.5 font-sans text-[11px] font-semibold text-white">
            Desa Tanjung Bunga
          </span>
          <span className="absolute left-2 bottom-[22%] rounded-full border border-white/25 bg-[#0E2730]/85 px-2.5 py-0.5 font-sans text-[11px] font-semibold text-white">
            Desa Kuala Karang
          </span>
          <span className="absolute bottom-[46%] left-0 hidden rounded-full border border-white/15 bg-[#0A2029]/80 px-2 py-0.5 font-sans text-[10.5px] font-medium text-[#B7D5CB] sm:inline-block">
            Selat Karimata
          </span>
        </div>
      </div>

      {/* Desktop Coastal Off-White blend on left so scrolled cards sit cleanly beside open map */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden lg:block"
        style={{
          background:
            "linear-gradient(90deg, #F4F7F6 0%, rgba(244,247,246,0.96) 35%, rgba(244,247,246,0.58) 49%, rgba(244,247,246,0.06) 66%, rgba(10,32,41,0.14) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden lg:block"
        style={{
          background:
            "linear-gradient(180deg, rgba(244,247,246,0.68) 0%, rgba(244,247,246,0) 14%, rgba(244,247,246,0) 86%, #F4F7F6 100%)",
        }}
      />

      {/* CALDERA-style Dark Estuary HUD Pill */}
      <div className="pointer-events-auto absolute bottom-3 right-3 z-10 max-w-[calc(100%-1.5rem)] rounded-2xl border border-white/15 bg-[image:var(--g-estuary)] px-3.5 py-2.5 text-white shadow-[0_12px_32px_rgba(13,43,53,0.36)] sm:bottom-5 sm:right-6 sm:px-4 sm:py-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-caption font-medium text-[#B7D5CB]">{hud.badge}</span>
          <span className="font-mono text-caption font-medium text-[#E3C08D] smr-tabular">
            {hud.metric}
          </span>
        </div>
        <div className="mt-0.5 text-[14.5px] font-bold leading-snug tracking-[-0.01em] text-white sm:text-[15px]">
          {hud.title}
        </div>
        {hud.dots && hud.dots.length > 0 ? (
          <div className="mt-1.5 hidden flex-wrap items-center gap-x-3 gap-y-1 text-caption font-normal text-[#DCEAE5] sm:flex">
            {hud.dots.map((d) => (
              <span key={d.label} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: d.hex }}
                />
                <span>{d.label}</span>
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
