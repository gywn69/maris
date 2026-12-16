"use client";

import * as React from "react";
import * as maplibregl from "maplibre-gl";
import type {
  FilterSpecification,
  GeoJSONSource,
  ImageSource,
  MapLayerMouseEvent,
} from "maplibre-gl";
import { Protocol as PmtilesProtocol } from "pmtiles";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Compass,
  Expand,
  Minimize,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  applyBasemapVisibility,
  BASEMAP_MAP,
  buildInvertedAoiMask,
  buildUnifiedMapStyle,
  type AoiFeatureCollection,
  type BasemapId,
} from "@/components/map/basemap-config";
import { IconButton } from "@/components/ui/button";
import { UnavailableDataState } from "@/components/ui/states";
import { formatAreaHa } from "@/lib/formatters";
import { MAP_CATEGORY_LABELS_ID } from "@/lib/geo/map-labels";
import {
  buildCategoryColorExpression,
  buildCategoryFillOpacityExpression,
  buildDisagreementFilterExpression,
  buildGridLineColorExpression,
  buildGridLineOpacityExpression,
  buildGridLineWidthExpression,
  buildUnitFilterExpression,
  STUDY_AREA_BOUNDS,
  VILLAGE_CAMERA_BOUNDS,
  VILLAGE_LABEL_MARKERS,
} from "@/lib/geo/map-style";
import type {
  CompareLayoutType,
  CompareTabType,
  ImageryLayerKey,
} from "@/lib/geo/workspace-state";
import {
  type ProtocolType,
  type ScreeningCategory,
  type ScreeningModel,
  type VillageFilter,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";

export interface ImageryOverlaySpec {
  id: string;
  webp_url: string;
  png_url: string;
  bounds: [number, number, number, number];
  maplibre_coordinates: [
    [number, number],
    [number, number],
    [number, number],
    [number, number],
  ];
  label_id: string;
  attribution_id: string;
}

export interface UnitsFeatureCollection {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    id: string;
    properties: Record<string, unknown>;
    geometry: {
      type: string;
      coordinates: unknown;
    };
  }>;
}

export interface MapPaddingInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface CameraState {
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
}

let pmtilesProtocolRegistered = false;
function ensurePmtilesProtocol() {
  if (pmtilesProtocolRegistered || typeof window === "undefined") return;
  try {
    const protocol = new PmtilesProtocol();
    maplibregl.addProtocol("pmtiles", protocol.tile);
    pmtilesProtocolRegistered = true;
  } catch {
    pmtilesProtocolRegistered = true;
  }
}

const aoiMaskCache = new Map<string, ReturnType<typeof buildInvertedAoiMask>>();

async function loadAoiMask(datasetVersion: string) {
  const cached = aoiMaskCache.get(datasetVersion);
  if (cached) return cached;
  const res = await fetch(`/datasets/${datasetVersion}/reference/pilot_aoi.geojson`);
  if (!res.ok) return null;
  const aoi = (await res.json()) as AoiFeatureCollection;
  const mask = buildInvertedAoiMask(aoi);
  aoiMaskCache.set(datasetVersion, mask);
  return mask;
}

interface SinglePaneProps {
  paneId: "primary" | "secondary";
  datasetVersion: string;
  basemap: BasemapId;
  unitsGeoJson: UnitsFeatureCollection | null;
  imageryOverlays: Record<string, ImageryOverlaySpec>;
  imageryKey: ImageryLayerKey;
  imageryOpacity: number;
  model: ScreeningModel;
  desa: VillageFilter;
  category: ScreeningCategory | null;
  protocol: ProtocolType;
  showScreeningGrid: boolean;
  scenarioPending?: boolean;
  gridOpacity: number;
  showProductiveAssets: boolean;
  showScaleOverlay: boolean;
  selectedUnitId: string | null;
  focusBbox: [number, number, number, number] | null;
  fitTrigger: number;
  paddingInsets: MapPaddingInsets;
  highlightDiffModelPair: [ScreeningModel, ScreeningModel] | null;
  showScaleBar?: boolean;
  onSelectUnit: (unitId: string) => void;
  onCameraMove?: (cam: CameraState) => void;
  syncedCamera?: CameraState | null;
  onMapReady?: (initMs: number, map: maplibregl.Map) => void;
  onMapError?: (message: string) => void;
  onTileStatusChange?: (status: "loading" | "ready" | "error") => void;
  onIdleChange?: (idle: boolean) => void;
}

