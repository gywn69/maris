"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Eye, Menu } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { GlassSurface } from "@/components/ui/glass-surface";
import { HelpTrigger } from "@/components/ui/help-trigger";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { MAIN_NAV_ITEMS } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export interface FloatingNavbarProps {
  opaqueMode: boolean;
  onToggleOpaqueMode: () => void;
}

export function FloatingNavbar({
  opaqueMode,
  onToggleOpaqueMode,
}: FloatingNavbarProps) {
  const pathname = usePathname();

  const handleGuideClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (pathname === "/peta") {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent("smr:start-tour"));
    }
  };

  return (
    <GlassSurface
      as="header"
      variant={opaqueMode ? "opaque" : "nav"}
      radius="lg"
      className="relative z-30 flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-2 sm:px-5"
    >
      {/* Approved verbatim SMR transparent PNG logo + identity */}
      <Link
        href="/"
        className="flex shrink-0 items-center gap-3 rounded-sm py-1 pr-2 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
      >
        <img
          src="/brand/Logo_SMR.png"
          alt="Logo SMR"
          width={40}
          height={48}
          fetchPriority="high"
          className="h-11 w-auto shrink-0 object-contain"
        />
        <div className="flex flex-col">
          <span className="font-sans text-[22px] font-bold leading-none tracking-[-0.04em] text-ink">
            SMR
          </span>
          <span className="mt-1 text-[12px] font-semibold leading-none text-ink-secondary">
            Teluk Pakedai · Pesisir
          </span>
        </div>
      </Link>

      {/* Desktop primary Indonesian navigation */}
      <nav
        aria-label="Navigasi utama SMR"
        className="hidden items-center gap-1 xl:flex"
      >
        {MAIN_NAV_ITEMS.map((item) => {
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
                "relative inline-flex min-h-[44px] items-center rounded-sm px-3 py-2 text-support font-semibold transition-colors",
                isActive
                  ? "bg-tidal/12 text-tidal-deep after:absolute after:inset-x-3 after:bottom-1 after:h-[2.5px] after:rounded-full after:bg-tidal"
                  : "text-ink-secondary hover:bg-white/65 hover:text-ink"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Secondary Panduan Interaktif, Opaque Fallback Toggle & Contextual Help */}
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          asChild
          className="hidden md:inline-flex"
        >
          <Link href="/peta?tour=1" onClick={handleGuideClick}>
            <Compass className="h-4 w-4 text-tidal" aria-hidden="true" />
            <span>Panduan Interaktif</span>
          </Link>
        </Button>

        <button
          type="button"
          aria-pressed={opaqueMode}
          onClick={onToggleOpaqueMode}
          title="Alihkan material kaca transparan ke permukaan padat kontras tinggi (#F4F7F6)"
          className={cn(
            "hidden min-h-[44px] items-center gap-1.5 rounded-sm border px-3 py-2 text-support font-semibold transition-colors sm:inline-flex",
            opaqueMode
              ? "border-tidal bg-tidal text-white"
              : "border-ocean/20 bg-white/75 text-ink hover:border-tidal"
          )}
        >
          <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{opaqueMode ? "Mode Padat Aktif" : "Kontras Padat"}</span>
        </button>

        <HelpTrigger compact />

        {/* Tablet & Mobile drawer */}
        <div className="xl:hidden">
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
                {MAIN_NAV_ITEMS.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <SheetClose asChild key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "flex min-h-[46px] items-center justify-between rounded-sm px-3.5 py-2.5 text-body font-semibold transition-colors",
                          isActive
                            ? "bg-tidal text-white"
                            : "bg-cloud/80 text-ink hover:bg-mist/45"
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
    </GlassSurface>
  );
}
