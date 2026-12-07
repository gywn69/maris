"use client";

import * as React from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import type {
  FilterSpecification,
  GeoJSONSource,
  ImageSource,
  MapLayerMouseEvent,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Download,
  Eye,
  GitCompare,
  Layers,
  Map as MapIcon,
  Menu,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  applyBasemapVisibility,
  BASEMAP_MAP,
  buildInvertedAoiMask,
  buildUnifiedPrototypeStyle,
  type BasemapId,
} from "@/components/ux-v2-prototype/basemap-config";
import { BasemapGallery } from "@/components/ux-v2-prototype/basemap-gallery";
import { LocationInspector } from "@/components/ux-v2-prototype/location-inspector";
import {
  MobileSnapSheet,
  type SheetSnap,
} from "@/components/ux-v2-prototype/mobile-snap-sheet";
import { formatAreaHa, formatNumberId } from "@/lib/formatters";
import {
  buildCategoryColorExpression,
  buildUnitFilterExpression,
  detectWebglSupport,
  STUDY_AREA_BOUNDS,
  VILLAGE_CAMERA_BOUNDS,
  VILLAGE_LABEL_MARKERS,
} from "@/lib/geo/map-style";
import {
  MODEL_LABELS_ID,
  SCREENING_CATEGORIES,
  type ProtocolType,
  type ScaleMeters,
  type ScreeningCategory,
  type ScreeningModel,
  type VillageFilter,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";

interface ImageryOverlaySpec {
  id: string;
  webp_url: string;
  maplibre_coordinates: [
    [number, number],
    [number, number],
    [number, number],
    [number, number],
  ];
}

interface UnitsFeatureCollection {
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

interface WebgisV2PrototypeProps {
  datasetVersion: string;
  imageryOverlays: Record<string, ImageryOverlaySpec>;
}

const ORDERED_CATEGORIES: readonly ScreeningCategory[] = [
  "ASSET_REVIEW",
  "HABITAT_REVIEW",
  "WEAK_REVIEW",
  "INSUFFICIENT",
  "NO_SIGNAL",
];

const SHORT_MODEL_LABELS: Record<ScreeningModel, string> = {
  SMR23: "Gabungan SMR",
  GMW23: "GMW 2023",
  CGMD23: "CGMD 2023",
};

const QUICK_SEARCH_PRESETS = [
  {
    type: "unit" as const,
    id: "TB_300_980_33197",
    title: "Contoh lokasi prioritas aset",
    subtitle: "Desa Tanjung Bunga · 9,00 ha · TB_300_980_33197",
  },
  {
    type: "village" as const,
    village: "Tanjung Bunga" as const,
    title: "Desa Tanjung Bunga",
    subtitle: "501 petak skrining · 3.946,50 ha",
  },
  {
    type: "village" as const,
    village: "Kuala Karang" as const,
    title: "Desa Kuala Karang",
    subtitle: "291 petak skrining · 2.235,17 ha",
  },
];

function CategoryLegendIcon({ category }: { category: ScreeningCategory }) {
  const meta = SCREENING_CATEGORIES[category];
  if (category === "ASSET_REVIEW") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px]"
        style={{ backgroundColor: meta.swatchHex }}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-white" />
      </span>
    );
  }
  if (category === "HABITAT_REVIEW") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px]"
        style={{ backgroundColor: meta.swatchHex }}
      >
        <span className="h-2 w-0.5 rounded-full bg-white" />
      </span>
    );
  }
  if (category === "WEAK_REVIEW") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px]"
        style={{ backgroundColor: meta.swatchHex }}
      >
        <span className="h-0.5 w-2 rounded-full bg-white" />
      </span>
    );
  }
  if (category === "INSUFFICIENT") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px]"
        style={{ backgroundColor: meta.swatchHex }}
      >
        <span className="h-1.5 w-1.5 rotate-45 bg-white" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-3.5 w-3.5 shrink-0 rounded-[3px] border"
      style={{
        backgroundColor: meta.swatchHex,
        borderColor: meta.borderHex ?? "#6E827E",
      }}
    />
  );
}

