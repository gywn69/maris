"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Compass, Eye, MapPin, Menu, WifiOff } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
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
}: FloatingNavbarProps) {
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();

  const handleGuideClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (pathname === "/peta") {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent("smr:start-tour"));
    }
  };

  return (
    <header
      className={cn(
        "mx-auto flex min-h-[52px] w-full max-w-[680px] items-center justify-between gap-2 rounded-full px-2.5 py-1.5 transition-colors lg:w-max lg:max-w-[calc(100vw-24px)] lg:px-3.5",
        opaqueMode
          ? "border border-ocean/20 bg-[#FFFDF8] shadow-glass-sm"
          : "smr-v2-glass-bar"
      )}
    >
      {/* Left MARIS identity */}
      <Link
        href="/"
        className="flex shrink-0 items-center gap-2 rounded-full py-1 pl-1.5 pr-2 transition-colors hover:bg-ocean/[0.05] focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
      >
        <img
          src="/brand/logo-maris.png"
          alt="Logo MARIS"
          width={444}
          height={160}
          fetchPriority="high"
          className="h-[24px] w-auto shrink-0 object-contain sm:h-[26px]"
        />
        <span className="sr-only">
          MARIS: Mangrove Assessment and Reconciliation Information System
        </span>
      </Link>

      {/* Center desktop pill nav */}
      <nav
        aria-label="Navigasi utama MARIS"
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
                "relative z-10 inline-flex min-h-[38px] items-center rounded-full px-3 py-1.5 text-ui transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                isActive
                  ? "font-semibold text-white"
                  : "font-medium text-ink-secondary hover:bg-ocean/[0.06] hover:text-ink"
              )}
            >
              {isActive ? (
                <motion.span
                  layoutId="maris-active-nav-pill"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 420, damping: 34 }
                  }
                  aria-hidden="true"
                  className="absolute inset-0 -z-10 rounded-full bg-[image:var(--g-estuary)] shadow-[0_3px_10px_rgba(16,47,58,0.2)]"
                />
              ) : null}
              <span>{item.shortLabel ?? item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Right compact actions */}
      <div className="flex shrink-0 items-center gap-1.5">
        {offlineMode ? (
          <button
            type="button"
            onClick={onToggleOfflineMode}
            aria-pressed={offlineMode}
            title="Mode hemat kuota aktif (memakai peta vektor). Klik untuk kembali ke peta standar."
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-tidal/35 bg-[#EEF7F4] px-2.5 text-[12px] font-semibold text-tidal-deep hover:border-tidal lg:min-h-[38px]"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline">Vektor</span>
          </button>
        ) : null}

        <button
          type="button"
          aria-pressed={opaqueMode}
          aria-label={opaqueMode ? "Matikan mode kontras padat" : "Aktifkan mode kontras padat"}
          onClick={onToggleOpaqueMode}
          title={opaqueMode ? "Mode padat aktif" : "Kontras padat"}
          className={cn(
            "hidden h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-full border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal sm:inline-flex",
            opaqueMode
              ? "border-tidal bg-tidal text-white"
              : "border-ocean/12 bg-white/80 text-ink-secondary hover:border-ocean/25 hover:text-ink"
          )}
        >
          <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>

        <HelpTrigger compact />

        {pathname !== "/peta" ? (
          <Link
            href="/peta"
            prefetch={false}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[image:var(--g-estuary)] px-3.5 text-[13.5px] font-semibold text-white shadow-[0_4px_12px_rgba(16,47,58,0.2)] transition-all hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal lg:min-h-[38px] lg:px-4"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 lg:hidden" aria-hidden="true" />
            <span className="lg:hidden">Peta</span>
            <span className="hidden lg:inline">Jelajahi peta</span>
            <ArrowUpRight className="hidden h-3.5 w-3.5 shrink-0 lg:inline" aria-hidden="true" />
          </Link>
        ) : null}

        <div className="lg:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Buka menu navigasi"
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-ocean/15 bg-[#FFFDF8] px-3 text-[13.5px] font-semibold text-ink shadow-xs transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
              >
                <Menu className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Menu</span>
              </button>
            </SheetTrigger>
            <SheetContent
              side="right"
              title="Navigasi MARIS"
              description="Pilot Kuala Karang & Tanjung Bunga, Teluk Pakedai"
            >
              <div className="mb-3.5 flex items-center gap-2.5 rounded-2xl border border-ocean/10 bg-[#ECE4D3]/60 px-3.5 py-2.5">
                <img
                  src="/brand/logo-maris.png"
                  alt="Logo MARIS"
                  width={444}
                  height={160}
                  className="h-6 w-auto shrink-0 object-contain"
                />
                <span className="text-[12.5px] font-medium text-ink-secondary">
                  Skrining Mangrove Pesisir
                </span>
              </div>

              <nav aria-label="Navigasi seluler MARIS" className="flex flex-col gap-1.5">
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
                          "flex min-h-[48px] items-center justify-between rounded-xl px-4 py-2.5 text-body transition-colors",
                          isActive
                            ? "bg-[image:var(--g-estuary)] font-semibold text-white shadow-xs"
                            : "bg-[#F3EDE0] font-medium text-ink hover:bg-[#ECE4D3]"
                        )}
                      >
                        <span>{item.label}</span>
                        {isActive ? (
                          <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
                            Aktif
                          </span>
                        ) : null}
                      </Link>
                    </SheetClose>
                  );
                })}
              </nav>

              <div className="mt-5 space-y-2.5 border-t border-ocean/12 pt-4">
                <SheetClose asChild>
                  <Button variant="primary" size="md" asChild className="w-full justify-start">
                    <Link href="/peta">
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                      <span>Jelajahi Peta Skrining</span>
                    </Link>
                  </Button>
                </SheetClose>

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
                      : "Aktifkan Mode Kontras Padat"}
                  </span>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
