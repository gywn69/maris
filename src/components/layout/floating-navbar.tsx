"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Eye, Menu, WifiOff } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { HelpTrigger } from "@/components/ui/help-trigger";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { UNIFIED_NAV_ITEMS } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export interface FloatingNavbarProps {
  opaqueMode: boolean;
  onToggleOpaqueMode: () => void;
  offlineMode?: boolean;
  onToggleOfflineMode?: () => void;
  surfaceMode?: "floating-glass" | "matte";
}

export function FloatingNavbar({
  opaqueMode,
  onToggleOpaqueMode,
  offlineMode = false,
  onToggleOfflineMode,
  surfaceMode = "matte",
}: FloatingNavbarProps) {
  const pathname = usePathname();
  const isFloating = surfaceMode === "floating-glass";

  const handleGuideClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (pathname === "/peta") {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent("smr:start-tour"));
    }
  };

  const innerContent = (
    <div
      className={cn(
        "flex min-h-[52px] w-full items-center justify-between gap-3",
        isFloating
          ? "px-3.5 py-1.5 sm:px-4"
          : "mx-auto max-w-[1440px] px-3 py-1.5 sm:px-5"
      )}
    >
      {/* Left identity + desktop nav aligned with MapTopBar */}
      <div className="flex min-w-0 items-center gap-2.5">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-xs py-0.5 pr-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
        >
          <img
            src="/brand/Logo_SMR.png"
            alt="Logo SMR"
            width={25}
            height={30}
            fetchPriority="high"
            className="h-7 w-auto shrink-0 object-contain"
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

        <span
          className="hidden h-4 w-px shrink-0 bg-ocean/15 lg:inline-block"
          aria-hidden="true"
        />

        <nav
          aria-label="Navigasi utama SMR"
          className="hidden items-center gap-0.5 lg:flex"
        >
          {UNIFIED_NAV_ITEMS.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/" && pathname?.startsWith(`${item.href}/`));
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

      {/* Right utilities: Offline status indicator, Kontras padat, HelpTrigger, and mobile drawer */}
      <div className="flex shrink-0 items-center gap-1.5">
        {offlineMode ? (
          <button
            type="button"
            onClick={onToggleOfflineMode}
            aria-pressed={offlineMode}
            title="Mode luring aktif: tidak memuat ubin daring eksternal. Klik untuk beralih ke mode daring."
            className={cn(
              "inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[12px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
              "border-tidal/40 bg-[#EEF7F4] text-tidal-deep hover:border-tidal"
            )}
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Mode luring</span>
          </button>
        ) : null}

        <button
          type="button"
          aria-pressed={opaqueMode}
          onClick={onToggleOpaqueMode}
          title="Alihkan material permukaan ke kontras padat (#F4F7F6)"
          className={cn(
            "hidden min-h-[36px] items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[12px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal sm:inline-flex",
            opaqueMode
              ? "border-tidal bg-tidal text-white"
              : isFloating
              ? "border-ocean/15 bg-white/85 text-ink hover:bg-white"
              : "border-ocean/15 bg-cloud text-ink hover:border-tidal"
          )}
        >
          <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{opaqueMode ? "Mode padat" : "Kontras padat"}</span>
        </button>

        <HelpTrigger compact />

        <div className="lg:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <IconButton ariaLabel="Buka menu navigasi" variant="glass">
                <Menu className="h-5 w-5 text-ink" aria-hidden="true" />
              </IconButton>
            </SheetTrigger>
            <SheetContent
              side="right"
              title="Navigasi SMR"
              description="Pilot Kuala Karang & Tanjung Bunga, Kecamatan Teluk Pakedai"
            >
              <nav aria-label="Navigasi seluler SMR" className="flex flex-col gap-1.5">
                {UNIFIED_NAV_ITEMS.map((item) => {
                  const isActive =
                    pathname === item.href ||
                    (item.href !== "/" && pathname?.startsWith(`${item.href}/`));
                  return (
                    <SheetClose asChild key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "flex min-h-[44px] items-center justify-between rounded-sm px-3.5 py-2 text-body font-semibold transition-colors",
                          isActive
                            ? "bg-tidal text-white"
                            : "bg-cloud text-ink hover:bg-mist/40"
                        )}
                      >
                        <span>{item.label}</span>
                      </Link>
                    </SheetClose>
                  );
                })}
              </nav>

              <div className="mt-5 space-y-2.5 border-t border-ocean/15 pt-4">
                <SheetClose asChild>
                  <Button variant="outline" size="md" asChild className="w-full justify-start">
                    <Link href="/peta?tour=1" onClick={handleGuideClick}>
                      <Compass className="h-4 w-4 text-tidal" aria-hidden="true" />
                      <span>Panduan Interaktif (5 Langkah)</span>
                    </Link>
                  </Button>
                </SheetClose>

                <Button
                  variant={opaqueMode ? "primary" : "secondary"}
                  size="md"
                  onClick={onToggleOpaqueMode}
                  aria-pressed={opaqueMode}
                  className="w-full justify-start"
                >
                  <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {opaqueMode
                      ? "Matikan Mode Kontras Padat"
                      : "Aktifkan Mode Kontras Padat (#F4F7F6)"}
                  </span>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </div>
  );

  if (isFloating) {
    return (
      <header
        className={cn(
          "relative z-30 w-full rounded-xl transition-colors",
          opaqueMode
            ? "border border-ocean/20 bg-cloud shadow-glass-sm"
            : "smr-v2-glass-bar"
        )}
      >
        {innerContent}
      </header>
    );
  }

  return (
    <header
      className={cn(
        "relative z-30 w-full border-b transition-colors",
        opaqueMode
          ? "border-ocean/20 bg-cloud"
          : "border-ocean/[0.12] bg-white/95"
      )}
    >
      {innerContent}
    </header>
  );
}
