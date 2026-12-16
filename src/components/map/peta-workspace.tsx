"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ChevronDown,
  Compass,
  Crosshair,
  Download,
  Eye,
  GitCompare,
  Layers,
  List,
  Map as MapIcon,
  Menu,
  Search,
  SlidersHorizontal,
  WifiOff,
  X,
} from "lucide-react";
import {
  BASEMAP_MAP,
  isOnlineEsriEnabled,
  type BasemapId,
} from "@/components/map/basemap-config";
import { BasemapGallery } from "@/components/map/basemap-gallery";
import { ComparisonToolbar } from "@/components/map/comparison-toolbar";
import {
  EvidenceInspector,
  type ActiveUnitScenarioContext,
} from "@/components/map/evidence-inspector";
import { LayerLegendPanel } from "@/components/map/layer-legend-panel";
import { MapTopBar } from "@/components/map/map-top-bar";
import {
  MobileSnapSheet,
  type SheetSnap,
} from "@/components/map/mobile-snap-sheet";
import {
  NoWebglFallback,
  type FallbackUnitRow,
} from "@/components/map/no-webgl-fallback";
import { ScenarioBanner } from "@/components/map/scenario-banner";
import type {
  ImageryOverlaySpec,
  UnitsFeatureCollection,
} from "@/components/map/smr-map-canvas";
import { GuidedTourOverlay } from "@/components/tour/guided-tour-overlay";
import { Button } from "@/components/ui/button";
import { GlassSurface } from "@/components/ui/glass-surface";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { formatAreaHa, formatNumberId } from "@/lib/formatters";
import {
  MAP_CATEGORY_LABELS_ID,
  SHARED_TEMPORAL_SUPPORT_NOTE,
} from "@/lib/geo/map-labels";
import { detectWebglSupport } from "@/lib/geo/map-style";
import { useScenarioOverlay } from "@/lib/geo/use-scenario-overlay";
import {
  DEFAULT_WORKSPACE_STATE,
  parseWorkspaceSearchParams,
  serializeWorkspaceSearchParams,
  type MapWorkspaceState,
} from "@/lib/geo/workspace-state";
import {
  UNIFIED_NAV_ITEMS,
  MODEL_LABELS_ID,
  type ProtocolType,
  type ScaleMeters,
  type ScreeningCategory,
  type ScreeningModel,
} from "@/lib/schemas";
import {
  getPrevTourStep,
  saveTourStatus,
  TOUR_CANONICAL_UNIT_ID,
  type TourStepId,
} from "@/lib/tour/tour-machine";
import {
  hasOfflineUrlParam,
  isExplicitOfflineActive,
  setExplicitOfflineMode,
  syncOfflineFromUrl,
} from "@/lib/offline/offline-mode";
import { cn } from "@/lib/utils";

const SmrMapCanvas = dynamic(
  () => import("@/components/map/smr-map-canvas").then((m) => m.SmrMapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#d4e6e2] p-6">
        <div className="w-72 rounded-md border border-white/80 bg-white/90 p-4 shadow-md">
          <LoadingSkeleton label="Memuat mesin peta spasial MapLibre..." lines={3} />
        </div>
      </div>
    ),
  }
);

export interface PetaWorkspaceBootstrap {
  datasetVersion: string;
  releaseDate: string;
  imageryOverlays: Record<string, ImageryOverlaySpec>;
  unavailableLayers: Array<{
    id: string;
    label_id: string;
    available: boolean;
    reason_id: string;
  }>;
  initialSearchParams: Record<string, string | string[] | undefined>;
}

const SHORT_MODEL_LABELS: Record<ScreeningModel, string> = {
  SMR23: "Gabungan SMR",
  GMW23: "GMW 2023",
  CGMD23: "CGMD 2023",
};

const QUICK_SEARCH_PRESETS = [
  {
    type: "unit" as const,
    id: "TB_300_980_33197",
    title: "Contoh prioritas: TB_300_980_33197",
    subtitle: "Desa Tanjung Bunga · 9,00 ha · Periksa lahan produktif",
  },
  {
    type: "village" as const,
    village: "Tanjung Bunga" as const,
    title: "Desa Tanjung Bunga",
    subtitle: "501 unit skrining · 3.946,50 ha",
  },
  {
    type: "village" as const,
    village: "Kuala Karang" as const,
    title: "Desa Kuala Karang",
    subtitle: "291 unit skrining · 2.235,17 ha",
  },
] as const;

function computeGeometryBbox(coords: unknown): [number, number, number, number] | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const visit = (node: unknown) => {
    if (!Array.isArray(node)) return;
    if (
      node.length >= 2 &&
      typeof node[0] === "number" &&
      typeof node[1] === "number"
    ) {
      const lng = node[0];
      const lat = node[1];
      if (lng < minX) minX = lng;
      if (lat < minY) minY = lat;
      if (lng > maxX) maxX = lng;
      if (lat > maxY) maxY = lat;
      return;
    }
    for (const child of node) visit(child);
  };

  visit(coords);
  if (!Number.isFinite(minX)) return null;
  return [minX, minY, maxX, maxY];
}

