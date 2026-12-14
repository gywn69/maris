"use client";

import * as React from "react";
import { AlertCircle, Check, Layers, WifiOff } from "lucide-react";
import {
  BASEMAP_MAP,
  BASEMAP_OPTIONS,
  getBasemapAuthSummary,
  isOnlineEsriEnabled,
  type BasemapId,
} from "@/components/map/basemap-config";
import { cn } from "@/lib/utils";

interface BasemapGalleryProps {
  activeBasemap: BasemapId;
  onSelectBasemap: (id: BasemapId) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  tileStatus?: "loading" | "ready" | "error";
  compareActive?: boolean;
  variant: "desktop" | "mobile";
}

/**
 * Schematic Teluk Pakedai coastal thumbnail matching each basemap palette,
 * overlaid by the live z=11/1026/1644 tile only for online basemaps when online.
 */
function BasemapThumbnail({
  id,
  suppressRemoteTile = false,
  sizeClass = "h-full w-full",
}: {
  id: BasemapId;
  suppressRemoteTile?: boolean;
  sizeClass?: string;
}) {
  const opt = BASEMAP_MAP[id];
  const [imgFailed, setImgFailed] = React.useState(false);
  const showRemoteImg =
    Boolean(opt.thumbnailTileUrl) &&
    opt.availability === "online" &&
    !suppressRemoteTile &&
    !imgFailed;

  return (
    <div
      className={cn("relative overflow-hidden bg-ocean/10", sizeClass)}
      style={{ backgroundImage: opt.fallbackGradient }}
    >
      {/* Consistent Teluk Pakedai & Kapuas Kecil estuary preview SVG */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 72"
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <rect width="120" height="72" fill={opt.palettePreview.water} />
        <path
          d="M42 0 C44 18, 56 26, 52 44 C49 57, 45 64, 48 72 L120 72 L120 0 Z"
          fill={opt.palettePreview.land}
        />
        <path
          d="M58 24 C74 22, 92 16, 120 12 L120 20 C92 25, 74 30, 56 32 Z"
          fill={opt.palettePreview.river}
        />
        <path
          d="M48 48 C68 50, 88 55, 120 60 L120 66 C86 60, 66 56, 46 54 Z"
          fill={opt.palettePreview.river}
        />
        <rect
          x="52"
          y="12"
          width="24"
          height="42"
          rx="2"
          fill="none"
          stroke={opt.palettePreview.gridTint}
          strokeWidth="1.2"
          strokeDasharray="2 1.5"
          opacity="0.85"
        />
      </svg>

      {showRemoteImg ? (
        <img
          src={opt.thumbnailTileUrl!}
          alt={`Pratinjau peta dasar ${opt.label}`}
          className="relative h-full w-full object-cover"
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      ) : null}
    </div>
  );
}

export function BasemapGallery({
  activeBasemap,
  onSelectBasemap,
  open: controlledOpen,
  onOpenChange,
  tileStatus = "ready",
  compareActive = false,
  variant,
}: BasemapGalleryProps) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const isOpen = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };

  const activeOption = BASEMAP_MAP[activeBasemap];
  const authSummary = getBasemapAuthSummary();
  const onlineEsriEnabled = isOnlineEsriEnabled();
  const suppressRemoteThumbs = !onlineEsriEnabled || tileStatus === "error";
  const localOption = BASEMAP_MAP.luring;
  const onlineOptions = BASEMAP_OPTIONS.filter((o) => o.availability === "online");

  if (variant === "mobile") {
    return (
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-section font-bold text-ink">Peta dasar geografis</h3>
            <p className="text-[12px] text-ink-secondary">
              Pilih latar geografis untuk orientasi wilayah Teluk Pakedai.
            </p>
          </div>
          {tileStatus === "error" ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-xs bg-[#FCF7EC] px-2 py-1 text-[11px] font-semibold text-[#6E4E12]">
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Gangguan ubin
            </span>
          ) : null}
        </div>

        <div
          role="radiogroup"
          aria-label="Pilihan peta dasar"
          className={cn(
            onlineEsriEnabled
              ? "grid grid-cols-1 gap-2 min-[380px]:grid-cols-2"
              : "space-y-2.5"
          )}
        >
          {onlineEsriEnabled ? (
            BASEMAP_OPTIONS.map((opt) => {
              const selected = opt.id === activeBasemap;
              const isLocal = opt.id === "luring";
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSelectBasemap(opt.id)}
                  className={cn(
                    "group relative flex min-h-[60px] cursor-pointer items-center gap-2.5 overflow-hidden rounded-md border p-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                    isLocal && "min-[380px]:col-span-2",
                    selected
                      ? "border-tidal bg-tidal/5 ring-2 ring-tidal/40"
                      : "border-ocean/15 bg-white hover:border-ocean/35"
                  )}
                >
                  <div className="relative h-12 w-14 shrink-0 overflow-hidden rounded-xs border border-ocean/15">
                    <BasemapThumbnail
                      id={opt.id}
                      suppressRemoteTile={isLocal || suppressRemoteThumbs}
                    />
                    {selected ? (
                      <span
                        aria-hidden="true"
                        className="absolute left-1 top-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-tidal text-white shadow-xs"
                      >
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13px] font-bold leading-tight text-ink">
                        {opt.label}
                      </span>
                      {selected ? <span className="sr-only">(Aktif)</span> : null}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-ink-secondary">
                      {compareActive && opt.recommendedForCompare
                        ? "Disarankan u/ analisis"
                        : opt.roleLabel}
                    </div>
                  </div>
                </button>
              );
            })
          ) : (
            <>
              <button
                type="button"
                role="radio"
                aria-checked={activeBasemap === "luring"}
                onClick={() => onSelectBasemap("luring")}
                className={cn(
                  "flex min-h-[64px] w-full cursor-pointer items-center gap-3 overflow-hidden rounded-md border p-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                  activeBasemap === "luring"
                    ? "border-tidal bg-tidal/5 ring-2 ring-tidal/35"
                    : "border-ocean/15 bg-white hover:border-ocean/35"
                )}
              >
                <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-sm border border-ocean/15">
                  <BasemapThumbnail id="luring" suppressRemoteTile />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-xs bg-[#EEF7F4] px-1.5 py-0.5 text-[10px] font-semibold text-[#195446]">
                      Vektor
                    </span>
                    {activeBasemap === "luring" ? (
                      <span className="text-[11px] font-bold text-tidal-deep">Aktif</span>
                    ) : null}
                  </div>
                  <div className="mt-1 text-[13.5px] font-bold text-ink">
                    {localOption.label} (Protomaps / OSM)
                  </div>
                  <div className="text-[11.5px] text-ink-secondary">
                    {localOption.roleLabel}
                  </div>
                </div>
              </button>

              <details className="rounded-md border border-ocean/12 bg-cloud/60 px-3 py-2">
                <summary className="cursor-pointer list-none text-[12px] font-semibold text-ink-secondary">
                  Peta dasar daring sedang dinonaktifkan (4 opsi)
                </summary>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {onlineOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={false}
                      aria-disabled
                      disabled
                      className="flex min-h-[76px] cursor-not-allowed flex-col overflow-hidden rounded-sm border border-ocean/10 bg-white/60 text-left opacity-65"
                    >
                      <div className="relative h-10 w-full">
                        <BasemapThumbnail id={opt.id} suppressRemoteTile />
                      </div>
                      <div className="px-2 py-1.5">
                        <div className="text-[12px] font-semibold text-ink">{opt.label}</div>
                        <div className="text-[10.5px] text-ink-secondary">Tidak aktif</div>
                      </div>
                    </button>
                  ))}
                </div>
              </details>
            </>
          )}
        </div>

        <p className="text-[11px] leading-relaxed text-ink-secondary">
          {activeOption.attributionFull}. {authSummary.noteId}
        </p>
      </div>
    );
  }

  return (
    <div className="relative flex items-end justify-end">
      {isOpen ? (
        <div
          role="dialog"
          aria-label="Galeri peta dasar"
          className="smr-v2-glass-panel absolute bottom-0 right-[92px] z-30 w-[min(92vw,420px)] space-y-3 rounded-md p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[13px] font-bold text-ink">Peta dasar geografis</div>
              <div className="text-[11.5px] text-ink-secondary">
                Kamera, petak terpilih, perbandingan, dan filter tetap terjaga
              </div>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-xs px-2 py-0.5 text-[11px] font-semibold",
                tileStatus === "error"
                  ? "bg-[#FCF7EC] text-[#6E4E12]"
                  : "bg-ocean/10 text-ink-secondary"
              )}
            >
              {tileStatus === "error" ? "Ubin terganggu" : authSummary.badgeLabel}
            </span>
          </div>

          <div role="radiogroup" aria-label="Pilih peta dasar" className="space-y-2">
            {onlineEsriEnabled ? (
              <div className="grid grid-cols-2 gap-1.5">
                {BASEMAP_OPTIONS.map((opt) => {
                  const selected = opt.id === activeBasemap;
                  const isLocal = opt.id === "luring";
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onSelectBasemap(opt.id)}
                      className={cn(
                        "group flex cursor-pointer items-center gap-2.5 overflow-hidden rounded-sm border p-1.5 text-left transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                        isLocal && "col-span-2",
                        selected
                          ? "border-tidal bg-white ring-2 ring-tidal/35"
                          : "border-ocean/15 bg-white/90 hover:border-ocean/35"
                      )}
                    >
                      <div className="relative h-11 w-14 shrink-0 overflow-hidden rounded-xs border border-ocean/10">
                        <BasemapThumbnail
                          id={opt.id}
                          suppressRemoteTile={isLocal || suppressRemoteThumbs}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="truncate text-[12px] font-bold leading-tight text-ink">
                            {opt.label}
                          </span>
                          {selected ? (
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-xs bg-tidal px-1.5 py-0.5 text-[9.5px] font-semibold text-white">
                              <Check className="h-2.5 w-2.5" aria-hidden="true" />
                              Aktif
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 text-[10.5px] leading-tight text-ink-secondary">
                          {compareActive && opt.recommendedForCompare
                            ? "Disarankan u/ analisis"
                            : opt.roleLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <>
                <button
                  type="button"
                  role="radio"
                  aria-checked={activeBasemap === "luring"}
                  onClick={() => onSelectBasemap("luring")}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-sm border p-2 text-left transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                    activeBasemap === "luring"
                      ? "border-tidal bg-white ring-2 ring-tidal/35"
                      : "border-ocean/15 bg-white/90 hover:border-ocean/35"
                  )}
                >
                  <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-xs border border-ocean/15">
                    <BasemapThumbnail id="luring" suppressRemoteTile />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-ink">{localOption.label}</span>
                      {activeBasemap === "luring" ? (
                        <span className="inline-flex items-center gap-1 rounded-xs bg-tidal px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          <Check className="h-2.5 w-2.5" aria-hidden="true" />
                          Aktif
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-ink-secondary">
                      {localOption.roleLabel} · Protomaps / OSM Teluk Pakedai
                    </div>
                  </div>
                </button>

                <details className="rounded-sm border border-ocean/12 bg-cloud/75 px-2.5 py-2">
                  <summary className="cursor-pointer text-[11.5px] font-semibold text-ink-secondary hover:text-ink">
                    Peta dasar daring dinonaktifkan (4 opsi)
                  </summary>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {onlineOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={false}
                        aria-disabled
                        disabled
                        className="flex cursor-not-allowed items-center gap-2 overflow-hidden rounded-sm border border-ocean/10 bg-white/60 p-1.5 text-left opacity-65"
                      >
                        <div className="relative h-10 w-12 shrink-0 overflow-hidden rounded-xs">
                          <BasemapThumbnail id={opt.id} suppressRemoteTile />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11.5px] font-semibold leading-tight text-ink">
                            {opt.label}
                          </div>
                          <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] leading-tight text-ink-secondary">
                            <WifiOff className="h-2.5 w-2.5" aria-hidden="true" />
                            Tidak aktif
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </details>
              </>
            )}
          </div>

          <div className="border-t border-ocean/10 pt-2 text-[11px] leading-snug text-ink-secondary">
            {activeOption.attributionFull}. {authSummary.noteId}
          </div>
        </div>
      ) : null}

      <button
        type="button"
        data-testid="basemap-gallery-trigger"
        aria-expanded={isOpen}
        aria-label={`Ganti peta dasar, aktif: ${activeOption.label}`}
        onClick={() => setOpen(!isOpen)}
        className={cn(
          "group relative h-[64px] w-[88px] cursor-pointer overflow-hidden rounded-sm border-2 bg-ocean shadow-glass-md transition-transform hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tidal",
          isOpen ? "border-tidal ring-2 ring-tidal/30" : "border-white/90"
        )}
      >
        <BasemapThumbnail
          id={activeBasemap}
          suppressRemoteTile={activeBasemap === "luring" || suppressRemoteThumbs}
        />
        <span className="absolute left-1 top-1 rounded-xs bg-white/90 px-1 py-0.5 text-[9px] font-bold leading-none text-ink">
          {activeOption.availabilityLabel}
        </span>
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-ocean/95 via-ocean/75 to-transparent px-1.5 pb-1 pt-3 text-white">
          <span className="truncate text-[11px] font-semibold leading-none">
            {activeOption.label}
          </span>
          <Layers className="h-3 w-3 shrink-0 opacity-90" aria-hidden="true" />
        </div>
      </button>
    </div>
  );
}
