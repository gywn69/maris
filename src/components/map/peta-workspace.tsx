"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Columns2,
  Compass,
  Download,
  Info,
  Layers,
  List,
  Map as MapIcon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Search,
  SlidersHorizontal,
  SplitSquareHorizontal,
} from "lucide-react";
import { EvidenceInspector } from "@/components/map/evidence-inspector";
import {
  NoWebglFallback,
  type FallbackUnitRow,
} from "@/components/map/no-webgl-fallback";
import type {
  ImageryOverlaySpec,
  UnitsFeatureCollection,
} from "@/components/map/smr-map-canvas";
import { GuidedTourOverlay } from "@/components/tour/guided-tour-overlay";
import {
  getPrevTourStep,
  saveTourStatus,
  TOUR_CANONICAL_UNIT_ID,
  type TourStepId,
} from "@/lib/tour/tour-machine";
import { Button, IconButton } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { GlassSurface } from "@/components/ui/glass-surface";
import { LoadingSkeleton } from "@/components/ui/loading-skeleton";
import { MapLegendItem } from "@/components/ui/map-legend-item";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  EmptyState,
  ErrorState,
  UnavailableDataState,
} from "@/components/ui/states";
import { Tooltip } from "@/components/ui/tooltip";
import { formatAreaHa, formatNumberId } from "@/lib/formatters";
import { detectWebglSupport } from "@/lib/geo/map-style";
import { useScenarioOverlay } from "@/lib/geo/use-scenario-overlay";
import {
  DEFAULT_WORKSPACE_STATE,
  IMAGERY_OPTIONS_ID,
  parseWorkspaceSearchParams,
  serializeWorkspaceSearchParams,
  type CompareLayoutType,
  type CompareTabType,
  type ImageryLayerKey,
  type MapWorkspaceState,
} from "@/lib/geo/workspace-state";
import {
  MODEL_LABELS_ID,
  SCREENING_CATEGORIES,
  type ProtocolType,
  type ScaleMeters,
  type ScreeningCategory,
  type ScreeningModel,
  type VillageFilter,
} from "@/lib/schemas";