export function PetaWorkspace({
  bootstrap,
  opaqueMode = false,
  onToggleOpaqueMode = () => {},
}: {
  bootstrap: PetaWorkspaceBootstrap;
  opaqueMode?: boolean;
  onToggleOpaqueMode?: () => void;
}) {
  const initialParsed = React.useMemo(
    () => parseWorkspaceSearchParams(bootstrap.initialSearchParams),
    [bootstrap.initialSearchParams]
  );

  const [state, setState] = React.useState<MapWorkspaceState>(initialParsed.state);
  const [scaleChangeNotice, setScaleChangeNotice] = React.useState<{
    previousUnit: string;
    previousScale: ScaleMeters;
    suggestedUnit: string | null;
    suggestedRelation: string | null;
  } | null>(
    initialParsed.scaleMismatchUnit
      ? {
          previousUnit: initialParsed.scaleMismatchUnit,
          previousScale: 300,
          suggestedUnit: null,
          suggestedRelation: null,
        }
      : null
  );

  const [scenarioScaleNotice, setScenarioScaleNotice] = React.useState<string | null>(
    initialParsed.scenarioScaleMismatch
      ? initialParsed.scenarioMismatchReason === "protocol"
        ? `Skenario ${initialParsed.scenarioScaleMismatch} dinonaktifkan karena hanya berlaku pada protokol absolut 300 m.`
        : `Skenario ${initialParsed.scenarioScaleMismatch} dinonaktifkan karena hanya berlaku pada skala baseline 300 m.`
      : null
  );

  const [webglAvailable, setWebglAvailable] = React.useState(true);
  const [offlineResolved, setOfflineResolved] = React.useState(
    !isOnlineEsriEnabled() || initialParsed.state.basemap === "luring"
  );
  const [mapRuntimeError, setMapRuntimeError] = React.useState<string | null>(null);
  const [tileStatus, setTileStatus] = React.useState<"loading" | "ready" | "error">("ready");
  const [isMobile, setIsMobile] = React.useState(false);

  // Desktop UI state: Left rail open by default, right inspector CLOSED by default until unit selected
  const [leftOpen, setLeftOpen] = React.useState(!initialParsed.state.compare);
  const [rightOpen, setRightOpen] = React.useState(Boolean(initialParsed.state.unit));
  const [analysisPopoverOpen, setAnalysisPopoverOpen] = React.useState(false);
  const [galleryOpen, setGalleryOpen] = React.useState(false);
  const [inspectorTechOpen, setInspectorTechOpen] = React.useState(false);

  // Mobile sheet & menu state (one active primary sheet)
  const [sheetSnap, setSheetSnap] = React.useState<SheetSnap>(
    initialParsed.state.unit ? "medium" : "collapsed"
  );
  const [mobileSheetMode, setMobileSheetMode] = React.useState<
    "summary" | "location" | "layers" | "basemap" | "filters"
  >(initialParsed.state.unit ? "location" : "summary");
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  // Guided Tour 7-state machine
  const [tourActive, setTourActive] = React.useState(initialParsed.startTour);
  const [tourStep, setTourStep] = React.useState<TourStepId>("welcome");
  const tourTriggerRef = React.useRef<HTMLButtonElement | null>(null);
  const mobileMenuTriggerRef = React.useRef<HTMLButtonElement | null>(null);
  const preTourSnapshotRef = React.useRef<{
    state: MapWorkspaceState;
    leftOpen: boolean;
    rightOpen: boolean;
    inspectorTechOpen: boolean;
    mobileSheetMode: "summary" | "location" | "layers" | "basemap" | "filters";
    sheetSnap: SheetSnap;
    hadCustomPreState: boolean;
  } | null>(null);

  const [searchInput, setSearchInput] = React.useState(
    initialParsed.state.unit ?? ""
  );
  const [searchFocused, setSearchFocused] = React.useState(false);
  const [searchError, setSearchError] = React.useState<string | null>(null);
  const [focusBbox, setFocusBbox] = React.useState<
    [number, number, number, number] | null
  >(null);

  // Cache GeoJSON per (scale, protocol)
  const unitsCacheRef = React.useRef<Map<string, UnitsFeatureCollection>>(new Map());
  const [unitsGeoJson, setUnitsGeoJson] = React.useState<UnitsFeatureCollection | null>(null);
  const [unitsLoading, setUnitsLoading] = React.useState(true);
  const [unitsError, setUnitsError] = React.useState<string | null>(null);
  const [unitsReloadTick, setUnitsReloadTick] = React.useState(0);

  // Selected unit detail fetch state with AbortController & request sequence guard
  const unitDetailSeqRef = React.useRef(0);
  const [unitDetail, setUnitDetail] = React.useState<Record<string, unknown> | null>(null);
  const [unitDetailStatus, setUnitDetailStatus] = React.useState<
    "idle" | "loading" | "ready" | "not_found" | "error"
  >(initialParsed.state.unit ? "loading" : "idle");
  const [unitDetailLoading, setUnitDetailLoading] = React.useState(
    Boolean(initialParsed.state.unit)
  );
  const [unitDetailError, setUnitDetailError] = React.useState<string | null>(null);
  const [detailReloadTick, setDetailReloadTick] = React.useState(0);

  // Responsive viewport & client URL hydration
  React.useEffect(() => {
    setWebglAvailable(detectWebglSupport());
    const updateViewport = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (!mobile) {
        setMobileMenuOpen(false);
      }
    };
    updateViewport();
    window.addEventListener("resize", updateViewport);

    syncOfflineFromUrl();
    const offlinePreferred = isExplicitOfflineActive();
    let effectiveInitialState = initialParsed.state;

    if (typeof window !== "undefined" && window.location.search) {
      const sp = new URLSearchParams(window.location.search);
      const parsed = parseWorkspaceSearchParams(sp);
      effectiveInitialState = parsed.state;
      const explicitOnlineBasemap =
        sp.has("basemap") && sp.get("basemap") !== "luring" && sp.get("offline") !== "1";

      if (offlinePreferred && !explicitOnlineBasemap) {
        effectiveInitialState = { ...effectiveInitialState, basemap: "luring" };
      }

      const nextSerialized = serializeWorkspaceSearchParams(effectiveInitialState);
      const initialSerialized = serializeWorkspaceSearchParams(initialParsed.state);
      if (nextSerialized !== initialSerialized) {
        setState(effectiveInitialState);
      }
      if (effectiveInitialState.unit) {
        setSearchInput(effectiveInitialState.unit);
        setRightOpen(true);
        if (window.innerWidth < 1024) {
          setMobileSheetMode("location");
          setSheetSnap("medium");
        }
      }
      if (effectiveInitialState.compare) {
        setLeftOpen(false);
      }
      if (parsed.scaleMismatchUnit) {
        setScaleChangeNotice({
          previousUnit: parsed.scaleMismatchUnit,
          previousScale: 300,
          suggestedUnit: null,
          suggestedRelation: null,
        });
      }
      if (parsed.scenarioScaleMismatch) {
        setScenarioScaleNotice(
          parsed.scenarioMismatchReason === "protocol"
            ? `Skenario ${parsed.scenarioScaleMismatch} dinonaktifkan karena hanya berlaku pada protokol absolut 300 m.`
            : `Skenario ${parsed.scenarioScaleMismatch} dinonaktifkan karena hanya berlaku pada skala baseline 300 m.`
        );
      }
      if (parsed.startTour) {
        const hasCustom =
          effectiveInitialState.model !== "SMR23" ||
          Boolean(effectiveInitialState.scenario) ||
          effectiveInitialState.desa !== "ALL" ||
          Boolean(effectiveInitialState.category) ||
          effectiveInitialState.scale !== 300 ||
          effectiveInitialState.protocol !== "absolute" ||
          effectiveInitialState.compare ||
          Boolean(effectiveInitialState.unit);
        preTourSnapshotRef.current = {
          state: effectiveInitialState,
          leftOpen: !effectiveInitialState.compare,
          rightOpen: Boolean(effectiveInitialState.unit),
          inspectorTechOpen: false,
          mobileSheetMode: effectiveInitialState.unit ? "location" : "summary",
          sheetSnap: effectiveInitialState.unit ? "medium" : "collapsed",
          hadCustomPreState: hasCustom,
        };
        setTourStep("welcome");
        setTourActive(true);
      }
    } else if (offlinePreferred && !hasOfflineUrlParam()) {
      setState((prev) => ({ ...prev, basemap: "luring" }));
    }

    setOfflineResolved(true);
    return () => window.removeEventListener("resize", updateViewport);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Synchronize state -> URL query string without navigation reloads
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const qs = serializeWorkspaceSearchParams(state);
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [state]);

  // Fetch GeoJSON for active (scale, protocol) with cache & AbortController
  React.useEffect(() => {
    const cacheKey = `${state.scale}_${state.protocol}`;
    const cached = unitsCacheRef.current.get(cacheKey);
    if (cached) {
      setUnitsGeoJson(cached);
      setUnitsLoading(false);
      setUnitsError(null);
      return;
    }

    const controller = new AbortController();
    setUnitsLoading(true);
    setUnitsError(null);

    fetch(
      `/api/v1/units?scale=${state.scale}&protocol=${state.protocol}`,
      { mode: "cors", credentials: "same-origin", signal: controller.signal }
    )
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(
            body?.error?.message ?? `Gagal memuat unit skala ${state.scale} m.`
          );
        }
        return res.json();
      })
      .then((payload) => {
        const fc: UnitsFeatureCollection = {
          type: "FeatureCollection",
          features: payload.features ?? [],
        };
        unitsCacheRef.current.set(cacheKey, fc);
        setUnitsGeoJson(fc);
        setUnitsLoading(false);
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setUnitsError(
          err instanceof Error
            ? err.message
            : "Gagal mengambil poligon unit spasial."
        );
        setUnitsLoading(false);
      });

    return () => controller.abort();
  }, [state.scale, state.protocol, unitsReloadTick]);

  // Center on initial URL unit once unitsGeoJson loads
  const centeredInitialUnitRef = React.useRef(false);
  React.useEffect(() => {
    if (centeredInitialUnitRef.current || !unitsGeoJson || !state.unit) return;
    const found = unitsGeoJson.features.find((f) => f.id === state.unit);
    if (found) {
      centeredInitialUnitRef.current = true;
      const bbox = computeGeometryBbox(found.geometry.coordinates);
      if (bbox) setFocusBbox(bbox);
    }
  }, [unitsGeoJson, state.unit]);

  // Fetch selected unit detail record from /api/v1/unit/[id]
  React.useEffect(() => {
    if (!state.unit) {
      unitDetailSeqRef.current += 1;
      setUnitDetail(null);
      setUnitDetailStatus("idle");
      setUnitDetailLoading(false);
      setUnitDetailError(null);
      return;
    }

    const controller = new AbortController();
    const mySeq = ++unitDetailSeqRef.current;
    setUnitDetailStatus("loading");
    setUnitDetailLoading(true);
    setUnitDetailError(null);

    fetch(
      `/api/v1/unit/${encodeURIComponent(state.unit)}?scale=${state.scale}&protocol=${state.protocol}`,
      { signal: controller.signal }
    )
      .then(async (res) => {
        if (mySeq !== unitDetailSeqRef.current) return null;
        if (res.status === 404) {
          const body = await res.json().catch(() => null);
          const err = new Error(
            body?.error?.message ?? `Detail lokasi ${state.unit} tidak ditemukan.`
          ) as Error & { isNotFound?: boolean };
          err.isNotFound = true;
          throw err;
        }
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(
            body?.error?.message ?? `Gagal memuat detail lokasi ${state.unit}.`
          );
        }
        return res.json();
      })
      .then((payload) => {
        if (!payload || mySeq !== unitDetailSeqRef.current) return;
        setUnitDetail(payload.unit ?? null);
        setUnitDetailStatus(payload.unit ? "ready" : "not_found");
        setUnitDetailLoading(false);
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError" || mySeq !== unitDetailSeqRef.current) {
          return;
        }
        const isNotFound = Boolean((err as { isNotFound?: boolean }).isNotFound);
        setUnitDetailStatus(isNotFound ? "not_found" : "error");
        setUnitDetailError(
          err instanceof Error ? err.message : "Gagal memuat detail lokasi."
        );
        setUnitDetailLoading(false);
      });

    return () => controller.abort();
  }, [state.unit, state.scale, state.protocol, detailReloadTick]);

  // Overlay Stage 6F.2 scenario decisions when ?scenario=Sxxx is active at 300 m absolut
  const activeScenarioId =
    state.scale === 300 && state.protocol === "absolute" ? state.scenario : null;
  const scenarioOverlay = useScenarioOverlay(
    unitsGeoJson,
    state.scale,
    activeScenarioId,
    state.model
  );
  const effectiveUnitsGeoJson = scenarioOverlay.effectiveUnitsGeoJson;

  // Compute live legend counts, filtered rows & model comparison stats
  const derivedStats = React.useMemo(() => {
    const counts: Record<ScreeningCategory, number> = {
      ASSET_REVIEW: 0,
      HABITAT_REVIEW: 0,
      WEAK_REVIEW: 0,
      INSUFFICIENT: 0,
      NO_SIGNAL: 0,
    };
    let villageUnitCount = 0;
    let villageAreaHa = 0;
    let compareAdequateCount = 0;
    let compareDifferCount = 0;
    const filteredRows: FallbackUnitRow[] = [];

    const features = effectiveUnitsGeoJson?.features ?? [];
    for (const feat of features) {
      const p = feat.properties;
      const desa = String(p.desa ?? "");
      if (state.desa !== "ALL" && desa !== state.desa) continue;

      const area = Number(p.area_ha ?? 0);
      const adequate = Boolean(p.adequate);
      const gmw = String(p.GMW23 ?? "NO_SIGNAL") as ScreeningCategory;
      const cgmd = String(p.CGMD23 ?? "NO_SIGNAL") as ScreeningCategory;
      const smr = String(p.SMR23 ?? "NO_SIGNAL") as ScreeningCategory;
      const activeCat = String(p[state.model] ?? smr) as ScreeningCategory;

      villageUnitCount += 1;
      villageAreaHa += area;
      if (activeCat in counts) {
        counts[activeCat] += 1;
      }

      if (adequate) {
        compareAdequateCount += 1;
        const leftVal = String(p[state.compareLeftModel] ?? "");
        const rightVal = String(p[state.compareRightModel] ?? "");
        if (leftVal !== rightVal) {
          compareDifferCount += 1;
        }
      }

      if (state.category && activeCat !== state.category) continue;
      filteredRows.push({
        unit_id: String(p.unit_id ?? feat.id),
        desa,
        area_ha: area,
        adequate,
        GMW23: gmw,
        CGMD23: cgmd,
        SMR23: smr,
        verification_priority:
          typeof p.verification_priority === "string"
            ? p.verification_priority
            : undefined,
      });
    }

    return {
      counts,
      villageUnitCount,
      villageAreaHa,
      compareAdequateCount,
      compareDifferCount,
      filteredRows,
    };
  }, [
    effectiveUnitsGeoJson,
    state.desa,
    state.model,
    state.category,
    state.compareLeftModel,
    state.compareRightModel,
  ]);

  // Search suggestions (matches both unit ID and village name)
  const searchSuggestions = React.useMemo(() => {
    const q = searchInput.trim().toUpperCase();
    if (!q || q === state.unit?.toUpperCase()) return [];
    const features = effectiveUnitsGeoJson?.features ?? [];
    const matches: Array<{
      unit_id: string;
      desa: string;
      category: ScreeningCategory;
    }> = [];
    for (const f of features) {
      const uid = String(f.properties.unit_id ?? f.id);
      const desaName = String(f.properties.desa ?? "");
      if (
        uid.toUpperCase().includes(q) ||
        desaName.toUpperCase().includes(q)
      ) {
        matches.push({
          unit_id: uid,
          desa: desaName,
          category: String(
            f.properties[state.model] ?? "NO_SIGNAL"
          ) as ScreeningCategory,
        });
        if (matches.length >= 6) break;
      }
    }
    return matches;
  }, [searchInput, state.unit, state.model, effectiveUnitsGeoJson]);

  const handleSelectUnit = React.useCallback(
    (unitId: string, panToUnit = false) => {
      setSearchError(null);
      setScaleChangeNotice(null);
      setSearchFocused(false);
      setGalleryOpen(false);
      setAnalysisPopoverOpen(false);
      setSearchInput(unitId);
      if (unitId !== state.unit) {
        setUnitDetailStatus("loading");
        setUnitDetailLoading(true);
        setUnitDetailError(null);
      }
      setState((prev) => ({ ...prev, unit: unitId }));
      setRightOpen(true);
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        setMobileSheetMode("location");
        setSheetSnap("medium");
      }
      if (panToUnit && effectiveUnitsGeoJson) {
        const feat = effectiveUnitsGeoJson.features.find((f) => f.id === unitId);
        if (feat) {
          const bbox = computeGeometryBbox(feat.geometry.coordinates);
          if (bbox) setFocusBbox(bbox);
        }
      }
    },
    [effectiveUnitsGeoJson, state.unit]
  );

  const handleClearSelection = React.useCallback(() => {
    setSearchInput("");
    setRightOpen(false);
    setState((prev) => ({ ...prev, unit: null }));
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileSheetMode("summary");
      setSheetSnap("collapsed");
    }
  }, []);

  // Explicit scale-change handler: NEVER silently retain cross-scale ID
  const handleScaleChange = (nextScaleStr: string) => {
    const nextScale = Number(nextScaleStr) as ScaleMeters;
    if (nextScale === state.scale) return;

    let suggestedUnit: string | null = null;
    let suggestedRelation: string | null = null;

    if (state.unit && unitDetail) {
      const h = (unitDetail.hierarchy ?? {}) as {
        parent_300m?: string;
        parent_600m?: string;
        child_300m_ids?: string[];
        child_150m_ids?: string[];
      };
      if (nextScale === 600 && h.parent_600m) {
        suggestedUnit = h.parent_600m;
        suggestedRelation = "unit induk 600 m";
      } else if (nextScale === 300 && h.parent_300m) {
        suggestedUnit = h.parent_300m;
        suggestedRelation = "unit induk 300 m";
      } else if (nextScale === 300 && h.child_300m_ids?.[0]) {
        suggestedUnit = h.child_300m_ids[0];
        suggestedRelation = `salah satu dari ${h.child_300m_ids.length} unit anak 300 m`;
      } else if (nextScale === 150 && h.child_150m_ids?.[0]) {
        suggestedUnit = h.child_150m_ids[0];
        suggestedRelation = `salah satu dari ${h.child_150m_ids.length} unit anak 150 m`;
      }

      setScaleChangeNotice({
        previousUnit: state.unit,
        previousScale: state.scale,
        suggestedUnit,
        suggestedRelation,
      });
    } else {
      setScaleChangeNotice(null);
    }

    setScenarioScaleNotice(
      state.scenario && nextScale !== 300
        ? `Skenario ${state.scenario} dinonaktifkan karena hanya berlaku pada skala baseline 300 m.`
        : null
    );

    setSearchInput("");
    setSearchError(null);
    setRightOpen(false);
    setState((prev) => ({
      ...prev,
      scale: nextScale,
      unit: null,
      scenario:
        nextScale === 300 && prev.protocol === "absolute" ? prev.scenario : null,
    }));
  };

  const handleProtocolChange = (nextProtocolStr: string) => {
    const nextProtocol = nextProtocolStr as ProtocolType;
    if (nextProtocol === state.protocol) return;

    setScenarioScaleNotice(
      state.scenario && nextProtocol !== "absolute"
        ? `Skenario ${state.scenario} dinonaktifkan karena hanya berlaku pada protokol absolut 300 m.`
        : null
    );

    setState((prev) => ({
      ...prev,
      protocol: nextProtocol,
      scenario:
        nextProtocol === "absolute" && prev.scale === 300 ? prev.scenario : null,
    }));
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim().toUpperCase();
    if (!q) {
      setSearchError(null);
      return;
    }
    if (q.includes("TANJUNG")) {
      setState((prev) => ({ ...prev, desa: "Tanjung Bunga" }));
      setSearchFocused(false);
      setSearchError(null);
      return;
    }
    if (q.includes("KUALA")) {
      setState((prev) => ({ ...prev, desa: "Kuala Karang" }));
      setSearchFocused(false);
      setSearchError(null);
      return;
    }
    const features = effectiveUnitsGeoJson?.features ?? [];
    const exact = features.find((f) => f.id.toUpperCase() === q);
    const target = exact ?? searchSuggestions[0];
    if (target) {
      const uid = "id" in target ? target.id : target.unit_id;
      handleSelectUnit(uid, true);
    } else {
      setSearchError(
        `ID '${searchInput.trim()}' tidak ditemukan pada skala ${state.scale} m.`
      );
    }
  };

  const handleResetAll = () => {
    setSearchInput("");
    setSearchError(null);
    setScaleChangeNotice(null);
    setRightOpen(false);
    setLeftOpen(true);
    setState((prev) => ({
      ...DEFAULT_WORKSPACE_STATE,
      basemap: prev.basemap,
      fallbackList: prev.fallbackList,
    }));
  };

  const toggleCompareMode = (nextCompare?: boolean) => {
    setState((prev) => {
      const next = nextCompare ?? !prev.compare;
      if (next) {
        setLeftOpen(false);
        setRightOpen(false);
        setAnalysisPopoverOpen(false);
        setGalleryOpen(false);
      } else {
        setLeftOpen(true);
        if (prev.unit) setRightOpen(true);
      }
      return { ...prev, compare: next };
    });
  };

  const activeUnitScenario = React.useMemo<ActiveUnitScenarioContext | null>(() => {
    if (!state.scenario || state.scale !== 300 || !state.unit || !effectiveUnitsGeoJson) {
      return null;
    }
    const feat = effectiveUnitsGeoJson.features.find(
      (f) => String(f.properties.unit_id ?? f.id) === state.unit
    );
    if (!feat || typeof feat.properties.scenario_id !== "string") {
      return null;
    }
    return {
      id: feat.properties.scenario_id,
      GMW23: feat.properties.GMW23 as ScreeningCategory,
      CGMD23: feat.properties.CGMD23 as ScreeningCategory,
      SMR23: feat.properties.SMR23 as ScreeningCategory,
      adequate: Boolean(feat.properties.adequate),
      changedVsBase: Boolean(feat.properties.scenario_changed_vs_base),
    };
  }, [state.scenario, state.scale, state.unit, effectiveUnitsGeoJson]);

  const filteredExportHref = React.useMemo(() => {
    const sp = new URLSearchParams({
      source: "units",
      scale: String(state.scale),
      protocol: state.protocol,
      desa: state.desa,
      model: state.model,
    });
    if (state.category) sp.set("category", state.category);
    if (state.scenario && state.scale === 300 && state.protocol === "absolute") {
      sp.set("scenario", state.scenario);
    }
    return `/api/v1/export?${sp.toString()}`;
  }, [
    state.scale,
    state.protocol,
    state.desa,
    state.model,
    state.category,
    state.scenario,
  ]);

  // Guided Tour 7-state orchestration
  const lastStepDirectionRef = React.useRef<"forward" | "back">("forward");

  const goToTourStep = React.useCallback(
    (nextStep: TourStepId, direction: "forward" | "back") => {
      const narrow = typeof window !== "undefined" && window.innerWidth < 1024;
      lastStepDirectionRef.current = direction;
      setTourStep(nextStep);

      switch (nextStep) {
        case "welcome":
          setLeftOpen(true);
          setRightOpen(false);
          if (narrow) {
            setMobileSheetMode("summary");
            setSheetSnap("collapsed");
          }
          setState((prev) => (prev.scenario ? { ...prev, scenario: null } : prev));
          break;
        case "step1_layer":
          setLeftOpen(true);
          setRightOpen(false);
          if (narrow) {
            setMobileSheetMode("layers");
            setSheetSnap("medium");
          }
          setState((prev) => ({
            ...prev,
            scale: 300,
            protocol: "absolute",
            desa: "ALL",
            category: null,
            compare: false,
            scenario: null,
            showScreeningGrid:
              direction === "forward" ? false : prev.showScreeningGrid,
          }));
          break;
        case "step2_legend":
          setLeftOpen(true);
          setRightOpen(false);
          if (narrow) {
            setMobileSheetMode("layers");
            setSheetSnap("medium");
          }
          setState((prev) => ({ ...prev, showScreeningGrid: true }));
          break;
        case "step3_select_unit":
          if (narrow) {
            setSheetSnap("collapsed");
            setMobileSheetMode("summary");
          }
          setState((prev) => ({
            ...prev,
            scale: 300,
            protocol: "absolute",
            desa: "ALL",
            category: null,
            showScreeningGrid: true,
            unit: direction === "forward" ? null : prev.unit,
          }));
          break;
        case "step4_rationale":
          setRightOpen(true);
          if (narrow) {
            setMobileSheetMode("location");
            setSheetSnap("medium");
          }
          if (state.unit !== TOUR_CANONICAL_UNIT_ID) {
            handleSelectUnit(TOUR_CANONICAL_UNIT_ID, true);
          }
          break;
        case "step5_evidence":
          setRightOpen(true);
          if (narrow) {
            setMobileSheetMode("location");
            setSheetSnap("expanded");
          }
          if (direction === "forward") {
            setInspectorTechOpen(false);
          }
          break;
        case "complete":
          if (narrow) {
            setSheetSnap("collapsed");
          }
          saveTourStatus("completed");
          break;
      }
    },
    [handleSelectUnit, state.unit]
  );

  const startTourFlow = React.useCallback(() => {
    if (!tourActive) {
      const hasCustom =
        state.model !== "SMR23" ||
        Boolean(state.scenario) ||
        state.desa !== "ALL" ||
        Boolean(state.category) ||
        state.scale !== 300 ||
        state.protocol !== "absolute" ||
        state.compare ||
        Boolean(state.unit);
      preTourSnapshotRef.current = {
        state,
        leftOpen,
        rightOpen,
        inspectorTechOpen,
        mobileSheetMode,
        sheetSnap,
        hadCustomPreState: hasCustom,
      };
    }
    setTourActive(true);
    goToTourStep("welcome", "forward");
  }, [
    tourActive,
    state,
    leftOpen,
    rightOpen,
    inspectorTechOpen,
    mobileSheetMode,
    sheetSnap,
    goToTourStep,
  ]);

  React.useEffect(() => {
    const onStartTour = () => startTourFlow();
    window.addEventListener("smr:start-tour", onStartTour);
    return () => window.removeEventListener("smr:start-tour", onStartTour);
  }, [startTourFlow]);

  const tourActionConfirmed = React.useMemo(() => {
    if (tourStep === "step1_layer") return state.showScreeningGrid === true;
    if (tourStep === "step3_select_unit") {
      return (
        state.unit === TOUR_CANONICAL_UNIT_ID &&
        !unitDetailLoading &&
        unitDetail?.unit_id === TOUR_CANONICAL_UNIT_ID
      );
    }
    if (tourStep === "step5_evidence") return inspectorTechOpen === true;
    return true;
  }, [
    tourStep,
    state.showScreeningGrid,
    state.unit,
    unitDetailLoading,
    unitDetail,
    inspectorTechOpen,
  ]);

  const prevStep1ConfirmedRef = React.useRef(false);
  React.useEffect(() => {
    if (!tourActive || tourStep !== "step1_layer") {
      prevStep1ConfirmedRef.current = false;
      return;
    }
    if (!state.showScreeningGrid) {
      lastStepDirectionRef.current = "forward";
      prevStep1ConfirmedRef.current = false;
      return;
    }
    if (lastStepDirectionRef.current === "back") return;
    if (state.showScreeningGrid && !prevStep1ConfirmedRef.current) {
      prevStep1ConfirmedRef.current = true;
      goToTourStep("step2_legend", "forward");
    }
  }, [tourActive, tourStep, state.showScreeningGrid, goToTourStep]);

  const prevStep3ConfirmedRef = React.useRef(false);
  React.useEffect(() => {
    if (!tourActive || tourStep !== "step3_select_unit") {
      prevStep3ConfirmedRef.current = false;
      return;
    }
    if (state.unit !== TOUR_CANONICAL_UNIT_ID) {
      lastStepDirectionRef.current = "forward";
      prevStep3ConfirmedRef.current = false;
      return;
    }
    if (lastStepDirectionRef.current === "back") return;
    const ready =
      state.unit === TOUR_CANONICAL_UNIT_ID &&
      !unitDetailLoading &&
      unitDetail?.unit_id === TOUR_CANONICAL_UNIT_ID;
    if (ready && !prevStep3ConfirmedRef.current) {
      prevStep3ConfirmedRef.current = true;
      goToTourStep("step4_rationale", "forward");
    }
  }, [tourActive, tourStep, state.unit, unitDetailLoading, unitDetail, goToTourStep]);

  const restorePreTourSnapshot = React.useCallback((restoreAlways: boolean) => {
    const snap = preTourSnapshotRef.current;
    if (snap && (restoreAlways || snap.hadCustomPreState)) {
      setState((prev) => ({
        ...snap.state,
        basemap: snap.state.basemap ?? prev.basemap,
      }));
      setSearchInput(snap.state.unit ?? "");
      setLeftOpen(snap.leftOpen);
      setRightOpen(snap.rightOpen);
      setInspectorTechOpen(snap.inspectorTechOpen);
      setMobileSheetMode(snap.mobileSheetMode);
      setSheetSnap(snap.sheetSnap);
    }
    preTourSnapshotRef.current = null;
  }, []);

  const focusReturnTrigger = React.useCallback(() => {
    requestAnimationFrame(() => {
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        mobileMenuTriggerRef.current?.focus();
      } else {
        tourTriggerRef.current?.focus();
      }
    });
  }, []);

  const handleTourPrimaryAction = React.useCallback(() => {
    if (tourStep === "welcome") {
      goToTourStep("step1_layer", "forward");
      return;
    }
    if (tourStep === "step1_layer") {
      if (!state.showScreeningGrid) {
        setState((prev) => ({ ...prev, showScreeningGrid: true }));
      } else {
        goToTourStep("step2_legend", "forward");
      }
      return;
    }
    if (tourStep === "step2_legend") {
      goToTourStep("step3_select_unit", "forward");
      return;
    }
    if (tourStep === "step3_select_unit") {
      if (state.unit !== TOUR_CANONICAL_UNIT_ID) {
        handleSelectUnit(TOUR_CANONICAL_UNIT_ID, true);
      } else if (unitDetail?.unit_id === TOUR_CANONICAL_UNIT_ID) {
        goToTourStep("step4_rationale", "forward");
      }
      return;
    }
    if (tourStep === "step4_rationale") {
      goToTourStep("step5_evidence", "forward");
      return;
    }
    if (tourStep === "step5_evidence") {
      if (!inspectorTechOpen) {
        setInspectorTechOpen(true);
      } else {
        goToTourStep("complete", "forward");
      }
      return;
    }
    if (tourStep === "complete") {
      saveTourStatus("completed");
      setTourActive(false);
      restorePreTourSnapshot(false);
      focusReturnTrigger();
    }
  }, [
    tourStep,
    state.showScreeningGrid,
    state.unit,
    unitDetail,
    inspectorTechOpen,
    goToTourStep,
    handleSelectUnit,
    restorePreTourSnapshot,
    focusReturnTrigger,
  ]);

  const handleTourBack = React.useCallback(() => {
    goToTourStep(getPrevTourStep(tourStep), "back");
  }, [tourStep, goToTourStep]);

  const handleTourSkip = React.useCallback(() => {
    saveTourStatus("dismissed");
    setTourActive(false);
    restorePreTourSnapshot(true);
    focusReturnTrigger();
  }, [restorePreTourSnapshot, focusReturnTrigger]);

  const tourPendingLabel = React.useMemo(() => {
    if (tourStep === "step1_layer" && !state.showScreeningGrid) {
      return "Menunggu lapisan Petak analisis diaktifkan...";
    }
    if (tourStep === "step3_select_unit" && !tourActionConfirmed) {
      return state.unit === TOUR_CANONICAL_UNIT_ID && unitDetailLoading
        ? "Memuat detail bukti TB_300_980_33197..."
        : "Menunggu unit TB_300_980_33197 dipilih...";
    }
    if (tourStep === "step5_evidence" && !inspectorTechOpen) {
      return "Klik bagian Data Teknis pada inspektor atau tekan tombol di bawah.";
    }
    return undefined;
  }, [
    tourStep,
    state.showScreeningGrid,
    state.unit,
    unitDetailLoading,
    tourActionConfirmed,
    inspectorTechOpen,
  ]);

  const tourTargetMissingNote = React.useMemo(() => {
    if (unitsError) {
      return "Data unit spasial gagal dimuat. Anda dapat menutup panduan lalu menekan tombol muat ulang.";
    }
    if (
      (tourStep === "step4_rationale" || tourStep === "step5_evidence") &&
      unitDetailError
    ) {
      return "Detail lokasi TB_300_980_33197 gagal dimuat. Gunakan tombol muat ulang pada panel inspektor.";
    }
    return null;
  }, [unitsError, unitDetailError, tourStep]);

  const useFallbackList =
    !webglAvailable || Boolean(mapRuntimeError) || state.fallbackList;

  const focusSelectedUnit = (unitId: string) => {
    if (!effectiveUnitsGeoJson) return;
    const feat = effectiveUnitsGeoJson.features.find(
      (f) => String(f.properties.unit_id ?? f.id) === unitId
    );
    if (feat) {
      const bbox = computeGeometryBbox(feat.geometry.coordinates);
      if (bbox) setFocusBbox(bbox);
    }
  };

  const layerPanelContent = (
    <LayerLegendPanel
      state={state}
      counts={derivedStats.counts}
      villageUnitCount={derivedStats.villageUnitCount}
      villageAreaHa={derivedStats.villageAreaHa}
      loading={unitsLoading}
      unavailableLayers={bootstrap.unavailableLayers}
      onUpdateState={setState}
      onResetAll={handleResetAll}
      onCollapse={!isMobile ? () => setLeftOpen(false) : undefined}
    />
  );

  const unitDetailMatches = Boolean(
    unitDetail && String(unitDetail.unit_id ?? "") === state.unit
  );

  const renderInspectorPanel = (compactHeader: boolean) => (
    <EvidenceInspector
      datasetVersion={bootstrap.datasetVersion}
      releaseDate={bootstrap.releaseDate}
      selectedUnitId={state.unit}
      scale={state.scale}
      protocol={state.protocol}
      activeModel={state.model}
      activeScenario={activeUnitScenario}
      unitDetail={unitDetail}
      loading={
        unitDetailLoading ||
        (Boolean(state.unit) &&
          !unitDetailMatches &&
          unitDetailStatus !== "not_found" &&
          unitDetailStatus !== "error")
      }
      status={unitDetailStatus}
      error={unitDetailError}
      filteredExportHref={filteredExportHref}
      technicalOpen={inspectorTechOpen}
      compactHeader={compactHeader}
      onTechnicalOpenChange={setInspectorTechOpen}
      onRetry={() => setDetailReloadTick((t) => t + 1)}
      onSelectUnit={(uid) => handleSelectUnit(uid, true)}
      onFocusUnit={state.unit ? () => focusSelectedUnit(state.unit!) : undefined}
      onClearSelection={handleClearSelection}
    />
  );

  const mobileSheetTitle =
    mobileSheetMode === "location" && state.unit
      ? unitDetail
        ? `Desa ${String(unitDetail.desa ?? "")}`
        : "Detail Lokasi Terpilih"
      : mobileSheetMode === "layers"
        ? "Lapisan & legenda"
        : mobileSheetMode === "basemap"
          ? "Peta dasar geografis"
          : mobileSheetMode === "filters"
            ? "Model, skala & unduhan"
            : `Teluk Pakedai · Skala ${state.scale} m`;

  const mobileSheetUnitId =
    mobileSheetMode === "location" && state.unit ? state.unit : null;

  const mobileSheetSubtitle =
    mobileSheetMode === "location" && unitDetail
      ? `${MAP_CATEGORY_LABELS_ID[String(unitDetail[state.model] ?? "NO_SIGNAL") as ScreeningCategory]?.label ?? ""} · ${formatAreaHa(Number(unitDetail.area_ha ?? 0))} · ${state.scale} m`
      : unitsLoading
        ? `Memuat petak skala ${state.scale} m...`
        : `${SHORT_MODEL_LABELS[state.model]} · ${formatNumberId(derivedStats.villageUnitCount)} unit`;

  return (
    <div
      className={cn(
        "relative flex min-h-[100dvh] flex-col",
        useFallbackList ? "overflow-y-auto bg-cloud" : "overflow-hidden"
      )}
      style={
        useFallbackList
          ? undefined
          : { backgroundColor: BASEMAP_MAP[state.basemap].backgroundHex }
      }
    >
      {/* Full-bleed MapLibre Canvas (waits 1 hydration tick so explicit offline persists before tile fetch) */}
      {offlineResolved && !useFallbackList ? (
        <section
          aria-label="Kanvas peta interaktif wilayah kajian SMR"
          className="fixed inset-0 z-0"
        >
          <SmrMapCanvas
            datasetVersion={bootstrap.datasetVersion}
            basemap={state.basemap}
            unitsGeoJson={effectiveUnitsGeoJson}
            imageryOverlays={bootstrap.imageryOverlays}
            imageryKey={state.imagery}
            imageryOpacity={state.imageryOpacity}
            model={state.model}
            desa={state.desa}
            category={state.category}
            protocol={state.protocol}
            showScreeningGrid={state.showScreeningGrid}
            scenarioPending={scenarioOverlay.isScenarioPending}
            updatingLabel={
              scenarioOverlay.isScenarioPending
                ? `Memuat skenario ${state.scenario}...`
                : unitsLoading
                  ? `Memuat petak analisis ${state.scale} m...`
                  : null
            }
            gridOpacity={state.gridOpacity}
            showProductiveAssets={state.showProductiveAssets}
            showScaleOverlay={state.showScaleOverlay}
            selectedUnitId={state.unit}
            focusBbox={focusBbox}
            compare={state.compare}
            compareTab={state.compareTab}
            compareLayout={state.compareLayout}
            compareLeftModel={state.compareLeftModel}
            compareRightModel={state.compareRightModel}
            compareLeftImagery={state.compareLeftImagery}
            compareRightImagery={state.compareRightImagery}
            highlightDiffOnly={state.highlightDiffOnly}
            leftPanelOpen={leftOpen && !isMobile && !state.compare}
            rightPanelOpen={rightOpen && Boolean(state.unit) && !isMobile && !state.compare}
            isMobile={isMobile}
            mobileSheetSnap={sheetSnap}
            basemapGallerySlot={
              <BasemapGallery
                variant="desktop"
                activeBasemap={state.basemap}
                onSelectBasemap={(bm: BasemapId) => {
                  setExplicitOfflineMode(bm === "luring");
                  setState((prev) => ({ ...prev, basemap: bm }));
                  setGalleryOpen(false);
                }}
                open={galleryOpen}
                onOpenChange={setGalleryOpen}
                tileStatus={tileStatus}
                compareActive={state.compare}
              />
            }
            onSelectUnit={(uid) => handleSelectUnit(uid, false)}
            onMapError={(msg) => setMapRuntimeError(msg)}
            onTileStatusChange={setTileStatus}
          />
        </section>
      ) : null}

      {/* Desktop Top Navigation Bar */}
      <MapTopBar
        datasetVersion={bootstrap.datasetVersion}
        releaseDate={bootstrap.releaseDate}
        opaqueMode={opaqueMode}
        onToggleOpaqueMode={onToggleOpaqueMode}
        fallbackList={state.fallbackList}
        onToggleFallbackList={() =>
          setState((prev) => ({ ...prev, fallbackList: !prev.fallbackList }))
        }
        tourActive={tourActive}
        onStartTour={startTourFlow}
        tourTriggerRef={tourTriggerRef}
      />

      {/* Main Spatial Landmark */}
      <main id="konten-utama" className="pointer-events-none relative z-20 flex-1">
        <h1 className="sr-only">
          Peta Interaktif Skrining Keputusan Pesisir SMR Teluk Pakedai
        </h1>

        {/* ================================================================= */}
        {/* DESKTOP WORKSPACE (>= 1024px)                                     */}
        {/* ================================================================= */}
        <div className="hidden lg:block">
          {/* Top-Left Search + Collapsible Legend Rail (276px) */}
          {!state.compare && !useFallbackList ? (
            <aside
              aria-label="Panel lapisan peta dan legenda"
              className="pointer-events-auto fixed left-3 top-[68px] z-20 w-[276px] space-y-2"
            >
              {/* Search Pill */}
              <form
                data-tour="demo-unit-selector"
                onSubmit={handleSearchSubmit}
                className="smr-v2-glass-bar relative rounded-md"
              >
                <div className="flex h-[42px] items-center gap-1.5 px-2.5">
                  <Search
                    className="h-4 w-4 shrink-0 text-ink-secondary"
                    aria-hidden="true"
                  />
                  <label htmlFor="unit-search-input" className="sr-only">
                    Cari ID unit spasial atau desa
                  </label>
                  <input
                    id="unit-search-input"
                    type="search"
                    value={searchInput}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() =>
                      window.setTimeout(() => setSearchFocused(false), 180)
                    }
                    onChange={(e) => {
                      setSearchInput(e.target.value);
                      setSearchError(null);
                    }}
                    placeholder={`Cari desa atau ID (${state.scale} m)...`}
                    className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink placeholder:text-ink-secondary focus:outline-none"
                  />
                  {searchInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput("");
                        setSearchError(null);
                      }}
                      aria-label="Hapus pencarian"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-xs text-ink-secondary hover:bg-ocean/10 hover:text-ink"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                  <button
                    type="submit"
                    aria-label="Cari dan pilih ID unit"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-tidal text-white hover:bg-tidal-hover"
                  >
                    <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {searchFocused ? (
                  <div
                    role="listbox"
                    aria-label="Saran lokasi dan ID unit"
                    className="smr-v2-glass-panel absolute left-0 right-0 top-[46px] z-40 max-h-[320px] overflow-y-auto rounded-md p-1.5"
                  >
                    {searchInput.trim().length > 0 ? (
                      searchSuggestions.length > 0 ? (
                        searchSuggestions.map((item) => (
                          <button
                            key={item.unit_id}
                            type="button"
                            onMouseDown={() => handleSelectUnit(item.unit_id, true)}
                            className="flex w-full items-center justify-between gap-2 rounded-sm px-2.5 py-2 text-left hover:bg-tidal/10"
                          >
                            <div className="min-w-0">
                              <div className="font-mono text-[12px] font-semibold text-ink">
                                {item.unit_id}
                              </div>
                              <div className="text-[11px] text-ink-secondary">
                                Desa {item.desa} ·{" "}
                                {MAP_CATEGORY_LABELS_ID[item.category].label}
                              </div>
                            </div>
                          </button>
                        ))
                      ) : (
                        <div className="px-2.5 py-2 text-[12px] text-ink-secondary">
                          Tidak ada petak cocok pada skala {state.scale} m.
                        </div>
                      )
                    ) : (
                      QUICK_SEARCH_PRESETS.map((preset) => (
                        <button
                          key={preset.title}
                          type="button"
                          onMouseDown={() => {
                            if (preset.type === "unit") {
                              if (state.scale !== 300) {
                                setState((prev) => ({ ...prev, scale: 300 }));
                              }
                              handleSelectUnit(preset.id, true);
                            } else {
                              setState((prev) => ({
                                ...prev,
                                desa: preset.village,
                              }));
                              setSearchFocused(false);
                            }
                          }}
                          className="flex w-full flex-col rounded-sm px-2.5 py-2 text-left hover:bg-tidal/10"
                        >
                          <span className="text-[12.5px] font-semibold text-ink">
                            {preset.title}
                          </span>
                          <span className="text-[11px] text-ink-secondary">
                            {preset.subtitle}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                ) : null}
              </form>

              {leftOpen ? (
                <div className="smr-v2-glass-panel max-h-[calc(100dvh-132px)] overflow-y-auto rounded-md p-3">
                  {layerPanelContent}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setLeftOpen(true)}
                  className="smr-v2-glass-bar inline-flex items-center gap-2 rounded-md px-3 py-2 text-[12px] font-semibold text-ink hover:bg-white/95"
                >
                  <Layers className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
                  <span>Legenda</span>
                  <span className="text-ink-secondary">
                    ·{" "}
                    {unitsLoading
                      ? "Memuat..."
                      : `${formatNumberId(derivedStats.villageUnitCount)} unit`}
                  </span>
                </button>
              )}
            </aside>
          ) : null}

          {/* Top-Right Compact Contextual Analysis & Compare Pills */}
          {!useFallbackList ? (
            <div className="pointer-events-auto fixed right-3 top-[68px] z-30 flex items-center gap-2">
              {!state.compare ? (
                <div className="relative">
                <button
                  type="button"
                  data-testid="desktop-analysis-trigger"
                  onClick={() => setAnalysisPopoverOpen((v) => !v)}
                  aria-expanded={analysisPopoverOpen}
                  className="smr-v2-glass-bar inline-flex h-[40px] items-center gap-2 rounded-md px-3 text-[12.5px] font-semibold text-ink hover:bg-white/95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
                >
                  <SlidersHorizontal
                    className="h-3.5 w-3.5 text-tidal"
                    aria-hidden="true"
                  />
                  <span>
                    {SHORT_MODEL_LABELS[state.model]} · {state.scale} m
                  </span>
                  {state.protocol === "relative" ? (
                    <span
                      className="h-2 w-2 rounded-full bg-[#C99A43]"
                      title="Protokol relatif aktif"
                    />
                  ) : null}
                  <ChevronDown
                    className="h-3.5 w-3.5 text-ink-secondary"
                    aria-hidden="true"
                  />
                </button>

                {analysisPopoverOpen ? (
                  <div
                    role="dialog"
                    aria-label="Pengaturan model, skala, dan protokol"
                    className="smr-v2-glass-panel absolute right-0 top-[46px] z-40 w-[312px] space-y-3 rounded-md p-3.5"
                  >
                    <div>
                      <div className="text-[11.5px] font-bold text-ink">
                        Model skrining (2023)
                      </div>
                      <div
                        role="radiogroup"
                        aria-label="Pilih model skrining"
                        className="mt-1.5 grid grid-cols-3 gap-1 rounded-sm bg-ocean/10 p-0.5 text-[11.5px] font-semibold"
                      >
                        {(["SMR23", "GMW23", "CGMD23"] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            role="radio"
                            aria-checked={state.model === m}
                            onClick={() =>
                              setState((prev) => ({ ...prev, model: m }))
                            }
                            className={cn(
                              "rounded-[5px] py-1.5",
                              state.model === m
                                ? "bg-white text-ink shadow-xs"
                                : "text-ink-secondary hover:text-ink"
                            )}
                          >
                            {m === "SMR23" ? "SMR" : m === "GMW23" ? "GMW" : "CGMD"}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-ink-secondary">
                        {MODEL_LABELS_ID[state.model].note}. {SHARED_TEMPORAL_SUPPORT_NOTE}
                      </p>
                    </div>

                    <div>
                      <div className="text-[11.5px] font-bold text-ink">
                        Skala unit analitis (terpisah dari zoom peta)
                      </div>
                      <div
                        role="radiogroup"
                        aria-label="Resolusi Unit"
                        className="mt-1.5 grid grid-cols-3 gap-1 rounded-sm bg-ocean/10 p-0.5 text-[11.5px] font-semibold"
                      >
                        {(["150", "300", "600"] as const).map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            role="radio"
                            aria-checked={String(state.scale) === sc}
                            onClick={() => handleScaleChange(sc)}
                            className={cn(
                              "rounded-[5px] py-1.5 font-mono",
                              String(state.scale) === sc
                                ? "bg-white text-ink shadow-xs"
                                : "text-ink-secondary hover:text-ink"
                            )}
                          >
                            {sc} m
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11.5px] font-bold text-ink">
                        Protokol kecukupan data
                      </div>
                      <div
                        role="radiogroup"
                        aria-label="Protokol Kecukupan"
                        className="mt-1.5 grid grid-cols-2 gap-1 rounded-sm bg-ocean/10 p-0.5 text-[11.5px] font-semibold"
                      >
                        <button
                          type="button"
                          role="radio"
                          aria-checked={state.protocol === "absolute"}
                          onClick={() => handleProtocolChange("absolute")}
                          className={cn(
                            "rounded-[5px] py-1.5",
                            state.protocol === "absolute"
                              ? "bg-white text-ink shadow-xs"
                              : "text-ink-secondary hover:text-ink"
                          )}
                        >
                          Absolut
                        </button>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={state.protocol === "relative"}
                          onClick={() => handleProtocolChange("relative")}
                          className={cn(
                            "rounded-[5px] py-1.5",
                            state.protocol === "relative"
                              ? "bg-white text-ink shadow-xs"
                              : "text-ink-secondary hover:text-ink"
                          )}
                        >
                          Relatif (%)
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 border-t border-ocean/10 pt-2.5">
                      <a
                        href={filteredExportHref}
                        download
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-sm bg-tidal px-2.5 text-[12px] font-semibold text-white hover:bg-tidal-hover"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Unduh CSV</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setAnalysisPopoverOpen(false);
                          setState((prev) => ({
                            ...prev,
                            fallbackList: !prev.fallbackList,
                          }));
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-ocean/15 bg-white px-2.5 text-[12px] font-semibold text-ink hover:bg-cloud"
                      >
                        <List className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
                        <span>Tabel</span>
                      </button>
                    </div>
                  </div>
                ) : null}
                </div>
              ) : null}

              <button
                type="button"
                aria-pressed={state.compare}
                onClick={() => toggleCompareMode()}
                className={cn(
                  "inline-flex h-[40px] items-center gap-1.5 rounded-md px-3 text-[12.5px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                  state.compare
                    ? "bg-tidal text-white shadow-glass-sm"
                    : "smr-v2-glass-bar text-ink hover:bg-white/95"
                )}
              >
                <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bandingkan</span>
              </button>
            </div>
          ) : null}

          {/* On-Demand Right Inspector (CLOSED by default until location selected) */}
          {state.unit && rightOpen && !state.compare && !useFallbackList ? (
            <aside
              aria-label="Detail lokasi terpilih"
              className="smr-v2-glass-panel pointer-events-auto fixed bottom-4 right-3 top-[116px] z-20 w-[360px] overflow-y-auto rounded-md p-4"
            >
              {renderInspectorPanel(false)}
            </aside>
          ) : null}
        </div>

        {/* ================================================================= */}
        {/* MOBILE & TABLET WORKSPACE (< 1024px)                              */}
        {/* ================================================================= */}
        <div className="lg:hidden">
          {/* Single 50px Floating Search & Menu Pill */}
          <header className="smr-v2-glass-bar pointer-events-auto fixed left-3 right-3 top-3 z-30 flex h-[50px] items-center gap-1 rounded-full px-2">
            <button
              ref={mobileMenuTriggerRef}
              type="button"
              aria-label="Buka menu navigasi MARIS"
              aria-expanded={mobileMenuOpen}
              onClick={() => {
                setMobileMenuOpen((v) => !v);
                setSearchFocused(false);
              }}
              className="inline-flex h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-ink hover:bg-ocean/10"
            >
              <Menu className="h-4 w-4 shrink-0" aria-hidden="true" />
              <img
                src="/brand/favicon-maris.png"
                alt="MARIS"
                width={128}
                height={128}
                className="h-5 w-5 shrink-0 rounded-[3px] object-contain"
              />
            </button>

            <form
              data-tour="demo-unit-selector"
              onSubmit={handleSearchSubmit}
              className="flex min-w-0 flex-1 items-center gap-1"
            >
              <Search
                className="h-4 w-4 shrink-0 text-ink-secondary"
                aria-hidden="true"
              />
              <label htmlFor="mobile-unit-search-input" className="sr-only">
                Cari desa atau ID petak
              </label>
              <input
                id="mobile-unit-search-input"
                type="search"
                enterKeyHint="search"
                value={searchInput}
                onFocus={() => {
                  setSearchFocused(true);
                  setMobileMenuOpen(false);
                }}
                onBlur={() =>
                  window.setTimeout(() => setSearchFocused(false), 180)
                }
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setSearchError(null);
                }}
                placeholder={`Cari desa atau ID (${state.scale} m)...`}
                className="min-w-0 flex-1 bg-transparent text-[13px] text-ink placeholder:text-ink-secondary focus:outline-none"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setSearchError(null);
                  }}
                  aria-label="Hapus pencarian"
                  className="inline-flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xs text-ink-secondary hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </form>

            <button
              type="button"
              aria-label="Filter model, skala, dan unduh"
              onClick={() => {
                setMobileMenuOpen(false);
                setSearchFocused(false);
                setMobileSheetMode("filters");
                setSheetSnap("medium");
              }}
              className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-sm text-ink hover:bg-ocean/10"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          {/* Keyboard-safe Mobile Search Dropdown */}
          {searchFocused ? (
            <div
              role="listbox"
              aria-label="Saran pencarian seluler"
              className="smr-v2-glass-panel pointer-events-auto fixed left-3 right-3 top-[66px] z-40 max-h-[42dvh] overflow-y-auto rounded-md p-1.5"
            >
              {searchInput.trim().length > 0 ? (
                searchSuggestions.length > 0 ? (
                  searchSuggestions.map((item) => (
                    <button
                      key={item.unit_id}
                      type="button"
                      onMouseDown={() => handleSelectUnit(item.unit_id, true)}
                      className="flex min-h-[44px] w-full flex-col justify-center rounded-sm px-2.5 py-2 text-left hover:bg-tidal/10"
                    >
                      <span className="font-mono text-[12.5px] font-semibold text-ink">
                        {item.unit_id}
                      </span>
                      <span className="text-[11px] text-ink-secondary">
                        Desa {item.desa} ·{" "}
                        {MAP_CATEGORY_LABELS_ID[item.category].label}
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="px-2.5 py-2 text-[12px] text-ink-secondary">
                    Tidak ada petak cocok pada skala {state.scale} m.
                  </div>
                )
              ) : (
                QUICK_SEARCH_PRESETS.map((preset) => (
                  <button
                    key={preset.title}
                    type="button"
                    onMouseDown={() => {
                      if (preset.type === "unit") {
                        if (state.scale !== 300) {
                          setState((prev) => ({ ...prev, scale: 300 }));
                        }
                        handleSelectUnit(preset.id, true);
                      } else {
                        setState((prev) => ({ ...prev, desa: preset.village }));
                        setSearchFocused(false);
                      }
                    }}
                    className="flex min-h-[44px] w-full flex-col justify-center rounded-sm px-2.5 py-2 text-left hover:bg-tidal/10"
                  >
                    <span className="text-[13px] font-semibold text-ink">
                      {preset.title}
                    </span>
                    <span className="text-[11px] text-ink-secondary">
                      {preset.subtitle}
                    </span>
                  </button>
                ))
              )}
            </div>
          ) : null}

          {/* Mobile Navigation Drawer */}
          {mobileMenuOpen ? (
            <div className="smr-v2-glass-panel pointer-events-auto fixed left-3 right-3 top-[66px] z-40 max-h-[75dvh] space-y-2.5 overflow-y-auto rounded-2xl p-4">
              <div className="flex items-center justify-between border-b border-ocean/10 pb-2">
                <div className="flex items-center gap-2">
                  <img
                    src="/brand/logo-maris.png"
                    alt="Logo MARIS"
                    width={444}
                    height={160}
                    className="h-6 w-auto shrink-0 object-contain"
                  />
                  <span className="text-[12.5px] font-medium text-ink-secondary">
                    Teluk Pakedai
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Tutup menu"
                  className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-sm text-ink-secondary hover:bg-ocean/10"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <nav aria-label="Navigasi seluler SMR" className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {UNIFIED_NAV_ITEMS.map((item) => {
                  const isActive = item.href === "/peta";
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "flex min-h-[46px] items-center rounded-sm px-3.5 py-2 text-[13px] font-semibold transition-colors",
                        isActive
                          ? "bg-tidal text-white"
                          : "bg-cloud text-ink hover:bg-mist/40"
                      )}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
              <div className="flex flex-wrap gap-2 border-t border-ocean/10 pt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    startTourFlow();
                  }}
                  className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-ocean/20 bg-white px-3 text-[12px] font-semibold text-ink"
                >
                  <Compass className="h-4 w-4 text-tidal" aria-hidden="true" />
                  <span>Panduan</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleOpaqueMode}
                  className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-ocean/20 bg-white px-3 text-[12px] font-semibold text-ink"
                >
                  <Eye className="h-4 w-4 text-tidal" aria-hidden="true" />
                  <span>{opaqueMode ? "Mode Kaca" : "Kontras Padat"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setState((prev) => ({
                      ...prev,
                      fallbackList: !prev.fallbackList,
                    }));
                  }}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-ocean/20 bg-white px-3 text-[12px] font-semibold text-ink"
                >
                  <List className="h-4 w-4 text-tidal" aria-hidden="true" />
                  <span>
                    {state.fallbackList ? "Kembali ke Peta" : "Buka Daftar Tabel"}
                  </span>
                </button>
              </div>
            </div>
          ) : null}

          {/* Floating Mobile Quick Map Stack (only when collapsed and not comparing) */}
          {sheetSnap === "collapsed" && !state.compare && !useFallbackList ? (
            <div className="smr-v2-glass-bar pointer-events-auto fixed bottom-[154px] right-3 z-20 flex flex-col overflow-hidden rounded-md">
              <button
                type="button"
                aria-label="Buka lapisan dan legenda"
                onClick={() => {
                  setMobileSheetMode("layers");
                  setSheetSnap("medium");
                }}
                className="flex h-[44px] w-[44px] items-center justify-center border-b border-ocean/10 text-ink hover:bg-white/80"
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
                className="flex h-[44px] w-[44px] items-center justify-center border-b border-ocean/10 text-ink hover:bg-white/80"
              >
                <MapIcon className="h-4 w-4 text-tidal" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Fokus ke petak atau wilayah kajian"
                onClick={() => {
                  if (state.unit) focusSelectedUnit(state.unit);
                  else setState((prev) => ({ ...prev, desa: "ALL" }));
                }}
                className="flex h-[44px] w-[44px] items-center justify-center text-ink hover:bg-white/80"
              >
                <Crosshair className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          {/* Single Active Mobile Primary Snap Sheet */}
          {!state.compare && !useFallbackList ? (
            <MobileSnapSheet
              snap={sheetSnap}
              onSnapChange={setSheetSnap}
              title={mobileSheetTitle}
              unitId={mobileSheetUnitId}
              subtitle={mobileSheetSubtitle}
              onCloseAction={
                mobileSheetMode === "location" && state.unit
                  ? handleClearSelection
                  : undefined
              }
            >
              {sheetSnap === "collapsed" ? (
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileSheetMode("layers");
                      setSheetSnap("medium");
                    }}
                    className="flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-ocean/15 bg-cloud px-1 py-1 text-[11px] font-semibold leading-tight text-ink hover:border-tidal/40"
                  >
                    <Layers className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
                    <span className="max-w-full truncate">Legenda</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileSheetMode("basemap");
                      setSheetSnap("medium");
                    }}
                    className="flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-ocean/15 bg-cloud px-1 py-1 text-[11px] font-semibold leading-tight text-ink hover:border-tidal/40"
                  >
                    <MapIcon className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
                    <span className="max-w-full truncate">
                      {BASEMAP_MAP[state.basemap].label}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompareMode(true)}
                    className="flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-ocean/15 bg-cloud px-1 py-1 text-[11px] font-semibold leading-tight text-ink hover:border-tidal/40"
                  >
                    <GitCompare className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
                    <span className="max-w-full truncate">Banding</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (state.scale !== 300) {
                        setState((prev) => ({ ...prev, scale: 300 }));
                      }
                      handleSelectUnit(TOUR_CANONICAL_UNIT_ID, true);
                    }}
                    className="flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-ocean/25 bg-[image:var(--g-estuary)] px-1 py-1 text-[11px] font-semibold leading-tight text-white shadow-xs hover:brightness-110"
                  >
                    <Compass className="h-3.5 w-3.5 text-[#E3C08D]" aria-hidden="true" />
                    <span className="max-w-full truncate">Contoh</span>
                  </button>
                </div>
              ) : mobileSheetMode === "location" && state.unit ? (
                renderInspectorPanel(true)
              ) : mobileSheetMode === "basemap" ? (
                <BasemapGallery
                  variant="mobile"
                  activeBasemap={state.basemap}
                  onSelectBasemap={(bm: BasemapId) => {
                    setExplicitOfflineMode(bm === "luring");
                    setState((prev) => ({ ...prev, basemap: bm }));
                  }}
                  tileStatus={tileStatus}
                  compareActive={state.compare}
                />
              ) : mobileSheetMode === "filters" ? (
                <div className="space-y-4">
                  <div>
                    <div className="text-[12px] font-bold text-ink">
                      Model skrining (2023)
                    </div>
                    <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-sm bg-ocean/10 p-0.5 text-[12px] font-semibold">
                      {(["SMR23", "GMW23", "CGMD23"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() =>
                            setState((prev) => ({ ...prev, model: m }))
                          }
                          className={cn(
                            "min-h-[44px] cursor-pointer rounded-[5px]",
                            state.model === m
                              ? "bg-white text-ink shadow-xs"
                              : "text-ink-secondary"
                          )}
                        >
                          {m === "SMR23" ? "SMR" : m === "GMW23" ? "GMW" : "CGMD"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[12px] font-bold text-ink">
                      Skala petak analitis
                    </div>
                    <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-sm bg-ocean/10 p-0.5 text-[12px] font-semibold">
                      {(["150", "300", "600"] as const).map((sc) => (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => handleScaleChange(sc)}
                          className={cn(
                            "min-h-[44px] cursor-pointer rounded-[5px] font-mono",
                            String(state.scale) === sc
                              ? "bg-white text-ink shadow-xs"
                              : "text-ink-secondary"
                          )}
                        >
                          {sc} m
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[12px] font-bold text-ink">
                      Protokol kecukupan
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-sm bg-ocean/10 p-0.5 text-[12px] font-semibold">
                      <button
                        type="button"
                        onClick={() => handleProtocolChange("absolute")}
                        className={cn(
                          "min-h-[44px] cursor-pointer rounded-[5px]",
                          state.protocol === "absolute"
                            ? "bg-white text-ink shadow-xs"
                            : "text-ink-secondary"
                        )}
                      >
                        Absolut
                      </button>
                      <button
                        type="button"
                        onClick={() => handleProtocolChange("relative")}
                        className={cn(
                          "min-h-[44px] cursor-pointer rounded-[5px]",
                          state.protocol === "relative"
                            ? "bg-white text-ink shadow-xs"
                            : "text-ink-secondary"
                        )}
                      >
                        Relatif (%)
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-ocean/10 pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      className="min-h-[44px] flex-1"
                      onClick={() => toggleCompareMode(true)}
                    >
                      <GitCompare className="h-4 w-4 text-tidal" aria-hidden="true" />
                      <span>Bandingkan Model</span>
                    </Button>
                    <Button variant="primary" size="sm" asChild className="min-h-[44px] flex-1">
                      <a href={filteredExportHref} download>
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>Unduh CSV</span>
                      </a>
                    </Button>
                  </div>
                </div>
              ) : (
                layerPanelContent
              )}
            </MobileSnapSheet>
          ) : null}
        </div>

        {/* Synchronized Comparison Toolbar (Desktop & Mobile) */}
        {state.compare && !useFallbackList ? (
          <ComparisonToolbar
            state={state}
            compareAdequateCount={derivedStats.compareAdequateCount}
            compareDifferCount={derivedStats.compareDifferCount}
            activeBasemap={state.basemap}
            onUpdateState={setState}
            onRecommendLightGray={() =>
              setState((prev) => ({ ...prev, basemap: "terang" }))
            }
            onClose={() => toggleCompareMode(false)}
            isMobile={isMobile}
          />
        ) : null}

        {/* Floating Status / Error / Empty Notices (centered clearly below top chrome) */}
        <div
          className={cn(
            "pointer-events-none fixed left-1/2 z-30 flex w-[min(92vw,560px)] -translate-x-1/2 flex-col items-center gap-2",
            isMobile
              ? state.compare
                ? "top-[224px]"
                : "top-[74px]"
              : state.compare
                ? "top-[132px]"
                : "top-[74px]"
          )}
        >
          {state.scenario && state.scale === 300 ? (
            <ScenarioBanner
              scenarioId={state.scenario}
              activeModel={state.model}
              overlay={scenarioOverlay}
              onResetBaseline={() =>
                setState((prev) => ({ ...prev, scenario: null }))
              }
              onSwitchToSmr={() =>
                setState((prev) => ({ ...prev, model: "SMR23" }))
              }
            />
          ) : null}

          {scenarioScaleNotice ? (
            <GlassSurface
              role="status"
              variant="coachmark"
              radius="md"
              className="pointer-events-auto flex w-full flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-[12.5px] text-ink"
            >
              <span>{scenarioScaleNotice}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setScenarioScaleNotice(null)}
              >
                Tutup
              </Button>
            </GlassSurface>
          ) : null}

          {searchError ? (
            <div
              role="status"
              className="pointer-events-auto w-full rounded-sm border border-[#A94343]/40 bg-[#FCF1F1] px-3.5 py-2 text-[12.5px] font-medium text-[#732424] shadow-sm"
            >
              {searchError}
            </div>
          ) : null}

          {scaleChangeNotice ? (
            <GlassSurface
              variant="coachmark"
              radius="md"
              className="pointer-events-auto flex w-full flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[12.5px]"
            >
              <div>
                Pilihan unit{" "}
                <strong className="font-mono text-ink">
                  {scaleChangeNotice.previousUnit}
                </strong>{" "}
                ({scaleChangeNotice.previousScale} m) dikosongkan saat beralih ke skala{" "}
                <strong className="font-mono text-ink">{state.scale} m</strong>.
              </div>
              <div className="flex items-center gap-2">
                {scaleChangeNotice.suggestedUnit ? (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      if (scaleChangeNotice.suggestedUnit) {
                        handleSelectUnit(scaleChangeNotice.suggestedUnit, true);
                      }
                    }}
                  >
                    Buka {scaleChangeNotice.suggestedRelation} (
                    {scaleChangeNotice.suggestedUnit})
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setScaleChangeNotice(null)}
                >
                  Tutup
                </Button>
              </div>
            </GlassSurface>
          ) : null}

          {tileStatus === "error" && state.basemap !== "luring" ? (
            <GlassSurface
              role="status"
              variant="coachmark"
              radius="md"
              className="pointer-events-auto flex w-full flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-[12px] text-ink"
            >
              <span className="inline-flex items-center gap-1.5">
                <WifiOff className="h-3.5 w-3.5 text-[#6E4E12]" aria-hidden="true" />
                <span>
                  Ubin peta satelit sedang tidak terjangkau. Anda dapat beralih ke peta vektor.
                </span>
              </span>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setExplicitOfflineMode(true);
                  setState((prev) => ({ ...prev, basemap: "luring" }));
                  setTileStatus("ready");
                }}
              >
                Pakai Peta Vektor
              </Button>
            </GlassSurface>
          ) : null}

          {unitsError ? (
            <div className="pointer-events-auto w-full">
              <ErrorState
                code="UNITS_LOAD_ERROR"
                message={unitsError}
                onRetry={() => setUnitsReloadTick((t) => t + 1)}
              />
            </div>
          ) : null}

          {!unitsLoading &&
          !unitsError &&
          derivedStats.filteredRows.length === 0 &&
          !useFallbackList ? (
            <div className="pointer-events-auto w-full">
              <EmptyState
                title="Tidak ada unit pada kombinasi filter ini"
                description={`Tidak ditemukan unit dengan kategori ${
                  state.category
                    ? MAP_CATEGORY_LABELS_ID[state.category].label
                    : ""
                } di ${state.desa} pada ${MODEL_LABELS_ID[state.model].label}.`}
                actionLabel="Tampilkan Semua Kategori"
                onAction={() => setState((prev) => ({ ...prev, category: null }))}
              />
            </div>
          ) : null}
        </div>

        {/* Accessible No-WebGL / Table View */}
        {useFallbackList ? (
          <div className="pointer-events-auto mx-auto mt-[76px] w-full max-w-[1380px] px-3 pb-10 pt-2 sm:px-5">
            <div
              className={cn(
                "grid grid-cols-1 items-start gap-5",
                state.unit && rightOpen && "lg:grid-cols-12"
              )}
            >
              <div className={cn(state.unit && rightOpen && "lg:col-span-7")}>
                <NoWebglFallback
                  reason={
                    !webglAvailable || mapRuntimeError
                      ? "webgl_unsupported"
                      : "user_selected"
                  }
                  units={derivedStats.filteredRows}
                  model={state.model}
                  scale={state.scale}
                  selectedUnitId={state.unit}
                  loading={unitsLoading}
                  imageryPreviewUrl={bootstrap.imageryOverlays.s2_2026_rgb?.webp_url}
                  errorDetail={mapRuntimeError}
                  onSelectUnit={(uid) => handleSelectUnit(uid, false)}
                  onResetFilters={handleResetAll}
                  onRetryMap={() => {
                    setMapRuntimeError(null);
                    setState((prev) => ({ ...prev, fallbackList: false }));
                  }}
                  onExitFallback={
                    webglAvailable && !mapRuntimeError
                      ? () => setState((prev) => ({ ...prev, fallbackList: false }))
                      : undefined
                  }
                />
              </div>

              {state.unit && rightOpen ? (
                <aside
                  aria-label="Detail lokasi terpilih"
                  className="pointer-events-auto rounded-xl border border-ocean/15 bg-white p-4 shadow-sm lg:sticky lg:top-[76px] lg:col-span-5 lg:max-h-[calc(100dvh-96px)] lg:overflow-y-auto"
                >
                  {renderInspectorPanel(false)}
                </aside>
              ) : null}
            </div>
          </div>
        ) : null}
      </main>

      {/* Guided Tour 7-State Overlay */}
      <GuidedTourOverlay
        active={tourActive}
        step={tourStep}
        actionConfirmed={tourActionConfirmed}
        actionPendingLabel={tourPendingLabel}
        targetMissingNote={tourTargetMissingNote}
        fallbackMode={useFallbackList}
        onPrimaryAction={handleTourPrimaryAction}
        onBack={handleTourBack}
        onSkip={handleTourSkip}
        onRestart={startTourFlow}
      />
    </div>
  );
}
