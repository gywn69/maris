"use client";

import * as React from "react";
import { List, RotateCcw, SplitSquareHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { MapLegendItem } from "@/components/ui/map-legend-item";
import { Select } from "@/components/ui/select";
import { UnavailableDataState } from "@/components/ui/states";
import { formatAreaHa, formatNumberId } from "@/lib/formatters";
import { IMAGERY_OPTIONS_ID, type ImageryLayerKey, type MapWorkspaceState } from "@/lib/geo/workspace-state";
import {
  MODEL_LABELS_ID,
  type ScreeningCategory,
  type ScreeningModel,
  type VillageFilter,
} from "@/lib/schemas";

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

export interface LayerLegendPanelProps {
  state: MapWorkspaceState;
  counts: Record<ScreeningCategory, number>;
  villageUnitCount: number;
  villageAreaHa: number;
  unavailableLayers: Array<{
    id: string;
    label_id: string;
    available: boolean;
    reason_id: string;
  }>;
  onUpdateState: (updater: (prev: MapWorkspaceState) => MapWorkspaceState) => void;
  onResetAll: () => void;
}

/**
 * Extracted left/bottom layer, filter, category legend, imagery opacity,
 * and unavailable Stage 5 disclosures panel for PetaWorkspace.
 */
export function LayerLegendPanel({
  state,
  counts,
  villageUnitCount,
  villageAreaHa,
  unavailableLayers,
  onUpdateState,
  onResetAll,
}: LayerLegendPanelProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-support font-semibold text-tidal-deep">
            Lapisan Peta &amp; Filter
          </span>
          <h2 className="mt-0.5 text-panel font-bold text-ink">Kontrol Spasial</h2>
        </div>
        <button
          type="button"
          onClick={onResetAll}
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
            onUpdateState((prev) => ({ ...prev, model: v as ScreeningModel }))
          }
          options={MODEL_SELECT_OPTIONS}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant={state.compare ? "primary" : "outline"}
            size="sm"
            aria-pressed={state.compare}
            onClick={() =>
              onUpdateState((prev) => ({ ...prev, compare: !prev.compare }))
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
              onUpdateState((prev) => ({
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
          onUpdateState((prev) => ({ ...prev, desa: v as VillageFilter }))
        }
        options={VILLAGE_SELECT_OPTIONS}
      />

      {/* Interactive Category Legend */}
      <div data-tour="category-legend" className="space-y-1.5 border-t border-ocean/12 pt-3">
        <div className="flex items-center justify-between">
          <span className="text-support font-bold text-ink">
            Legenda Skrining ({state.scale} m)
          </span>
          {state.category ? (
            <button
              type="button"
              onClick={() => onUpdateState((prev) => ({ ...prev, category: null }))}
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
            count={counts[cat]}
            active={state.category === cat}
            onSelect={(c) =>
              onUpdateState((prev) => ({
                ...prev,
                category: prev.category === c ? null : c,
              }))
            }
          />
        ))}

        <div className="rounded-sm bg-white/75 p-2.5 text-support leading-relaxed text-ink-secondary">
          <strong className="font-mono text-ink">
            {formatNumberId(villageUnitCount)} unit
          </strong>{" "}
          · {formatAreaHa(villageAreaHa)} ({state.scale} m,{" "}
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
            onUpdateState((prev) => ({ ...prev, imagery: v as ImageryLayerKey }))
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
                onUpdateState((prev) => ({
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
              onUpdateState((prev) => ({ ...prev, showScreeningGrid: v }))
            }
            label={`Grid keputusan ${state.scale} m (${formatNumberId(villageUnitCount)} unit)`}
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
                onUpdateState((prev) => ({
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
            onUpdateState((prev) => ({ ...prev, showProductiveAssets: v }))
          }
          label="Poligon aset & sungai (BIG/RBI)"
          description="LBS sawah, tambak, perkebunan, permukiman, sungai"
        />

        <Checkbox
          checked={state.showScaleOverlay}
          onCheckedChange={(v) =>
            onUpdateState((prev) => ({ ...prev, showScaleOverlay: v }))
          }
          label="Overlay sensitivitas skala (150 m)"
          description="Garis merah menandai area yang berubah kategori lintas 150/300/600 m"
        />
      </div>

      {/* Explicit Unavailable Stage 5 Layers */}
      <div className="space-y-2 border-t border-ocean/12 pt-3">
        {unavailableLayers.map((u) => (
          <UnavailableDataState
            key={u.id}
            layerName={u.label_id}
            reason={u.reason_id}
          />
        ))}
      </div>
    </div>
  );
}
