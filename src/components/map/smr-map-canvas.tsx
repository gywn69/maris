"use client";

import * as React from "react";
import * as maplibregl from "maplibre-gl";
import type {
  FilterSpecification,
  GeoJSONSource,
  ImageSource,
  MapLayerMouseEvent,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Compass,
  Expand,
  Minimize,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import { IconButton } from "@/components/ui/button";
import { UnavailableDataState } from "@/components/ui/states";
import { formatAreaHa } from "@/lib/formatters";
import {
  buildCategoryColorExpression,
  buildCategoryFillOpacityExpression,
  buildUnitFilterExpression,
  createOfflineMapStyle,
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
  MODEL_LABELS_ID,
  SCREENING_CATEGORIES,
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

interface CameraState {
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
}

interface SinglePaneProps {
  paneId: "primary" | "secondary";
  datasetVersion: string;
  unitsGeoJson: UnitsFeatureCollection | null;
  imageryOverlays: Record<string, ImageryOverlaySpec>;
  imageryKey: ImageryLayerKey;
  imageryOpacity: number;
  model: ScreeningModel;
  desa: VillageFilter;
  category: ScreeningCategory | null;
  protocol: ProtocolType;
  showScreeningGrid: boolean;
  gridOpacity: number;
  showProductiveAssets: boolean;
  showScaleOverlay: boolean;
  selectedUnitId: string | null;
  focusBbox: [number, number, number, number] | null;
  fitTrigger: number;
  leftInsetPx: number;
  rightInsetPx: number;
  showScaleBar?: boolean;
  onSelectUnit: (unitId: string) => void;
  onCameraMove?: (cam: CameraState) => void;
  syncedCamera?: CameraState | null;
  onMapReady?: (initMs: number, map: maplibregl.Map) => void;
  onMapError?: (message: string) => void;
}

function SingleMapPane({
  paneId,
  datasetVersion,
  unitsGeoJson,
  imageryOverlays,
  imageryKey,
  imageryOpacity,
  model,
  desa,
  category,
  protocol,
  showScreeningGrid,
  gridOpacity,
  showProductiveAssets,
  showScaleOverlay,
  selectedUnitId,
  focusBbox,
  fitTrigger,
  leftInsetPx,
  rightInsetPx,
  showScaleBar = false,
  onSelectUnit,
  onCameraMove,
  syncedCamera,
  onMapReady,
  onMapError,
}: SinglePaneProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<maplibregl.Map | null>(null);
  const loadedRef = React.useRef(false);
  const hoveredIdRef = React.useRef<string | null>(null);
  const applyingSyncRef = React.useRef(false);
  const productiveLoadedRef = React.useRef(false);
  const scaleOverlayLoadedProtocolRef = React.useRef<ProtocolType | null>(null);

  const onSelectRef = React.useRef(onSelectUnit);
  onSelectRef.current = onSelectUnit;
  const onCameraMoveRef = React.useRef(onCameraMove);
  onCameraMoveRef.current = onCameraMove;

  const latestUnitsRef = React.useRef(unitsGeoJson);
  latestUnitsRef.current = unitsGeoJson;

  const [hoverTooltip, setHoverTooltip] = React.useState<{
    x: number;
    y: number;
    unitId: string;
    desa: string;
    categoryLabel: string;
    areaHa: number;
  } | null>(null);

  const activeModelRef = React.useRef(model);
  activeModelRef.current = model;

  // Initialize MapLibre instance once per pane
  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");

    const isNarrowViewport = el.clientWidth < 1024;
    const initPadding = isNarrowViewport
      ? { top: 232, bottom: 72, left: 18, right: 64 }
      : { top: 140, bottom: 56, left: leftInsetPx, right: rightInsetPx };

    const t0 = performance.now();
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: el,
        style: createOfflineMapStyle(),
        bounds: STUDY_AREA_BOUNDS,
        fitBoundsOptions: {
          padding: initPadding,
        },
        attributionControl: false,
        minZoom: 9.5,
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
        new maplibregl.ScaleControl({ maxWidth: 110, unit: "metric" }),
        "bottom-left"
      );
    }

    const markers: maplibregl.Marker[] = [];
    for (const lbl of VILLAGE_LABEL_MARKERS) {
      const tag = document.createElement("div");
      tag.className =
        "pointer-events-none select-none rounded-xs bg-white/78 px-2 py-0.5 font-sans text-[12px] font-bold tracking-tight text-[#102F3A] shadow-sm border border-[#102F3A]/15";
      tag.textContent = lbl.desa;
      const m = new maplibregl.Marker({ element: tag, anchor: "center" })
        .setLngLat(lbl.coordinates)
        .addTo(map);
      markers.push(m);
    }

    const handleLoad = () => {
      if (!mapRef.current) return;
      loadedRef.current = true;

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

      // Productive & hydrological reference polygons (lazy-loaded on toggle to save initial transfer & parsing)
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
          "line-width": 1.6,
        },
      });

      // Stage 6F.3 150m cross-scale sensitivity overlay (lazy-loaded when toggled on)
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

      // Decision-unit grid source & layers
      map.addSource("smr-units", {
        type: "geojson",
        promoteId: "unit_id",
        data: latestUnitsRef.current ?? {
          type: "FeatureCollection",
          features: [],
        },
      });

      const unitFilter = buildUnitFilterExpression(desa, model, category);

      map.addLayer({
        id: "smr-units-fill",
        type: "fill",
        source: "smr-units",
        ...(unitFilter ? { filter: unitFilter } : {}),
        layout: {
          visibility: showScreeningGrid ? "visible" : "none",
        },
        paint: {
          "fill-color": buildCategoryColorExpression(model),
          "fill-opacity": buildCategoryFillOpacityExpression(model, gridOpacity),
        },
      });

      map.addLayer({
        id: "smr-units-grid",
        type: "line",
        source: "smr-units",
        ...(unitFilter ? { filter: unitFilter } : {}),
        layout: {
          visibility: showScreeningGrid ? "visible" : "none",
        },
        paint: {
          "line-color": [
            "match",
            ["get", model],
            "ASSET_REVIEW",
            "#732424",
            "#102F3A",
          ],
          "line-width": [
            "match",
            ["get", model],
            "ASSET_REVIEW",
            1.25,
            0.6,
          ],
          "line-opacity": [
            "match",
            ["get", model],
            "ASSET_REVIEW",
            0.9,
            0.35,
          ],
        },
      });

      map.addLayer({
        id: "smr-units-hover",
        type: "line",
        source: "smr-units",
        paint: {
          "line-color": "#176B70",
          "line-width": [
            "case",
            ["boolean", ["feature-state", "hover"], false],
            2.4,
            0,
          ],
        },
      });

      const selFilter: FilterSpecification = [
        "==",
        ["get", "unit_id"],
        selectedUnitId ?? "",
      ];

      map.addLayer({
        id: "smr-units-selected-halo",
        type: "line",
        source: "smr-units",
        filter: selFilter,
        paint: {
          "line-color": "#ffffff",
          "line-width": 5,
          "line-opacity": 0.95,
        },
      });

      map.addLayer({
        id: "smr-units-selected-outline",
        type: "line",
        source: "smr-units",
        filter: selFilter,
        paint: {
          "line-color": "#102F3A",
          "line-width": 2.8,
        },
      });

      // Village outer boundary stroke on top for crisp geographic orientation
      map.addSource("smr-aoi", {
        type: "geojson",
        data: `/datasets/${datasetVersion}/reference/pilot_aoi.geojson`,
      });
      map.addLayer({
        id: "smr-aoi-outline",
        type: "line",
        source: "smr-aoi",
        paint: {
          "line-color": "#102F3A",
          "line-width": 1.4,
          "line-opacity": 0.6,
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
          feat.properties?.[activeModelRef.current] ?? "NO_SIGNAL"
        ) as ScreeningCategory;
        const catMeta = SCREENING_CATEGORIES[catCode];
        setHoverTooltip({
          x: ev.point.x,
          y: ev.point.y,
          unitId: uid,
          desa: String(feat.properties?.desa ?? ""),
          categoryLabel: catMeta ? catMeta.shortLabelId : catCode,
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
      if (ev?.error?.message && !loadedRef.current) {
        onMapError?.(ev.error.message);
      }
    };

    map.on("load", handleLoad);
    map.on("move", handleMove);
    map.on("error", handleError);

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      for (const m of markers) m.remove();
      loadedRef.current = false;
      mapRef.current = null;
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paneId, datasetVersion]);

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

  // Update model color expression, village/category filter, visibility & grid opacity
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    if (!map.getLayer("smr-units-fill")) return;

    const vis = showScreeningGrid ? "visible" : "none";
    map.setLayoutProperty("smr-units-fill", "visibility", vis);
    map.setLayoutProperty("smr-units-grid", "visibility", vis);
    map.setPaintProperty("smr-units-fill", "fill-color", buildCategoryColorExpression(model));
    map.setPaintProperty(
      "smr-units-fill",
      "fill-opacity",
      buildCategoryFillOpacityExpression(model, gridOpacity)
    );
    map.setPaintProperty("smr-units-grid", "line-color", [
      "match",
      ["get", model],
      "ASSET_REVIEW",
      "#732424",
      "#102F3A",
    ]);
    map.setPaintProperty("smr-units-grid", "line-width", [
      "match",
      ["get", model],
      "ASSET_REVIEW",
      1.25,
      0.6,
    ]);
    map.setPaintProperty("smr-units-grid", "line-opacity", [
      "match",
      ["get", model],
      "ASSET_REVIEW",
      0.9,
      0.35,
    ]);

    const filterExpr = buildUnitFilterExpression(desa, model, category);
    map.setFilter("smr-units-fill", filterExpr);
    map.setFilter("smr-units-grid", filterExpr);
  }, [model, desa, category, showScreeningGrid, gridOpacity]);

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
    map.setPaintProperty("smr-imagery-layer", "raster-opacity", imageryOpacity / 100);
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
        prodSrc.setData(`/datasets/${datasetVersion}/reference/productive_assets.geojson`);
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

  // Update selected unit outline filter
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const selFilter: FilterSpecification = [
      "==",
      ["get", "unit_id"],
      selectedUnitId ?? "",
    ];
    if (map.getLayer("smr-units-selected-halo")) {
      map.setFilter("smr-units-selected-halo", selFilter);
      map.setFilter("smr-units-selected-outline", selFilter);
    }
  }, [selectedUnitId]);

  // Fit bounds when village changes or explicit focusBbox / reset is requested
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current || paneId !== "primary") return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (focusBbox) {
      const narrow = map.getContainer().clientWidth < 1024;
      map.fitBounds(
        [
          [focusBbox[0], focusBbox[1]],
          [focusBbox[2], focusBbox[3]],
        ],
        {
          padding: narrow
            ? { top: 236, bottom: 90, left: 28, right: 68 }
            : {
                top: 160,
                bottom: 90,
                left: leftInsetPx + 40,
                right: rightInsetPx + 40,
              },
          maxZoom: 14.8,
          duration: prefersReduced ? 0 : 450,
        }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusBbox]);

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
    const narrow = map.getContainer().clientWidth < 1024;
    map.fitBounds(
      [
        [targetBounds[0], targetBounds[1]],
        [targetBounds[2], targetBounds[3]],
      ],
      {
        padding: narrow
          ? { top: 232, bottom: 72, left: 18, right: 64 }
          : {
              top: 140,
              bottom: 56,
              left: leftInsetPx,
              right: rightInsetPx,
            },
        bearing: 0,
        pitch: 0,
        duration: prefersReduced ? 0 : 400,
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitTrigger, desa]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        ref={containerRef}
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
            top: Math.max(hoverTooltip.y - 44, 96),
          }}
          className="pointer-events-none absolute z-20 rounded-sm border border-ocean/20 bg-white/95 px-2.5 py-1.5 text-[12px] leading-tight text-ink shadow-md"
        >
          <div className="font-mono font-medium text-ink">{hoverTooltip.unitId}</div>
          <div className="mt-0.5 text-ink-secondary">
            {hoverTooltip.desa} · {hoverTooltip.categoryLabel} ·{" "}
            {formatAreaHa(hoverTooltip.areaHa)}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export interface SmrMapCanvasProps {
  datasetVersion: string;
  unitsGeoJson: UnitsFeatureCollection | null;
  imageryOverlays: Record<string, ImageryOverlaySpec>;
  imageryKey: ImageryLayerKey;
  imageryOpacity: number;
  model: ScreeningModel;
  desa: VillageFilter;
  category: ScreeningCategory | null;
  protocol: ProtocolType;
  showScreeningGrid: boolean;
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
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  onSelectUnit: (unitId: string) => void;
  onMapError: (message: string) => void;
  onMapInitMeasured?: (ms: number) => void;
}

