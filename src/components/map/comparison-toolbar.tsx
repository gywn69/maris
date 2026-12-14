"use client";

import * as React from "react";
import { Columns2, Sparkles, X } from "lucide-react";
import { isOnlineEsriEnabled, type BasemapId } from "@/components/map/basemap-config";
import { Select } from "@/components/ui/select";
import { formatNumberId } from "@/lib/formatters";
import {
  IMAGERY_OPTIONS_ID,
  type CompareLayoutType,
  type CompareTabType,
  type ImageryLayerKey,
  type MapWorkspaceState,
} from "@/lib/geo/workspace-state";
import type { ScreeningModel } from "@/lib/schemas";
import { cn } from "@/lib/utils";

const MODEL_SELECT_OPTIONS = [
  { value: "SMR23", label: "Gabungan SMR" },
  { value: "GMW23", label: "GMW 2023" },
  { value: "CGMD23", label: "CGMD 2023" },
] as const;

export interface ComparisonToolbarProps {
  state: MapWorkspaceState;
  compareAdequateCount: number;
  compareDifferCount: number;
  activeBasemap: BasemapId;
  onUpdateState: (updater: (prev: MapWorkspaceState) => MapWorkspaceState) => void;
  onRecommendLightGray: () => void;
  onClose: () => void;
  isMobile: boolean;
}