function SingleMapPane({
  paneId,
  datasetVersion,
  basemap,
  unitsGeoJson,
  imageryOverlays,
  imageryKey,
  imageryOpacity,
  model,
  desa,
  category,
  protocol,
  showScreeningGrid,
  scenarioPending = false,
  gridOpacity,
  showProductiveAssets,
  showScaleOverlay,
  selectedUnitId,
  focusBbox,
  fitTrigger,
  paddingInsets,
  highlightDiffModelPair,
  showScaleBar = false,
  onSelectUnit,
  onCameraMove,
  syncedCamera,
  onMapReady,
  onMapError,
  onTileStatusChange,
  onIdleChange,
}: SinglePaneProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<maplibregl.Map | null>(null);
  const loadedRef = React.useRef(false);
  const hoveredIdRef = React.useRef<string | null>(null);
  const applyingSyncRef = React.useRef(false);
  const productiveLoadedRef = React.useRef(false);
  const scaleOverlayLoadedProtocolRef = React.useRef<ProtocolType | null>(null);
  const villageMarkerElsRef = React.useRef<HTMLDivElement[]>([]);
  const selectedMarkerRef = React.useRef<maplibregl.Marker | null>(null);

  const onSelectRef = React.useRef(onSelectUnit);
  onSelectRef.current = onSelectUnit;
  const onCameraMoveRef = React.useRef(onCameraMove);
  onCameraMoveRef.current = onCameraMove;
  const onTileStatusRef = React.useRef(onTileStatusChange);
  onTileStatusRef.current = onTileStatusChange;
  const onIdleRef = React.useRef(onIdleChange);
  onIdleRef.current = onIdleChange;

  const latestUnitsRef = React.useRef(unitsGeoJson);
  latestUnitsRef.current = unitsGeoJson;
  const latestBasemapRef = React.useRef(basemap);
  latestBasemapRef.current = basemap;
  const latestModelRef = React.useRef(model);
  latestModelRef.current = model;
  const latestPaddingRef = React.useRef(paddingInsets);
  latestPaddingRef.current = paddingInsets;
  const latestHighlightDiffRef = React.useRef(highlightDiffModelPair);
  latestHighlightDiffRef.current = highlightDiffModelPair;

  const [hoverTooltip, setHoverTooltip] = React.useState<{
    x: number;
    y: number;
    unitId: string;
    desa: string;
    category: ScreeningCategory;
    areaHa: number;
  } | null>(null);

  // Initialize MapLibre instance once per pane
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    ensurePmtilesProtocol();
    maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");

    const initPadding = latestPaddingRef.current;
    const t0 = performance.now();
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: el,
        style: buildUnifiedMapStyle(latestBasemapRef.current, { hasLocalPmtiles: true }),
        bounds: STUDY_AREA_BOUNDS,
        fitBoundsOptions: { padding: initPadding },
        attributionControl: false,
        minZoom: 9.2,
        maxZoom: 18,
        dragRotate: true,
        touchZoomRotate: true,
      });
    } catch (err) {
      onMapError?.(
        err instanceof Error
          ? err.message
          : "Gagal menginisialisasi konteks WebGL MapLibre."
      );
      return;
    }

    mapRef.current = map;

    if (showScaleBar) {
      map.addControl(
        new maplibregl.ScaleControl({ maxWidth: 100, unit: "metric" }),
        "bottom-left"
      );
    }

    // Subtle cartographic haloed village labels
    const markers: maplibregl.Marker[] = [];
    const markerEls: HTMLDivElement[] = [];
    const darkInit = BASEMAP_MAP[latestBasemapRef.current].isDark;
    for (const lbl of VILLAGE_LABEL_MARKERS) {
      const tag = document.createElement("div");
      tag.className = darkInit
        ? "pointer-events-none select-none rounded-full bg-[#0E2730]/80 px-2.5 py-0.5 font-sans text-[11.5px] font-bold tracking-tight text-white shadow-xs backdrop-blur-[4px] border border-white/25"
        : "pointer-events-none select-none rounded-full bg-white/90 px-2.5 py-0.5 font-sans text-[11.5px] font-bold tracking-tight text-[#102F3A] shadow-xs backdrop-blur-[4px] border border-[#102F3A]/20";
      tag.textContent = lbl.desa;
      const m = new maplibregl.Marker({ element: tag, anchor: "center" })
        .setLngLat(lbl.coordinates)
        .addTo(map);
      markers.push(m);
      markerEls.push(tag);
    }
    villageMarkerElsRef.current = markerEls;

    const handleLoad = () => {
      if (!mapRef.current) return;
      loadedRef.current = true;
      const activeBm = latestBasemapRef.current;
      const isDarkBm = BASEMAP_MAP[activeBm].isDark;
      const activeModel = latestModelRef.current;

      // 1. Sentinel-2 composite image overlay (above basemap, below screening grid)
      const defaultOverlay =
        imageryOverlays[imageryKey !== "none" ? imageryKey : "s2_2026_rgb"] ??
        Object.values(imageryOverlays)[0];

      if (defaultOverlay) {
        map.addSource("smr-imagery", {
          type: "image",
          url: defaultOverlay.webp_url,
          coordinates: defaultOverlay.maplibre_coordinates,
        });
        map.addLayer({
          id: "smr-imagery-layer",
          type: "raster",
          source: "smr-imagery",
          layout: {
            visibility: imageryKey === "none" ? "none" : "visible",
          },
          paint: {
            "raster-opacity": imageryOpacity / 100,
            "raster-resampling": "nearest",
            "raster-fade-duration": 0,
          },
        });
      }

      // 2. Inverted outside-pilot dim mask + village outer boundary
      map.addSource("smr-outside-mask-src", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "smr-outside-mask",
        type: "fill",
        source: "smr-outside-mask-src",
        paint: {
          "fill-color": isDarkBm
            ? "rgba(10, 26, 33, 0.34)"
            : "rgba(232, 239, 234, 0.24)",
        },
      });

      map.addSource("smr-aoi", {
        type: "geojson",
        data: `/datasets/${datasetVersion}/reference/pilot_aoi.geojson`,
      });
      map.addLayer({
        id: "smr-aoi-outline",
        type: "line",
        source: "smr-aoi",
        paint: {
          "line-color": isDarkBm
            ? "rgba(235, 246, 243, 0.85)"
            : "rgba(16, 47, 58, 0.72)",
          "line-width": 1.5,
          "line-dasharray": [3, 2],
        },
      });

      void loadAoiMask(datasetVersion)
        .then((mask) => {
          if (mask && map.getSource("smr-outside-mask-src")) {
            (map.getSource("smr-outside-mask-src") as GeoJSONSource).setData(mask);
          }
        })
        .catch(() => {});

      // 3. Productive & hydrological reference polygons (lazy-loaded on toggle)
      productiveLoadedRef.current = showProductiveAssets;
      map.addSource("smr-productive", {
        type: "geojson",
        data: showProductiveAssets
          ? `/datasets/${datasetVersion}/reference/productive_assets.geojson`
          : { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "smr-productive-fill",
        type: "fill",
        source: "smr-productive",
        layout: {
          visibility: showProductiveAssets ? "visible" : "none",
        },
        paint: {
          "fill-color": [
            "match",
            ["get", "layer"],
            "lbs_big",
            "#0E8A9E",
            "tambak_rbi",
            "#C99A43",
            "perkebunan_rbi",
            "#8B3A7A",
            "sungai_rbi",
            "#2C6EA3",
            "#5A6570",
          ],
          "fill-opacity": 0.28,
        },
      });
      map.addLayer({
        id: "smr-productive-line",
        type: "line",
        source: "smr-productive",
        layout: {
          visibility: showProductiveAssets ? "visible" : "none",
        },
        paint: {
          "line-color": [
            "match",
            ["get", "layer"],
            "lbs_big",
            "#086777",
            "tambak_rbi",
            "#9A6F18",
            "perkebunan_rbi",
            "#6F2760",
            "sungai_rbi",
            "#1E527D",
            "#3F4852",
          ],
          "line-width": 1.5,
        },
      });

      // 4. Stage 6F.3 150m cross-scale sensitivity overlay (lazy-loaded)
      scaleOverlayLoadedProtocolRef.current = showScaleOverlay ? protocol : null;
      map.addSource("smr-scale-overlay", {
        type: "geojson",
        data: showScaleOverlay
          ? `/datasets/${datasetVersion}/units/150m/${protocol}_overlay.geojson`
          : { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "smr-scale-overlay-line",
        type: "line",
        source: "smr-scale-overlay",
        layout: {
          visibility: showScaleOverlay ? "visible" : "none",
        },
        paint: {
          "line-color": [
            "case",
            ["==", ["get", "smr_stability"], "STABLE_ALL_3"],
            "#195446",
            "#A94343",
          ],
          "line-width": [
            "case",
            ["==", ["get", "smr_stability"], "STABLE_ALL_3"],
            0.6,
            1.5,
          ],
          "line-opacity": 0.85,
        },
      });

      // 5. Decision-unit grid source & layers
      map.addSource("smr-units", {
        type: "geojson",
        promoteId: "unit_id",
        data: latestUnitsRef.current ?? {
          type: "FeatureCollection",
          features: [],
        },
      });

      const unitFilter = buildUnitFilterExpression(desa, activeModel, category);

      map.addLayer({
        id: "smr-units-fill",
        type: "fill",
        source: "smr-units",
        ...(unitFilter ? { filter: unitFilter } : {}),
        layout: {
          visibility: showScreeningGrid && !scenarioPending ? "visible" : "none",
        },
        paint: {
          "fill-color": buildCategoryColorExpression(activeModel),
          "fill-opacity": buildCategoryFillOpacityExpression(
            activeModel,
            gridOpacity,
            isDarkBm
          ),
        },
      });

      map.addLayer({
        id: "smr-units-grid",
        type: "line",
        source: "smr-units",
        ...(unitFilter ? { filter: unitFilter } : {}),
        layout: {
          visibility: showScreeningGrid && !scenarioPending ? "visible" : "none",
        },
        paint: {
          "line-color": buildGridLineColorExpression(activeModel, isDarkBm),
          "line-width": buildGridLineWidthExpression(activeModel),
          "line-opacity": buildGridLineOpacityExpression(activeModel, isDarkBm),
        },
      });

      // Distinct dashed border for Data Belum Cukup (INSUFFICIENT) vs Belum Ditemukan Indikasi
      map.addLayer({
        id: "smr-units-insufficient-outline",
        type: "line",
        source: "smr-units",
        filter: [
          "all",
          ...(unitFilter ? [unitFilter] : []),
          ["==", ["get", activeModel], "INSUFFICIENT"],
        ] as FilterSpecification,
        layout: {
          visibility: showScreeningGrid && !scenarioPending ? "visible" : "none",
        },
        paint: {
          "line-color": isDarkBm ? "#E2E8F0" : "#334155",
          "line-width": ["interpolate", ["linear"], ["zoom"], 10.5, 0.9, 14, 1.5],
          "line-dasharray": [2, 2],
          "line-opacity": 0.9,
        },
      });

      // Disagreement highlight outline (comparison mode)
      const diffPair = latestHighlightDiffRef.current;
      map.addLayer({
        id: "smr-units-diff-outline",
        type: "line",
        source: "smr-units",
        filter: diffPair
          ? buildDisagreementFilterExpression(diffPair[0], diffPair[1])
          : ["==", ["get", "unit_id"], "__none__"],
        layout: {
          visibility: diffPair && showScreeningGrid ? "visible" : "none",
        },
        paint: {
          "line-color": "#F59E0B",
          "line-width": ["interpolate", ["linear"], ["zoom"], 10.5, 1.5, 14, 2.4],
          "line-opacity": 0.96,
        },
      });

      map.addLayer({
        id: "smr-units-hover",
        type: "line",
        source: "smr-units",
        paint: {
          "line-color": isDarkBm ? "#FFFFFF" : "#176B70",
          "line-width": [
            "case",
            ["boolean", ["feature-state", "hover"], false],
            2.4,
            0,
          ],
        },
      });

      // 6. Unmistakable selected-unit highlight stack
      const selFilter: FilterSpecification = [
        "==",
        ["get", "unit_id"],
        selectedUnitId ?? "",
      ];

      map.addLayer({
        id: "smr-units-selected-fill",
        type: "fill",
        source: "smr-units",
        filter: selFilter,
        paint: {
          "fill-color": "#FFFFFF",
          "fill-opacity": 0.16,
        },
      });

      map.addLayer({
        id: "smr-units-selected-shadow",
        type: "line",
        source: "smr-units",
        filter: selFilter,
        paint: {
          "line-color": "#0B1F27",
          "line-width": 7.5,
          "line-opacity": 0.55,
        },
      });

      map.addLayer({
        id: "smr-units-selected-halo",
        type: "line",
        source: "smr-units",
        filter: selFilter,
        paint: {
          "line-color": "#FFFFFF",
          "line-width": 5,
          "line-opacity": 0.98,
        },
      });

      map.addLayer({
        id: "smr-units-selected-outline",
        type: "line",
        source: "smr-units",
        filter: selFilter,
        paint: {
          "line-color": isDarkBm ? "#38E2D7" : "#176B70",
          "line-width": 2.8,
        },
      });

      map.on("mousemove", "smr-units-fill", (ev: MapLayerMouseEvent) => {
        const feat = ev.features?.[0];
        if (!feat) return;
        const uid = String(feat.properties?.unit_id ?? "");
        if (!uid) return;

        map.getCanvas().style.cursor = "pointer";
        if (hoveredIdRef.current && hoveredIdRef.current !== uid) {
          map.setFeatureState(
            { source: "smr-units", id: hoveredIdRef.current },
            { hover: false }
          );
        }
        hoveredIdRef.current = uid;
        map.setFeatureState({ source: "smr-units", id: uid }, { hover: true });

        const catCode = String(
          feat.properties?.[latestModelRef.current] ?? "NO_SIGNAL"
        ) as ScreeningCategory;
        setHoverTooltip({
          x: ev.point.x,
          y: ev.point.y,
          unitId: uid,
          desa: String(feat.properties?.desa ?? ""),
          category: catCode in MAP_CATEGORY_LABELS_ID ? catCode : "NO_SIGNAL",
          areaHa: Number(feat.properties?.area_ha ?? 0),
        });
      });

      map.on("mouseleave", "smr-units-fill", () => {
        map.getCanvas().style.cursor = "";
        if (hoveredIdRef.current) {
          map.setFeatureState(
            { source: "smr-units", id: hoveredIdRef.current },
            { hover: false }
          );
          hoveredIdRef.current = null;
        }
        setHoverTooltip(null);
      });

      map.on("click", "smr-units-fill", (ev: MapLayerMouseEvent) => {
        const feat = ev.features?.[0];
        const uid = feat?.properties?.unit_id;
        if (typeof uid === "string" && uid.length > 0) {
          onSelectRef.current(uid);
        }
      });

      onTileStatusRef.current?.("ready");
      const initMs = Math.round(performance.now() - t0);
      onMapReady?.(initMs, map);
    };

    const handleMove = () => {
      if (applyingSyncRef.current || !onCameraMoveRef.current) return;
      const c = map.getCenter();
      onCameraMoveRef.current({
        center: [c.lng, c.lat],
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      });
    };

    const handleError = (ev: { error?: { message?: string } }) => {
      const msg = String(ev?.error?.message ?? "");
      if (msg && /tile|arcgisonline|network|failed to fetch/i.test(msg)) {
        onTileStatusRef.current?.("error");
      }
      if (msg && !loadedRef.current && !/arcgisonline|tile/i.test(msg)) {
        onMapError?.(msg);
      }
    };

    map.on("load", handleLoad);
    map.on("idle", () => onIdleRef.current?.(true));
    map.on("move", handleMove);
    map.on("error", handleError);

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      selectedMarkerRef.current?.remove();
      selectedMarkerRef.current = null;
      for (const m of markers) m.remove();
      villageMarkerElsRef.current = [];
      loadedRef.current = false;
      mapRef.current = null;
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paneId, datasetVersion]);

  // Switch basemap in-place without recreating MapLibre or resetting state
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    applyBasemapVisibility(map, basemap);
    const isDarkBm = BASEMAP_MAP[basemap].isDark;
    for (const el of villageMarkerElsRef.current) {
      el.className = isDarkBm
        ? "pointer-events-none select-none rounded-full bg-[#0E2730]/80 px-2.5 py-0.5 font-sans text-[11.5px] font-bold tracking-tight text-white shadow-xs backdrop-blur-[4px] border border-white/25"
        : "pointer-events-none select-none rounded-full bg-white/90 px-2.5 py-0.5 font-sans text-[11.5px] font-bold tracking-tight text-[#102F3A] shadow-xs backdrop-blur-[4px] border border-[#102F3A]/20";
    }
    if (basemap === "luring") {
      onTileStatusRef.current?.("ready");
    }
  }, [basemap]);

  // Sync camera from sibling pane in comparison mode
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !syncedCamera) return;
    const c = map.getCenter();
    const same =
      Math.abs(c.lng - syncedCamera.center[0]) < 1e-7 &&
      Math.abs(c.lat - syncedCamera.center[1]) < 1e-7 &&
      Math.abs(map.getZoom() - syncedCamera.zoom) < 1e-5 &&
      Math.abs(map.getBearing() - syncedCamera.bearing) < 1e-4 &&
      Math.abs(map.getPitch() - syncedCamera.pitch) < 1e-4;
    if (same) return;

    applyingSyncRef.current = true;
    map.jumpTo(syncedCamera);
    applyingSyncRef.current = false;
  }, [syncedCamera]);

  // Update GeoJSON data when scale or protocol changes without recreating WebGL context
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current || !unitsGeoJson) return;
    const src = map.getSource("smr-units") as GeoJSONSource | undefined;
    if (src) {
      hoveredIdRef.current = null;
      src.setData(
        unitsGeoJson as unknown as Parameters<GeoJSONSource["setData"]>[0]
      );
    }
  }, [unitsGeoJson]);

  // Lazily load / update scale overlay protocol source only when visible
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const ovSrc = map.getSource("smr-scale-overlay") as GeoJSONSource | undefined;
    if (
      ovSrc &&
      showScaleOverlay &&
      scaleOverlayLoadedProtocolRef.current !== protocol
    ) {
      scaleOverlayLoadedProtocolRef.current = protocol;
      ovSrc.setData(
        `/datasets/${datasetVersion}/units/150m/${protocol}_overlay.geojson`
      );
    }
  }, [datasetVersion, protocol, showScaleOverlay]);

  // Update model expressions, basemap-adaptive grid styling, disagreement highlights & filters
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    if (!map.getLayer("smr-units-fill")) return;

    const isDarkBm = BASEMAP_MAP[basemap].isDark;
    const vis = showScreeningGrid && !scenarioPending ? "visible" : "none";
    const effOpacityPct = highlightDiffModelPair
      ? Math.min(gridOpacity, 36)
      : gridOpacity;

    map.setLayoutProperty("smr-units-fill", "visibility", vis);
    map.setLayoutProperty("smr-units-grid", "visibility", vis);
    map.setLayoutProperty("smr-units-insufficient-outline", "visibility", vis);

    map.setPaintProperty(
      "smr-units-fill",
      "fill-color",
      buildCategoryColorExpression(model)
    );
    map.setPaintProperty(
      "smr-units-fill",
      "fill-opacity",
      buildCategoryFillOpacityExpression(model, effOpacityPct, isDarkBm)
    );
    map.setPaintProperty(
      "smr-units-grid",
      "line-color",
      buildGridLineColorExpression(model, isDarkBm)
    );
    map.setPaintProperty(
      "smr-units-grid",
      "line-width",
      buildGridLineWidthExpression(model)
    );
    map.setPaintProperty(
      "smr-units-grid",
      "line-opacity",
      buildGridLineOpacityExpression(model, isDarkBm)
    );
    map.setPaintProperty(
      "smr-units-insufficient-outline",
      "line-color",
      isDarkBm ? "#E2E8F0" : "#334155"
    );

    const filterExpr = buildUnitFilterExpression(desa, model, category);
    map.setFilter("smr-units-fill", filterExpr);
    map.setFilter("smr-units-grid", filterExpr);
    map.setFilter(
      "smr-units-insufficient-outline",
      [
        "all",
        ...(filterExpr ? [filterExpr] : []),
        ["==", ["get", model], "INSUFFICIENT"],
      ] as FilterSpecification
    );

    if (map.getLayer("smr-units-diff-outline")) {
      if (highlightDiffModelPair && showScreeningGrid) {
        map.setLayoutProperty("smr-units-diff-outline", "visibility", "visible");
        map.setFilter(
          "smr-units-diff-outline",
          buildDisagreementFilterExpression(
            highlightDiffModelPair[0],
            highlightDiffModelPair[1]
          )
        );
      } else {
        map.setLayoutProperty("smr-units-diff-outline", "visibility", "none");
      }
    }

    if (map.getLayer("smr-units-hover")) {
      map.setPaintProperty(
        "smr-units-hover",
        "line-color",
        isDarkBm ? "#FFFFFF" : "#176B70"
      );
    }
    if (map.getLayer("smr-units-selected-outline")) {
      map.setPaintProperty(
        "smr-units-selected-outline",
        "line-color",
        isDarkBm ? "#38E2D7" : "#176B70"
      );
    }
  }, [
    basemap,
    model,
    desa,
    category,
    showScreeningGrid,
    scenarioPending,
    gridOpacity,
    highlightDiffModelPair,
  ]);

  // Update imagery overlay & opacity
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current || !map.getLayer("smr-imagery-layer")) return;

    if (imageryKey === "none") {
      map.setLayoutProperty("smr-imagery-layer", "visibility", "none");
      return;
    }

    const spec = imageryOverlays[imageryKey];
    if (!spec) return;

    const imgSrc = map.getSource("smr-imagery") as ImageSource | undefined;
    if (imgSrc) {
      imgSrc.updateImage({
        url: spec.webp_url,
        coordinates: spec.maplibre_coordinates,
      });
    }
    map.setLayoutProperty("smr-imagery-layer", "visibility", "visible");
    map.setPaintProperty(
      "smr-imagery-layer",
      "raster-opacity",
      imageryOpacity / 100
    );
  }, [imageryKey, imageryOpacity, imageryOverlays]);

  // Update optional overlays visibility & lazy-load productive polygons when enabled
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const prodVis = showProductiveAssets ? "visible" : "none";
    if (showProductiveAssets && !productiveLoadedRef.current) {
      const prodSrc = map.getSource("smr-productive") as GeoJSONSource | undefined;
      if (prodSrc) {
        productiveLoadedRef.current = true;
        prodSrc.setData(
          `/datasets/${datasetVersion}/reference/productive_assets.geojson`
        );
      }
    }
    if (map.getLayer("smr-productive-fill")) {
      map.setLayoutProperty("smr-productive-fill", "visibility", prodVis);
      map.setLayoutProperty("smr-productive-line", "visibility", prodVis);
    }
    if (map.getLayer("smr-scale-overlay-line")) {
      map.setLayoutProperty(
        "smr-scale-overlay-line",
        "visibility",
        showScaleOverlay ? "visible" : "none"
      );
    }
  }, [datasetVersion, showProductiveAssets, showScaleOverlay]);

  // Update selected unit outline + unmistakable centroid beacon marker
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const selFilter: FilterSpecification = [
      "==",
      ["get", "unit_id"],
      selectedUnitId ?? "",
    ];
    for (const lid of [
      "smr-units-selected-fill",
      "smr-units-selected-shadow",
      "smr-units-selected-halo",
      "smr-units-selected-outline",
    ]) {
      if (map.getLayer(lid)) {
        map.setFilter(lid, selFilter);
      }
    }

    selectedMarkerRef.current?.remove();
    selectedMarkerRef.current = null;
    if (selectedUnitId && paneId === "primary" && unitsGeoJson) {
      const feat = unitsGeoJson.features.find(
        (f) => String(f.properties.unit_id ?? f.id) === selectedUnitId
      );
      const bbox = feat?.properties?.bbox_wgs84 as
        | [number, number, number, number]
        | undefined;
      if (bbox && bbox.length === 4) {
        const lng = (bbox[0] + bbox[2]) / 2;
        const lat = (bbox[1] + bbox[3]) / 2;
        const pin = document.createElement("div");
        pin.setAttribute("aria-hidden", "true");
        pin.className =
          "pointer-events-none flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#176B70] shadow-md";
        pin.innerHTML =
          '<span class="h-2 w-2 rounded-full bg-white"></span>';
        selectedMarkerRef.current = new maplibregl.Marker({
          element: pin,
          anchor: "center",
        })
          .setLngLat([lng, lat])
          .addTo(map);
      }
    }
  }, [selectedUnitId, unitsGeoJson, paneId]);

  // Fit bounds when explicit focusBbox changes (respecting active inspector/sheet padding)
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current || paneId !== "primary" || !focusBbox) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pad = latestPaddingRef.current;
    map.fitBounds(
      [
        [focusBbox[0], focusBbox[1]],
        [focusBbox[2], focusBbox[3]],
      ],
      {
        padding: {
          top: pad.top + 16,
          bottom: pad.bottom + 20,
          left: pad.left + 20,
          right: pad.right + 20,
        },
        maxZoom: 14.1,
        duration: prefersReduced ? 0 : 420,
      }
    );
  }, [focusBbox, paneId]);

  // Adjust camera padding smoothly when inspector/sheets open or close while a unit is selected
  const prevPaddingKeyRef = React.useRef("");
  React.useEffect(() => {
    const map = mapRef.current;
    const key = `${paddingInsets.top},${paddingInsets.bottom},${paddingInsets.left},${paddingInsets.right}`;
    if (!prevPaddingKeyRef.current) {
      prevPaddingKeyRef.current = key;
      return;
    }
    if (prevPaddingKeyRef.current === key) return;
    prevPaddingKeyRef.current = key;
    if (!map || !loadedRef.current || paneId !== "primary" || !selectedUnitId) {
      return;
    }
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.easeTo({
      padding: paddingInsets,
      duration: prefersReduced ? 0 : 280,
    });
  }, [paddingInsets, paneId, selectedUnitId]);

  // Fit study area / village bounds on village change or explicit reset
  const prevDesaRef = React.useRef(desa);
  React.useEffect(() => {
    const map = mapRef.current;
    const desaChanged = prevDesaRef.current !== desa;
    prevDesaRef.current = desa;
    if (!map || !loadedRef.current || paneId !== "primary") return;
    if (fitTrigger === 0 && !desaChanged) return;
    const targetBounds =
      desa === "ALL" ? STUDY_AREA_BOUNDS : VILLAGE_CAMERA_BOUNDS[desa];
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.fitBounds(
      [
        [targetBounds[0], targetBounds[1]],
        [targetBounds[2], targetBounds[3]],
      ],
      {
        padding: latestPaddingRef.current,
        bearing: 0,
        pitch: 0,
        duration: prefersReduced ? 0 : 400,
      }
    );
  }, [fitTrigger, desa, paneId]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        ref={containerRef}
        role="region"
        data-testid={`maplibre-pane-${paneId}`}
        aria-label={
          paneId === "primary"
            ? "Peta interaktif unit skrining pesisir Teluk Pakedai"
            : "Panel peta pembanding sinkron"
        }
        className="h-full w-full"
      />
      {hoverTooltip ? (
        <div
          aria-hidden="true"
          style={{
            left: Math.min(hoverTooltip.x + 14, 980),
            top: Math.max(hoverTooltip.y - 44, 72),
          }}
          className="pointer-events-none absolute z-20 rounded-sm border border-ocean/20 bg-white/95 px-2.5 py-1.5 text-[12px] leading-tight text-ink shadow-md"
        >
          <div className="font-semibold text-ink">Desa {hoverTooltip.desa}</div>
          <div className="mt-0.5 text-ink-secondary">
            {MAP_CATEGORY_LABELS_ID[hoverTooltip.category].label} ·{" "}
            {formatAreaHa(hoverTooltip.areaHa)}
          </div>
          <div className="mt-0.5 font-mono text-[10.5px] text-ink-muted">
            {hoverTooltip.unitId}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export interface SmrMapCanvasProps {
  datasetVersion: string;
  basemap: BasemapId;
  unitsGeoJson: UnitsFeatureCollection | null;
  imageryOverlays: Record<string, ImageryOverlaySpec>;
  imageryKey: ImageryLayerKey;
  imageryOpacity: number;
  model: ScreeningModel;
  desa: VillageFilter;
  category: ScreeningCategory | null;
  protocol: ProtocolType;
  showScreeningGrid: boolean;
  scenarioPending?: boolean;
  updatingLabel?: string | null;
  gridOpacity: number;
  showProductiveAssets: boolean;
  showScaleOverlay: boolean;
  selectedUnitId: string | null;
  focusBbox: [number, number, number, number] | null;
  compare: boolean;
  compareTab: CompareTabType;
  compareLayout: CompareLayoutType;
  compareLeftModel: ScreeningModel;
  compareRightModel: ScreeningModel;
  compareLeftImagery: Exclude<ImageryLayerKey, "none">;
  compareRightImagery: Exclude<ImageryLayerKey, "none">;
  highlightDiffOnly: boolean;
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  isMobile: boolean;
  mobileSheetSnap?: "collapsed" | "medium" | "expanded";
  basemapGallerySlot?: React.ReactNode;
  onSelectUnit: (unitId: string) => void;
  onMapError: (message: string) => void;
  onTileStatusChange?: (status: "loading" | "ready" | "error") => void;
  onMapInitMeasured?: (ms: number) => void;
}

export function SmrMapCanvas({
  datasetVersion,
  basemap,
  unitsGeoJson,
  imageryOverlays,
  imageryKey,
  imageryOpacity,
  model,
  desa,
  category,
  protocol,
  showScreeningGrid,
  scenarioPending = false,
  updatingLabel = null,
  gridOpacity,
  showProductiveAssets,
  showScaleOverlay,
  selectedUnitId,
  focusBbox,
  compare,
  compareTab,
  compareLayout,
  compareLeftModel,
  compareRightModel,
  compareLeftImagery,
  compareRightImagery,
  highlightDiffOnly,
  leftPanelOpen,
  rightPanelOpen,
  isMobile,
  mobileSheetSnap = "collapsed",
  basemapGallerySlot,
  onSelectUnit,
  onMapError,
  onTileStatusChange,
  onMapInitMeasured,
}: SmrMapCanvasProps) {
  const wrapperRef = React.useRef<HTMLDivElement | null>(null);
  const primaryMapObjRef = React.useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = React.useState(false);
  const [mapIdle, setMapIdle] = React.useState(false);
  const [mapInitMs, setMapInitMs] = React.useState<number | null>(null);
  const [renderedUnitCount, setRenderedUnitCount] = React.useState(0);
  const [bearing, setBearing] = React.useState(0);
  const [zoomLevel, setZoomLevel] = React.useState(11.4);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [fitTrigger, setFitTrigger] = React.useState(0);
  const [splitPct, setSplitPct] = React.useState(50);
  const [dividerDragging, setDividerDragging] = React.useState(false);
  const [mobileAttrOpen, setMobileAttrOpen] = React.useState(false);

  const [camFromLeft, setCamFromLeft] = React.useState<CameraState | null>(null);
  const [camFromRight, setCamFromRight] = React.useState<CameraState | null>(null);

  const paddingInsets = React.useMemo<MapPaddingInsets>(() => {
    if (isMobile) {
      const bottomPad =
        mobileSheetSnap === "expanded"
          ? 360
          : mobileSheetSnap === "medium"
            ? 340
            : 152;
      return {
        top: compare ? 236 : 88,
        bottom: bottomPad,
        left: 22,
        right: 64,
      };
    }
    if (compare) {
      return { top: 138, bottom: 86, left: 48, right: 48 };
    }
    return {
      top: 86,
      bottom: 52,
      left: leftPanelOpen ? 304 : 44,
      right: rightPanelOpen && selectedUnitId ? 384 : 88,
    };
  }, [
    isMobile,
    mobileSheetSnap,
    compare,
    leftPanelOpen,
    rightPanelOpen,
    selectedUnitId,
  ]);

  React.useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Re-center pilot area cleanly when entering comparison mode so divider spans Kuala Karang & Tanjung Bunga
  const prevCompareRef = React.useRef(compare);
  React.useEffect(() => {
    if (compare && !prevCompareRef.current) {
      setSplitPct(50);
      setFitTrigger((c) => c + 1);
    }
    prevCompareRef.current = compare;
  }, [compare]);

  const handlePrimaryReady = React.useCallback(
    (ms: number, map: maplibregl.Map) => {
      primaryMapObjRef.current = map;
      setMapInitMs(ms);
      setZoomLevel(map.getZoom());
      setMapReady(true);
      onMapInitMeasured?.(ms);
      map.on("idle", () => {
        if (map.getLayer("smr-units-fill")) {
          const uniqueIds = new Set(
            map
              .queryRenderedFeatures({ layers: ["smr-units-fill"] })
              .map((f) => String(f.properties?.unit_id ?? f.id))
          );
          setRenderedUnitCount(uniqueIds.size);
        }
      });
    },
    [onMapInitMeasured]
  );

  const handleZoomIn = () => primaryMapObjRef.current?.zoomIn({ duration: 200 });
  const handleZoomOut = () => primaryMapObjRef.current?.zoomOut({ duration: 200 });
  const handleResetNorth = () =>
    primaryMapObjRef.current?.easeTo({ bearing: 0, pitch: 0, duration: 250 });
  const handleResetView = () => setFitTrigger((c) => c + 1);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if browser blocks fullscreen in embedded context
    }
  };

  const handleLeftCamera = React.useCallback((cam: CameraState) => {
    setBearing(cam.bearing);
    setZoomLevel(cam.zoom);
    setCamFromLeft(cam);
  }, []);

  const handleRightCamera = React.useCallback((cam: CameraState) => {
    setBearing(cam.bearing);
    setZoomLevel(cam.zoom);
    setCamFromRight(cam);
  }, []);

  const updateDividerFromPointer = (clientX: number) => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.round(Math.max(12, Math.min(88, rawPct))));
  };

  const isDualMap = compare && compareTab !== "raw_unavailable";

  const leftModel =
    isDualMap && compareTab === "model" ? compareLeftModel : model;
  const rightModel =
    isDualMap && compareTab === "model" ? compareRightModel : model;

  const leftImagery =
    isDualMap && compareTab === "temporal" ? compareLeftImagery : imageryKey;
  const rightImagery =
    isDualMap && compareTab === "temporal" ? compareRightImagery : imageryKey;

  const highlightPair: [ScreeningModel, ScreeningModel] | null =
    isDualMap && compareTab === "model" && highlightDiffOnly
      ? [compareLeftModel, compareRightModel]
      : null;

  const SHORT_COMPARE_MODEL: Record<ScreeningModel, string> = {
    SMR23: "Gabungan SMR",
    GMW23: "GMW 2023",
    CGMD23: "CGMD 2023",
  };

  const leftShortLabel =
    compareTab === "model"
      ? SHORT_COMPARE_MODEL[leftModel]
      : imageryOverlays[leftImagery]?.label_id ?? leftImagery;
  const rightShortLabel =
    compareTab === "model"
      ? SHORT_COMPARE_MODEL[rightModel]
      : imageryOverlays[rightImagery]?.label_id ?? rightImagery;

  const leftBadge = `Kiri: ${leftShortLabel}`;
  const rightBadge = `Kanan: ${rightShortLabel}`;

  const basemapMeta = BASEMAP_MAP[basemap];
  const attributionLine = `${basemapMeta.attributionShort} · Kajian: Sentinel-2 2025/2026, GMW/CGMD 2023, GMW 2025, BIG/RBI`;

  return (
    <div
      ref={wrapperRef}
      data-testid="smr-map-wrapper"
      data-map-ready={mapReady ? "true" : "false"}
      data-map-idle={mapIdle ? "true" : "false"}
      data-map-init-ms={mapInitMs ?? ""}
      data-rendered-units={renderedUnitCount}
      data-map-zoom={zoomLevel.toFixed(2)}
      data-left-open={leftPanelOpen ? "true" : "false"}
      data-mobile={isMobile ? "true" : "false"}
      className="smr-map-host relative h-full w-full select-none"
      style={{ backgroundColor: basemapMeta.backgroundHex }}
    >
      {compare && compareTab === "raw_unavailable" ? (
        <div className="flex h-full w-full items-center justify-center bg-cloud/95 p-6">
          <div className="max-w-lg">
            <UnavailableDataState
              layerName="Perbandingan Luasan Mangrove Mentah 30 m (Stage 5)"
              reason="Raster mentah 30 m GMW v4 dan CGMD dari Stage 5 tidak disertakan dalam paket penelitian ini. SMR tidak menampilkan grid kategori model sebagai batas tutupan mangrove mentah."
              alternativeNote="Gunakan tab 'Model Keputusan' untuk membandingkan klasifikasi GMW 2023, CGMD 2023, dan SMR per unit spasial, atau tab 'Citra Temporal' untuk komposit Sentinel-2 2025 vs 2026."
            />
          </div>
        </div>
      ) : isDualMap && compareLayout === "side_by_side" ? (
        <div className="grid h-full w-full grid-cols-1 divide-y divide-ocean/25 md:grid-cols-2 md:divide-x md:divide-y-0">
          <div className="relative h-full w-full">
            <SingleMapPane
              paneId="primary"
              datasetVersion={datasetVersion}
              basemap={basemap}
              unitsGeoJson={unitsGeoJson}
              imageryOverlays={imageryOverlays}
              imageryKey={leftImagery}
              imageryOpacity={imageryOpacity}
              model={leftModel}
              desa={desa}
              category={category}
              protocol={protocol}
              showScreeningGrid={showScreeningGrid}
              scenarioPending={scenarioPending}
              gridOpacity={gridOpacity}
              showProductiveAssets={showProductiveAssets}
              showScaleOverlay={showScaleOverlay}
              selectedUnitId={selectedUnitId}
              focusBbox={focusBbox}
              fitTrigger={fitTrigger}
              paddingInsets={paddingInsets}
              highlightDiffModelPair={highlightPair}
              showScaleBar
              onSelectUnit={onSelectUnit}
              onCameraMove={handleLeftCamera}
              syncedCamera={camFromRight}
              onMapReady={handlePrimaryReady}
              onMapError={onMapError}
              onTileStatusChange={onTileStatusChange}
              onIdleChange={setMapIdle}
            />
            <span className="pointer-events-none absolute left-4 top-[148px] z-20 rounded-sm border border-ocean/20 bg-white/95 px-2.5 py-1 text-[12px] font-bold text-ink shadow-sm">
              {leftBadge}
            </span>
          </div>
          <div className="relative h-full w-full">
            <SingleMapPane
              paneId="secondary"
              datasetVersion={datasetVersion}
              basemap={basemap}
              unitsGeoJson={unitsGeoJson}
              imageryOverlays={imageryOverlays}
              imageryKey={rightImagery}
              imageryOpacity={imageryOpacity}
              model={rightModel}
              desa={desa}
              category={category}
              protocol={protocol}
              showScreeningGrid={showScreeningGrid}
              scenarioPending={scenarioPending}
              gridOpacity={gridOpacity}
              showProductiveAssets={showProductiveAssets}
              showScaleOverlay={showScaleOverlay}
              selectedUnitId={selectedUnitId}
              focusBbox={null}
              fitTrigger={0}
              paddingInsets={paddingInsets}
              highlightDiffModelPair={highlightPair}
              onSelectUnit={onSelectUnit}
              onCameraMove={handleRightCamera}
              syncedCamera={camFromLeft}
              onMapError={onMapError}
            />
            <span className="pointer-events-none absolute right-4 top-[148px] z-20 rounded-sm border border-ocean/20 bg-white/95 px-2.5 py-1 text-[12px] font-bold text-ink shadow-sm">
              {rightBadge}
            </span>
          </div>
        </div>
      ) : (
        <div className="relative h-full w-full">
          <SingleMapPane
            paneId="primary"
            datasetVersion={datasetVersion}
            basemap={basemap}
            unitsGeoJson={unitsGeoJson}
            imageryOverlays={imageryOverlays}
            imageryKey={leftImagery}
            imageryOpacity={imageryOpacity}
            model={leftModel}
            desa={desa}
            category={category}
            protocol={protocol}
            showScreeningGrid={showScreeningGrid}
            scenarioPending={scenarioPending}
            gridOpacity={gridOpacity}
            showProductiveAssets={showProductiveAssets}
            showScaleOverlay={showScaleOverlay}
            selectedUnitId={selectedUnitId}
            focusBbox={focusBbox}
            fitTrigger={fitTrigger}
            paddingInsets={paddingInsets}
            highlightDiffModelPair={highlightPair}
            showScaleBar
            onSelectUnit={onSelectUnit}
            onCameraMove={
              isDualMap
                ? handleLeftCamera
                : (cam) => {
                    setBearing(cam.bearing);
                    setZoomLevel(cam.zoom);
                  }
            }
            syncedCamera={isDualMap ? camFromRight : null}
            onMapReady={handlePrimaryReady}
            onMapError={onMapError}
            onTileStatusChange={onTileStatusChange}
            onIdleChange={setMapIdle}
          />

          {isDualMap && compareLayout === "swipe" ? (
            <>
              <div
                style={{ clipPath: `inset(0 0 0 ${splitPct}%)` }}
                className="absolute inset-0 z-10"
              >
                <SingleMapPane
                  paneId="secondary"
                  datasetVersion={datasetVersion}
                  basemap={basemap}
                  unitsGeoJson={unitsGeoJson}
                  imageryOverlays={imageryOverlays}
                  imageryKey={rightImagery}
                  imageryOpacity={imageryOpacity}
                  model={rightModel}
                  desa={desa}
                  category={category}
                  protocol={protocol}
                  showScreeningGrid={showScreeningGrid}
                  scenarioPending={scenarioPending}
                  gridOpacity={gridOpacity}
                  showProductiveAssets={showProductiveAssets}
                  showScaleOverlay={showScaleOverlay}
                  selectedUnitId={selectedUnitId}
                  focusBbox={null}
                  fitTrigger={0}
                  paddingInsets={paddingInsets}
                  highlightDiffModelPair={highlightPair}
                  onSelectUnit={onSelectUnit}
                  onCameraMove={handleRightCamera}
                  syncedCamera={camFromLeft}
                  onMapError={onMapError}
                />
              </div>

              {/* Labels anchored closely to each side of the divider over the map */}
              <div
                style={{ left: `${splitPct}%` }}
                className={cn(
                  "pointer-events-none absolute z-20 -translate-x-full pr-2.5",
                  isMobile ? "top-[262px]" : "top-[148px]"
                )}
              >
                <span className="inline-block max-w-[40vw] truncate rounded-sm border border-white/60 bg-[#102F3A]/90 px-2.5 py-1 text-[11.5px] font-bold text-white shadow-sm backdrop-blur-sm">
                  {leftBadge}
                </span>
              </div>
              <div
                style={{ left: `${splitPct}%` }}
                className={cn(
                  "pointer-events-none absolute z-20 pl-2.5",
                  isMobile ? "top-[262px]" : "top-[148px]"
                )}
              >
                <span className="inline-block max-w-[40vw] truncate rounded-sm border border-white/60 bg-[#176B70]/95 px-2.5 py-1 text-[11.5px] font-bold text-white shadow-sm backdrop-blur-sm">
                  {rightBadge}
                </span>
              </div>

              {/* Draggable visual swipe divider line & 44x44 touch handle */}
              <div
                style={{ left: `${splitPct}%` }}
                className="pointer-events-none absolute inset-y-0 z-20 w-[2.5px] -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgba(16,47,58,0.5)]"
              >
                <button
                  type="button"
                  aria-label="Geser pembagi perbandingan peta"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDividerDragging(true);
                    updateDividerFromPointer(e.clientX);
                  }}
                  onPointerMove={(e) => {
                    if (!dividerDragging) return;
                    updateDividerFromPointer(e.clientX);
                  }}
                  onPointerUp={() => setDividerDragging(false)}
                  onPointerCancel={() => setDividerDragging(false)}
                  className="pointer-events-auto absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center rounded-full border-2 border-white bg-tidal text-[13px] font-bold text-white shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  ↔
                </button>
              </div>

              {/* Accessible keyboard & fine-control swipe slider */}
              <div
                className={cn(
                  "smr-v2-glass-panel pointer-events-auto absolute left-1/2 z-20 flex -translate-x-1/2 flex-col gap-1 rounded-md px-3 py-1.5",
                  isMobile
                    ? "bottom-4 w-[min(88vw,340px)]"
                    : "bottom-10 w-[min(90vw,420px)]"
                )}
              >
                <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold text-ink">
                  <span className="truncate">{leftShortLabel}</span>
                  <span className="shrink-0 font-mono text-tidal-deep">
                    {splitPct}%
                  </span>
                  <span className="truncate">{rightShortLabel}</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={88}
                  step={1}
                  value={splitPct}
                  aria-label="Pembagi geser perbandingan peta kiri dan kanan"
                  onChange={(e) => setSplitPct(Number(e.target.value))}
                  className="h-5 w-full accent-tidal"
                />
              </div>
            </>
          ) : null}
        </div>
      )}

      {updatingLabel ? (
        <div
          role="status"
          data-testid="map-updating-indicator"
          className="smr-v2-glass-bar pointer-events-none fixed left-1/2 top-[116px] z-30 -translate-x-1/2 rounded-full px-3.5 py-1.5 text-[12px] font-semibold text-ink shadow-glass-sm"
        >
          {updatingLabel}
        </div>
      ) : null}

      {/* Desktop Bottom-Right Camera Controls + Basemap Gallery Slot */}
      {!isMobile ? (
        <div
          className={cn(
            "pointer-events-auto fixed bottom-9 z-20 flex flex-col items-end gap-2.5 transition-[right] duration-200",
            rightPanelOpen && selectedUnitId && !compare
              ? "right-[384px]"
              : "right-3"
          )}
        >
          <div className="smr-v2-glass-bar flex flex-col overflow-hidden rounded-md">
            <IconButton
              ariaLabel="Perbesar peta"
              variant="ghost"
              onClick={handleZoomIn}
              className="h-9 w-9 rounded-none border-b border-ocean/10"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <IconButton
              ariaLabel="Perkecil peta"
              variant="ghost"
              onClick={handleZoomOut}
              className="h-9 w-9 rounded-none border-b border-ocean/10"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <IconButton
              ariaLabel="Arahkan kembali ke utara"
              variant="ghost"
              onClick={handleResetNorth}
              className="h-9 w-9 rounded-none border-b border-ocean/10"
            >
              <Compass
                style={{ transform: `rotate(${-bearing}deg)` }}
                className="h-4 w-4 transition-transform"
                aria-hidden="true"
              />
            </IconButton>
            <IconButton
              ariaLabel="Kembalikan tampilan ke seluruh wilayah kajian"
              variant="ghost"
              onClick={handleResetView}
              className="h-9 w-9 rounded-none border-b border-ocean/10"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <IconButton
              ariaLabel={
                isFullscreen
                  ? "Keluar dari layar penuh"
                  : "Buka peta layar penuh"
              }
              variant="ghost"
              onClick={handleToggleFullscreen}
              className="h-9 w-9 rounded-none"
            >
              {isFullscreen ? (
                <Minimize className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Expand className="h-4 w-4" aria-hidden="true" />
              )}
            </IconButton>
          </div>
          {basemapGallerySlot}
        </div>
      ) : null}

      {/* Attribution: Desktop compact bottom-right strip; Mobile collapsible chip above collapsed sheet */}
      {!isMobile ? (
        <div
          className={cn(
            "pointer-events-none fixed bottom-2 z-10 transition-[right] duration-200",
            rightPanelOpen && selectedUnitId && !compare
              ? "right-[384px]"
              : "right-3"
          )}
        >
          <p className="inline-block max-w-[min(62vw,680px)] truncate rounded-xs border border-ocean/15 bg-white/95 px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary shadow-xs backdrop-blur-sm">
            {attributionLine}
          </p>
        </div>
      ) : mobileSheetSnap === "collapsed" && !compare ? (
        <div className="pointer-events-auto fixed bottom-[140px] left-3 z-20">
          <button
            type="button"
            onClick={() => setMobileAttrOpen((v) => !v)}
            aria-expanded={mobileAttrOpen}
            className="rounded-xs border border-ocean/15 bg-white/90 px-2 py-1 text-[11px] font-semibold text-ink shadow-xs backdrop-blur-sm"
          >
            {basemap === "luring" ? "© OSM · Sumber" : "© Esri · Sumber"}
          </button>
          {mobileAttrOpen ? (
            <div className="mt-1.5 max-w-[260px] rounded-sm border border-ocean/15 bg-white/95 p-2 text-[11px] leading-snug text-ink-secondary shadow-md backdrop-blur-md">
              {attributionLine}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