export function WebgisV2Prototype({
  datasetVersion,
  imageryOverlays,
}: WebgisV2PrototypeProps) {
  const [isMobile, setIsMobile] = React.useState(false);
  const [webglReady, setWebglReady] = React.useState(true);

  // Core map & screening state
  const [basemap, setBasemap] = React.useState<BasemapId>("satelit");
  const [galleryOpen, setGalleryOpen] = React.useState(false);
  const [tileStatus, setTileStatus] = React.useState<"loading" | "ready" | "error">("loading");
  const [mapIdle, setMapIdle] = React.useState(false);
  const [primaryMapReady, setPrimaryMapReady] = React.useState(false);

  const [scale, setScale] = React.useState<ScaleMeters>(300);
  const [protocol, setProtocol] = React.useState<ProtocolType>("absolute");
  const [model, setModel] = React.useState<ScreeningModel>("SMR23");
  const [desa, setDesa] = React.useState<VillageFilter>("ALL");
  const [categoryFilter, setCategoryFilter] = React.useState<ScreeningCategory | null>(null);
  const [selectedUnitId, setSelectedUnitId] = React.useState<string | null>(null);

  // Layers & panels
  const [leftRailOpen, setLeftRailOpen] = React.useState(true);
  const [analysisPopoverOpen, setAnalysisPopoverOpen] = React.useState(false);
  const [displayPopoverOpen, setDisplayPopoverOpen] = React.useState(false);
  const [opaqueGlass, setOpaqueGlass] = React.useState(false);
  const [showS2Imagery, setShowS2Imagery] = React.useState(false);
  const [imageryOpacity, setImageryOpacity] = React.useState(82);
  const [showAssets, setShowAssets] = React.useState(false);
  const [gridOpacity, setGridOpacity] = React.useState(72);

  // Compare mode state
  const [compareOpen, setCompareOpen] = React.useState(false);
  const [compareMode, setCompareMode] = React.useState<"model" | "imagery">("model");
  const [compareLeftModel, setCompareLeftModel] = React.useState<ScreeningModel>("SMR23");
  const [compareRightModel, setCompareRightModel] = React.useState<ScreeningModel>("CGMD23");
  const [compareSplitPct, setCompareSplitPct] = React.useState(52);
  const [compareDragActive, setCompareDragActive] = React.useState(false);

  // Mobile sheet state
  const [sheetSnap, setSheetSnap] = React.useState<SheetSnap>("collapsed");
  const [mobileSheetMode, setMobileSheetMode] = React.useState<
    "summary" | "location" | "layers" | "basemap" | "filters"
  >("summary");
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [mobileAttrOpen, setMobileAttrOpen] = React.useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchFocused, setSearchFocused] = React.useState(false);

  // Data state (zero-count-safe loading)
  const [unitsGeoJson, setUnitsGeoJson] = React.useState<UnitsFeatureCollection | null>(null);
  const [unitsLoading, setUnitsLoading] = React.useState(true);
  const [simulatedLoading, setSimulatedLoading] = React.useState(false);
  const [unitsError, setUnitsError] = React.useState<string | null>(null);
  const [unitDetail, setUnitDetail] = React.useState<Record<string, unknown> | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [detailError, setDetailError] = React.useState<string | null>(null);
  const [detailReloadTick, setDetailReloadTick] = React.useState(0);

  // Hover tooltip state
  const [hoverInfo, setHoverInfo] = React.useState<{
    x: number;
    y: number;
    desa: string;
    category: ScreeningCategory;
    areaHa: number;
  } | null>(null);

  // Map refs
  const primaryContainerRef = React.useRef<HTMLDivElement | null>(null);
  const secondaryContainerRef = React.useRef<HTMLDivElement | null>(null);
  const compareWrapRef = React.useRef<HTMLDivElement | null>(null);
  const primaryMapRef = React.useRef<maplibregl.Map | null>(null);
  const secondaryMapRef = React.useRef<maplibregl.Map | null>(null);
  const primaryReadyRef = React.useRef(false);
  const secondaryReadyRef = React.useRef(false);
  const hoveredIdRef = React.useRef<string | null>(null);
  const syncingCameraRef = React.useRef(false);
  const assetsLoadedRef = React.useRef(false);

  // Responsive viewport & query-param hydration (supports deterministic screenshot testing)
  React.useEffect(() => {
    setWebglReady(detectWebglSupport());

    const checkMobile = () => setIsMobile(window.innerWidth < 1024);
    checkMobile();
    window.addEventListener("resize", checkMobile);

    if (typeof window !== "undefined" && window.location.search) {
      const sp = new URLSearchParams(window.location.search);
      const bm = sp.get("basemap");
      if (bm === "satelit" || bm === "terang" || bm === "topografi" || bm === "gelap") {
        setBasemap(bm);
      }
      const sc = Number(sp.get("scale"));
      if (sc === 150 || sc === 300 || sc === 600) setScale(sc);
      const pr = sp.get("protocol");
      if (pr === "absolute" || pr === "relative") setProtocol(pr);
      const md = sp.get("model");
      if (md === "SMR23" || md === "GMW23" || md === "CGMD23") setModel(md);
      const unit = sp.get("unit");
      if (unit) {
        setSelectedUnitId(unit);
        setMobileSheetMode("location");
        setSheetSnap("medium");
      }
      if (sp.get("compare") === "1") {
        setCompareOpen(true);
        setLeftRailOpen(false);
      }
      if (sp.get("gallery") === "1") {
        setGalleryOpen(true);
      }
      if (sp.get("loading") === "1") {
        setSimulatedLoading(true);
      }
      const sh = sp.get("sheet");
      if (sh === "collapsed" || sh === "medium" || sh === "expanded") {
        setSheetSnap(sh);
      } else if (sh === "layers" || sh === "basemap" || sh === "filters") {
        setMobileSheetMode(sh);
        setSheetSnap("medium");
      }
    }

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  React.useEffect(() => {
    if (typeof document === "undefined") return;
    if (opaqueGlass) {
      document.documentElement.setAttribute("data-glass-mode", "opaque");
    } else {
      document.documentElement.removeAttribute("data-glass-mode");
    }
    return () => {
      document.documentElement.removeAttribute("data-glass-mode");
    };
  }, [opaqueGlass]);

  // Fetch units GeoJSON from existing protected API
  React.useEffect(() => {
    const controller = new AbortController();
    setUnitsLoading(true);
    setUnitsError(null);

    fetch(`/api/v1/units?scale=${scale}&protocol=${protocol}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Gagal memuat data petak (${res.status}).`);
        return res.json();
      })
      .then((payload) => {
        setUnitsGeoJson({
          type: "FeatureCollection",
          features: payload.features ?? [],
        });
        setUnitsLoading(false);
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setUnitsError(err instanceof Error ? err.message : "Gagal memuat data spasial.");
        setUnitsLoading(false);
      });

    return () => controller.abort();
  }, [scale, protocol]);

  // Fetch selected unit detail from existing protected API
  React.useEffect(() => {
    if (!selectedUnitId) {
      setUnitDetail(null);
      setDetailError(null);
      return;
    }
    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError(null);

    fetch(
      `/api/v1/unit/${encodeURIComponent(selectedUnitId)}?scale=${scale}&protocol=${protocol}`,
      { signal: controller.signal }
    )
      .then(async (res) => {
        if (!res.ok) throw new Error(`Detail lokasi tidak tersedia (${res.status}).`);
        return res.json();
      })
      .then((payload) => {
        setUnitDetail(payload.unit ?? null);
        setDetailLoading(false);
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setDetailError(err instanceof Error ? err.message : "Gagal memuat detail.");
        setDetailLoading(false);
      });

    return () => controller.abort();
  }, [selectedUnitId, scale, protocol, detailReloadTick]);

  // Derived statistics (strictly zero-count-safe while loading)
  const isDataLoading = unitsLoading || simulatedLoading;
  const stats = React.useMemo(() => {
    const counts: Record<ScreeningCategory, number> = {
      ASSET_REVIEW: 0,
      HABITAT_REVIEW: 0,
      WEAK_REVIEW: 0,
      INSUFFICIENT: 0,
      NO_SIGNAL: 0,
    };
    let totalUnits = 0;
    let totalAreaHa = 0;
    let diffCount = 0;

    if (!unitsGeoJson) {
      return { counts, totalUnits, totalAreaHa, diffCount };
    }

    for (const feat of unitsGeoJson.features) {
      const p = feat.properties;
      if (desa !== "ALL" && p.desa !== desa) continue;
      totalUnits += 1;
      totalAreaHa += Number(p.area_ha ?? 0);
      const cat = String(p[model] ?? "NO_SIGNAL") as ScreeningCategory;
      if (cat in counts) counts[cat] += 1;

      const leftVal = String(p[compareLeftModel] ?? "");
      const rightVal = String(p[compareRightModel] ?? "");
      if (leftVal !== rightVal) diffCount += 1;
    }
    return { counts, totalUnits, totalAreaHa, diffCount };
  }, [unitsGeoJson, desa, model, compareLeftModel, compareRightModel]);

  const latestUnitsRef = React.useRef(unitsGeoJson);
  latestUnitsRef.current = unitsGeoJson;
  const latestModelRef = React.useRef(model);
  latestModelRef.current = model;
  const latestCompareLeftRef = React.useRef(compareLeftModel);
  latestCompareLeftRef.current = compareLeftModel;
  const latestSelectedUnitRef = React.useRef(selectedUnitId);
  latestSelectedUnitRef.current = selectedUnitId;

  const buildAdaptiveFillOpacity = React.useCallback(
    (paneModel: ScreeningModel, activeBasemapId: BasemapId, opacityPct: number) => {
      const dark = BASEMAP_MAP[activeBasemapId].isDark;
      const s = Math.max(0.25, Math.min(1.25, opacityPct / 72));
      const c = (v: number) => Number(Math.min(0.92, v * s).toFixed(3));
      return [
        "match",
        ["get", paneModel],
        "ASSET_REVIEW",
        c(0.84),
        "HABITAT_REVIEW",
        c(0.66),
        "WEAK_REVIEW",
        c(0.6),
        "INSUFFICIENT",
        c(0.54),
        "NO_SIGNAL",
        dark ? c(0.08) : c(0.14),
        c(0.2),
      ] as maplibregl.ExpressionSpecification;
    },
    []
  );

  // Helper to attach research layers onto a MapLibre map instance
  const attachResearchLayers = React.useCallback(
    (
      map: maplibregl.Map,
      paneModel: ScreeningModel,
      isSecondary: boolean
    ) => {
      const s2Overlay = imageryOverlays.s2_2026_rgb;
      if (s2Overlay && !map.getSource("smr-imagery")) {
        map.addSource("smr-imagery", {
          type: "image",
          url: s2Overlay.webp_url,
          coordinates: s2Overlay.maplibre_coordinates,
        });
        map.addLayer({
          id: "smr-imagery-layer",
          type: "raster",
          source: "smr-imagery",
          layout: {
            visibility:
              isSecondary && compareMode === "imagery"
                ? "visible"
                : showS2Imagery
                  ? "visible"
                  : "none",
          },
          paint: {
            "raster-opacity": imageryOpacity / 100,
            "raster-resampling": "nearest",
            "raster-fade-duration": 0,
          },
        });
      }

      // Inverted AOI dim mask + crisp boundary (loads real pilot_aoi.geojson)
      map.addSource("smr-outside-mask-src", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "smr-outside-mask",
        type: "fill",
        source: "smr-outside-mask-src",
        paint: {
          "fill-color": BASEMAP_MAP[basemap].isDark
            ? "rgba(10, 26, 33, 0.34)"
            : "rgba(244, 247, 246, 0.42)",
        },
      });

      map.addSource("smr-aoi-src", {
        type: "geojson",
        data: `/datasets/${datasetVersion}/reference/pilot_aoi.geojson`,
      });
      map.addLayer({
        id: "smr-aoi-outline",
        type: "line",
        source: "smr-aoi-src",
        paint: {
          "line-color": BASEMAP_MAP[basemap].isDark
            ? "rgba(235, 246, 243, 0.85)"
            : "rgba(16, 47, 58, 0.72)",
          "line-width": 1.6,
          "line-dasharray": [3, 2],
        },
      });

      fetch(`/datasets/${datasetVersion}/reference/pilot_aoi.geojson`)
        .then((r) => (r.ok ? r.json() : null))
        .then((aoi) => {
          if (!aoi || !map.getSource("smr-outside-mask-src")) return;
          const src = map.getSource("smr-outside-mask-src") as GeoJSONSource;
          src.setData(buildInvertedAoiMask(aoi));
        })
        .catch(() => {});

      // Productive assets (lazy-loaded)
      map.addSource("smr-productive", {
        type: "geojson",
        data: showAssets
          ? `/datasets/${datasetVersion}/reference/productive_assets.geojson`
          : { type: "FeatureCollection", features: [] },
      });
      assetsLoadedRef.current = showAssets;
      map.addLayer({
        id: "smr-productive-fill",
        type: "fill",
        source: "smr-productive",
        layout: { visibility: showAssets ? "visible" : "none" },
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
            "#5A6570",
          ],
          "fill-opacity": 0.3,
        },
      });
      map.addLayer({
        id: "smr-productive-line",
        type: "line",
        source: "smr-productive",
        layout: { visibility: showAssets ? "visible" : "none" },
        paint: {
          "line-color": "#102F3A",
          "line-width": 1.2,
          "line-opacity": 0.7,
        },
      });

      // Units GeoJSON
      map.addSource("smr-units", {
        type: "geojson",
        promoteId: "unit_id",
        data: latestUnitsRef.current ?? { type: "FeatureCollection", features: [] },
      });

      const filter = buildUnitFilterExpression(desa, paneModel, categoryFilter);

      map.addLayer({
        id: "smr-units-fill",
        type: "fill",
        source: "smr-units",
        ...(filter ? { filter } : {}),
        paint: {
          "fill-color": buildCategoryColorExpression(paneModel),
          "fill-opacity": buildAdaptiveFillOpacity(paneModel, basemap, gridOpacity),
        },
      });

      map.addLayer({
        id: "smr-units-grid",
        type: "line",
        source: "smr-units",
        ...(filter ? { filter } : {}),
        paint: {
          "line-color": BASEMAP_MAP[basemap].isDark
            ? ["match", ["get", paneModel], "ASSET_REVIEW", "#FFB4B4", "rgba(255,255,255,0.42)"]
            : ["match", ["get", paneModel], "ASSET_REVIEW", "#732424", "rgba(16,47,58,0.28)"],
          "line-width": ["match", ["get", paneModel], "ASSET_REVIEW", 1.25, 0.55],
        },
      });

      map.addLayer({
        id: "smr-units-hover",
        type: "line",
        source: "smr-units",
        paint: {
          "line-color": "#FFFFFF",
          "line-width": ["case", ["boolean", ["feature-state", "hover"], false], 2.2, 0],
        },
      });

      const selFilter: FilterSpecification = ["==", ["get", "unit_id"], selectedUnitId ?? ""];
      map.addLayer({
        id: "smr-units-selected-halo",
        type: "line",
        source: "smr-units",
        filter: selFilter,
        paint: {
          "line-color": "#FFFFFF",
          "line-width": 5,
          "line-opacity": 0.95,
        },
      });
      map.addLayer({
        id: "smr-units-selected",
        type: "line",
        source: "smr-units",
        filter: selFilter,
        paint: {
          "line-color": "#102F3A",
          "line-width": 2.5,
        },
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [datasetVersion, imageryOverlays]
  );

  // Initialize Primary MapLibre instance once
  React.useEffect(() => {
    const el = primaryContainerRef.current;
    if (!el || primaryMapRef.current) return;

    maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
    const narrow = window.innerWidth < 1024;
    const initPadding = narrow
      ? { top: 82, bottom: 138, left: 20, right: 56 }
      : { top: 88, bottom: 52, left: 300, right: 72 };

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: el,
        style: buildUnifiedPrototypeStyle(basemap),
        bounds: STUDY_AREA_BOUNDS,
        fitBoundsOptions: { padding: initPadding },
        attributionControl: false,
        minZoom: 9.2,
        maxZoom: 17.5,
      });
    } catch {
      setWebglReady(false);
      return;
    }

    primaryMapRef.current = map;
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: "metric" }), "bottom-left");

    const markers: maplibregl.Marker[] = [];
    for (const lbl of VILLAGE_LABEL_MARKERS) {
      const elLbl = document.createElement("div");
      elLbl.className =
        "pointer-events-none select-none rounded-sm border border-ocean/20 bg-white/85 px-2 py-0.5 text-[11.5px] font-bold text-ink shadow-sm backdrop-blur-sm";
      elLbl.textContent = lbl.desa;
      markers.push(new maplibregl.Marker({ element: elLbl, anchor: "center" }).setLngLat(lbl.coordinates).addTo(map));
    }

    map.on("load", () => {
      primaryReadyRef.current = true;
      setPrimaryMapReady(true);
      attachResearchLayers(map, latestModelRef.current, false);
      setTileStatus("ready");
      if (latestSelectedUnitRef.current && latestUnitsRef.current) {
        const feat = latestUnitsRef.current.features.find(
          (f) => f.properties.unit_id === latestSelectedUnitRef.current
        );
        const bbox = feat?.properties.bbox_wgs84 as [number, number, number, number] | undefined;
        if (bbox && bbox.length === 4) {
          map.fitBounds(
            [
              [bbox[0], bbox[1]],
              [bbox[2], bbox[3]],
            ],
            {
              padding: narrow
                ? { top: 96, bottom: Math.round(window.innerHeight * 0.5), left: 32, right: 32 }
                : { top: 136, bottom: 90, left: 300, right: 392 },
              maxZoom: 12.8,
              duration: 0,
            }
          );
        }
      }
    });

    map.on("idle", () => {
      setMapIdle(true);
    });

    map.on("error", (ev) => {
      if (ev.error && /tile|arcgisonline|network/i.test(String(ev.error.message ?? ""))) {
        setTileStatus("error");
      }
    });

    map.on("mousemove", "smr-units-fill", (ev: MapLayerMouseEvent) => {
      const feat = ev.features?.[0];
      if (!feat) return;
      map.getCanvas().style.cursor = "pointer";
      const uid = String(feat.properties?.unit_id ?? "");
      if (hoveredIdRef.current && hoveredIdRef.current !== uid) {
        map.setFeatureState({ source: "smr-units", id: hoveredIdRef.current }, { hover: false });
      }
      if (uid) {
        hoveredIdRef.current = uid;
        map.setFeatureState({ source: "smr-units", id: uid }, { hover: true });
      }
      const activeM = compareOpen ? latestCompareLeftRef.current : latestModelRef.current;
      setHoverInfo({
        x: ev.point.x,
        y: ev.point.y,
        desa: String(feat.properties?.desa ?? "Wilayah kajian"),
        category: String(feat.properties?.[activeM] ?? "NO_SIGNAL") as ScreeningCategory,
        areaHa: Number(feat.properties?.area_ha ?? 0),
      });
    });

    map.on("mouseleave", "smr-units-fill", () => {
      map.getCanvas().style.cursor = "";
      if (hoveredIdRef.current) {
        map.setFeatureState({ source: "smr-units", id: hoveredIdRef.current }, { hover: false });
        hoveredIdRef.current = null;
      }
      setHoverInfo(null);
    });

    map.on("click", "smr-units-fill", (ev: MapLayerMouseEvent) => {
      const feat = ev.features?.[0];
      const uid = String(feat?.properties?.unit_id ?? "");
      if (!uid) return;
      setSelectedUnitId(uid);
      setGalleryOpen(false);
      setAnalysisPopoverOpen(false);
      if (window.innerWidth < 1024) {
        setMobileSheetMode("location");
        setSheetSnap("medium");
      }
    });

    map.on("move", () => {
      const sec = secondaryMapRef.current;
      if (!sec || syncingCameraRef.current) return;
      syncingCameraRef.current = true;
      sec.jumpTo({
        center: map.getCenter(),
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      });
      syncingCameraRef.current = false;
    });

    return () => {
      markers.forEach((m) => m.remove());
      primaryReadyRef.current = false;
      setPrimaryMapReady(false);
      map.remove();
      primaryMapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initialize / teardown Secondary MapLibre pane for Comparison Mode
  React.useEffect(() => {
    if (!compareOpen) {
      if (secondaryMapRef.current) {
        secondaryReadyRef.current = false;
        secondaryMapRef.current.remove();
        secondaryMapRef.current = null;
      }
      return;
    }

    const el = secondaryContainerRef.current;
    const primary = primaryMapRef.current;
    if (!el || secondaryMapRef.current) return;

    const sec = new maplibregl.Map({
      container: el,
      style: buildUnifiedPrototypeStyle(basemap),
      center: primary ? primary.getCenter() : [109.133, -0.418],
      zoom: primary ? primary.getZoom() : 11.4,
      bearing: primary ? primary.getBearing() : 0,
      pitch: primary ? primary.getPitch() : 0,
      attributionControl: false,
      minZoom: 9.2,
      maxZoom: 17.5,
    });

    secondaryMapRef.current = sec;

    sec.on("load", () => {
      secondaryReadyRef.current = true;
      attachResearchLayers(
        sec,
        compareMode === "model" ? compareRightModel : model,
        true
      );
    });

    sec.on("move", () => {
      const pri = primaryMapRef.current;
      if (!pri || syncingCameraRef.current) return;
      syncingCameraRef.current = true;
      pri.jumpTo({
        center: sec.getCenter(),
        zoom: sec.getZoom(),
        bearing: sec.getBearing(),
        pitch: sec.getPitch(),
      });
      syncingCameraRef.current = false;
    });

    return () => {
      secondaryReadyRef.current = false;
      sec.remove();
      secondaryMapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compareOpen]);

  // Synchronize basemap visibility without resetting style or camera
  React.useEffect(() => {
    setTileStatus("loading");
    if (primaryMapRef.current && primaryReadyRef.current) {
      applyBasemapVisibility(primaryMapRef.current, basemap);
    }
    if (secondaryMapRef.current && secondaryReadyRef.current) {
      applyBasemapVisibility(secondaryMapRef.current, basemap);
    }
    const timer = window.setTimeout(() => setTileStatus("ready"), 350);
    return () => window.clearTimeout(timer);
  }, [basemap]);

  // Push GeoJSON updates + filters + imagery overlays to maps
  React.useEffect(() => {
    const syncPane = (
      map: maplibregl.Map | null,
      ready: boolean,
      paneModel: ScreeningModel,
      isSecondary: boolean
    ) => {
      if (!map || !ready) return;

      if (unitsGeoJson && map.getSource("smr-units")) {
        (map.getSource("smr-units") as GeoJSONSource).setData(
          unitsGeoJson as unknown as Parameters<GeoJSONSource["setData"]>[0]
        );
      }

      const filter = buildUnitFilterExpression(desa, paneModel, categoryFilter);
      if (map.getLayer("smr-units-fill")) {
        map.setFilter("smr-units-fill", filter);
        map.setPaintProperty("smr-units-fill", "fill-color", buildCategoryColorExpression(paneModel));
        map.setPaintProperty(
          "smr-units-fill",
          "fill-opacity",
          buildAdaptiveFillOpacity(paneModel, basemap, gridOpacity)
        );
        map.setLayoutProperty(
          "smr-units-fill",
          "visibility",
          compareOpen && compareMode === "imagery" ? "none" : "visible"
        );
      }
      if (map.getLayer("smr-units-grid")) {
        map.setFilter("smr-units-grid", filter);
        map.setLayoutProperty(
          "smr-units-grid",
          "visibility",
          compareOpen && compareMode === "imagery" ? "none" : "visible"
        );
      }

      const selFilter: FilterSpecification = ["==", ["get", "unit_id"], selectedUnitId ?? ""];
      if (map.getLayer("smr-units-selected-halo")) {
        map.setFilter("smr-units-selected-halo", selFilter);
      }
      if (map.getLayer("smr-units-selected")) {
        map.setFilter("smr-units-selected", selFilter);
      }

      // Imagery overlay sync (including 2025 vs 2026 compare)
      if (map.getLayer("smr-imagery-layer") && map.getSource("smr-imagery")) {
        const key =
          compareOpen && compareMode === "imagery"
            ? isSecondary
              ? "s2_2026_rgb"
              : "s2_2025_rgb"
            : "s2_2026_rgb";
        const spec = imageryOverlays[key];
        if (spec) {
          (map.getSource("smr-imagery") as ImageSource).updateImage({
            url: spec.webp_url,
            coordinates: spec.maplibre_coordinates,
          });
        }
        const imgVisible =
          (compareOpen && compareMode === "imagery") || showS2Imagery ? "visible" : "none";
        map.setLayoutProperty("smr-imagery-layer", "visibility", imgVisible);
        map.setPaintProperty("smr-imagery-layer", "raster-opacity", imageryOpacity / 100);
      }

      // Productive assets sync
      if (showAssets && !assetsLoadedRef.current && map.getSource("smr-productive")) {
        assetsLoadedRef.current = true;
        (map.getSource("smr-productive") as GeoJSONSource).setData(
          `/datasets/${datasetVersion}/reference/productive_assets.geojson`
        );
      }
      if (map.getLayer("smr-productive-fill")) {
        map.setLayoutProperty("smr-productive-fill", "visibility", showAssets ? "visible" : "none");
      }
      if (map.getLayer("smr-productive-line")) {
        map.setLayoutProperty("smr-productive-line", "visibility", showAssets ? "visible" : "none");
      }
    };

    syncPane(
      primaryMapRef.current,
      primaryReadyRef.current,
      compareOpen && compareMode === "model" ? compareLeftModel : model,
      false
    );
    syncPane(
      secondaryMapRef.current,
      secondaryReadyRef.current,
      compareOpen && compareMode === "model" ? compareRightModel : model,
      true
    );
  }, [
    basemap,
    buildAdaptiveFillOpacity,
    unitsGeoJson,
    desa,
    model,
    categoryFilter,
    gridOpacity,
    selectedUnitId,
    compareOpen,
    compareMode,
    compareLeftModel,
    compareRightModel,
    showS2Imagery,
    imageryOpacity,
    showAssets,
    datasetVersion,
    imageryOverlays,
  ]);

  // Focus selected unit smoothly when chosen (respecting mobile half-sheet bottom inset)
  const focusSelectedUnit = React.useCallback(
    (uid: string) => {
      const map = primaryMapRef.current;
      if (!map || !primaryReadyRef.current || !unitsGeoJson) return;
      const feat = unitsGeoJson.features.find((f) => f.properties.unit_id === uid);
      const bbox = feat?.properties.bbox_wgs84 as [number, number, number, number] | undefined;
      if (!bbox || bbox.length !== 4) return;
      const narrow = window.innerWidth < 1024;
      map.fitBounds(
        [
          [bbox[0], bbox[1]],
          [bbox[2], bbox[3]],
        ],
        {
          padding: narrow
            ? { top: 96, bottom: Math.round(window.innerHeight * 0.5), left: 32, right: 32 }
            : { top: 136, bottom: 90, left: leftRailOpen ? 300 : 64, right: 392 },
          maxZoom: 12.8,
          duration: 450,
        }
      );
    },
    [unitsGeoJson, leftRailOpen]
  );

  React.useEffect(() => {
    if (selectedUnitId && unitsGeoJson && primaryMapReady) {
      focusSelectedUnit(selectedUnitId);
    }
  }, [selectedUnitId, unitsGeoJson, primaryMapReady, focusSelectedUnit]);

  const handleFitStudyArea = () => {
    const map = primaryMapRef.current;
    if (!map) return;
    const bounds =
      desa === "ALL" ? STUDY_AREA_BOUNDS : VILLAGE_CAMERA_BOUNDS[desa];
    map.fitBounds(bounds, {
      padding: isMobile
        ? { top: 82, bottom: 138, left: 20, right: 56 }
        : { top: 88, bottom: 52, left: leftRailOpen ? 300 : 64, right: selectedUnitId ? 380 : 72 },
      duration: 450,
    });
  };

  // Search filtering
  const matchingUnits = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !unitsGeoJson) return [];
    return unitsGeoJson.features
      .filter((f) => {
        const uid = String(f.properties.unit_id ?? "").toLowerCase();
        const v = String(f.properties.desa ?? "").toLowerCase();
        return uid.includes(q) || v.includes(q);
      })
      .slice(0, 5);
  }, [searchQuery, unitsGeoJson]);

  const activeBasemapMeta = BASEMAP_MAP[basemap];

  // Compare divider drag handler
  const handleComparePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!compareDragActive || !compareWrapRef.current) return;
    const rect = compareWrapRef.current.getBoundingClientRect();
    const pct = Math.max(12, Math.min(88, ((e.clientX - rect.left) / rect.width) * 100));
    setCompareSplitPct(pct);
  };

  return (
    <div
      className="v2-map-host relative h-[100dvh] w-full overflow-hidden bg-ocean text-ink"
      data-mobile={isMobile ? "true" : "false"}
      data-map-idle={mapIdle ? "true" : "false"}
    >
      {/* Full-bleed MapLibre Canvas */}
      {!webglReady ? (
        <div className="flex h-full items-center justify-center bg-cloud p-6 text-center">
          <div className="max-w-md space-y-2 rounded-md border border-ocean/15 bg-white p-6">
            <h1 className="text-panel font-bold text-ink">Peta interaktif memerlukan WebGL</h1>
            <p className="text-[13px] text-ink-secondary">
              Perangkat atau peramban ini belum mengaktifkan akselerasi WebGL. Anda tetap dapat membaca ringkasan 792 petak analisis di halaman Ringkasan.
            </p>
          </div>
        </div>
      ) : (
        <div
          ref={compareWrapRef}
          onPointerMove={handleComparePointerMove}
          onPointerUp={() => setCompareDragActive(false)}
          onPointerCancel={() => setCompareDragActive(false)}
          className="relative h-full w-full"
        >
          <div ref={primaryContainerRef} className="absolute inset-0 h-full w-full" />

          {compareOpen ? (
            <>
              <div
                ref={secondaryContainerRef}
                style={{ clipPath: `inset(0 0 0 ${compareSplitPct}%)` }}
                className="absolute inset-0 h-full w-full"
              />

              {/* Clean vertical comparison divider */}
              <div
                style={{ left: `${compareSplitPct}%` }}
                className="pointer-events-none absolute inset-y-0 z-20 -translate-x-1/2"
              >
                <div className="h-full w-[2px] bg-white/90 shadow-[0_0_8px_rgba(16,47,58,0.45)]" />
                <button
                  type="button"
                  role="slider"
                  aria-label="Geser pemisah perbandingan peta"
                  aria-valuemin={12}
                  aria-valuemax={88}
                  aria-valuenow={Math.round(compareSplitPct)}
                  onPointerDown={() => setCompareDragActive(true)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowLeft") setCompareSplitPct((p) => Math.max(12, p - 4));
                    if (e.key === "ArrowRight") setCompareSplitPct((p) => Math.min(88, p + 4));
                  }}
                  className="pointer-events-auto absolute top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/85 bg-ocean/85 text-white shadow-glass-lg backdrop-blur-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                >
                  <ChevronLeft className="h-4 w-4 -mr-1" aria-hidden="true" />
                  <ChevronRight className="h-4 w-4 -ml-1" aria-hidden="true" />
                </button>
              </div>

              {/* Minimal corner pane labels (never cover coastal geography) */}
              <div className="pointer-events-none absolute bottom-12 left-3 z-20 rounded-sm bg-ocean/80 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur-md">
                {compareMode === "model"
                  ? `Kiri: ${SHORT_MODEL_LABELS[compareLeftModel]}`
                  : "Kiri: Sentinel-2 2025"}
              </div>
              <div className="pointer-events-none absolute bottom-12 right-20 z-20 rounded-sm bg-ocean/80 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur-md">
                {compareMode === "model"
                  ? `Kanan: ${SHORT_MODEL_LABELS[compareRightModel]}`
                  : "Kanan: Sentinel-2 2026"}
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* Hover Mini Tooltip (Desktop) */}
      {hoverInfo && !isMobile && !compareDragActive ? (
        <div
          style={{
            left: Math.min(hoverInfo.x + 14, (typeof window !== "undefined" ? window.innerWidth : 1440) - 240),
            top: Math.max(82, hoverInfo.y - 12),
          }}
          className="pointer-events-none fixed z-30 rounded-sm border border-white/80 bg-white/95 px-2.5 py-1.5 shadow-glass-sm backdrop-blur-md"
        >
          <div className="text-[12px] font-bold text-ink">Desa {hoverInfo.desa}</div>
          <div className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: SCREENING_CATEGORIES[hoverInfo.category].swatchHex }}
            />
            <span>{SCREENING_CATEGORIES[hoverInfo.category].shortLabelId}</span>
            <span className="text-ink-muted">· {formatAreaHa(hoverInfo.areaHa)}</span>
          </div>
        </div>
      ) : null}

      {/* ================================================================= */}
      {/* DESKTOP SHELL (>= 1024px) — Map dominates >= 80% on load          */}
      {/* ================================================================= */}
      <div className="hidden lg:block">
        {/* Compact 52px Floating Glass Top Bar */}
        <header className="v2-glass-bar fixed left-3 right-3 top-3 z-30 flex h-[52px] items-center justify-between gap-4 rounded-md px-3.5">
          <div className="flex items-center gap-2.5">
            <Link
              href="/ux-v2-prototype/landing"
              className="flex items-center gap-2 rounded-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
            >
              <img
                src="/brand/Logo_SMR.png"
                alt="Logo SMR"
                width={26}
                height={31}
                className="h-[30px] w-[25px] shrink-0 object-contain"
              />
              <div className="leading-tight">
                <span className="text-[14px] font-bold tracking-tight text-ink">SMR</span>
                <span className="ml-1.5 text-[12px] font-medium text-ink-muted">
                  Teluk Pakedai
                </span>
              </div>
            </Link>

            <span className="h-4 w-px bg-ocean/15" aria-hidden="true" />

            <nav aria-label="Navigasi utama" className="flex items-center gap-1">
              {[
                { href: "/ux-v2-prototype/landing", label: "Beranda", active: false },
                { href: "/ux-v2-prototype/peta", label: "Peta", active: true },
                { href: "/ringkasan", label: "Ringkasan", active: false },
                { href: "/analisis", label: "Analisis", active: false },
                { href: "/ekonomi", label: "Ekonomi", active: false },
                { href: "/verifikasi", label: "Verifikasi", active: false },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-sm px-2.5 py-1.5 text-[13px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                    item.active
                      ? "bg-tidal text-white"
                      : "text-ink-secondary hover:bg-ocean/8 hover:text-ink"
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="relative flex items-center gap-2">
            <span className="hidden xl:inline-block text-[12px] font-medium text-ink-muted">
              Belum diverifikasi secara independen
            </span>

            <button
              type="button"
              onClick={() => setDisplayPopoverOpen((v) => !v)}
              aria-expanded={displayPopoverOpen}
              className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-ocean/15 bg-white/75 px-2.5 text-[12px] font-semibold text-ink hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
            >
              <Eye className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
              Tampilan
            </button>

            <Link
              href="/tentang"
              className="inline-flex h-8 items-center rounded-sm px-2.5 text-[12px] font-semibold text-ink-secondary hover:bg-ocean/8 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
            >
              Tentang
            </Link>

            {displayPopoverOpen ? (
              <div className="v2-glass-panel absolute right-0 top-11 z-40 w-64 rounded-md p-3">
                <div className="text-[12px] font-bold text-ink">Pengaturan tampilan</div>
                <label className="mt-2.5 flex items-center justify-between gap-2 text-[12px] text-ink-secondary">
                  <span>Kontras padat (tanpa buram)</span>
                  <input
                    type="checkbox"
                    checked={opaqueGlass}
                    onChange={(e) => setOpaqueGlass(e.target.checked)}
                    className="h-4 w-4 accent-tidal"
                  />
                </label>
                <div className="mt-2.5 border-t border-ocean/10 pt-2 text-[11px] text-ink-muted">
                  Arsip data rujukan: 27 Nov 2026 (pilot Kuala Karang & Tanjung Bunga).
                </div>
              </div>
            ) : null}
          </div>
        </header>

        {/* Top-Left Search + Collapsible Legend Rail (264px, content-fit) */}
        <aside className="fixed left-3 top-[76px] z-20 w-[264px] space-y-2">
          {/* Contextual Search Pill */}
          <div className="v2-glass-bar relative rounded-md">
            <div className="flex h-[42px] items-center gap-2 px-3">
              <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari desa atau petak…"
                aria-label="Cari desa atau petak analisis"
                className="w-full bg-transparent text-[13px] text-ink placeholder:text-ink-muted focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Hapus pencarian"
                  className="text-ink-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {searchFocused ? (
              <div className="v2-glass-panel absolute left-0 right-0 top-[46px] z-40 rounded-md p-1.5">
                {searchQuery.trim().length > 0 ? (
                  matchingUnits.length > 0 ? (
                    matchingUnits.map((f) => {
                      const uid = String(f.properties.unit_id ?? "");
                      const v = String(f.properties.desa ?? "");
                      return (
                        <button
                          key={uid}
                          type="button"
                          onMouseDown={() => {
                            setSelectedUnitId(uid);
                            setSearchFocused(false);
                          }}
                          className="flex w-full flex-col rounded-sm px-2.5 py-2 text-left hover:bg-tidal/8"
                        >
                          <span className="text-[12.5px] font-semibold text-ink">
                            Desa {v}
                          </span>
                          <span className="font-mono text-[11px] text-ink-muted">{uid}</span>
                        </button>
                      );
                    })
                  ) : (
                    <div className="px-2.5 py-2 text-[12px] text-ink-muted">
                      Tidak ada petak yang cocok.
                    </div>
                  )
                ) : (
                  QUICK_SEARCH_PRESETS.map((preset) => (
                    <button
                      key={preset.title}
                      type="button"
                      onMouseDown={() => {
                        if (preset.type === "unit") {
                          setSelectedUnitId(preset.id);
                        } else {
                          setDesa(preset.village);
                        }
                        setSearchFocused(false);
                      }}
                      className="flex w-full flex-col rounded-sm px-2.5 py-2 text-left hover:bg-tidal/8"
                    >
                      <span className="text-[12.5px] font-semibold text-ink">
                        {preset.title}
                      </span>
                      <span className="text-[11px] text-ink-muted">{preset.subtitle}</span>
                    </button>
                  ))
                )}
              </div>
            ) : null}
          </div>

          {/* Collapsible Layer & Legend Card */}
          {leftRailOpen ? (
            <div className="v2-glass-panel rounded-md p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[13px] font-bold text-ink">Lapisan & legenda</h2>
                  <p className="text-[11px] text-ink-muted">
                    {isDataLoading
                      ? `Memuat petak skala ${scale} m…`
                      : `${formatNumberId(stats.totalUnits)} petak · ${formatAreaHa(stats.totalAreaHa)}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLeftRailOpen(false)}
                  aria-label="Ringkas panel legenda"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-xs text-ink-secondary hover:bg-ocean/10"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Village segmented filter */}
              <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-sm bg-ocean/10 p-0.5 text-[11px] font-semibold">
                {(
                  [
                    { id: "ALL", label: "Semua" },
                    { id: "Kuala Karang", label: "K. Karang" },
                    { id: "Tanjung Bunga", label: "T. Bunga" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDesa(item.id)}
                    className={cn(
                      "rounded-[5px] py-1 transition-colors",
                      desa === item.id
                        ? "bg-white text-ink shadow-xs"
                        : "text-ink-secondary hover:text-ink"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {unitsError ? (
                <div className="mt-2.5 rounded-sm bg-screening-asset-bg p-2 text-[11px] text-screening-asset-ink">
                  {unitsError}
                </div>
              ) : null}

              {/* 5 Screening categories (zero-count-safe!) */}
              <div className="mt-2.5 space-y-1">
                {ORDERED_CATEGORIES.map((cat) => {
                  const meta = SCREENING_CATEGORIES[cat];
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(active ? null : cat)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-xs px-1.5 py-1 text-left transition-colors",
                        active ? "bg-tidal/15 ring-1 ring-tidal/35" : "hover:bg-ocean/5"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <CategoryLegendIcon category={cat} />
                        <span className="truncate text-[12px] font-medium text-ink">
                          {meta.shortLabelId}
                        </span>
                      </span>
                      {isDataLoading ? (
                        <span
                          aria-label="Memuat jumlah"
                          className="v2-skeleton h-3.5 w-8 shrink-0 rounded-xs"
                        />
                      ) : (
                        <span className="font-mono text-[11.5px] font-medium text-ink-secondary smr-tabular">
                          {formatNumberId(stats.counts[cat])}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Concise layer toggles */}
              <div className="mt-2.5 space-y-1.5 border-t border-ocean/10 pt-2.5 text-[12px]">
                <label className="flex items-center justify-between gap-2 text-ink">
                  <span>Citra Sentinel-2 2026</span>
                  <input
                    type="checkbox"
                    checked={showS2Imagery}
                    onChange={(e) => setShowS2Imagery(e.target.checked)}
                    className="h-4 w-4 accent-tidal"
                  />
                </label>
                {showS2Imagery ? (
                  <input
                    type="range"
                    min={20}
                    max={100}
                    value={imageryOpacity}
                    onChange={(e) => setImageryOpacity(Number(e.target.value))}
                    aria-label="Transparansi citra Sentinel-2"
                    className="h-1.5 w-full accent-tidal"
                  />
                ) : null}

                <label className="flex items-center justify-between gap-2 text-ink">
                  <span>Aset rujukan (BIG/RBI)</span>
                  <input
                    type="checkbox"
                    checked={showAssets}
                    onChange={(e) => setShowAssets(e.target.checked)}
                    className="h-4 w-4 accent-tidal"
                  />
                </label>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setLeftRailOpen(true)}
              className="v2-glass-bar inline-flex items-center gap-2 rounded-md px-3 py-2 text-[12px] font-semibold text-ink hover:bg-white/90"
            >
              <Layers className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
              <span>Legenda</span>
              <span className="text-ink-muted">
                · {isDataLoading ? "Memuat…" : `${formatNumberId(stats.totalUnits)} petak`}
              </span>
            </button>
          )}
        </aside>

        {/* Top-Right Compact Analysis & Compare Pill */}
        <div className="fixed right-3 top-[76px] z-20 flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setAnalysisPopoverOpen((v) => !v)}
              aria-expanded={analysisPopoverOpen}
              className="v2-glass-bar inline-flex h-[40px] items-center gap-2 rounded-md px-3 text-[12.5px] font-semibold text-ink hover:bg-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
              <span>
                {SHORT_MODEL_LABELS[model]} · {scale} m
              </span>
              {protocol === "relative" ? (
                <span className="h-2 w-2 rounded-full bg-screening-weak" title="Aturan persentase aktif" />
              ) : null}
              <ChevronDown className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            </button>

            {analysisPopoverOpen ? (
              <div
                role="dialog"
                aria-label="Pengaturan model dan skala analisis"
                className="v2-glass-panel absolute right-0 top-[46px] z-40 w-[290px] space-y-3 rounded-md p-3.5"
              >
                <div>
                  <div className="text-[11.5px] font-bold text-ink">Sumber peta mangrove</div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-sm bg-ocean/10 p-0.5 text-[11px] font-semibold">
                    {(["SMR23", "GMW23", "CGMD23"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setModel(m)}
                        className={cn(
                          "rounded-[5px] py-1.5",
                          model === m ? "bg-white text-ink shadow-xs" : "text-ink-secondary"
                        )}
                      >
                        {m === "SMR23" ? "SMR" : m === "GMW23" ? "GMW" : "CGMD"}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-ink-muted">{MODEL_LABELS_ID[model].note}</p>
                </div>

                <div>
                  <div className="text-[11.5px] font-bold text-ink">Ukuran petak analisis</div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-sm bg-ocean/10 p-0.5 text-[11px] font-semibold">
                    {([150, 300, 600] as const).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setScale(sc)}
                        className={cn(
                          "rounded-[5px] py-1.5",
                          scale === sc ? "bg-white text-ink shadow-xs" : "text-ink-secondary"
                        )}
                      >
                        {sc} m
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11.5px] font-bold text-ink">Aturan kecukupan piksel</div>
                  <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-sm bg-ocean/10 p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setProtocol("absolute")}
                      className={cn(
                        "rounded-[5px] py-1.5",
                        protocol === "absolute" ? "bg-white text-ink shadow-xs" : "text-ink-secondary"
                      )}
                    >
                      Batas tetap
                    </button>
                    <button
                      type="button"
                      onClick={() => setProtocol("relative")}
                      className={cn(
                        "rounded-[5px] py-1.5",
                        protocol === "relative" ? "bg-white text-ink shadow-xs" : "text-ink-secondary"
                      )}
                    >
                      Persentase petak
                    </button>
                  </div>
                </div>

                <div className="border-t border-ocean/10 pt-2">
                  <div className="mb-1 flex items-center justify-between text-[11px] text-ink-muted">
                    <span>Kepekatan warna petak</span>
                    <span className="font-mono">{gridOpacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={100}
                    value={gridOpacity}
                    onChange={(e) => setGridOpacity(Number(e.target.value))}
                    className="h-1.5 w-full accent-tidal"
                  />
                </div>

                <a
                  href={`/api/v1/export?source=units&scale=${scale}&protocol=${protocol}&desa=${encodeURIComponent(desa)}&model=${model}`}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-sm bg-tidal px-3 text-[12px] font-semibold text-white hover:bg-tidal-hover"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Unduh daftar petak (CSV)
                </a>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !compareOpen;
              setCompareOpen(next);
              if (next) {
                setLeftRailOpen(false);
                setSelectedUnitId(null);
              } else {
                setLeftRailOpen(true);
              }
            }}
            aria-pressed={compareOpen}
            className={cn(
              "inline-flex h-[40px] items-center gap-1.5 rounded-md px-3 text-[12.5px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
              compareOpen
                ? "bg-tidal text-white shadow-glass-sm"
                : "v2-glass-bar text-ink hover:bg-white/90"
            )}
          >
            <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bandingkan</span>
          </button>
        </div>

        {/* Compact Single-Row Floating Compare Bar (only when compareOpen) */}
        {compareOpen ? (
          <div className="v2-glass-panel fixed left-1/2 top-[76px] z-30 flex h-[44px] -translate-x-1/2 items-center gap-2 rounded-md px-3">
            <div className="flex items-center gap-1 rounded-sm bg-ocean/10 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setCompareMode("model")}
                className={cn(
                  "rounded-[4px] px-2 py-1",
                  compareMode === "model" ? "bg-white text-ink shadow-xs" : "text-ink-secondary"
                )}
              >
                Sumber 2023
              </button>
              <button
                type="button"
                onClick={() => setCompareMode("imagery")}
                className={cn(
                  "rounded-[4px] px-2 py-1",
                  compareMode === "imagery" ? "bg-white text-ink shadow-xs" : "text-ink-secondary"
                )}
              >
                Citra 2025 vs 2026
              </button>
            </div>

            {compareMode === "model" ? (
              <div className="flex items-center gap-1.5 text-[12px]">
                <select
                  aria-label="Peta sisi kiri"
                  value={compareLeftModel}
                  onChange={(e) => setCompareLeftModel(e.target.value as ScreeningModel)}
                  className="rounded-xs border border-ocean/15 bg-white px-2 py-1 text-[12px] font-semibold text-ink"
                >
                  <option value="SMR23">Gabungan SMR</option>
                  <option value="GMW23">GMW 2023</option>
                  <option value="CGMD23">CGMD 2023</option>
                </select>
                <span className="text-ink-muted">vs</span>
                <select
                  aria-label="Peta sisi kanan"
                  value={compareRightModel}
                  onChange={(e) => setCompareRightModel(e.target.value as ScreeningModel)}
                  className="rounded-xs border border-ocean/15 bg-white px-2 py-1 text-[12px] font-semibold text-ink"
                >
                  <option value="CGMD23">CGMD 2023</option>
                  <option value="GMW23">GMW 2023</option>
                  <option value="SMR23">Gabungan SMR</option>
                </select>
                <span className="rounded-xs bg-screening-weak-bg px-2 py-0.5 text-[11px] font-semibold text-screening-weak-ink">
                  {isDataLoading ? "…" : `${formatNumberId(stats.diffCount)} petak berbeda`}
                </span>
              </div>
            ) : (
              <span className="text-[11.5px] font-medium text-ink-secondary">
                Komposit tahunan Sentinel-2 10 m (raster mentah mangrove tidak dibundel)
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                setCompareOpen(false);
                setLeftRailOpen(true);
              }}
              aria-label="Tutup mode perbandingan"
              className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-xs text-ink-secondary hover:bg-ocean/10"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* On-Demand Right Inspector (356px — CLOSED by default until location selected) */}
        {selectedUnitId && !compareOpen ? (
          <aside
            aria-label="Detail lokasi terpilih"
            className="v2-glass-panel fixed bottom-[92px] right-3 top-[128px] z-20 w-[356px] overflow-y-auto rounded-md p-4"
          >
            <LocationInspector
              unitId={selectedUnitId}
              scale={scale}
              protocol={protocol}
              activeModel={model}
              unitDetail={unitDetail}
              loading={detailLoading}
              error={detailError}
              onRetry={() => setDetailReloadTick((t) => t + 1)}
              onFocusUnit={() => focusSelectedUnit(selectedUnitId)}
              onClose={() => setSelectedUnitId(null)}
            />
          </aside>
        ) : null}

        {/* Bottom-Right Map Controls + Visual Basemap Gallery */}
        <div
          className={cn(
            "fixed bottom-8 z-20 flex flex-col items-end gap-2.5 transition-all",
            selectedUnitId && !compareOpen ? "right-[380px]" : "right-3"
          )}
        >
          <div className="v2-glass-bar flex flex-col overflow-hidden rounded-md">
            <button
              type="button"
              aria-label="Perbesar peta"
              onClick={() => primaryMapRef.current?.zoomIn({ duration: 220 })}
              className="flex h-9 w-9 items-center justify-center border-b border-ocean/10 text-ink hover:bg-white/80"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Perkecil peta"
              onClick={() => primaryMapRef.current?.zoomOut({ duration: 220 })}
              className="flex h-9 w-9 items-center justify-center border-b border-ocean/10 text-ink hover:bg-white/80"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Fokus ke wilayah kajian Teluk Pakedai"
              onClick={handleFitStudyArea}
              className="flex h-9 w-9 items-center justify-center border-b border-ocean/10 text-ink hover:bg-white/80"
            >
              <Crosshair className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Hadapkan utara ke atas"
              onClick={() => primaryMapRef.current?.easeTo({ bearing: 0, pitch: 0, duration: 260 })}
              className="flex h-9 w-9 items-center justify-center text-ink hover:bg-white/80"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <BasemapGallery
            variant="desktop"
            activeBasemap={basemap}
            onSelectBasemap={(id) => {
              setBasemap(id);
              setGalleryOpen(false);
            }}
            open={galleryOpen}
            onOpenChange={setGalleryOpen}
            tileStatus={tileStatus}
          />
        </div>

        {/* Single-line Honest Source Attribution */}
        <div className="fixed bottom-2 right-3 z-10 rounded-xs bg-white/85 px-2.5 py-0.5 text-[11px] font-medium text-ink shadow-xs backdrop-blur-sm">
          {activeBasemapMeta.attributionShort} · Kajian: Sentinel-2 2025/2026, GMW/CGMD 2023, BIG/RBI (pilot)
        </div>
      </div>

      {/* ================================================================= */}
      {/* MOBILE-NATIVE EXPERIENCE (< 1024px, 390 x 844)                    */}
      {/* ================================================================= */}
      <div className="lg:hidden">
        {/* Single Floating 48px Top Search Bar */}
        <header className="v2-glass-bar fixed left-3 right-3 top-3 z-30 flex h-[48px] items-center gap-1.5 rounded-md px-1.5">
          <button
            type="button"
            aria-label="Buka menu navigasi"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-sm text-ink hover:bg-ocean/10"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <Search className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari desa atau petak…"
              aria-label="Cari desa atau petak analisis"
              className="w-full bg-transparent text-[13px] text-ink placeholder:text-ink-muted focus:outline-none"
            />
          </div>

          <button
            type="button"
            aria-label="Filter model dan skala"
            onClick={() => {
              setMobileSheetMode("filters");
              setSheetSnap("medium");
            }}
            className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-sm text-ink hover:bg-ocean/10"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Mobile Search Dropdown */}
        {searchFocused ? (
          <div className="v2-glass-panel fixed left-3 right-3 top-[66px] z-40 rounded-md p-1.5">
            {QUICK_SEARCH_PRESETS.map((preset) => (
              <button
                key={preset.title}
                type="button"
                onMouseDown={() => {
                  if (preset.type === "unit") {
                    setSelectedUnitId(preset.id);
                    setMobileSheetMode("location");
                    setSheetSnap("medium");
                  } else {
                    setDesa(preset.village);
                  }
                  setSearchFocused(false);
                }}
                className="flex w-full flex-col rounded-sm px-2.5 py-2.5 text-left hover:bg-tidal/8"
              >
                <span className="text-[13px] font-semibold text-ink">{preset.title}</span>
                <span className="text-[11px] text-ink-muted">{preset.subtitle}</span>
              </button>
            ))}
          </div>
        ) : null}

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen ? (
          <div className="v2-glass-panel fixed left-3 right-3 top-[66px] z-40 space-y-2 rounded-md p-3">
            <div className="flex items-center justify-between border-b border-ocean/10 pb-2">
              <div className="flex items-center gap-2">
                <img src="/brand/Logo_SMR.png" alt="Logo SMR" width={22} height={26} />
                <span className="text-[14px] font-bold text-ink">SMR Teluk Pakedai</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-ink-secondary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <nav className="grid grid-cols-2 gap-1.5">
              {[
                { href: "/ux-v2-prototype/landing", label: "Beranda" },
                { href: "/ringkasan", label: "Ringkasan" },
                { href: "/analisis", label: "Analisis Spasial" },
                { href: "/ekonomi", label: "Potensi Ekonomi" },
                { href: "/verifikasi", label: "Prioritas Verifikasi" },
                { href: "/tentang", label: "Tentang SMR" },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex min-h-[44px] items-center rounded-sm bg-cloud/80 px-3 text-[13px] font-semibold text-ink"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        ) : null}

        {/* Contextual Floating Controls (right edge, cleanly above collapsed sheet) */}
        {sheetSnap === "collapsed" ? (
          <>
            <div className="v2-glass-bar fixed bottom-[126px] right-3 z-20 flex flex-col overflow-hidden rounded-md">
              <button
                type="button"
                aria-label="Lapisan dan legenda"
                onClick={() => {
                  setMobileSheetMode("layers");
                  setSheetSnap("medium");
                }}
                className="flex h-[44px] w-[44px] items-center justify-center border-b border-ocean/10 text-ink"
              >
                <Layers className="h-4 w-4 text-tidal" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Pilih peta dasar"
                onClick={() => {
                  setMobileSheetMode("basemap");
                  setSheetSnap("medium");
                }}
                className="flex h-[44px] w-[44px] items-center justify-center border-b border-ocean/10 text-ink"
              >
                <MapIcon className="h-4 w-4 text-tidal" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Fokus wilayah kajian"
                onClick={handleFitStudyArea}
                className="flex h-[44px] w-[44px] items-center justify-center text-ink"
              >
                <Crosshair className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Compact attribution chip above sheet (never collides with scale bar) */}
            <div className="fixed bottom-[122px] left-3 z-20">
              <button
                type="button"
                onClick={() => setMobileAttrOpen((v) => !v)}
                className="rounded-xs bg-white/85 px-2 py-1 text-[11px] font-medium text-ink shadow-xs backdrop-blur-sm"
              >
                © Esri · Sumber data
              </button>
              {mobileAttrOpen ? (
                <div className="v2-glass-panel mt-1.5 max-w-[260px] rounded-sm p-2 text-[11px] text-ink-secondary">
                  {activeBasemapMeta.attributionFull}. Kajian: Sentinel-2 2025/2026, GMW/CGMD 2023, BIG/RBI.
                </div>
              ) : null}
            </div>
          </>
        ) : null}

        {/* Single Adaptive 3-Snap Bottom Sheet */}
        <MobileSnapSheet
          snap={sheetSnap}
          onSnapChange={setSheetSnap}
          title={
            mobileSheetMode === "location" && selectedUnitId
              ? `Desa ${String(unitDetail?.desa ?? "Wilayah kajian")}`
              : mobileSheetMode === "layers"
                ? "Lapisan & legenda"
                : mobileSheetMode === "basemap"
                  ? "Peta dasar geografis"
                  : mobileSheetMode === "filters"
                    ? "Sumber peta & skala"
                    : "Teluk Pakedai · Skala 300 m"
          }
          subtitle={
            mobileSheetMode === "location" && selectedUnitId
              ? typeof unitDetail?.area_ha === "number"
                ? `Petak ${scale} m · ${formatAreaHa(unitDetail.area_ha)}`
                : `Petak analisis ${scale} m`
              : isDataLoading
                ? "Memuat petak analisis…"
                : `${SHORT_MODEL_LABELS[model]} · ${formatNumberId(stats.totalUnits)} petak`
          }
          onCloseAction={
            mobileSheetMode === "location" && selectedUnitId
              ? () => {
                  setSelectedUnitId(null);
                  setMobileSheetMode("summary");
                  setSheetSnap("collapsed");
                }
              : undefined
          }
        >
          {sheetSnap === "collapsed" ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileSheetMode("layers");
                  setSheetSnap("medium");
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-ocean/15 bg-white px-2.5 text-[12px] font-semibold text-ink"
              >
                <Layers className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
                Legenda
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileSheetMode("basemap");
                  setSheetSnap("medium");
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-ocean/15 bg-white px-2.5 text-[12px] font-semibold text-ink"
              >
                {activeBasemapMeta.label}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedUnitId("TB_300_980_33197");
                  setMobileSheetMode("location");
                  setSheetSnap("medium");
                }}
                className="inline-flex h-8 items-center rounded-sm bg-tidal/12 px-2.5 text-[12px] font-semibold text-tidal"
              >
                Contoh lokasi
              </button>
            </div>
          ) : mobileSheetMode === "location" && selectedUnitId ? (
            <LocationInspector
              unitId={selectedUnitId}
              scale={scale}
              protocol={protocol}
              activeModel={model}
              unitDetail={unitDetail}
              loading={detailLoading}
              error={detailError}
              onRetry={() => setDetailReloadTick((t) => t + 1)}
              onFocusUnit={() => focusSelectedUnit(selectedUnitId)}
              compactHeader
            />
          ) : mobileSheetMode === "basemap" ? (
            <BasemapGallery
              variant="mobile"
              activeBasemap={basemap}
              onSelectBasemap={(id) => setBasemap(id)}
              tileStatus={tileStatus}
            />
          ) : mobileSheetMode === "filters" ? (
            <div className="space-y-3">
              <div>
                <div className="text-[12px] font-bold text-ink">Desa pilot</div>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "ALL", label: "Semua" },
                      { id: "Kuala Karang", label: "K. Karang" },
                      { id: "Tanjung Bunga", label: "T. Bunga" },
                    ] as const
                  ).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setDesa(v.id)}
                      className={cn(
                        "min-h-[44px] rounded-sm border text-[12px] font-semibold",
                        desa === v.id
                          ? "border-tidal bg-tidal text-white"
                          : "border-ocean/15 bg-white text-ink"
                      )}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-[12px] font-bold text-ink">Sumber peta mangrove</div>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {(["SMR23", "GMW23", "CGMD23"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModel(m)}
                      className={cn(
                        "min-h-[44px] rounded-sm border text-[12px] font-semibold",
                        model === m
                          ? "border-tidal bg-tidal text-white"
                          : "border-ocean/15 bg-white text-ink"
                      )}
                    >
                      {m === "SMR23" ? "SMR" : m === "GMW23" ? "GMW 23" : "CGMD 23"}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-[12px] font-bold text-ink">Ukuran petak</div>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {([150, 300, 600] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setScale(sc)}
                      className={cn(
                        "min-h-[44px] rounded-sm border text-[12px] font-semibold",
                        scale === sc
                          ? "border-tidal bg-tidal text-white"
                          : "border-ocean/15 bg-white text-ink"
                      )}
                    >
                      {sc} m
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1">
                {ORDERED_CATEGORIES.map((cat) => {
                  const meta = SCREENING_CATEGORIES[cat];
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(active ? null : cat)}
                      className={cn(
                        "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-sm px-2.5 text-left",
                        active ? "bg-tidal/12 ring-1 ring-tidal/35" : "bg-cloud/60"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <CategoryLegendIcon category={cat} />
                        <span className="text-[13px] font-medium text-ink">
                          {meta.labelId}
                        </span>
                      </span>
                      {isDataLoading ? (
                        <span className="v2-skeleton h-3.5 w-8 rounded-xs" />
                      ) : (
                        <span className="font-mono text-[12px] font-semibold text-ink-secondary smr-tabular">
                          {formatNumberId(stats.counts[cat])}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2 border-t border-ocean/10 pt-2.5 text-[13px]">
                <label className="flex min-h-[40px] items-center justify-between">
                  <span>Citra Sentinel-2 2026</span>
                  <input
                    type="checkbox"
                    checked={showS2Imagery}
                    onChange={(e) => setShowS2Imagery(e.target.checked)}
                    className="h-4 w-4 accent-tidal"
                  />
                </label>
                <label className="flex min-h-[40px] items-center justify-between">
                  <span>Aset rujukan (BIG/RBI)</span>
                  <input
                    type="checkbox"
                    checked={showAssets}
                    onChange={(e) => setShowAssets(e.target.checked)}
                    className="h-4 w-4 accent-tidal"
                  />
                </label>
              </div>
            </div>
          )}
        </MobileSnapSheet>
      </div>
    </div>
  );
}
