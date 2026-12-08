"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GlassSurface } from "@/components/ui/glass-surface";
import { formatAreaHa, formatNumberId } from "@/lib/formatters";
import type { ScenarioOverlayState } from "@/lib/geo/use-scenario-overlay";
import type { ScreeningModel } from "@/lib/schemas";

export interface ScenarioBannerProps {
  scenarioId: string;
  activeModel?: ScreeningModel;
  overlay: ScenarioOverlayState;
  onResetBaseline: () => void;
  onSwitchToSmr?: () => void;
}

const BANNER_MODEL_SHORT: Record<ScreeningModel, string> = {
  SMR23: "SMR",
  GMW23: "GMW 2023",
  CGMD23: "CGMD 2023",
};

/**
 * Floating Coastal Glass status banner rendered on `/peta` when viewing a
 * Stage 6F.2 sensitivity scenario (`?scenario=Sxxx` on 300 m baseline).
 */
export function ScenarioBanner({
  scenarioId,
  activeModel = "SMR23",
  overlay,
  onResetBaseline,
  onSwitchToSmr,
}: ScenarioBannerProps) {
  const modelLabel = BANNER_MODEL_SHORT[activeModel];
  const showNonSmrAgreementNote =
    activeModel !== "SMR23" &&
    overlay.scenarioChangedCount === 0 &&
    overlay.smrChangedCount > 0;

  return (
    <GlassSurface
      data-testid="scenario-active-banner"
      variant="coachmark"
      radius="md"
      className="pointer-events-auto flex max-w-2xl flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 text-support"
    >
      <div className="space-y-1">
        <div>
          <span className="font-bold text-ink">
            Skenario Sensitivitas Aktif:{" "}
            <span className="font-mono text-tidal-deep">{scenarioId}</span>
          </span>
          {overlay.scenarioLoading ? (
            <span className="ml-2 text-ink-secondary">Memuat skenario...</span>
          ) : overlay.scenarioError ? (
            <span className="ml-2 text-[#732424]">{overlay.scenarioError}</span>
          ) : overlay.scenarioParams ? (
            <span className="ml-2 font-mono text-[12px] text-ink-secondary">
              min_px={overlay.scenarioParams.min_pixels} · fraksi=
              {Math.round(overlay.scenarioParams.fraction * 100)}% · agr=
              {Math.round(overlay.scenarioParams.agreement * 100)}% ·{" "}
              {overlay.scenarioParams.temporal} ·{" "}
              <strong className="text-ink">
                {formatNumberId(overlay.scenarioChangedCount)} unit {modelLabel} berubah
              </strong>
              {overlay.scenarioChangedAreaHa !== null
                ? ` (${formatAreaHa(overlay.scenarioChangedAreaHa)})`
                : ""}
              {activeModel !== "SMR23"
                ? ` · pembanding SMR: ${formatNumberId(overlay.smrChangedCount)} unit berubah`
                : ""}
            </span>
          ) : null}
        </div>
        {showNonSmrAgreementNote ? (
          <p className="text-[11.5px] leading-snug text-ink-secondary">
            Parameter kesepakatan antarmodel hanya memengaruhi SMR; model{" "}
            {modelLabel} tidak berubah pada skenario ini.
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {showNonSmrAgreementNote && onSwitchToSmr ? (
          <Button variant="primary" size="sm" onClick={onSwitchToSmr}>
            Lihat di SMR
          </Button>
        ) : null}
        <Button variant="outline" size="sm" asChild>
          <Link href={`/analisis?tab=sensitivitas&scenario=${scenarioId}`}>
            <span>Kembali ke Analisis</span>
          </Link>
        </Button>
        <Button variant="ghost" size="sm" onClick={onResetBaseline}>
          Reset Baseline (S121)
        </Button>
      </div>
    </GlassSurface>
  );
}
