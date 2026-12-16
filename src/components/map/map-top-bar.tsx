"use client";

import * as React from "react";
import Link from "next/link";
import { Compass, Eye, List, Map as MapIcon } from "lucide-react";
import { UNIFIED_NAV_ITEMS } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export interface MapTopBarProps {
  datasetVersion: string;
  releaseDate: string;
  opaqueMode: boolean;
  onToggleOpaqueMode: () => void;
  fallbackList: boolean;
  onToggleFallbackList: () => void;
  tourActive: boolean;
  onStartTour: () => void;
  tourTriggerRef?: React.RefObject<HTMLButtonElement | null>;
}

export function MapTopBar({
  datasetVersion,
  releaseDate,
  opaqueMode,
  onToggleOpaqueMode,
  fallbackList,
  onToggleFallbackList,
  tourActive,
  onStartTour,
  tourTriggerRef,
}: MapTopBarProps) {
  const [displayOpen, setDisplayOpen] = React.useState(false);

  return (
    <header className="smr-v2-glass-bar fixed left-1/2 top-3 z-30 hidden h-[52px] w-max max-w-[calc(100vw-24px)] -translate-x-1/2 items-center justify-between gap-2.5 rounded-full px-3.5 lg:flex">
      <div className="flex min-w-0 items-center gap-2">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
        >
          <img
            src="/brand/logo-maris.png"
            alt="Logo MARIS"
            width={444}
            height={160}
            className="h-[26px] w-auto shrink-0 object-contain"
          />
          <span className="sr-only">MARIS</span>
        </Link>

        <nav aria-label="Navigasi utama MARIS" className="flex items-center gap-0.5">
          {UNIFIED_NAV_ITEMS.map((item) => {
            const isActive = item.href === "/peta";
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative inline-flex min-h-[38px] items-center rounded-full px-3 py-1.5 text-ui transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                  isActive
                    ? "bg-[image:var(--g-estuary)] font-semibold text-white shadow-xs"
                    : "font-medium text-ink-secondary hover:bg-ocean/[0.06] hover:text-ink"
                )}
              >
                {item.shortLabel ?? item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="relative flex shrink-0 items-center gap-1.5">
        <button
          ref={tourTriggerRef}
          type="button"
          onClick={onStartTour}
          aria-pressed={tourActive}
          className={cn(
            "inline-flex h-[38px] cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[13.5px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
            tourActive
              ? "border-tidal bg-tidal text-white"
              : "border-ocean/15 bg-white/90 text-ink hover:bg-white"
          )}
        >
          <Compass className="h-3.5 w-3.5 text-current" aria-hidden="true" />
          <span>Panduan</span>
        </button>

        <button
          type="button"
          onClick={() => setDisplayOpen((v) => !v)}
          aria-expanded={displayOpen}
          className="inline-flex h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-ocean/15 bg-white/90 px-3 text-[13.5px] font-semibold text-ink hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
        >
          <Eye className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
          <span>Tampilan</span>
        </button>

        {displayOpen ? (
          <div
            role="dialog"
            aria-label="Pengaturan tampilan peta"
            className="smr-v2-glass-panel absolute right-0 top-12 z-40 w-72 space-y-2.5 rounded-2xl p-4"
          >
            <div className="text-[12.5px] font-bold text-ink">
              Pengaturan tampilan
            </div>
            <label className="flex items-center justify-between gap-2 text-[12px] text-ink-secondary">
              <span>Kontras padat (#F4F7F6)</span>
              <input
                type="checkbox"
                checked={opaqueMode}
                onChange={onToggleOpaqueMode}
                className="h-4 w-4 accent-tidal"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                onToggleFallbackList();
                setDisplayOpen(false);
              }}
              aria-pressed={fallbackList}
              className="flex min-h-[38px] w-full items-center justify-between rounded-sm border border-ocean/15 bg-white/85 px-2.5 py-1.5 text-[12px] font-semibold text-ink hover:bg-white"
            >
              <span className="inline-flex items-center gap-1.5">
                {fallbackList ? (
                  <MapIcon className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
                ) : (
                  <List className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
                )}
                <span>
                  {fallbackList ? "Kembali ke kanvas peta" : "Buka daftar tabel"}
                </span>
              </span>
            </button>
            <div className="border-t border-ocean/10 pt-2 text-[11px] leading-snug text-ink-secondary">
              Arsip rujukan: <span className="font-mono">{datasetVersion}</span> ({releaseDate}). Pilot Kuala Karang &amp; Tanjung Bunga saja.
            </div>
          </div>
        ) : null}
      </div>
    </header>
  );
}
