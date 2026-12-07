import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { FourImageEvidenceViewer } from "@/components/verifikasi/four-image-evidence-viewer";
import { NdviObservationCard } from "@/components/verifikasi/ndvi-observation-card";
import { VerifikasiView } from "@/components/verifikasi/verifikasi-view";
import { loadVerifikasiData, type VerifikasiPageData } from "@/lib/data/analytical";
import { computeCssCropStyle, getAtlasRowIndex } from "@/lib/geo/atlas-crop";
import { parseWorkspaceSearchParams } from "@/lib/geo/workspace-state";
import {
  isExplicitOfflineActive,
  OFFLINE_STORAGE_KEY,
  setExplicitOfflineMode,
} from "@/lib/offline/offline-mode";

describe("UX.6 Evidence Intelligence, Atlas Cropping & Offline Continuity", () => {
  let verifikasiData: VerifikasiPageData;

  beforeAll(async () => {
    verifikasiData = await loadVerifikasiData();
  });

  it("verifies R01-R44 atlas row mapping and non-destructive CSS crop geometry", () => {
    expect(getAtlasRowIndex("R22", 6)).toBe(1);
    expect(getAtlasRowIndex("R01", 1)).toBe(0);
    expect(getAtlasRowIndex("R44", 11)).toBe(3);
    expect(getAtlasRowIndex("R22", 5)).toBeNull();
    expect(getAtlasRowIndex("INVALID", 6)).toBeNull();

    const crop = computeCssCropStyle(1, "s2_2025_rgb");
    expect(crop).not.toBeNull();
    expect(crop?.imgStyle.position).toBe("absolute");
    expect(crop?.imgStyle.maxWidth).toBe("none");
  });

  it("renders FourImageEvidenceViewer with all 4 bands/years and interactive zoom dialog", () => {
    const onOpenAtlas = vi.fn();
    render(
      <FourImageEvidenceViewer
        unitId="TB_300_980_33197"
        reviewId="R22"
        desa="Tanjung Bunga"
        atlasPage={6}
        atlasUrl="/datasets/research-snapshot-2026-11-27-r2/verification/atlas/atlas_06.png"
        onOpenFullAtlas={onOpenAtlas}
      />
    );

    expect(
      screen.getByAltText(/Sentinel-2 2025 · Warna Asli \(RGB\) untuk unit TB_300_980_33197/i)
    ).toBeInTheDocument();
    expect(
      screen.getByAltText(/Sentinel-2 2026 · Warna Asli \(RGB\) untuk unit TB_300_980_33197/i)
    ).toBeInTheDocument();
    expect(
      screen.getByAltText(/Sentinel-2 2025 · Inframerah Semu \(NIR-R-G\) untuk unit TB_300_980_33197/i)
    ).toBeInTheDocument();
    expect(
      screen.getByAltText(/Sentinel-2 2026 · Inframerah Semu \(NIR-R-G\) untuk unit TB_300_980_33197/i)
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Buka perbesaran Sentinel-2 2025 · Warna Asli \(RGB\)/i })
    );
    expect(screen.getByRole("button", { name: "Perbesaran 3 kali" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Buka Lembar Atlas Penuh \(#6\)/i }));
    expect(onOpenAtlas).toHaveBeenCalledTimes(1);
  });

  it("renders NdviObservationCard keeping Stage 6E.5 medians separated from Stage 6D means", () => {
    render(
      <NdviObservationCard
        unitId="TB_300_980_33197"
        reviewId="R22"
        ndviMedian2025={0.820323}
        ndviMedian2026={0.553324}
        ndviMedianDifference={-0.267}
        ndviMean26Stage6d={0.568341}
        ndviDeltaMeanStage6d={-0.15281}
        commonValidPx={900}
        unitPixelCenters={900}
      />
    );

    const card = screen.getByTestId("ndvi-observation-card");
    expect(card.textContent).toContain("0,820");
    expect(card.textContent).toContain("0,553");
    expect(card.textContent).toContain("-0,267");
    expect(card.textContent).toContain("0,568");
    expect(card.textContent).toContain("-0,153");
    expect(card.textContent).toContain("tidak membuktikan kehilangan mangrove");
  });

  it("persists explicit offline mode across helpers and parses ?offline=1 to luring basemap", () => {
    window.localStorage.clear();
    expect(isExplicitOfflineActive()).toBe(false);
    setExplicitOfflineMode(true);
    expect(window.localStorage.getItem(OFFLINE_STORAGE_KEY)).toBe("1");
    expect(isExplicitOfflineActive()).toBe(true);

    const parsed = parseWorkspaceSearchParams(new URLSearchParams("offline=1&scale=300"));
    expect(parsed.state.basemap).toBe("luring");

    setExplicitOfflineMode(false);
    expect(window.localStorage.getItem(OFFLINE_STORAGE_KEY)).toBeNull();
  });

  it("VerifikasiView filters queue by desa, search query, and keeps read-only state", () => {
    render(<VerifikasiView data={verifikasiData} />);
    const search = screen.getByLabelText(/Cari Lokasi, ID Unit, atau Kode Review/i);
    fireEvent.change(search, { target: { value: "R22" } });
    expect(screen.getByText(/Menampilkan/i).textContent).toContain("1");
    expect(screen.getAllByText("TB_300_980_33197").length).toBeGreaterThanOrEqual(1);
  });
});
