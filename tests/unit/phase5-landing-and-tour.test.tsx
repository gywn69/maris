import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { LandingExperience } from "@/components/landing/landing-experience";
import { GuidedTourOverlay } from "@/components/tour/guided-tour-overlay";
import { loadLandingData, type LandingPageData } from "@/lib/data/landing";
import {
  getNextTourStep,
  getPrevTourStep,
  readTourStatus,
  saveTourStatus,
  TOUR_STEPS_ORDER,
} from "@/lib/tour/tour-machine";

describe("Phase 5 Landing Page & Guided Tour", () => {
  let landingData: LandingPageData;

  beforeAll(async () => {
    landingData = await loadLandingData();
  });

  it("renders all 5 Indonesian scrollytelling scenes with golden figures, unit-vs-area toggle, CTAs, and zero footer", () => {
    render(<LandingExperience data={landingData} />);

    expect(
      screen.getByRole("heading", { name: "Memahami pesisir. Menjaga masa depan." })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Satu wilayah. Informasi berbeda." })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Mempertemukan berbagai bukti." })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Dari data menjadi prioritas pemeriksaan." })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Menjaga ekosistem. Memahami penghidupan." })
    ).toBeInTheDocument();

    const text = document.body.textContent ?? "";
    expect(text).toContain("6.181,68 ha");
    expect(text).toContain("792 unit");
    expect(text).toContain("148 dari 756");
    expect(text).toContain("28 unit");
    expect(text).toContain("144 unit");
    expect(text).toContain("260 unit");
    expect(text).toContain("36 unit");
    expect(text).toContain("324 unit");
    expect(text).toContain("Tidak ada indikasi dalam skrining bukan berarti aman");
    expect(text).toContain("Belum ada intervensi yang disetujui");

    // Toggle to area statistics in Scene 4
    fireEvent.click(screen.getByRole("radio", { name: /Statistik Luas/i }));
    const afterAreaText = document.body.textContent ?? "";
    expect(afterAreaText).toContain("241,39 ha");
    expect(afterAreaText).toContain("1.224,05 ha");
    expect(afterAreaText).toContain("9,43 ha");

    // Verify primary & tour CTAs
    const exploreLinks = screen.getAllByRole("link", { name: /Jelajahi peta/i });
    expect(exploreLinks.length).toBeGreaterThanOrEqual(2);
    expect(exploreLinks[0]?.getAttribute("href")).toBe("/peta");
    expect(
      screen.getByRole("link", { name: /Ikuti panduan interaktif/i }).getAttribute("href")
    ).toBe("/peta?tour=1");
    expect(screen.getByRole("link", { name: /Kenali MARIS/i }).getAttribute("href")).toBe(
      "#permasalahan"
    );

    // No global footer
    expect(document.querySelectorAll("footer")).toHaveLength(0);
  });

  it("advances and reverses the 7-state tour machine cleanly and persists non-PII status locally", () => {
    expect(TOUR_STEPS_ORDER).toHaveLength(7);
    expect(getNextTourStep("welcome")).toBe("step1_layer");
    expect(getNextTourStep("step5_evidence")).toBe("complete");
    expect(getPrevTourStep("step2_legend")).toBe("step1_layer");
    expect(getPrevTourStep("welcome")).toBe("welcome");

    window.localStorage.clear();
    saveTourStatus("completed");
    expect(readTourStatus()).toBe("completed");
    saveTourStatus("dismissed");
    expect(readTourStatus()).toBe("dismissed");
  });

  it("GuidedTourOverlay renders progress, handles Back, Skip, Restart, and Escape key dismissal", () => {
    const onPrimary = vi.fn();
    const onBack = vi.fn();
    const onSkip = vi.fn();
    const onRestart = vi.fn();

    const { rerender } = render(
      <GuidedTourOverlay
        active
        step="step2_legend"
        actionConfirmed
        onPrimaryAction={onPrimary}
        onBack={onBack}
        onSkip={onSkip}
        onRestart={onRestart}
      />
    );

    expect(screen.getByText("Langkah 2 dari 5")).toBeInTheDocument();
    expect(screen.getByText("Pahami warna pada peta")).toBeInTheDocument();
    expect(screen.getByLabelText("Progres langkah 2 dari 5")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Kembali" }));
    expect(onBack).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onSkip).toHaveBeenCalledTimes(1);

    rerender(
      <GuidedTourOverlay
        active
        step="complete"
        actionConfirmed
        onPrimaryAction={onPrimary}
        onBack={onBack}
        onSkip={onSkip}
        onRestart={onRestart}
      />
    );
    expect(screen.getByText("Siap menjelajahi pesisir.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ulangi tur" }));
    expect(onRestart).toHaveBeenCalledTimes(1);
  });
});
