"use client";

import * as React from "react";
import * as Collapsible from "@radix-ui/react-collapsible";
import { ChevronDown, ChevronLeft, HelpCircle, RotateCcw } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Select } from "@/components/ui/select";
import { Tooltip } from "@/components/ui/tooltip";
import { formatAreaHa, formatNumberId } from "@/lib/formatters";
import {
  MAP_CATEGORY_LABELS_ID,
  MAPPED_ASSET_NON_OWNERSHIP_NOTE,
  NO_SIGNAL_SAFETY_WARNING,
} from "@/lib/geo/map-labels";
import {
  IMAGERY_OPTIONS_ID,
  type ImageryLayerKey,
  type MapWorkspaceState,
} from "@/lib/geo/workspace-state";
import {
  MODEL_LABELS_ID,
  SCREENING_CATEGORIES,
  type ScreeningCategory,
  type VillageFilter,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";

const CATEGORY_ORDER: readonly ScreeningCategory[] = [
  "ASSET_REVIEW",
  "HABITAT_REVIEW",
  "WEAK_REVIEW",
  "INSUFFICIENT",
  "NO_SIGNAL",
];

function CategoryMark({ category }: { category: ScreeningCategory }) {
  const meta = SCREENING_CATEGORIES[category];
  if (category === "ASSET_REVIEW") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px]"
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
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px]"
        style={{ backgroundColor: meta.swatchHex }}
      >
        <span className="h-2.5 w-0.5 rounded-full bg-white" />
      </span>
    );
  }
  if (category === "WEAK_REVIEW") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px]"
        style={{ backgroundColor: meta.swatchHex }}
      >
        <span className="h-0.5 w-2.5 rounded-full bg-white" />
      </span>
    );
  }
  if (category === "INSUFFICIENT") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border border-dashed border-white/80"
        style={{ backgroundColor: meta.swatchHex }}
      >
        <span className="h-1.5 w-1.5 rotate-45 bg-white" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-4 w-4 shrink-0 rounded-[3px] border"
      style={{
        backgroundColor: meta.swatchHex,
        borderColor: meta.borderHex ?? "#6E827E",
      }}
    />
  );
}

export interface LayerLegendPanelProps {
  state: MapWorkspaceState;
  counts: Record<ScreeningCategory, number>;
  villageUnitCount: number;
  villageAreaHa: number;
  loading?: boolean;
  unavailableLayers: Array<{
    id: string;
    label_id: string;
    available: boolean;
    reason_id: string;
  }>;
  onUpdateState: (updater: (prev: MapWorkspaceState) => MapWorkspaceState) => void;
  onResetAll: () => void;
  onCollapse?: () => void;
}

