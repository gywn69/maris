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
    <header className="smr-v2-glass-bar fixed left-3 right-3 top-3 z-30 hidden h-[52px] items-center justify-between gap-3 rounded-md px-3.5 lg:flex">
      <div className="flex min-w-0 items-center gap-2.5">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
        >
          <img
            src="/brand/Logo_SMR.png"
            alt="Logo SMR"
            width={25}
            height={30}
            className="h-[30px] w-[25px] shrink-0 object-contain"
          />
          <div className="flex items-baseline gap-1.5 leading-tight">
            <span className="font-sans text-[14px] font-bold tracking-tight text-ink">
              SMR
            </span>
            <span className="hidden text-[12px] font-medium text-ink-secondary xl:inline">
              Teluk Pakedai
            </span>
          </div>
        </Link>

        <span className="h-4 w-px shrink-0 bg-ocean/15" aria-hidden="true" />

        <nav aria-label="Navigasi utama SMR" className="flex items-center gap-0.5">
          {UNIFIED_NAV_ITEMS.map((item) => {
            const isActive = item.href === "/peta";
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative inline-flex min-h-[36px] items-center rounded-sm px-2.5 py-1 text-[13px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                  isActive
                    ? "bg-tidal/10 text-tidal-deep after:absolute after:inset-x-2.5 after:bottom-0.5 after:h-[2px] after:rounded-full after:bg-tidal"
                    : "text-ink-secondary hover:bg-ocean/10 hover:text-ink"
                )}
              >
                {item.shortLabel ?? item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="relative flex shrink-0 items-center gap-2">
        <span className="hidden text-[12px] font-medium text-ink-secondary 2xl:inline-block">
          Belum diverifikasi secara independen
        </span>

        <button
          ref={tourTriggerRef}
          type="button"
          onClick={onStartTour}
          aria-pressed={tourActive}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-sm border px-2.5 text-[12px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
            tourActive
              ? "border-tidal bg-tidal text-white"
              : "border-ocean/15 bg-white/85 text-ink hover:bg-white"
          )}
        >
          <Compass className="h-3.5 w-3.5 text-current" aria-hidden="true" />
          <span>Panduan</span>
        </button>

        <button
          type="button"
          onClick={() => setDisplayOpen((v) => !v)}
          aria-expanded={displayOpen}
          className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-ocean/15 bg-white/85 px-2.5 text-[12px] font-semibold text-ink hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
        >
          <Eye className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
          <span>Tampilan</span>
        </button>

        {displayOpen ? (
          <div
            role="dialog"
            aria-label="Pengaturan tampilan peta"
            className="smr-v2-glass-panel absolute right-0 top-11 z-40 w-72 space-y-2.5 rounded-md p-3.5"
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
