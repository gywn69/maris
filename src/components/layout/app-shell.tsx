"use client";

import * as React from "react";
import { FloatingNavbar } from "@/components/layout/floating-navbar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DEFAULT_DATASET_VERSION } from "@/lib/data/version";
import {
  isExplicitOfflineActive,
  setExplicitOfflineMode,
  syncOfflineFromUrl,
} from "@/lib/offline/offline-mode";
import { cn } from "@/lib/utils";

export interface AppShellProps {
  children: React.ReactNode;
  spatialBackdrop?: boolean;
  fullBleedMap?: boolean;
  fullWidthContent?: boolean;
  mapSlot?: React.ReactNode;
  attributionText?: string;
  className?: string;
}

/**
 * Reusable Indonesian responsive shell for SMR.
 * Uses floating Coastal Glass navigation over the full-bleed landing hero
 * and matte high-legibility header chrome over analytical pages.
 * Intentionally omits any global footer bar per docs/DESIGN.md.
 */
export function AppShell({
  children,
  spatialBackdrop = false,
  fullBleedMap = false,
  fullWidthContent = false,
  mapSlot,
  attributionText = "Sentinel-2 2026 komposit tahunan 10 m (dipotong pada wilayah kajian Teluk Pakedai) · GMW/CGMD 2023 · BIG/RBI",
  className,
}: AppShellProps) {
  const [opaqueMode, setOpaqueMode] = React.useState(false);
  const [offlineMode, setOfflineMode] = React.useState(false);

  React.useEffect(() => {
    const saved = window.localStorage.getItem("smr-glass-mode");
    if (saved === "opaque") {
      setOpaqueMode(true);
      document.documentElement.setAttribute("data-glass-mode", "opaque");
    }
    syncOfflineFromUrl();
    setOfflineMode(isExplicitOfflineActive());

    const onOfflineChange = () => {
      setOfflineMode(isExplicitOfflineActive());
    };
    window.addEventListener("smr:offline-change", onOfflineChange);
    return () => window.removeEventListener("smr:offline-change", onOfflineChange);
  }, []);

  const handleToggleOffline = React.useCallback(() => {
    setExplicitOfflineMode(!isExplicitOfflineActive());
  }, []);

  const handleToggleOpaque = React.useCallback(() => {
    setOpaqueMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.setAttribute("data-glass-mode", "opaque");
        window.localStorage.setItem("smr-glass-mode", "opaque");
      } else {
        document.documentElement.removeAttribute("data-glass-mode");
        window.localStorage.removeItem("smr-glass-mode");
      }
      return next;
    });
  }, []);

  const isFloatingHeader = fullWidthContent || fullBleedMap;

  return (
    <TooltipProvider>
      <div
        className={cn(
          "relative flex min-h-[100dvh] flex-col",
          spatialBackdrop
            ? "bg-[radial-gradient(ellipse_at_18%_20%,#b7d5cb_0%,transparent_54%),radial-gradient(ellipse_at_84%_76%,#8dbdb2_0%,transparent_58%),#d4e6e2]"
            : "bg-cloud",
          className
        )}
      >
        <a
          href="#konten-utama"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-tidal focus:px-4 focus:py-2.5 focus:font-semibold focus:text-white"
        >
          Lewati ke konten utama
        </a>

        {/* Full-bleed interactive MapLibre canvas slot behind floating Coastal Glass panels */}
        {fullBleedMap && mapSlot ? (
          <div className="fixed inset-0 z-0 overflow-hidden bg-[#d4e6e2]">
            {mapSlot}
          </div>
        ) : null}

        {/* Static Sentinel-2 2026 study-area composite backdrop for non-map hero views */}
        {spatialBackdrop && !fullBleedMap ? (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden"
          >
            <img
              src={`/datasets/${DEFAULT_DATASET_VERSION}/imagery/s2_2026_rgb.webp`}
              alt=""
              width={776}
              height={1613}
              className="h-[94dvh] w-auto max-w-none select-none object-contain opacity-95 drop-shadow-[0_12px_32px_rgba(16,47,58,0.14)]"
            />
          </div>
        ) : null}

        {isFloatingHeader ? (
          <div
            className={cn(
              "pointer-events-none z-30 w-full px-3 pt-3 sm:px-4",
              fullBleedMap ? "sticky top-0" : "fixed left-0 right-0 top-0"
            )}
          >
            <div className="pointer-events-auto mx-auto max-w-[1440px]">
              <FloatingNavbar
                opaqueMode={opaqueMode}
                onToggleOpaqueMode={handleToggleOpaque}
                offlineMode={offlineMode}
                onToggleOfflineMode={handleToggleOffline}
                surfaceMode="floating-glass"
              />
            </div>
          </div>
        ) : (
          <div className="pointer-events-none sticky top-3 z-30 w-full px-3 sm:px-4">
            <div className="pointer-events-auto mx-auto max-w-[1440px]">
              <FloatingNavbar
                opaqueMode={opaqueMode}
                onToggleOpaqueMode={handleToggleOpaque}
                offlineMode={offlineMode}
                onToggleOfflineMode={handleToggleOffline}
                surfaceMode="floating-glass"
              />
            </div>
          </div>
        )}

        <main
          id="konten-utama"
          className={cn(
            "relative z-10 flex w-full min-w-0 flex-1 flex-col",
            !fullWidthContent && "mx-auto max-w-[1440px] px-3.5 pb-12 pt-5 sm:px-6 sm:pb-16 sm:pt-7",
            fullBleedMap && "pointer-events-none"
          )}
        >
          <div className="flex min-w-0 w-full flex-1 flex-col">{children}</div>
          {spatialBackdrop && !fullBleedMap ? (
            <div className="pointer-events-none mt-4 pt-1">
              <p className="inline-block rounded-xs bg-white/80 px-2.5 py-1 text-[12px] font-medium text-ink-secondary backdrop-blur-sm">
                {attributionText}
              </p>
            </div>
          ) : null}
        </main>
      </div>
    </TooltipProvider>
  );
}