const SmrMapCanvas = dynamic(
  () => import("@/components/map/smr-map-canvas").then((m) => m.SmrMapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#d4e6e2] p-6">
        <div className="w-72 rounded-md border border-white/80 bg-white/85 p-4 shadow-md">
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

const SCALE_SEGMENT_OPTIONS = [
  { value: "150", label: "150 m", mono: true },
  { value: "300", label: "300 m", mono: true },
  { value: "600", label: "600 m", mono: true },
] as const;

const PROTOCOL_SEGMENT_OPTIONS = [
  { value: "absolute", label: "Absolut" },
  { value: "relative", label: "Relatif" },
] as const;

const MODEL_SELECT_OPTIONS = [
  { value: "SMR23", label: "SMR (Gabungan Bukti)" },
  { value: "GMW23", label: "Model GMW 2023" },
  { value: "CGMD23", label: "Model CGMD 2023" },
] as const;

const VILLAGE_SELECT_OPTIONS = [
  { value: "ALL", label: "Kedua Desa Pilot (Teluk Pakedai)" },
  { value: "Kuala Karang", label: "Desa Kuala Karang" },
  { value: "Tanjung Bunga", label: "Desa Tanjung Bunga" },
] as const;

const CATEGORY_ORDER: readonly ScreeningCategory[] = [
  "ASSET_REVIEW",
  "HABITAT_REVIEW",
  "WEAK_REVIEW",
  "INSUFFICIENT",
  "NO_SIGNAL",
];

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
  childrenShellHeader,
}: {
  bootstrap: PetaWorkspaceBootstrap;
  childrenShellHeader: React.ReactNode;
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

  const [webglAvailable, setWebglAvailable] = React.useState(true);
  const [mapRuntimeError, setMapRuntimeError] = React.useState<string | null>(null);

  const [leftOpen, setLeftOpen] = React.useState(true);
  const [rightOpen, setRightOpen] = React.useState(true);
  const [mobileLayersOpen, setMobileLayersOpen] = React.useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = React.useState(false);
  const [inspectorTechOpen, setInspectorTechOpen] = React.useState(false);

  // Guided Tour 7-state machine
  const [tourActive, setTourActive] = React.useState(initialParsed.startTour);
  const [tourStep, setTourStep] = React.useState<TourStepId>("welcome");
  const tourTriggerRef = React.useRef<HTMLButtonElement | null>(null);
  const preTourSnapshotRef = React.useRef<{
    state: MapWorkspaceState;
    leftOpen: boolean;
    rightOpen: boolean;
    inspectorTechOpen: boolean;
  } | null>(null);

  const [searchInput, setSearchInput] = React.useState(
    initialParsed.state.unit ?? ""
  );
  const [searchError, setSearchError] = React.useState<string | null>(null);
  const [focusBbox, setFocusBbox] = React.useState<
    [number, number, number, number] | null
  >(null);

  // Cache GeoJSON per (scale, protocol) so switching back is instantaneous
  const unitsCacheRef = React.useRef<Map<string, UnitsFeatureCollection>>(
    new Map()
  );
  const [unitsGeoJson, setUnitsGeoJson] =
    React.useState<UnitsFeatureCollection | null>(null);
  const [unitsLoading, setUnitsLoading] = React.useState(true);
  const [unitsError, setUnitsError] = React.useState<string | null>(null);
  const [unitsReloadTick, setUnitsReloadTick] = React.useState(0);

  // Selected unit detail fetch state with AbortController
  const [unitDetail, setUnitDetail] = React.useState<Record<
    string,
    unknown
  > | null>(null);
  const [unitDetailLoading, setUnitDetailLoading] = React.useState(false);
  const [unitDetailError, setUnitDetailError] = React.useState<string | null>(
    null
  );
  const [detailReloadTick, setDetailReloadTick] = React.useState(0);

  // Detect WebGL on mount & hydrate URL search params if client URL differs
  React.useEffect(() => {
    setWebglAvailable(detectWebglSupport());
    let activeUnit = initialParsed.state.unit;
    if (typeof window !== "undefined" && window.location.search) {
      const parsed = parseWorkspaceSearchParams(
        new URLSearchParams(window.location.search)
      );
      setState(parsed.state);
      activeUnit = parsed.state.unit;
      if (parsed.state.unit) {
        setSearchInput(parsed.state.unit);
      }
      if (parsed.scaleMismatchUnit) {
        setScaleChangeNotice({
          previousUnit: parsed.scaleMismatchUnit,
          previousScale: 300,
          suggestedUnit: null,
          suggestedRelation: null,
        });
      }
      if (parsed.startTour) {
        preTourSnapshotRef.current = {
          state: parsed.state,
          leftOpen: true,
          rightOpen: true,
          inspectorTechOpen: false,
        };
        setTourStep("welcome");
        setTourActive(true);
      }
    }
    if (typeof window !== "undefined" && window.innerWidth < 1024 && activeUnit) {
      setMobileInspectorOpen(true);
    }

    const onResize = () => {
      if (window.innerWidth >= 1024) {
        setMobileInspectorOpen(false);
        setMobileLayersOpen(false);
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Synchronize state -> URL query string without triggering full navigation reloads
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
      { signal: controller.signal }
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
    if (
      centeredInitialUnitRef.current ||
      !unitsGeoJson ||
      !state.unit
    ) {
      return;
    }
    const found = unitsGeoJson.features.find((f) => f.id === state.unit);
    if (found) {
      centeredInitialUnitRef.current = true;
      const bbox = computeGeometryBbox(found.geometry.coordinates);
      if (bbox) setFocusBbox(bbox);
    }
  }, [unitsGeoJson, state.unit]);

  // Fetch selected unit detail record from /api/v1/unit/[id] with AbortController
  React.useEffect(() => {
    if (!state.unit) {
      setUnitDetail(null);
      setUnitDetailLoading(false);
      setUnitDetailError(null);
      return;
    }

    const controller = new AbortController();
    setUnitDetailLoading(true);
    setUnitDetailError(null);

    fetch(
      `/api/v1/unit/${encodeURIComponent(state.unit)}?scale=${state.scale}&protocol=${state.protocol}`,
      { signal: controller.signal }
    )
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(
            body?.error?.message ?? `Detail unit ${state.unit} tidak ditemukan.`
          );
        }
        return res.json();
      })
      .then((payload) => {
        setUnitDetail(payload.unit ?? null);
        setUnitDetailLoading(false);
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        setUnitDetailError(
          err instanceof Error ? err.message : "Gagal memuat detail unit."
        );
        setUnitDetailLoading(false);
      });

    return () => controller.abort();
  }, [state.unit, state.scale, state.protocol, detailReloadTick]);

  // Overlay Stage 6F.2 scenario decisions when ?scenario=Sxxx is active at 300 m
  const scenarioOverlay = useScenarioOverlay(unitsGeoJson, state.scale, state.scenario);
  const effectiveUnitsGeoJson = scenarioOverlay.effectiveUnitsGeoJson;

  // Compute live legend counts, filtered list, and model comparison stats from loaded GeoJSON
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
    const q = searchInput.trim().toUpperCase();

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
      const uid = String(p.unit_id ?? feat.id);
      if (
        q &&
        !state.unit &&
        !uid.toUpperCase().includes(q)
      ) {
        // Keep filteredRows matching search query only when user hasn't locked a single unit
      }
      filteredRows.push({
        unit_id: uid,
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
    state.unit,
    searchInput,
  ]);

  // Search suggestions (up to 6 matches in current scale)
  const searchSuggestions = React.useMemo(() => {
    const q = searchInput.trim().toUpperCase();
    if (!q || q === state.unit?.toUpperCase()) return [];
    const features = effectiveUnitsGeoJson?.features ?? [];
    const matches: Array<{ unit_id: string; desa: string; category: ScreeningCategory }> = [];
    for (const f of features) {
      const uid = String(f.properties.unit_id ?? f.id);
      if (uid.toUpperCase().includes(q)) {
        matches.push({
          unit_id: uid,
          desa: String(f.properties.desa ?? ""),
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
      setSearchInput(unitId);
      setState((prev) => ({ ...prev, unit: unitId }));
      setRightOpen(true);
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        setMobileInspectorOpen(true);
      }
      if (panToUnit && effectiveUnitsGeoJson) {
        const feat = effectiveUnitsGeoJson.features.find((f) => f.id === unitId);
        if (feat) {
          const bbox = computeGeometryBbox(feat.geometry.coordinates);
          if (bbox) setFocusBbox(bbox);
        }
      }
    },
    [effectiveUnitsGeoJson]
  );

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

    setSearchInput("");
    setSearchError(null);
    setState((prev) => ({
      ...prev,
      scale: nextScale,
      unit: null,
      scenario: nextScale === 300 ? prev.scenario : null,
    }));
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim().toUpperCase();
    if (!q) {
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
    setState((prev) => ({
      ...DEFAULT_WORKSPACE_STATE,
      fallbackList: prev.fallbackList,
    }));
  };

  const filteredExportHref = React.useMemo(() => {
    const sp = new URLSearchParams({
      source: "units",
      scale: String(state.scale),
      protocol: state.protocol,
      desa: state.desa,
      model: state.model,
    });
    if (state.category) {
      sp.set("category", state.category);
    }
    return `/api/v1/export?${sp.toString()}`;
  }, [state.scale, state.protocol, state.desa, state.model, state.category]);

  const lastStepDirectionRef = React.useRef<"forward" | "back">("forward");

  const goToTourStep = React.useCallback(
    (nextStep: TourStepId, direction: "forward" | "back") => {
      const isNarrow =
        typeof window !== "undefined" && window.innerWidth < 1024;
      lastStepDirectionRef.current = direction;
      setTourStep(nextStep);

      switch (nextStep) {
        case "welcome":
          setLeftOpen(true);
          setRightOpen(true);
          setMobileLayersOpen(false);
          setMobileInspectorOpen(false);
          break;
        case "step1_layer":
          setLeftOpen(true);
          setMobileInspectorOpen(false);
          setMobileLayersOpen(isNarrow);
          setState((prev) => ({
            ...prev,
            scale: 300,
            protocol: "absolute",
            desa: "ALL",
            category: null,
            compare: false,
            showScreeningGrid:
              direction === "forward" ? false : prev.showScreeningGrid,
          }));
          break;
        case "step2_legend":
          setLeftOpen(true);
          setMobileInspectorOpen(false);
          setMobileLayersOpen(isNarrow);
          setState((prev) => ({ ...prev, showScreeningGrid: true }));
          break;
        case "step3_select_unit":
          setMobileLayersOpen(false);
          setMobileInspectorOpen(false);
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
          setMobileLayersOpen(false);
          setRightOpen(true);
          setMobileInspectorOpen(isNarrow);
          if (state.unit !== TOUR_CANONICAL_UNIT_ID) {
            handleSelectUnit(TOUR_CANONICAL_UNIT_ID, true);
          }
          break;
        case "step5_evidence":
          setMobileLayersOpen(false);
          setRightOpen(true);
          setMobileInspectorOpen(isNarrow);
          if (direction === "forward") {
            setInspectorTechOpen(false);
          }
          break;
        case "complete":
          setMobileLayersOpen(false);
          setMobileInspectorOpen(false);
          saveTourStatus("completed");
          break;
      }
    },
    [handleSelectUnit, state.unit]
  );

  const startTourFlow = React.useCallback(() => {
    if (!tourActive) {
      preTourSnapshotRef.current = {
        state,
        leftOpen,
        rightOpen,
        inspectorTechOpen,
      };
    }
    setTourActive(true);
    goToTourStep("welcome", "forward");
  }, [tourActive, state, leftOpen, rightOpen, inspectorTechOpen, goToTourStep]);

  // Listen for Navbar "Panduan Interaktif" clicks while already on /peta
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

  // Advance action-gated steps when user completes the real UI action directly
  const prevStep1ConfirmedRef = React.useRef(false);
  React.useEffect(() => {
    if (!tourActive) {
      lastStepDirectionRef.current = "forward";
      prevStep1ConfirmedRef.current = false;
      return;
    }
    if (tourStep !== "step1_layer") {
      prevStep1ConfirmedRef.current = false;
      return;
    }
    if (!state.showScreeningGrid) {
      lastStepDirectionRef.current = "forward";
      prevStep1ConfirmedRef.current = false;
      return;
    }
    if (lastStepDirectionRef.current === "back") {
      return;
    }
    if (state.showScreeningGrid && !prevStep1ConfirmedRef.current) {
      prevStep1ConfirmedRef.current = true;
      goToTourStep("step2_legend", "forward");
    }
  }, [tourActive, tourStep, state.showScreeningGrid, goToTourStep]);

  const prevStep3ConfirmedRef = React.useRef(false);
  React.useEffect(() => {
    if (!tourActive) {
      prevStep3ConfirmedRef.current = false;
      return;
    }
    if (tourStep !== "step3_select_unit") {
      prevStep3ConfirmedRef.current = false;
      return;
    }
    if (state.unit !== TOUR_CANONICAL_UNIT_ID) {
      lastStepDirectionRef.current = "forward";
      prevStep3ConfirmedRef.current = false;
      return;
    }
    if (lastStepDirectionRef.current === "back") {
      return;
    }
    const ready =
      state.unit === TOUR_CANONICAL_UNIT_ID &&
      !unitDetailLoading &&
      unitDetail?.unit_id === TOUR_CANONICAL_UNIT_ID;
    if (ready && !prevStep3ConfirmedRef.current) {
      prevStep3ConfirmedRef.current = true;
      goToTourStep("step4_rationale", "forward");
    }
  }, [
    tourActive,
    tourStep,
    state.unit,
    unitDetailLoading,
    unitDetail,
    goToTourStep,
  ]);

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
      preTourSnapshotRef.current = null;
      requestAnimationFrame(() => tourTriggerRef.current?.focus());
    }
  }, [
    tourStep,
    state.showScreeningGrid,
    state.unit,
    unitDetail,
    inspectorTechOpen,
    goToTourStep,
    handleSelectUnit,
  ]);

  const handleTourBack = React.useCallback(() => {
    const prev = getPrevTourStep(tourStep);
    goToTourStep(prev, "back");
  }, [tourStep, goToTourStep]);

  const handleTourSkip = React.useCallback(() => {
    saveTourStatus("dismissed");
    setTourActive(false);
    setMobileLayersOpen(false);
    setMobileInspectorOpen(false);
    const snap = preTourSnapshotRef.current;
    if (snap) {
      setState(snap.state);
      setSearchInput(snap.state.unit ?? "");
      setLeftOpen(snap.leftOpen);
      setRightOpen(snap.rightOpen);
      setInspectorTechOpen(snap.inspectorTechOpen);
      preTourSnapshotRef.current = null;
    }
    requestAnimationFrame(() => tourTriggerRef.current?.focus());
  }, []);

  const tourPendingLabel = React.useMemo(() => {
    if (tourStep === "step1_layer" && !state.showScreeningGrid) {
      return "Menunggu lapisan Grid keputusan diaktifkan...";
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
      return "Detail lokasi TB_300_980_33197 gagal dimuat. Gunakan tombol coba muat ulang pada panel inspektor.";
    }
    return null;
  }, [unitsError, unitDetailError, tourStep]);

  const useFallbackList =
    !webglAvailable || Boolean(mapRuntimeError) || state.fallbackList;

  const layerPanelContent = (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-support font-semibold text-tidal-deep">
            Lapisan Peta &amp; Filter
          </span>
          <h2 className="mt-0.5 text-panel font-bold text-ink">
            Kontrol Spasial
          </h2>
        </div>
        <button
          type="button"
          onClick={handleResetAll}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-xs px-2 py-1 text-support font-semibold text-tidal-deep hover:bg-white/75"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      <div className="space-y-2.5 sm:hidden">
        <Select
          label="Model Keputusan Skrining"
          value={state.model}
          onValueChange={(v) =>
            setState((prev) => ({ ...prev, model: v as ScreeningModel }))
          }
          options={MODEL_SELECT_OPTIONS}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant={state.compare ? "primary" : "outline"}
            size="sm"
            aria-pressed={state.compare}
            onClick={() =>
              setState((prev) => ({ ...prev, compare: !prev.compare }))
            }
          >
            <SplitSquareHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Bandingkan</span>
          </Button>
          <Button
            variant={state.fallbackList ? "primary" : "outline"}
            size="sm"
            aria-pressed={state.fallbackList}
            onClick={() =>
              setState((prev) => ({
                ...prev,
                fallbackList: !prev.fallbackList,
              }))
            }
          >
            <List className="h-4 w-4" aria-hidden="true" />
            <span>Daftar Tabel</span>
          </Button>
        </div>
      </div>

      <Select
        label="Desa Wilayah Kajian"
        value={state.desa}
        onValueChange={(v) =>
          setState((prev) => ({ ...prev, desa: v as VillageFilter }))
        }
        options={VILLAGE_SELECT_OPTIONS}
      />

      {/* Interactive Category Legend (Above the fold for immediate visual orientation) */}
      <div data-tour="category-legend" className="space-y-1.5 border-t border-ocean/12 pt-3">
        <div className="flex items-center justify-between">
          <span className="text-support font-bold text-ink">
            Legenda Skrining ({state.scale} m)
          </span>
          {state.category ? (
            <button
              type="button"
              onClick={() => setState((prev) => ({ ...prev, category: null }))}
              className="text-support font-semibold text-tidal-deep underline"
            >
              Semua kategori
            </button>
          ) : null}
        </div>

        {CATEGORY_ORDER.map((cat) => (
          <MapLegendItem
            key={cat}
            category={cat}
            count={derivedStats.counts[cat]}
            active={state.category === cat}
            onSelect={(c) =>
              setState((prev) => ({
                ...prev,
                category: prev.category === c ? null : c,
              }))
            }
          />
        ))}

        <div className="rounded-sm bg-white/75 p-2.5 text-support leading-relaxed text-ink-secondary">
          <strong className="font-mono text-ink">
            {formatNumberId(derivedStats.villageUnitCount)} unit
          </strong>{" "}
          · {formatAreaHa(derivedStats.villageAreaHa)} ({state.scale} m,{" "}
          {state.protocol === "absolute" ? "absolut" : "relatif"}).{" "}
          <strong className="text-ink">
            Tidak ada indikasi bukan berarti aman.
          </strong>
        </div>
      </div>

      <div className="space-y-2.5 border-t border-ocean/12 pt-3">
        <Select
          label="Lapisan Citra Satelit (Stage 6B)"
          value={state.imagery}
          onValueChange={(v) =>
            setState((prev) => ({ ...prev, imagery: v as ImageryLayerKey }))
          }
          options={IMAGERY_OPTIONS_ID}
        />

        {state.imagery !== "none" ? (
          <div className="space-y-1">
            <div className="flex justify-between text-support">
              <label htmlFor="slider-imagery-opacity" className="font-medium text-ink-secondary">
                Opasitas citra satelit
              </label>
              <span className="font-mono text-ink">{state.imageryOpacity}%</span>
            </div>
            <input
              id="slider-imagery-opacity"
              type="range"
              min={0}
              max={100}
              step={2}
              value={state.imageryOpacity}
              onChange={(e) =>
                setState((prev) => ({
                  ...prev,
                  imageryOpacity: Number(e.target.value),
                }))
              }
              className="h-5 w-full accent-tidal"
            />
          </div>
        ) : null}
      </div>

      <div className="space-y-1.5 border-t border-ocean/12 pt-3">
        <span className="text-support font-semibold text-ink-secondary">
          Lapisan Analitis &amp; Referensi
        </span>
        <div data-tour="layer-screening-toggle">
          <Checkbox
            checked={state.showScreeningGrid}
            onCheckedChange={(v) =>
              setState((prev) => ({ ...prev, showScreeningGrid: v }))
            }
            label={`Grid keputusan ${state.scale} m (${formatNumberId(
              derivedStats.villageUnitCount
            )} unit)`}
            description={MODEL_LABELS_ID[state.model].label}
          />
        </div>

        {state.showScreeningGrid ? (
          <div className="space-y-1 pb-1 pl-8">
            <div className="flex justify-between text-support">
              <label htmlFor="slider-grid-opacity" className="text-ink-secondary">
                Opasitas warna kategori
              </label>
              <span className="font-mono text-ink">{state.gridOpacity}%</span>
            </div>
            <input
              id="slider-grid-opacity"
              type="range"
              min={15}
              max={95}
              step={1}
              value={state.gridOpacity}
              onChange={(e) =>
                setState((prev) => ({
                  ...prev,
                  gridOpacity: Number(e.target.value),
                }))
              }
              className="h-5 w-full accent-tidal"
            />
          </div>
        ) : null}

        <Checkbox
          checked={state.showProductiveAssets}
          onCheckedChange={(v) =>
            setState((prev) => ({ ...prev, showProductiveAssets: v }))
          }
          label="Poligon aset & sungai (BIG/RBI)"
          description="LBS sawah, tambak, perkebunan, permukiman, sungai"
        />

        <Checkbox
          checked={state.showScaleOverlay}
          onCheckedChange={(v) =>
            setState((prev) => ({ ...prev, showScaleOverlay: v }))
          }
          label="Overlay sensitivitas skala (150 m)"
          description="Garis merah menandai area yang berubah kategori lintas 150/300/600 m"
        />
      </div>

      {/* Explicit Unavailable Stage 5 Layers */}
      <div className="space-y-2 border-t border-ocean/12 pt-3">
        {bootstrap.unavailableLayers.map((u) => (
          <UnavailableDataState
            key={u.id}
            layerName={u.label_id}
            reason={u.reason_id}
          />
        ))}
      </div>
    </div>
  );

  const inspectorPanelContent = (
    <EvidenceInspector
      datasetVersion={bootstrap.datasetVersion}
      releaseDate={bootstrap.releaseDate}
      selectedUnitId={state.unit}
      scale={state.scale}
      protocol={state.protocol}
      activeModel={state.model}
      unitDetail={unitDetail}
      loading={unitDetailLoading}
      error={unitDetailError}
      filteredExportHref={filteredExportHref}
      technicalOpen={inspectorTechOpen}
      onTechnicalOpenChange={setInspectorTechOpen}
      onRetry={() => setDetailReloadTick((t) => t + 1)}
      onSelectUnit={(uid) => handleSelectUnit(uid, true)}
      onClearSelection={() => {
        setSearchInput("");
        setState((prev) => ({ ...prev, unit: null }));
      }}
    />
  );

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-[#d4e6e2]">
      {/* Full-viewport live MapLibre canvas behind floating Coastal Glass UI */}
      {!useFallbackList ? (
        <section
          aria-label="Kanvas peta interaktif wilayah kajian SMR"
          className="fixed inset-0 z-0"
        >
          <SmrMapCanvas
            datasetVersion={bootstrap.datasetVersion}
            unitsGeoJson={effectiveUnitsGeoJson}
            imageryOverlays={bootstrap.imageryOverlays}
            imageryKey={state.imagery}
            imageryOpacity={state.imageryOpacity}
            model={state.model}
            desa={state.desa}
            category={state.category}
            protocol={state.protocol}
            showScreeningGrid={state.showScreeningGrid}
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
            leftPanelOpen={leftOpen}
            rightPanelOpen={rightOpen}
            onSelectUnit={(uid) => handleSelectUnit(uid, false)}
            onMapError={(msg) => setMapRuntimeError(msg)}
          />
        </section>
      ) : null}

      {/* Floating Navigation Bar */}
      <div className="pointer-events-none relative z-30 w-full px-3 pt-3 sm:px-4">
        <div className="pointer-events-auto mx-auto max-w-[1440px]">
          {childrenShellHeader}
        </div>
      </div>

      {/* Main Floating Spatial Workspace Landmark */}
      <main
        id="konten-utama"
        className="pointer-events-none relative z-20 mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-2.5 px-3 pb-3 pt-2.5 sm:px-4"
      >
        <h1 className="sr-only">
          Peta Interaktif Skrining Keputusan Pesisir SMR Teluk Pakedai
        </h1>

        {/* Top Spatial Control Bar */}
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <GlassSurface
            variant="control"
            radius="md"
            className="pointer-events-auto flex flex-wrap items-center gap-2.5 px-3 py-2"
          >
            <div className="hidden lg:block">
              <IconButton
                ariaLabel={
                  leftOpen
                    ? "Sembunyikan panel lapisan peta"
                    : "Tampilkan panel lapisan peta"
                }
                variant="ghost"
                onClick={() => setLeftOpen((o) => !o)}
              >
                {leftOpen ? (
                  <PanelLeftClose className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <PanelLeftOpen className="h-5 w-5" aria-hidden="true" />
                )}
              </IconButton>
            </div>

            {/* Model Decision Switcher */}
            <div className="hidden w-48 sm:block sm:w-52">
              <Select
                label="Model Keputusan"
                hideLabel
                value={state.model}
                onValueChange={(v) =>
                  setState((prev) => ({ ...prev, model: v as ScreeningModel }))
                }
                options={MODEL_SELECT_OPTIONS}
              />
            </div>

            {/* Explicit Analytical Resolution Switcher (Never changed by map zoom!) */}
            <SegmentedControl
              label="Resolusi Unit"
              hideLabel
              value={String(state.scale) as "150" | "300" | "600"}
              onValueChange={handleScaleChange}
              options={SCALE_SEGMENT_OPTIONS}
            />

            {/* Protocol Switcher */}
            <div className="hidden xl:block">
              <SegmentedControl
                label="Protokol Kecukupan"
                hideLabel
                value={state.protocol}
                onValueChange={(v) =>
                  setState((prev) => ({ ...prev, protocol: v as ProtocolType }))
                }
                options={PROTOCOL_SEGMENT_OPTIONS}
              />
            </div>

            <Tooltip content={`${MODEL_LABELS_ID[state.model].note}. Mengubah zoom peta tidak mengubah resolusi analitis.`}>
              <IconButton
                ariaLabel="Informasi model skrining dan resolusi analitis"
                variant="outline"
              >
                <Info className="h-4 w-4 text-tidal-deep" aria-hidden="true" />
              </IconButton>
            </Tooltip>

            {/* Unit ID Search */}
            <form
              data-tour="demo-unit-selector"
              onSubmit={handleSearchSubmit}
              className="relative flex items-center gap-1"
            >
              <label htmlFor="unit-search-input" className="sr-only">
                Cari ID unit spasial
              </label>
              <input
                id="unit-search-input"
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setSearchError(null);
                }}
                placeholder={`Cari ID (${state.scale} m)...`}
                className="min-h-[42px] w-40 rounded-sm border border-ocean/25 bg-white/90 px-3 py-1.5 font-mono text-support text-ink placeholder:font-sans placeholder:text-ink-secondary sm:w-48"
              />
              <IconButton
                type="submit"
                ariaLabel="Cari dan pilih ID unit"
                variant="primary"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </IconButton>

              {searchSuggestions.length > 0 ? (
                <div
                  role="listbox"
                  aria-label="Saran ID unit spasial"
                  className="absolute left-0 top-[46px] z-40 w-64 rounded-md border border-ocean/20 bg-white p-1 shadow-glass-lg"
                >
                  {searchSuggestions.map((item) => (
                    <button
                      key={item.unit_id}
                      type="button"
                      onClick={() => handleSelectUnit(item.unit_id, true)}
                      className="flex min-h-[38px] w-full items-center justify-between rounded-xs px-2.5 py-1.5 text-left text-support hover:bg-tidal/12"
                    >
                      <span className="font-mono font-medium text-ink">
                        {item.unit_id}
                      </span>
                      <span className="text-[12px] text-ink-secondary">
                        {item.desa}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
            </form>

            {/* Comparison Workflow Toggle */}
            <Button
              variant={state.compare ? "primary" : "outline"}
              size="sm"
              aria-pressed={state.compare}
              className="hidden sm:inline-flex"
              onClick={() =>
                setState((prev) => ({ ...prev, compare: !prev.compare }))
              }
            >
              <SplitSquareHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Bandingkan</span>
            </Button>

            {/* Accessible Table Fallback Toggle */}
            <Button
              variant={state.fallbackList ? "primary" : "outline"}
              size="sm"
              aria-pressed={state.fallbackList}
              className="hidden sm:inline-flex"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  fallbackList: !prev.fallbackList,
                }))
              }
            >
              {state.fallbackList ? (
                <>
                  <MapIcon className="h-4 w-4" aria-hidden="true" />
                  <span>Tampilan Peta</span>
                </>
              ) : (
                <>
                  <List className="h-4 w-4" aria-hidden="true" />
                  <span>Daftar Tabel</span>
                </>
              )}
            </Button>

            {/* Contextual Guided Tour Trigger */}
            <Button
              ref={tourTriggerRef}
              type="button"
              variant={tourActive ? "primary" : "outline"}
              size="sm"
              aria-pressed={tourActive}
              onClick={() => startTourFlow()}
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Panduan</span>
            </Button>
          </GlassSurface>

          {/* Desktop Right Inspector Collapse Button */}
          <div className="pointer-events-auto hidden lg:block">
            <IconButton
              ariaLabel={
                rightOpen
                  ? "Sembunyikan panel inspektor bukti"
                  : "Tampilkan panel inspektor bukti"
              }
              variant="glass"
              onClick={() => setRightOpen((o) => !o)}
            >
              {rightOpen ? (
                <PanelRightClose className="h-5 w-5" aria-hidden="true" />
              ) : (
                <PanelRightOpen className="h-5 w-5" aria-hidden="true" />
              )}
            </IconButton>
          </div>
        </div>

        {/* Active Sensitivity Scenario Banner (?scenario=Sxxx on 300 m) */}
        {state.scenario && state.scale === 300 ? (
          <GlassSurface
            data-testid="scenario-active-banner"
            variant="coachmark"
            radius="md"
            className="pointer-events-auto flex max-w-2xl flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 text-support"
          >
            <div>
              <span className="font-bold text-ink">
                Skenario Sensitivitas Aktif:{" "}
                <span className="font-mono text-tidal-deep">{state.scenario}</span>
              </span>
              {scenarioOverlay.scenarioLoading ? (
                <span className="ml-2 text-ink-secondary">Memuat skenario...</span>
              ) : scenarioOverlay.scenarioError ? (
                <span className="ml-2 text-[#732424]">{scenarioOverlay.scenarioError}</span>
              ) : scenarioOverlay.scenarioParams ? (
                <span className="ml-2 font-mono text-[12px] text-ink-secondary">
                  min_px={scenarioOverlay.scenarioParams.min_pixels} · fraksi={Math.round(scenarioOverlay.scenarioParams.fraction * 100)}% · agr={Math.round(scenarioOverlay.scenarioParams.agreement * 100)}% · {scenarioOverlay.scenarioParams.temporal} ·{" "}
                  <strong className="text-ink">
                    {formatNumberId(scenarioOverlay.scenarioChangedCount)} unit SMR berubah
                  </strong>
                  {scenarioOverlay.scenarioChangedAreaHa !== null
                    ? ` (${formatAreaHa(scenarioOverlay.scenarioChangedAreaHa)})`
                    : ""}
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/analisis?tab=sensitivitas&scenario=${state.scenario}`}>
                  <span>Kembali ke Analisis</span>
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setState((prev) => ({ ...prev, scenario: null }))}
              >
                Reset Baseline (S121)
              </Button>
            </div>
          </GlassSurface>
        ) : null}

        {/* Inline Feedback Banners: Search Error, Scale Remap Notice, or Comparison Toolbar */}
        {searchError ? (
          <div
            role="status"
            className="pointer-events-auto max-w-md rounded-sm border border-[#A94343]/40 bg-[#FCF1F1] px-3.5 py-2 text-support font-medium text-[#732424] shadow-sm"
          >
            {searchError}
          </div>
        ) : null}

        {scaleChangeNotice ? (
          <GlassSurface
            variant="coachmark"
            radius="md"
            className="pointer-events-auto flex max-w-xl flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-support"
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

        {/* Synchronized Comparison Control Bar */}
        {state.compare && !useFallbackList ? (
          <GlassSurface
            data-testid="comparison-toolbar"
            variant="inspector"
            radius="md"
            className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                label="Jenis Perbandingan"
                hideLabel
                value={state.compareTab}
                onValueChange={(v) =>
                  setState((prev) => ({
                    ...prev,
                    compareTab: v as CompareTabType,
                  }))
                }
                options={[
                  { value: "model", label: "Model Keputusan" },
                  { value: "temporal", label: "Citra Temporal" },
                  { value: "raw_unavailable", label: "Mangrove Mentah (Stage 5)" },
                ]}
              />

              {state.compareTab !== "raw_unavailable" ? (
                <SegmentedControl
                  label="Tata Letak Perbandingan"
                  hideLabel
                  value={state.compareLayout}
                  onValueChange={(v) =>
                    setState((prev) => ({
                      ...prev,
                      compareLayout: v as CompareLayoutType,
                    }))
                  }
                  options={[
                    { value: "swipe", label: "Geser (Swipe)" },
                    { value: "side_by_side", label: "Berdampingan" },
                  ]}
                />
              ) : null}
            </div>

            {state.compareTab === "model" ? (
              <div className="flex flex-wrap items-center gap-2.5 text-support">
                <div className="w-44">
                  <Select
                    label="Model Kiri"
                    hideLabel
                    value={state.compareLeftModel}
                    onValueChange={(v) =>
                      setState((prev) => ({
                        ...prev,
                        compareLeftModel: v as ScreeningModel,
                      }))
                    }
                    options={MODEL_SELECT_OPTIONS}
                  />
                </div>
                <Columns2 className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                <div className="w-44">
                  <Select
                    label="Model Kanan"
                    hideLabel
                    value={state.compareRightModel}
                    onValueChange={(v) =>
                      setState((prev) => ({
                        ...prev,
                        compareRightModel: v as ScreeningModel,
                      }))
                    }
                    options={MODEL_SELECT_OPTIONS}
                  />
                </div>
                <span className="rounded-xs bg-white/85 px-2.5 py-1 font-medium text-ink">
                  Berbeda pada{" "}
                  <strong className="font-mono text-tidal-deep">
                    {formatNumberId(derivedStats.compareDifferCount)} /{" "}
                    {formatNumberId(derivedStats.compareAdequateCount)}
                  </strong>{" "}
                  unit berdata cukup (dukungan GMW 2025 bersama)
                </span>
              </div>
            ) : null}

            {state.compareTab === "temporal" ? (
              <div className="flex flex-wrap items-center gap-2.5 text-support">
                <div className="w-52">
                  <Select
                    label="Citra Kiri"
                    hideLabel
                    value={state.compareLeftImagery}
                    onValueChange={(v) =>
                      setState((prev) => ({
                        ...prev,
                        compareLeftImagery: v as Exclude<ImageryLayerKey, "none">,
                      }))
                    }
                    options={IMAGERY_OPTIONS_ID.filter((o) => o.value !== "none")}
                  />
                </div>
                <Columns2 className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                <div className="w-52">
                  <Select
                    label="Citra Kanan"
                    hideLabel
                    value={state.compareRightImagery}
                    onValueChange={(v) =>
                      setState((prev) => ({
                        ...prev,
                        compareRightImagery: v as Exclude<ImageryLayerKey, "none">,
                      }))
                    }
                    options={IMAGERY_OPTIONS_ID.filter((o) => o.value !== "none")}
                  />
                </div>
              </div>
            ) : null}
          </GlassSurface>
        ) : null}

        {/* Mobile Bottom Sheet Action Triggers (< 1024px) */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 lg:hidden">
          <Sheet
            open={mobileLayersOpen}
            onOpenChange={setMobileLayersOpen}
            modal={!tourActive}
          >
            <SheetTrigger asChild>
              <Button data-tour="mobile-layers-trigger" variant="secondary" size="sm">
                <Layers className="h-4 w-4 text-tidal" aria-hidden="true" />
                <span>Lapisan &amp; Legenda</span>
              </Button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              title="Lapisan Peta & Legenda"
              description="Pengaturan cakupan desa, citra Sentinel-2, opasitas, dan kategori"
              className={tourActive ? "max-h-[52dvh]" : undefined}
            >
              {layerPanelContent}
            </SheetContent>
          </Sheet>

          <Sheet
            open={mobileInspectorOpen}
            onOpenChange={setMobileInspectorOpen}
            modal={!tourActive}
          >
            <SheetTrigger asChild>
              <Button data-tour="mobile-inspector-trigger" variant="primary" size="sm">
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>
                  {state.unit ? `Detail ${state.unit}` : "Inspektor Bukti"}
                </span>
              </Button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              title={
                state.unit
                  ? `Detail Unit ${state.unit}`
                  : "Inspektor Bukti Spasial"
              }
              description={`Skala ${state.scale} m · ${MODEL_LABELS_ID[state.model].label}`}
              className={tourActive ? "max-h-[52dvh]" : undefined}
            >
              {inspectorPanelContent}
            </SheetContent>
          </Sheet>

          {state.scale === 300 && state.unit !== "TB_300_980_33197" ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSelectUnit("TB_300_980_33197", true)}
            >
              Contoh TB_300_980_33197
            </Button>
          ) : null}

          <Button variant="outline" size="sm" asChild>
            <a href={filteredExportHref} download>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>CSV</span>
            </a>
          </Button>
        </div>

        {/* Units Loading / Error / Empty Feedback */}
        {unitsError ? (
          <div className="pointer-events-auto max-w-lg">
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
          <div className="pointer-events-auto max-w-md">
            <EmptyState
              title="Tidak ada unit pada kombinasi filter ini"
              description={`Tidak ditemukan unit dengan kategori ${
                state.category
                  ? SCREENING_CATEGORIES[state.category].labelId
                  : ""
              } di ${state.desa} pada ${MODEL_LABELS_ID[state.model].label}.`}
              actionLabel="Tampilkan Semua Kategori"
              onAction={() => setState((prev) => ({ ...prev, category: null }))}
            />
          </div>
        ) : null}

        {/* Accessible No-WebGL List View when active */}
        {useFallbackList ? (
          <NoWebglFallback
            reason={!webglAvailable || mapRuntimeError ? "webgl_unsupported" : "user_selected"}
            units={derivedStats.filteredRows}
            model={state.model}
            scale={state.scale}
            selectedUnitId={state.unit}
            onSelectUnit={(uid) => handleSelectUnit(uid, false)}
            onResetFilters={handleResetAll}
            onExitFallback={
              webglAvailable && !mapRuntimeError
                ? () => setState((prev) => ({ ...prev, fallbackList: false }))
                : undefined
            }
          />
        ) : null}

        {/* Desktop Floating Left (Layer/Legend) & Right (Evidence Inspector) Panels */}
        <div className="grid flex-1 grid-cols-12 items-start gap-4">
          {leftOpen ? (
            <GlassSurface
              as="aside"
              aria-label="Panel lapisan peta dan legenda"
              variant="panel"
              radius="lg"
              className="pointer-events-auto hidden max-h-[calc(100dvh-185px)] overflow-y-auto p-4 lg:col-span-4 lg:block xl:col-span-3"
            >
              {layerPanelContent}
            </GlassSurface>
          ) : (
            <div className="hidden lg:col-span-4 lg:block xl:col-span-3" />
          )}

          <div className="hidden lg:col-span-4 lg:block xl:col-span-5" />

          {rightOpen ? (
            <GlassSurface
              as="aside"
              aria-label="Panel inspektor bukti lokasi"
              variant="inspector"
              radius="lg"
              className="pointer-events-auto hidden max-h-[calc(100dvh-185px)] overflow-y-auto p-4 lg:col-span-4 lg:block xl:col-span-4"
            >
              {inspectorPanelContent}
            </GlassSurface>
          ) : null}
        </div>
      </main>

      <GuidedTourOverlay
        active={tourActive}
        step={tourStep}
        actionConfirmed={tourActionConfirmed}
        actionPendingLabel={tourPendingLabel}
        targetMissingNote={tourTargetMissingNote}
        onPrimaryAction={handleTourPrimaryAction}
        onBack={handleTourBack}
        onSkip={handleTourSkip}
        onRestart={() => startTourFlow()}
      />
    </div>
  );
}