export function LayerLegendPanel({
  state,
  counts,
  villageUnitCount,
  villageAreaHa,
  loading = false,
  unavailableLayers,
  onUpdateState,
  onResetAll,
  onCollapse,
}: LayerLegendPanelProps) {
  const [unavailOpen, setUnavailOpen] = React.useState(false);

  return (
    <div className="space-y-3">
      {/* Compact Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold leading-snug tracking-[-0.015em] text-ink">
            Lapisan &amp; legenda
          </h2>
          <p className="text-caption text-ink-muted">
            {loading
              ? `Memuat petak skala ${state.scale} m...`
              : `${formatNumberId(villageUnitCount)} unit · ${formatAreaHa(villageAreaHa)}`}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-xs px-2 py-1 text-[11.5px] font-semibold text-tidal-deep hover:bg-ocean/8"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
          {onCollapse ? (
            <button
              type="button"
              onClick={onCollapse}
              aria-label="Sembunyikan panel lapisan dan legenda"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xs text-ink-secondary hover:bg-ocean/10"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Village segmented filter */}
      <div
        role="radiogroup"
        aria-label="Filter wilayah desa pilot"
        className="grid grid-cols-3 gap-1 rounded-sm bg-ocean/10 p-0.5 text-[11.5px] font-semibold"
      >
        {(
          [
            { id: "ALL", label: "Semua" },
            { id: "Kuala Karang", label: "K. Karang" },
            { id: "Tanjung Bunga", label: "T. Bunga" },
          ] as const
        ).map((item) => {
          const active = state.desa === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() =>
                onUpdateState((prev) => ({
                  ...prev,
                  desa: item.id as VillageFilter,
                }))
              }
              className={cn(
                "min-h-[32px] rounded-[5px] px-1.5 py-1 transition-colors",
                active
                  ? "bg-white text-ink shadow-xs"
                  : "text-ink-secondary hover:text-ink"
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Interactive 5-Category Screening Legend */}
      <div data-tour="category-legend" className="space-y-1 border-t border-ocean/10 pt-2.5">
        <div className="flex items-center justify-between gap-2 pb-0.5">
          <span className="text-[11.5px] font-bold text-ink">
            Kategori skrining ({state.scale} m,{" "}
            {state.protocol === "absolute" ? "absolut" : "relatif"})
          </span>
          {state.category ? (
            <button
              type="button"
              onClick={() => onUpdateState((prev) => ({ ...prev, category: null }))}
              className="text-[11px] font-semibold text-tidal-deep underline"
            >
              Semua
            </button>
          ) : null}
        </div>

        {CATEGORY_ORDER.map((cat) => {
          const mapLabel = MAP_CATEGORY_LABELS_ID[cat];
          const active = state.category === cat;
          return (
            <div key={cat} className="flex items-center gap-1">
              <button
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onUpdateState((prev) => ({
                    ...prev,
                    category: prev.category === cat ? null : cat,
                  }))
                }
                className={cn(
                  "flex min-h-[34px] flex-1 items-center justify-between gap-2 rounded-xs px-2 py-1 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                  active
                    ? "bg-tidal/15 ring-1 ring-tidal/45"
                    : "hover:bg-ocean/10"
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <CategoryMark category={cat} />
                  <span className="text-support font-medium leading-tight text-ink">
                    {mapLabel.label}
                  </span>
                </span>
                {loading ? (
                  <span
                    aria-label="Memuat jumlah"
                    className="smr-v2-skeleton h-3.5 w-8 shrink-0 rounded-xs"
                  />
                ) : (
                  <span className="font-sans text-support font-bold text-ink smr-tabular">
                    {formatNumberId(counts[cat])}
                  </span>
                )}
              </button>
              <Tooltip
                content={`${mapLabel.technicalLabel}: ${mapLabel.technicalDefinition}`}
              >
                <button
                  type="button"
                  aria-label={`Definisi teknis ${mapLabel.label}`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xs text-ink-secondary hover:bg-ocean/10 hover:text-ink"
                >
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </Tooltip>
            </div>
          );
        })}

        {/* Mandatory safety warning */}
        <p className="mt-1.5 rounded-xs border border-ocean/12 bg-cloud/90 px-2.5 py-2 text-[11.5px] leading-snug text-ink-secondary">
          <strong className="font-semibold text-ink">Catatan kehati-hatian:</strong>{" "}
          {NO_SIGNAL_SAFETY_WARNING}
        </p>
      </div>

      {/* Analytical & Reference Layers */}
      <div className="space-y-2 border-t border-ocean/10 pt-2.5">
        <div data-tour="layer-screening-toggle">
          <Checkbox
            checked={state.showScreeningGrid}
            onCheckedChange={(v) =>
              onUpdateState((prev) => ({ ...prev, showScreeningGrid: v }))
            }
            label={`Petak analisis ${state.scale} m`}
            description={MODEL_LABELS_ID[state.model].label}
          />
        </div>

        {state.showScreeningGrid ? (
          <div className="space-y-1 pl-8">
            <div className="flex items-center justify-between text-[11.5px]">
              <label
                htmlFor="slider-grid-opacity"
                className="font-medium text-ink-secondary"
              >
                Opasitas warna petak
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

        <div className="space-y-2 pt-0.5">
          <Select
            label="Citra satelit kajian (Sentinel-2)"
            value={state.imagery}
            onValueChange={(v) =>
              onUpdateState((prev) => ({ ...prev, imagery: v as ImageryLayerKey }))
            }
            options={IMAGERY_OPTIONS_ID}
          />

          {state.imagery !== "none" ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11.5px]">
                <label
                  htmlFor="slider-imagery-opacity"
                  className="font-medium text-ink-secondary"
                >
                  Opasitas citra Sentinel-2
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

        <Checkbox
          checked={state.showProductiveAssets}
          onCheckedChange={(v) =>
            onUpdateState((prev) => ({ ...prev, showProductiveAssets: v }))
          }
          label="Aset rujukan & sungai (BIG/RBI)"
          description="Sawah baku, tambak, perkebunan, sungai (indikasi peta saja)"
        />
        {state.showProductiveAssets ? (
          <p className="rounded-xs bg-cloud/85 px-2.5 py-1.5 text-[11px] leading-snug text-ink-secondary">
            {MAPPED_ASSET_NON_OWNERSHIP_NOTE}
          </p>
        ) : null}

        <Checkbox
          checked={state.showScaleOverlay}
          onCheckedChange={(v) =>
            onUpdateState((prev) => ({ ...prev, showScaleOverlay: v }))
          }
          label="Sensitivitas skala (150 m)"
          description="Garis merah menandai area berubah lintas 150/300/600 m"
        />
      </div>

      {/* Progressive disclosure for map scope notes */}
      <Collapsible.Root
        open={unavailOpen}
        onOpenChange={setUnavailOpen}
        className="border-t border-ocean/10 pt-2"
      >
        <Collapsible.Trigger
          type="button"
          className="flex min-h-[36px] w-full items-center justify-between gap-2 rounded-xs px-1 py-1 text-left text-[11.5px] font-semibold text-ink-secondary hover:text-ink"
        >
          <span>Cakupan lapisan peta ({unavailableLayers.length > 0 ? "Info" : "Aktif"})</span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "h-3.5 w-3.5 shrink-0 transition-transform",
              unavailOpen && "rotate-180"
            )}
          />
        </Collapsible.Trigger>
        <Collapsible.Content className="mt-2 space-y-2">
          <div className="rounded-md border border-ocean/15 bg-cloud/90 p-3 text-[11.5px] leading-relaxed text-ink-secondary">
            Peta menampilkan petak rekonsiliasi multiskala (150/300/600 m), komposit tahunan Sentinel-2 10 m (RGB, NIR, &amp; perubahan NDVI), dan rujukan lahan produktif BIG/RBI. Perbandingan antar-sumber terpadu tersedia pada mode{" "}
            <strong className="text-ink">Bandingkan</strong> di kanan atas.
          </div>
        </Collapsible.Content>
      </Collapsible.Root>
    </div>
  );
}