export function SmrMapCanvas({
  datasetVersion,
  unitsGeoJson,
  imageryOverlays,
  imageryKey,
  imageryOpacity,
  model,
  desa,
  category,
  protocol,
  showScreeningGrid,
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
  leftPanelOpen,
  rightPanelOpen,
  onSelectUnit,
  onMapError,
  onMapInitMeasured,
}: SmrMapCanvasProps) {
  const wrapperRef = React.useRef<HTMLDivElement | null>(null);
  const primaryMapObjRef = React.useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = React.useState(false);
  const [mapInitMs, setMapInitMs] = React.useState<number | null>(null);
  const [renderedUnitCount, setRenderedUnitCount] = React.useState(0);
  const [bearing, setBearing] = React.useState(0);
  const [zoomLevel, setZoomLevel] = React.useState(11.4);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [fitTrigger, setFitTrigger] = React.useState(0);
  const [splitPct, setSplitPct] = React.useState(50);

  const [camFromLeft, setCamFromLeft] = React.useState<CameraState | null>(null);
  const [camFromRight, setCamFromRight] = React.useState<CameraState | null>(null);

  const leftInsetPx = leftPanelOpen ? 336 : 36;
  const rightInsetPx = rightPanelOpen ? 392 : 36;

  React.useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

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

  const isDualMap = compare && compareTab !== "raw_unavailable";

  const leftModel = isDualMap && compareTab === "model" ? compareLeftModel : model;
  const rightModel = isDualMap && compareTab === "model" ? compareRightModel : model;

  const leftImagery =
    isDualMap && compareTab === "temporal" ? compareLeftImagery : imageryKey;
  const rightImagery =
    isDualMap && compareTab === "temporal" ? compareRightImagery : imageryKey;

  const leftBadge =
    compareTab === "model"
      ? `Kiri: ${MODEL_LABELS_ID[leftModel].label}`
      : `Kiri: ${imageryOverlays[leftImagery]?.label_id ?? leftImagery}`;
  const rightBadge =
    compareTab === "model"
      ? `Kanan: ${MODEL_LABELS_ID[rightModel].label}`
      : `Kanan: ${imageryOverlays[rightImagery]?.label_id ?? rightImagery}`;

  return (
    <div
      ref={wrapperRef}
      data-testid="smr-map-wrapper"
      data-map-ready={mapReady ? "true" : "false"}
      data-map-init-ms={mapInitMs ?? ""}
      data-rendered-units={renderedUnitCount}
      data-map-zoom={zoomLevel.toFixed(2)}
      data-left-open={leftPanelOpen ? "true" : "false"}
      className="relative h-full w-full select-none bg-[#d4e6e2]"
    >
      {compare && compareTab === "raw_unavailable" ? (
        <div className="flex h-full w-full items-center justify-center p-6">
          <div className="max-w-lg">
            <UnavailableDataState
              layerName="Perbandingan Luasan Mangrove Mentah 30 m (Stage 5)"
              reason="Raster mentah 30 m GMW v4 dan CGMD dari Stage 5 tidak disertakan dalam paket penelitian ini. SMR tidak menampilkan grid kategori model sebagai batas tutupan mangrove mentah."
              alternativeNote="Gunakan tab 'Perbandingan Model Keputusan' untuk membandingkan klasifikasi GMW 2023, CGMD 2023, dan SMR per unit spasial, atau tab 'Perbandingan Citra Temporal' untuk komposit Sentinel-2 2025 vs 2026."
            />
          </div>
        </div>
      ) : isDualMap && compareLayout === "side_by_side" ? (
        <div className="grid h-full w-full grid-cols-1 divide-y divide-ocean/25 md:grid-cols-2 md:divide-x md:divide-y-0">
          <div className="relative h-full w-full">
            <SingleMapPane
              paneId="primary"
              datasetVersion={datasetVersion}
              unitsGeoJson={unitsGeoJson}
              imageryOverlays={imageryOverlays}
              imageryKey={leftImagery}
              imageryOpacity={imageryOpacity}
              model={leftModel}
              desa={desa}
              category={category}
              protocol={protocol}
              showScreeningGrid={showScreeningGrid}
              gridOpacity={gridOpacity}
              showProductiveAssets={showProductiveAssets}
              showScaleOverlay={showScaleOverlay}
              selectedUnitId={selectedUnitId}
              focusBbox={focusBbox}
              fitTrigger={fitTrigger}
              leftInsetPx={leftInsetPx}
              rightInsetPx={24}
              showScaleBar
              onSelectUnit={onSelectUnit}
              onCameraMove={handleLeftCamera}
              syncedCamera={camFromRight}
              onMapReady={handlePrimaryReady}
              onMapError={onMapError}
            />
            <span className="pointer-events-none absolute bottom-12 left-4 z-20 rounded-xs border border-ocean/20 bg-white/92 px-2.5 py-1 text-[12px] font-bold text-ink shadow-sm">
              {leftBadge}
            </span>
          </div>
          <div className="relative h-full w-full">
            <SingleMapPane
              paneId="secondary"
              datasetVersion={datasetVersion}
              unitsGeoJson={unitsGeoJson}
              imageryOverlays={imageryOverlays}
              imageryKey={rightImagery}
              imageryOpacity={imageryOpacity}
              model={rightModel}
              desa={desa}
              category={category}
              protocol={protocol}
              showScreeningGrid={showScreeningGrid}
              gridOpacity={gridOpacity}
              showProductiveAssets={showProductiveAssets}
              showScaleOverlay={showScaleOverlay}
              selectedUnitId={selectedUnitId}
              focusBbox={null}
              fitTrigger={0}
              leftInsetPx={24}
              rightInsetPx={rightInsetPx}
              onSelectUnit={onSelectUnit}
              onCameraMove={handleRightCamera}
              syncedCamera={camFromLeft}
              onMapError={onMapError}
            />
            <span className="pointer-events-none absolute bottom-12 right-4 z-20 rounded-xs border border-ocean/20 bg-white/92 px-2.5 py-1 text-[12px] font-bold text-ink shadow-sm">
              {rightBadge}
            </span>
          </div>
        </div>
      ) : (
        <div className="relative h-full w-full">
          <SingleMapPane
            paneId="primary"
            datasetVersion={datasetVersion}
            unitsGeoJson={unitsGeoJson}
            imageryOverlays={imageryOverlays}
            imageryKey={leftImagery}
            imageryOpacity={imageryOpacity}
            model={leftModel}
            desa={desa}
            category={category}
            protocol={protocol}
            showScreeningGrid={showScreeningGrid}
            gridOpacity={gridOpacity}
            showProductiveAssets={showProductiveAssets}
            showScaleOverlay={showScaleOverlay}
            selectedUnitId={selectedUnitId}
            focusBbox={focusBbox}
            fitTrigger={fitTrigger}
            leftInsetPx={leftInsetPx}
            rightInsetPx={rightInsetPx}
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
                  unitsGeoJson={unitsGeoJson}
                  imageryOverlays={imageryOverlays}
                  imageryKey={rightImagery}
                  imageryOpacity={imageryOpacity}
                  model={rightModel}
                  desa={desa}
                  category={category}
                  protocol={protocol}
                  showScreeningGrid={showScreeningGrid}
                  gridOpacity={gridOpacity}
                  showProductiveAssets={showProductiveAssets}
                  showScaleOverlay={showScaleOverlay}
                  selectedUnitId={selectedUnitId}
                  focusBbox={null}
                  fitTrigger={0}
                  leftInsetPx={leftInsetPx}
                  rightInsetPx={rightInsetPx}
                  onSelectUnit={onSelectUnit}
                  onCameraMove={handleRightCamera}
                  syncedCamera={camFromLeft}
                  onMapError={onMapError}
                />
              </div>

              {/* Visual swipe divider line & handle */}
              <div
                aria-hidden="true"
                style={{ left: `${splitPct}%` }}
                className="pointer-events-none absolute inset-y-0 z-20 w-[2.5px] -translate-x-1/2 bg-ocean shadow-[0_0_0_1px_rgba(255,255,255,0.85)]"
              >
                <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-tidal text-[12px] font-bold text-white shadow-md">
                  ↔
                </div>
              </div>

              {/* Accessible keyboard & pointer swipe slider */}
              <div className="pointer-events-auto absolute bottom-12 left-1/2 z-20 flex w-[min(90vw,440px)] -translate-x-1/2 flex-col gap-1 rounded-md border border-white/80 bg-white/92 px-3.5 py-2 shadow-glass-md backdrop-blur-md">
                <div className="flex items-center justify-between gap-2 text-[12px] font-bold text-ink">
                  <span className="truncate">{leftBadge}</span>
                  <span className="font-mono text-ink-secondary">{splitPct}%</span>
                  <span className="truncate">{rightBadge}</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={92}
                  step={1}
                  value={splitPct}
                  aria-label="Pembagi geser perbandingan peta kiri dan kanan"
                  onChange={(e) => setSplitPct(Number(e.target.value))}
                  className="h-6 w-full accent-tidal"
                />
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* Floating Map Camera Controls (Zoom, Reset View, Compass, Fullscreen) */}
      <div
        className={cn(
          "pointer-events-auto absolute bottom-16 right-3 z-20 flex flex-col gap-1.5 lg:bottom-auto lg:right-auto",
          compare ? "lg:top-[356px]" : "lg:top-[206px] xl:top-[152px]",
          leftPanelOpen ? "lg:left-[352px] xl:left-[372px]" : "lg:left-4"
        )}
      >
        <IconButton
          ariaLabel="Perbesar peta"
          variant="glass"
          onClick={handleZoomIn}
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
        </IconButton>
        <IconButton
          ariaLabel="Perkecil peta"
          variant="glass"
          onClick={handleZoomOut}
        >
          <Minus className="h-5 w-5" aria-hidden="true" />
        </IconButton>
        <IconButton
          ariaLabel="Arahkan kembali ke utara"
          variant="glass"
          onClick={handleResetNorth}
        >
          <Compass
            style={{ transform: `rotate(${-bearing}deg)` }}
            className="h-5 w-5 transition-transform"
            aria-hidden="true"
          />
        </IconButton>
        <IconButton
          ariaLabel="Kembalikan tampilan ke seluruh wilayah kajian"
          variant="glass"
          onClick={handleResetView}
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </IconButton>
        <IconButton
          ariaLabel={isFullscreen ? "Keluar dari layar penuh" : "Buka peta layar penuh"}
          variant="glass"
          onClick={handleToggleFullscreen}
        >
          {isFullscreen ? (
            <Minimize className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Expand className="h-4 w-4" aria-hidden="true" />
          )}
        </IconButton>
      </div>

      {/* Required Map Attribution (Small, Legible, Never Obscured; No Global Footer Bar) */}
      <div
        className={cn(
          "pointer-events-none absolute bottom-1.5 z-20 px-2",
          leftPanelOpen ? "left-2 lg:left-[350px] xl:left-[366px]" : "left-28"
        )}
      >
        <p className="inline-block rounded-xs border border-ocean/15 bg-white/88 px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary shadow-sm backdrop-blur-sm">
          Citra Sentinel-2 2025/2026 komposit 10 m (dipotong pada wilayah kajian) · GMW/CGMD 2023 · GMW 2025 · BIG/RBI · Luas otoritatif EPSG:32749
        </p>
      </div>
    </div>
  );
}
