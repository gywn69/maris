"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GlassSurface } from "@/components/ui/glass-surface";
import { formatAreaHa, formatNumberId } from "@/lib/formatters";
import type { ScenarioOverlayState } from "@/lib/geo/use-scenario-overlay";

export interface ScenarioBannerProps {
  scenarioId: string;
  overlay: ScenarioOverlayState;
  onResetBaseline: () => void;
}

/**
 * Floating Coastal Glass status banner rendered on `/peta` when viewing a
 * Stage 6F.2 sensitivity scenario (`?scenario=Sxxx` on 300 m baseline).
 */
export function ScenarioBanner({
  scenarioId,
  overlay,
  onResetBaseline,
}: ScenarioBannerProps) {
  return (
    <GlassSurface
      data-testid="scenario-active-banner"
      variant="coachmark"
      radius="md"
      className="pointer-events-auto flex max-w-2xl flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 text-support"
    >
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
              {formatNumberId(overlay.scenarioChangedCount)} unit SMR berubah
            </strong>
            {overlay.scenarioChangedAreaHa !== null
              ? ` (${formatAreaHa(overlay.scenarioChangedAreaHa)})`
              : ""}
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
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
