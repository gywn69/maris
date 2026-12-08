"use client";

import * as React from "react";
import {
  buildUnifiedMapStyle,
  hasAuthorizedEsriBasemap,
} from "@/components/map/basemap-config";
import { isExplicitOfflineActive, syncOfflineFromUrl } from "@/lib/offline/offline-mode";

export interface LandingHeroBackdropProps {
  imagery2026RgbUrl: string;
  imagery2026RgbMobileUrl: string;
}

type BackdropMode = "online-map" | "offline-local";

function supportsWebGL(): boolean {
  if (typeof document === "undefined") return false;
  if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      canvas.getContext("webgl2") ||
        canvas.getContext("webgl") ||
        canvas.getContext("experimental-webgl")
    );
  } catch {
    return false;
  }
}

/**
 * Full-bleed contextual coastal backdrop for Scene 1 of `/`.
 * - Online (with WebGL): renders non-interactive Esri World Imagery contextual framing
 *   over Teluk Pakedai (kept clearly labeled & separate from scientific Sentinel-2 evidence).
 * - Explicit offline (`?offline=1` / `?basemap=luring` / offline browser) or no WebGL / tile error:
 *   makes ZERO external network requests and falls back cleanly to local Sentinel-2 2026 imagery.
 */
export function LandingHeroBackdrop({
  imagery2026RgbUrl,
  imagery2026RgbMobileUrl,
}: LandingHeroBackdropProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = React.useState<BackdropMode>("offline-local");
  const [mapReady, setMapReady] = React.useState(false);

  const [offlineChangeTick, setOfflineChangeTick] = React.useState(0);

  React.useEffect(() => {
    const onOfflineChange = () => setOfflineChangeTick((t) => t + 1);
    window.addEventListener("smr:offline-change", onOfflineChange);
    return () => window.removeEventListener("smr:offline-change", onOfflineChange);
  }, []);

  React.useEffect(() => {
    syncOfflineFromUrl();
    const forceOfflineDefault =
      process.env.NEXT_PUBLIC_SMR_OFFLINE_DEFAULT === "1" ||
      !hasAuthorizedEsriBasemap();
    if (forceOfflineDefault || isExplicitOfflineActive() || !supportsWebGL()) {
      setMode("offline-local");
      setMapReady(false);
      return;
    }

    setMode("online-map");
    let cancelled = false;
    let mapInstance: { remove: () => void } | null = null;
    let tileErrors = 0;

    async function initMap() {
      const container = containerRef.current;
      if (!container || cancelled) return;

      try {
        const maplibreglModule = await import("maplibre-gl");
        const maplibregl =
          (maplibreglModule as unknown as { default?: typeof maplibreglModule }).default ??
          maplibreglModule;
        if (cancelled || !containerRef.current) return;

        const style = buildUnifiedMapStyle("satelit", { hasLocalPmtiles: false });
        const map = new maplibregl.Map({
          container: containerRef.current,
          style,
          center: [109.16, -0.24],
          zoom: 10.6,
          interactive: false,
          attributionControl: false,
          fadeDuration: 200,
        });

        mapInstance = map;

        map.once("load", () => {
          if (cancelled) return;
          setMapReady(true);
          try {
            map.fitBounds(
              [
                [109.08, -0.37],
                [109.26, -0.11],
              ],
              {
                padding: { top: 72, bottom: 36, left: 420, right: 32 },
                duration: 0,
              }
            );
          } catch {
            // Ignore resize edge cases on narrow screens
          }
        });

        map.on("error", () => {
          tileErrors += 1;
          if (!cancelled && tileErrors >= 4) {
            setMode("offline-local");
          }
        });
      } catch {
        if (!cancelled) setMode("offline-local");
      }
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapInstance) {
        try {
          mapInstance.remove();
        } catch {
          // Safe cleanup
        }
      }
    };
  }, [offlineChangeTick]);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#0A2029]">
      {/* Online contextual Esri canvas (unmounted in offline/fallback mode -> 0 external requests) */}
      {mode === "online-map" ? (
        <div
          ref={containerRef}
          className={`absolute inset-0 transition-opacity duration-500 ${
            mapReady ? "opacity-100" : "opacity-0"
          }`}
        />
      ) : null}

      {/* Local study-area imagery & coastal atmospheric plane (visible offline, before mapReady, or fallback) */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          mode === "online-map" && mapReady ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_72%_40%,rgba(88,166,140,0.22)_0%,transparent_58%),radial-gradient(ellipse_at_22%_82%,rgba(23,107,112,0.30)_0%,transparent_55%)]" />
        <div className="absolute inset-y-0 right-0 flex w-full items-center justify-center opacity-45 lg:w-[54%] lg:justify-center lg:opacity-90">
          <img
            src={imagery2026RgbUrl}
            srcSet={`${imagery2026RgbMobileUrl} 360w, ${imagery2026RgbUrl} 776w`}
            sizes="(max-width: 1023px) 360px, 520px"
            alt=""
            width={776}
            height={1613}
            fetchPriority="high"
            decoding="sync"
            className="max-h-[78dvh] w-auto select-none object-contain drop-shadow-[0_24px_48px_rgba(0,0,0,0.45)]"
          />
        </div>
      </div>

      {/* Editorial dark coastal scrim guaranteeing >= 7:1 text contrast on left & bottom */}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(9,28,36,0.92)_0%,rgba(9,28,36,0.78)_44%,rgba(9,28,36,0.28)_76%,rgba(9,28,36,0.42)_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(9,28,36,0.45)_0%,transparent_24%,transparent_72%,rgba(9,28,36,0.86)_100%)]" />

      {/* Unmistakable attribution / source separation chip */}
      <div className="pointer-events-auto absolute bottom-3 right-3 z-10 max-w-[calc(100%-1.5rem)] rounded-sm border border-white/15 bg-[#0A2029]/80 px-2.5 py-1 text-[11px] font-medium text-[#D5E6E0] backdrop-blur-sm sm:bottom-4 sm:right-5">
        {mode === "online-map" && mapReady ? (
          <span>
            Konteks geografis: Esri World Imagery (bukan bukti skrining ilmiah Sentinel-2)
          </span>
        ) : (
          <span>
            Mode lokal: Komposit tahunan Sentinel-2 2026 (10 m · wilayah pilot Teluk Pakedai)
          </span>
        )}
      </div>
    </div>
  );
}
