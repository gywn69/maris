"use client";

import * as React from "react";
import type { UnitsFeatureCollection } from "@/components/map/smr-map-canvas";
import type { ScaleMeters, ScreeningCategory } from "@/lib/schemas";

interface ScenarioShardPayload {
  scenario_id: string;
  parameters: {
    min_pixels: number;
    coverage: number;
    fraction: number;
    agreement: number;
    temporal: string;
    is_baseline: boolean;
    parameters_changed: number;
  };
  scope_summary?: {
    SMR23_changed_vs_base_units?: number;
    SMR23_changed_vs_base_ha?: number;
  } | null;
  units: Record<
    string,
    {
      adequate: boolean;
      GMW23: ScreeningCategory;
      CGMD23: ScreeningCategory;
      SMR23: ScreeningCategory;
    }
  >;
}

export interface ScenarioOverlayState {
  effectiveUnitsGeoJson: UnitsFeatureCollection | null;
  scenarioParams: ScenarioShardPayload["parameters"] | null;
  scenarioChangedCount: number;
  scenarioChangedAreaHa: number | null;
  scenarioLoading: boolean;
  scenarioError: string | null;
}

/**
 * Targeted modular hook extracted from PetaWorkspace to overlay Stage 6F.2
 * sensitivity scenario decisions onto baseline 300 m grid features with cancellation.
 */
export function useScenarioOverlay(
  baseUnitsGeoJson: UnitsFeatureCollection | null,
  scale: ScaleMeters,
  scenarioId: string | null
): ScenarioOverlayState {
  const shardCacheRef = React.useRef<Map<string, ScenarioShardPayload>>(new Map());
  const reqSeqRef = React.useRef(0);

  const [shard, setShard] = React.useState<ScenarioShardPayload | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!scenarioId || scale !== 300) {
      setShard(null);
      setLoading(false);
      setError(null);
      return;
    }

    const cached = shardCacheRef.current.get(scenarioId);
    if (cached) {
      setShard(cached);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    const mySeq = ++reqSeqRef.current;
    setLoading(true);
    setError(null);

    fetch(`/api/v1/scenarios/${scenarioId}?scope=ALL`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(
            body?.error?.message ?? `Gagal memuat skenario ${scenarioId}.`
          );
        }
        return res.json();
      })
      .then((payload: ScenarioShardPayload) => {
        if (mySeq !== reqSeqRef.current) return;
        shardCacheRef.current.set(scenarioId, payload);
        setShard(payload);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        if (mySeq !== reqSeqRef.current) return;
        setError(
          err instanceof Error ? err.message : `Gagal memuat skenario ${scenarioId}.`
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, [scenarioId, scale]);

  const effective = React.useMemo(() => {
    if (!baseUnitsGeoJson || !shard || !scenarioId || scale !== 300) {
      return {
        geo: baseUnitsGeoJson,
        changedCount: 0,
      };
    }

    let changedCount = 0;
    const mappedFeatures = baseUnitsGeoJson.features.map((feat) => {
      const uid = String(feat.properties.unit_id ?? feat.id);
      const override = shard.units[uid];
      if (!override) return feat;
      const baseSmr = String(feat.properties.SMR23 ?? "");
      const changedVsBase = baseSmr !== override.SMR23;
      if (changedVsBase) changedCount += 1;

      return {
        ...feat,
        properties: {
          ...feat.properties,
          baseline_SMR23: baseSmr,
          GMW23: override.GMW23,
          CGMD23: override.CGMD23,
          SMR23: override.SMR23,
          adequate: override.adequate,
          scenario_id: scenarioId,
          scenario_changed_vs_base: changedVsBase,
        },
      };
    });

    return {
      geo: {
        ...baseUnitsGeoJson,
        features: mappedFeatures,
      },
      changedCount,
    };
  }, [baseUnitsGeoJson, shard, scenarioId, scale]);

  return {
    effectiveUnitsGeoJson: effective.geo,
    scenarioParams: shard?.parameters ?? null,
    scenarioChangedCount: shard?.scope_summary?.SMR23_changed_vs_base_units ?? effective.changedCount,
    scenarioChangedAreaHa:
      typeof shard?.scope_summary?.SMR23_changed_vs_base_ha === "number"
        ? shard.scope_summary.SMR23_changed_vs_base_ha
        : null,
    scenarioLoading: loading,
    scenarioError: error,
  };
}
