"use client";

import * as React from "react";
import { FloatingNavbar } from "@/components/layout/floating-navbar";
import {
  PetaWorkspace,
  type PetaWorkspaceBootstrap,
} from "@/components/map/peta-workspace";
import { TooltipProvider } from "@/components/ui/tooltip";

export function PetaClientShell({
  bootstrap,
}: {
  bootstrap: PetaWorkspaceBootstrap;
}) {
  const [opaqueMode, setOpaqueMode] = React.useState(false);

  React.useEffect(() => {
    const saved = window.localStorage.getItem("smr-glass-mode");
    if (saved === "opaque") {
      setOpaqueMode(true);
      document.documentElement.setAttribute("data-glass-mode", "opaque");
    }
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

  return (
    <TooltipProvider>
      <a
        href="#konten-utama"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-tidal focus:px-4 focus:py-2.5 focus:font-semibold focus:text-white"
      >
        Lewati ke konten utama
      </a>
      <PetaWorkspace
        bootstrap={bootstrap}
        childrenShellHeader={
          <FloatingNavbar
            opaqueMode={opaqueMode}
            onToggleOpaqueMode={handleToggleOpaque}
          />
        }
      />
    </TooltipProvider>
  );
}