export function ComparisonToolbar({
  state,
  compareAdequateCount,
  compareDifferCount,
  activeBasemap,
  onUpdateState,
  onRecommendLightGray,
  onClose,
  isMobile,
}: ComparisonToolbarProps) {
  const showLightGrayHint =
    isOnlineEsriEnabled() &&
    activeBasemap !== "terang" &&
    activeBasemap !== "luring";

  return (
    <div
      data-testid="comparison-toolbar"
      role="region"
      aria-label="Toolbar perbandingan sinkron"
      className={cn(
        "smr-v2-glass-panel pointer-events-auto z-30 rounded-md",
        isMobile
          ? "fixed left-3 right-3 top-[66px] space-y-1.5 p-2.5"
          : "fixed left-3 top-[68px] flex max-w-[calc(100vw-136px)] flex-wrap items-center gap-1.5 px-2.5 py-1.5 xl:flex-nowrap"
      )}
    >
      {/* Row 1: Tab switcher + Layout (desktop) + Mobile Close */}
      <div className="flex items-center justify-between gap-1.5">
        <div
          role="radiogroup"
          aria-label="Jenis perbandingan"
          className={cn(
            "inline-flex rounded-sm bg-ocean/10 p-0.5 text-[11.5px] font-semibold",
            isMobile && "flex-1"
          )}
        >
          {(
            [
              { value: "model", label: isMobile ? "Model" : "Model Keputusan" },
              { value: "temporal", label: isMobile ? "Citra" : "Citra Temporal" },
              {
                value: "raw_unavailable",
                label: isMobile ? "Mentah" : "Mentah (Stage 5)",
              },
            ] as const
          ).map((tab) => {
            const active = state.compareTab === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() =>
                  onUpdateState((prev) => ({
                    ...prev,
                    compareTab: tab.value as CompareTabType,
                  }))
                }
                className={cn(
                  "cursor-pointer whitespace-nowrap rounded-[5px] px-2 transition-colors",
                  isMobile ? "min-h-[44px] flex-1 py-1.5 text-center" : "py-1",
                  active
                    ? "bg-white text-ink shadow-xs"
                    : "text-ink-secondary hover:text-ink"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {!isMobile && state.compareTab !== "raw_unavailable" ? (
          <div
            role="radiogroup"
            aria-label="Tata letak perbandingan"
            className="inline-flex rounded-sm bg-ocean/10 p-0.5 text-[11px] font-semibold"
          >
            {(
              [
                { value: "swipe", label: "Geser" },
                { value: "side_by_side", label: "Berdampingan" },
              ] as const
            ).map((lay) => {
              const active = state.compareLayout === lay.value;
              return (
                <button
                  key={lay.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() =>
                    onUpdateState((prev) => ({
                      ...prev,
                      compareLayout: lay.value as CompareLayoutType,
                    }))
                  }
                  className={cn(
                    "whitespace-nowrap rounded-[5px] px-2 py-1 transition-colors",
                    active
                      ? "bg-white text-ink shadow-xs"
                      : "text-ink-secondary hover:text-ink"
                  )}
                >
                  {lay.label}
                </button>
              );
            })}
          </div>
        ) : null}

        {isMobile ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup mode perbandingan"
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-sm text-ink-secondary hover:bg-ocean/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Model selectors + denominator + disagreement highlight */}
      {state.compareTab === "model" ? (
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
          <div className="flex w-full items-center gap-1.5 sm:w-auto">
            <div className="min-w-0 flex-1 sm:w-36 sm:flex-none">
              <Select
                label="Model Kiri"
                hideLabel
                value={state.compareLeftModel}
                onValueChange={(v) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    compareLeftModel: v as ScreeningModel,
                  }))
                }
                options={MODEL_SELECT_OPTIONS}
              />
            </div>
            <Columns2
              className="h-3.5 w-3.5 shrink-0 text-ink-secondary"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 sm:w-32 sm:flex-none">
              <Select
                label="Model Kanan"
                hideLabel
                value={state.compareRightModel}
                onValueChange={(v) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    compareRightModel: v as ScreeningModel,
                  }))
                }
                options={MODEL_SELECT_OPTIONS}
              />
            </div>
          </div>

          <span
            className={cn(
              "inline-flex items-center whitespace-nowrap rounded-xs border border-ocean/15 bg-white/90 px-2.5 font-medium text-ink",
              isMobile ? "min-h-[44px]" : "py-1"
            )}
          >
            Berbeda:{" "}
            <strong className="ml-1 font-mono text-tidal-deep">
              {formatNumberId(compareDifferCount)} /{" "}
              {formatNumberId(compareAdequateCount)}
            </strong>{" "}
            <span className="hidden 2xl:inline text-ink-secondary">
              (GMW 2025)
            </span>
          </span>

          <button
            type="button"
            aria-pressed={state.highlightDiffOnly}
            onClick={() =>
              onUpdateState((prev) => ({
                ...prev,
                highlightDiffOnly: !prev.highlightDiffOnly,
              }))
            }
            className={cn(
              "inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-sm border px-2.5 py-1 text-[11.5px] font-semibold transition-colors",
              isMobile ? "min-h-[44px] flex-1 justify-center" : "min-h-[32px]",
              state.highlightDiffOnly
                ? "border-[#C99A43] bg-[#FCF7EC] text-[#6E4E12]"
                : "border-ocean/15 bg-white/90 text-ink hover:bg-white"
            )}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sorot beda</span>
          </button>
        </div>
      ) : null}

      {/* Temporal imagery selectors */}
      {state.compareTab === "temporal" ? (
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
          <div className="flex w-full items-center gap-1.5 sm:w-auto">
            <div className="min-w-0 flex-1 sm:w-44 sm:flex-none">
              <Select
                label="Citra Kiri"
                hideLabel
                value={state.compareLeftImagery}
                onValueChange={(v) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    compareLeftImagery: v as Exclude<ImageryLayerKey, "none">,
                  }))
                }
                options={IMAGERY_OPTIONS_ID.filter((o) => o.value !== "none")}
              />
            </div>
            <Columns2
              className="h-3.5 w-3.5 shrink-0 text-ink-secondary"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 sm:w-44 sm:flex-none">
              <Select
                label="Citra Kanan"
                hideLabel
                value={state.compareRightImagery}
                onValueChange={(v) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    compareRightImagery: v as Exclude<ImageryLayerKey, "none">,
                  }))
                }
                options={IMAGERY_OPTIONS_ID.filter((o) => o.value !== "none")}
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* Optional Light Gray suggestion (never auto-switched) */}
      {showLightGrayHint && state.compareTab !== "raw_unavailable" ? (
        <button
          type="button"
          onClick={onRecommendLightGray}
          className={cn(
            "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-sm border border-ocean/15 bg-cloud/90 px-2.5 py-1 text-[11px] font-semibold text-tidal-deep hover:bg-white",
            isMobile ? "min-h-[44px] w-full" : "min-h-[30px]"
          )}
        >
          Saran: Peta terang
        </button>
      ) : null}

      {!isMobile ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup mode perbandingan"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-ink-secondary hover:bg-ocean/10 hover:text-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
