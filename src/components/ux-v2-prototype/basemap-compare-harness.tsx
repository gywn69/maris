"use client";

import * as React from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  BASEMAP_MAP,
  buildUnifiedPrototypeStyle,
  type BasemapId,
} from "@/components/ux-v2-prototype/basemap-config";
import {
  buildCategoryColorExpression,
  STUDY_AREA_BOUNDS,
} from "@/lib/geo/map-style";

type GeoJsonSourceData = Parameters<maplibregl.GeoJSONSource["setData"]>[0];

interface PaneProps {
  basemapId: BasemapId;
  title: string;
  subtitle: string;
  unitsData: GeoJsonSourceData | null;
  aoiData: GeoJsonSourceData | null;
  onIdleChange: (idle: boolean) => void;
}

function ComparePane({
  basemapId,
  title,
  subtitle,
  unitsData,
  aoiData,
  onIdleChange,
}: PaneProps) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<maplibregl.Map | null>(null);
  const readyRef = React.useRef(false);
  const unitsRef = React.useRef(unitsData);
  unitsRef.current = unitsData;
  const aoiRef = React.useRef(aoiData);
  aoiRef.current = aoiData;
  const meta = BASEMAP_MAP[basemapId];

  React.useEffect(() => {
    const el = ref.current;
    if (!el || mapRef.current) return;

    maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
    const map = new maplibregl.Map({
      container: el,
      style: buildUnifiedPrototypeStyle(basemapId),
      bounds: STUDY_AREA_BOUNDS,
      fitBoundsOptions: { padding: { top: 82, bottom: 52, left: 32, right: 32 } },
      attributionControl: false,
      minZoom: 9.5,
      maxZoom: 17,
    });
    mapRef.current = map;

    map.addControl(new maplibregl.ScaleControl({ maxWidth: 100, unit: "metric" }), "bottom-left");

    map.on("load", () => {
      readyRef.current = true;
      map.addSource("cmp-aoi", {
        type: "geojson",
        data: aoiRef.current ?? { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "cmp-aoi-line",
        type: "line",
        source: "cmp-aoi",
        paint: {
          "line-color": meta.isDark ? "#EBF6F3" : "#102F3A",
          "line-width": 1.8,
          "line-dasharray": [3, 2],
        },
      });

      map.addSource("cmp-units", {
        type: "geojson",
        data: unitsRef.current ?? { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "cmp-units-fill",
        type: "fill",
        source: "cmp-units",
        paint: {
          "fill-color": buildCategoryColorExpression("SMR23"),
          "fill-opacity": [
            "match",
            ["get", "SMR23"],
            "ASSET_REVIEW",
            0.82,
            "HABITAT_REVIEW",
            0.66,
            "WEAK_REVIEW",
            0.6,
            "INSUFFICIENT",
            0.54,
            "NO_SIGNAL",
            meta.isDark ? 0.08 : 0.14,
            0.2,
          ],
        },
      });
      map.addLayer({
        id: "cmp-units-line",
        type: "line",
        source: "cmp-units",
        paint: {
          "line-color": meta.isDark
            ? ["match", ["get", "SMR23"], "ASSET_REVIEW", "#FFB4B4", "rgba(255,255,255,0.42)"]
            : ["match", ["get", "SMR23"], "ASSET_REVIEW", "#732424", "rgba(16,47,58,0.3)"],
          "line-width": ["match", ["get", "SMR23"], "ASSET_REVIEW", 1.2, 0.55],
        },
      });
    });

    map.on("idle", () => onIdleChange(true));

    return () => {
      readyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    if (unitsData && map.getSource("cmp-units")) {
      (map.getSource("cmp-units") as maplibregl.GeoJSONSource).setData(unitsData);
    }
    if (aoiData && map.getSource("cmp-aoi")) {
      (map.getSource("cmp-aoi") as maplibregl.GeoJSONSource).setData(aoiData);
    }
  }, [unitsData, aoiData]);

  return (
    <div className="v2-map-host relative h-full w-full overflow-hidden">
      <div ref={ref} className="h-full w-full" />
      <div className="v2-glass-panel pointer-events-none absolute left-3 top-3 z-10 rounded-md px-3 py-2">
        <div className="text-[13px] font-bold text-ink">{title}</div>
        <div className="text-[11px] text-ink-muted">{subtitle}</div>
      </div>
      <div className="pointer-events-none absolute bottom-2 right-3 z-10 rounded-xs bg-white/85 px-2 py-0.5 text-[10.5px] font-medium text-ink-secondary backdrop-blur-sm">
        {meta.attributionShort}
      </div>
    </div>
  );
}

export function BasemapCompareHarness({ datasetVersion }: { datasetVersion: string }) {
  const [unitsData, setUnitsData] = React.useState<GeoJsonSourceData | null>(null);
  const [aoiData, setAoiData] = React.useState<GeoJsonSourceData | null>(null);
  const [leftIdle, setLeftIdle] = React.useState(false);
  const [rightIdle, setRightIdle] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/v1/units?scale=300&protocol=absolute")
      .then((r) => r.json())
      .then((d) => setUnitsData({ type: "FeatureCollection", features: d.features ?? [] }))
      .catch(() => {});

    fetch(`/datasets/${datasetVersion}/reference/pilot_aoi.geojson`)
      .then((r) => r.json())
      .then((d) => setAoiData(d))
      .catch(() => {});
  }, [datasetVersion]);

  return (
    <div
      className="grid h-[100dvh] w-full grid-cols-2 divide-x-2 divide-white bg-ocean"
      data-compare-idle={leftIdle && rightIdle ? "true" : "false"}
    >
      <ComparePane
        basemapId="satelit"
        title="Esri World Imagery + Label Geografis"
        subtitle="Satelit · Default eksplorasi geografis Teluk Pakedai"
        unitsData={unitsData}
        aoiData={aoiData}
        onIdleChange={setLeftIdle}
      />
      <ComparePane
        basemapId="terang"
        title="Esri Light Gray Canvas"
        subtitle="Peta terang · Kontras maksimal untuk pembacaan petak 300 m"
        unitsData={unitsData}
        aoiData={aoiData}
        onIdleChange={setRightIdle}
      />
    </div>
  );
}
