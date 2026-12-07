"use client";

import * as React from "react";
import { AlertCircle, Check, Layers } from "lucide-react";
import {
  BASEMAP_MAP,
  BASEMAP_OPTIONS,
  ESRI_VECTOR_AUTH_STATUS,
  type BasemapId,
} from "@/components/ux-v2-prototype/basemap-config";
import { cn } from "@/lib/utils";

interface BasemapGalleryProps {
  activeBasemap: BasemapId;
  onSelectBasemap: (id: BasemapId) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  tileStatus?: "loading" | "ready" | "error";
  variant: "desktop" | "mobile";
}

function BasemapThumbnail({
  id,
  sizeClass = "h-full w-full",
}: {
  id: BasemapId;
  sizeClass?: string;
}) {
  const opt = BASEMAP_MAP[id];
  const [imgFailed, setImgFailed] = React.useState(false);

  return (
    <div
      className={cn("relative overflow-hidden bg-ocean/10", sizeClass)}
      style={{ backgroundImage: opt.fallbackGradient }}
    >
      {!imgFailed ? (
        <img
          src={opt.thumbnailTileUrl}
          alt={`Pratinjau peta dasar ${opt.label}`}
          className="h-full w-full object-cover"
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
  variant,
}: BasemapGalleryProps) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const isOpen = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };

  const activeOption = BASEMAP_MAP[activeBasemap];

  if (variant === "mobile") {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-section font-bold text-ink">Pilih peta dasar</h3>
            <p className="text-[12px] text-ink-muted">
              Konteks geografis saja · citra kajian tetap Sentinel-2 2025/2026
            </p>
          </div>
          {tileStatus === "error" ? (
            <span className="inline-flex items-center gap-1 rounded-xs bg-screening-weak-bg px-2 py-1 text-[11px] font-medium text-screening-weak-ink">
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Gangguan ubin
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Pilihan peta dasar">
          {BASEMAP_OPTIONS.map((opt) => {
            const selected = opt.id === activeBasemap;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onSelectBasemap(opt.id)}
                className={cn(
                  "group relative flex min-h-[96px] flex-col overflow-hidden rounded-sm border text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                  selected
                    ? "border-tidal bg-tidal/5 ring-2 ring-tidal/40"
                    : "border-ocean/15 bg-white hover:border-ocean/35"
                )}
              >
                <div className="relative h-14 w-full">
                  <BasemapThumbnail id={opt.id} />
                  {selected ? (
                    <span className="absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-tidal text-white shadow-sm">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  ) : null}
                </div>
                <div className="px-2.5 py-2">
                  <div className="text-[13px] font-semibold text-ink">{opt.label}</div>
                  <div className="text-[11px] text-ink-muted">{opt.roleLabel}</div>
                </div>
              </button>
            );
          })}
        </div>

        <p className="rounded-xs border border-ocean/10 bg-cloud/80 px-2.5 py-2 text-[11px] leading-relaxed text-ink-secondary">
          {ESRI_VECTOR_AUTH_STATUS.noteId}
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
          className="v2-glass-panel absolute bottom-0 right-[86px] z-30 w-[416px] rounded-md p-3.5"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[13px] font-bold text-ink">Peta dasar geografis</div>
              <div className="text-[11px] text-ink-muted">
                Kamera, petak terpilih, dan filter tetap terjaga
              </div>
            </div>
            <span
              className={cn(
                "rounded-xs px-2 py-0.5 text-[11px] font-medium",
                tileStatus === "error"
                  ? "bg-screening-weak-bg text-screening-weak-ink"
                  : "bg-ocean/10 text-ink-secondary"
              )}
            >
              {tileStatus === "error"
                ? "Ubin terganggu"
                : tileStatus === "loading"
                  ? "Memuat ubin…"
                  : "Esri Online"}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Pilih peta dasar">
            {BASEMAP_OPTIONS.map((opt) => {
              const selected = opt.id === activeBasemap;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSelectBasemap(opt.id)}
                  className={cn(
                    "group flex flex-col overflow-hidden rounded-sm border text-left transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                    selected
                      ? "border-tidal bg-white ring-2 ring-tidal/35"
                      : "border-ocean/15 bg-white/85 hover:border-ocean/35"
                  )}
                >
                  <div className="relative h-14 w-full">
                    <BasemapThumbnail id={opt.id} />
                    {selected ? (
                      <span className="absolute right-1 top-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-tidal text-white shadow-sm">
                        <Check className="h-2.5 w-2.5" aria-hidden="true" />
                      </span>
                    ) : null}
                  </div>
                  <div className="px-2 py-1.5">
                    <div className="text-[12px] font-semibold leading-tight text-ink">
                      {opt.label}
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-ink-muted">
                      {opt.roleLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 border-t border-ocean/10 pt-2 text-[11px] leading-snug text-ink-muted">
            {activeOption.attributionFull}. Paket vektor modern memerlukan kunci API ArcGIS; citra ilmiah kajian tetap Sentinel-2 2025/2026.
          </div>
        </div>
      ) : null}

      <button
        type="button"
        aria-expanded={isOpen}
        aria-label={`Ganti peta dasar, aktif: ${activeOption.label}`}
        onClick={() => setOpen(!isOpen)}
        className={cn(
          "group relative h-[62px] w-[76px] overflow-hidden rounded-sm border-2 bg-ocean shadow-glass-md transition-transform hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tidal",
          isOpen ? "border-tidal ring-2 ring-tidal/30" : "border-white/85"
        )}
      >
        <BasemapThumbnail id={activeBasemap} />
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-ocean/95 via-ocean/70 to-transparent px-1.5 pb-1 pt-3 text-white">
          <span className="truncate text-[11px] font-semibold leading-none">
            {activeOption.label}
          </span>
          <Layers className="h-3 w-3 shrink-0 opacity-90" aria-hidden="true" />
        </div>
      </button>
    </div>
  );
}
