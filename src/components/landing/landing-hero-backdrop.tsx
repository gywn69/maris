"use client";

import * as React from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  buildLandingOnlineMapStyle,
  buildLandingRegionalMapStyle,
  hasAuthorizedEsriBasemap,
} from "@/components/map/basemap-config";
import { DEFAULT_DATASET_VERSION } from "@/lib/data/version";
import { isExplicitOfflineActive, syncOfflineFromUrl } from "@/lib/offline/offline-mode";

export interface LandingHeroBackdropProps {
  datasetVersion?: string;
  imagery2026RgbUrl: string;
  imagery2026RgbMobileUrl: string;
  imagery2026Coordinates?: [
    [number, number],
    [number, number],
    [number, number],
    [number, number],
  ];
}

type BackdropMode = "online-map" | "regional-pmtiles" | "static-fallback";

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

let landingPmtilesRegistered = false;

/**
 * Full-bleed geographically contextualized coastal backdrop for Scene 1 of `/`.
 * - Default/offline RC2 mode (with WebGL): mounts a non-interactive MapLibre canvas
 *   using our licensed local Protomaps/OSM PMTiles regional vector basemap combined
 *   with the georeferenced Sentinel-2 2026 study-area composite (0 external requests).
 * - Authorized online mode: renders Esri World Imagery contextual framing.
 * - No WebGL / jsdom / fallback: renders static Sentinel-2 study-area backdrop cleanly.
 */
export function LandingHeroBackdrop({
  datasetVersion = DEFAULT_DATASET_VERSION,
  imagery2026RgbUrl,
  imagery2026RgbMobileUrl,
  imagery2026Coordinates,
}: LandingHeroBackdropProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = React.useState<BackdropMode>("static-fallback");
  const [mapReady, setMapReady] = React.useState(false);

  const [offlineChangeTick, setOfflineChangeTick] = React.useState(0);
  const [forceVectorFallback, setForceVectorFallback] = React.useState(false);

  React.useEffect(() => {
    const onOfflineChange = () => {
      setForceVectorFallback(false);
      setOfflineChangeTick((t) => t + 1);
    };
    window.addEventListener("smr:offline-change", onOfflineChange);
    return () => window.removeEventListener("smr:offline-change", onOfflineChange);
  }, []);

  React.useEffect(() => {
    syncOfflineFromUrl();
    if (!supportsWebGL()) {
      setMode("static-fallback");
      setMapReady(false);
      return;
    }

    const useOnline =
      hasAuthorizedEsriBasemap() &&
      process.env.NEXT_PUBLIC_SMR_OFFLINE_DEFAULT !== "1" &&
      !isExplicitOfflineActive() &&
      !forceVectorFallback;

    const targetMode: BackdropMode = useOnline ? "online-map" : "regional-pmtiles";
    setMode(targetMode);
    setMapReady(false);

    let cancelled = false;
    let mapInstance: { remove: () => void } | null = null;
    let tileErrors = 0;

    async function initMap() {
      const container = containerRef.current;
      if (!container || cancelled) return;

      try {
        const [maplibreglModule, pmtilesModule] = await Promise.all([
          import("maplibre-gl"),
          import("pmtiles"),
        ]);
        const maplibregl =
          (maplibreglModule as unknown as { default?: typeof maplibreglModule }).default ??
          maplibreglModule;
        if (cancelled || !containerRef.current) return;

        if (!landingPmtilesRegistered) {
          try {
            const protocol = new pmtilesModule.Protocol();
            maplibregl.addProtocol("pmtiles", protocol.tile);
            landingPmtilesRegistered = true;
          } catch {
            landingPmtilesRegistered = true;
          }
        }
        maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");

        const style =
          targetMode === "online-map"
            ? buildLandingOnlineMapStyle(datasetVersion)
            : buildLandingRegionalMapStyle(
                imagery2026RgbUrl,
                imagery2026Coordinates,
                datasetVersion
              );

        const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
        const map = new maplibregl.Map({
          container: containerRef.current,
          style,
          center: isDesktop ? [109.068, -0.42] : [109.133, -0.425],
          zoom: isDesktop ? 10.85 : 10.05,
          interactive: false,
          attributionControl: false,
          fadeDuration: 0,
        });

        mapInstance = map;

        map.once("load", () => {
          if (cancelled) return;
          setMapReady(true);
        });

        map.on("error", () => {
          if (targetMode === "online-map") {
            tileErrors += 1;
            if (!cancelled && tileErrors >= 4) {
              setForceVectorFallback(true);
            }
          }
        });
      } catch {
        if (!cancelled) setMode("static-fallback");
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
  }, [offlineChangeTick, forceVectorFallback, datasetVersion, imagery2026RgbUrl, imagery2026Coordinates]);

  const showMapCanvas = mode === "online-map" || mode === "regional-pmtiles";

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#0A2029]">
      {/* Live MapLibre backdrop (always mounted so ref is ready on first effect; visible once loaded) */}
      <div
        ref={containerRef}
        data-testid={showMapCanvas ? "landing-map-backdrop" : undefined}
        data-map-ready={mapReady ? "true" : "false"}
        className={`absolute inset-0 transition-opacity duration-300 ${
          showMapCanvas && mapReady ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Fallback atmospheric study-area imagery when MapLibre/WebGL is inactive */}
      <div
        className={`absolute inset-0 transition-opacity duration-300 ${
          showMapCanvas && mapReady ? "opacity-0" : "opacity-100"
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

      {/* Explicit geographic source separation caption */}
      <div className="pointer-events-auto absolute bottom-3 right-3 z-10 max-w-[calc(100%-1.5rem)] rounded-sm border border-white/15 bg-[#0A2029]/85 px-2.5 py-1 text-[10.5px] font-medium text-[#D5E6E0] backdrop-blur-sm sm:bottom-4 sm:right-5 sm:text-[11px]">
        {mode === "online-map" && mapReady ? (
          <span>
            Peta konteks: Esri World Imagery · Kajian: Kuala Karang &amp; Tanjung Bunga
          </span>
        ) : mode === "regional-pmtiles" && mapReady ? (
          <span>
            Peta konteks: © OpenStreetMap · Citra kajian: Sentinel-2 2026 (10 m)
          </span>
        ) : (
          <span>
            Citra kajian: Sentinel-2 2026 (10 m · Teluk Pakedai)
          </span>
        )}
      </div>
    </div>
  );
}
