import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EvidenceInspector } from "@/components/map/evidence-inspector";
import {
  NoWebglFallback,
  type FallbackUnitRow,
} from "@/components/map/no-webgl-fallback";

const TB_CANONICAL_UNIT_DETAIL: Record<string, unknown> = {
  unit_id: "TB_300_980_33197",
  desa: "Tanjung Bunga",
  area_ha: 9.0,
  adequate: true,
  GMW23: "ASSET_REVIEW",
  CGMD23: "WEAK_REVIEW",
  SMR23: "ASSET_REVIEW",
  mangrove_valid30_px: 100,
  grid_30m_px: 100,
  gmw_valid25_px: 100,
  min_pixels: 10,
  mang_gmw23_ha: 0.09,
  mang_cgmd23_ha: 0.0,
  mang_both23_ha: 0.0,
  mang_disagree23_ha: 0.09,
  mang_iou23: 0.0,
  mang_gmw25_ha: 0.09,
  ndvi_mean26: 0.568341,
  ndvi_delta_mean: -0.15281,
  s2_valid26_px: 900,
  grid_10m_px: 900,
  lbs_big_ha: 0.0,
  tambak_rbi_ha: 0.0,
  perkebunan_rbi_ha: 9.0,
  perkebunan_rbi_mang_conflict23_ha: 0.09,
  lbs_big_mang_conflict23_ha: 0.0,
  centroid_wgs84: [109.12345, -0.38123],
  hierarchy: {
    parent_600m: "TB_600_490_16598",
  },
  stage6e: {
    verification_priority: "P1_ASSET_DISAGREEMENT",
    priority_label_id: "Prioritas 1: Tumpang Tindih Lahan Produktif & Ketidaksepakatan Mangrove",
    decision_reason_id:
      "Poligon perkebunan RBI beririsan dengan ketidaksepakatan antara GMW 2023 dan CGMD 2023.",
    verification_needed_id:
      "Periksa tutupan kebun aktual, batas persil, dan kondisi tepi pasang surut di lapangan.",
  },
  stage6e5_visual_review: {
    review_id: "R22",
    atlas_page: 6,
    ndvi_median_2025: 0.820323,
    ndvi_median_2026: 0.553324,
    ndvi_median_difference: -0.267,
  },
  stage6f2_stability: {
    stability_class: "INVARIANT",
    base_match_pct: 100.0,
  },
  economy_proxy: {
    gross_idr_50: null,
  },
};

describe("EvidenceInspector & NoWebglFallback", () => {
  it("renders plain-language Indonesian sections first and expands progressive technical disclosure with exact distinctions", () => {
    render(
      <EvidenceInspector
        datasetVersion="research-snapshot-2026-11-27"
        releaseDate="2026-11-27"
        selectedUnitId="TB_300_980_33197"
        scale={300}
        protocol="absolute"
        activeModel="SMR23"
        unitDetail={TB_CANONICAL_UNIT_DETAIL}
        loading={false}
        error={null}
        filteredExportHref="/api/v1/export?source=units&scale=300"
        onRetry={() => {}}
        onSelectUnit={() => {}}
        onClearSelection={() => {}}
      />
    );

    expect(screen.getByText(/Detail Lokasi · Desa Tanjung Bunga/)).toBeInTheDocument();
    expect(screen.getByText("Alasan Lokasi Diprioritaskan")).toBeInTheDocument();
    expect(screen.getByText("Informasi yang Perlu Diperiksa")).toBeInTheDocument();
    expect(screen.getByText("Status Verifikasi")).toBeInTheDocument();
    expect(screen.getByText(/Tahap Pra-Intervensi/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Menunggu survei|Belum tercatat/).length).toBeGreaterThanOrEqual(2);

    // Median NDVI summary from Stage 6E.5 is shown in audit note
    expect(screen.getByText("0,820")).toBeInTheDocument();
    expect(screen.getByText("0,553")).toBeInTheDocument();

    // Technical section is closed initially
    const trigger = screen.getByTestId("technical-disclosure-trigger");
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    // Expand progressive technical disclosure
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const tech = screen.getByTestId("technical-disclosure-content");
    expect(tech).toBeInTheDocument();

    // Preserves Mean (Stage 6D) vs Median (Stage 6E.5) NDVI distinction
    expect(screen.getByText("0,568")).toBeInTheDocument();
    expect(screen.getByText("-0,153")).toBeInTheDocument();

    // Preserves nominal raster ha vs clipped unit ha distinction & stability percentage
    expect(tech.textContent).toContain("9,0000 ha (unit terpotong)");
    expect(tech.textContent).toContain("0,09 ha (raster nominal)");
    expect(tech.textContent).toContain("100,0% cocok baseline");

    // Preserves null monetary value (never converted to Rp 0) and live scenario simulation for net income
    expect(tech.textContent).toContain("Tanpa sawah baku pada cakupan ini (gunakan simulasi)");
    expect(tech.textContent).not.toContain("Rp0");
    expect(tech.textContent).not.toContain("Rp 0");
    expect(tech.textContent).toContain("Simulasi pendapatan bersih");

    // Selected-unit CSV export link targets TB_300_980_33197
    const unitCsvLink = screen.getByRole("link", { name: /Unduh Unit Ini \(CSV\)/i });
    expect(unitCsvLink.getAttribute("href")).toContain("unitId=TB_300_980_33197");

    // Human-first category wording and Evidence Atlas link are present without truncation
    expect(screen.getAllByText(/Periksa lahan produktif/i).length).toBeGreaterThanOrEqual(1);
    const atlasLink = screen.getByRole("link", { name: /Buka Atlas Bukti Hlm\. 6/i });
    expect(atlasLink.getAttribute("href")).toContain(
      "/datasets/research-snapshot-2026-11-27/verification/atlas/atlas_06.png"
    );
  });

  it("renders accessible NoWebglFallback paginated table and triggers unit selection", () => {
    const onSelect = vi.fn();
    const rows: FallbackUnitRow[] = Array.from({ length: 30 }, (_, idx) => ({
      unit_id: idx === 0 ? "TB_300_980_33197" : `KK_300_100_${33000 + idx}`,
      desa: idx === 0 ? "Tanjung Bunga" : "Kuala Karang",
      area_ha: 9.0,
      adequate: true,
      GMW23: "ASSET_REVIEW",
      CGMD23: "WEAK_REVIEW",
      SMR23: idx === 0 ? "ASSET_REVIEW" : "NO_SIGNAL",
    }));

    render(
      <NoWebglFallback
        reason="webgl_unsupported"
        units={rows}
        model="SMR23"
        scale={300}
        selectedUnitId={null}
        onSelectUnit={onSelect}
        onResetFilters={() => {}}
      />
    );

    expect(screen.getByTestId("no-webgl-fallback")).toBeInTheDocument();
    expect(
      screen.getByText(/WebGL Tidak Didukung pada Perangkat Ini/)
    ).toBeInTheDocument();
    expect(screen.getByText("TB_300_980_33197")).toBeInTheDocument();

    const selectButtons = screen.getAllByRole("button", { name: "Pilih Unit" });
    expect(selectButtons).toHaveLength(25);
    fireEvent.click(selectButtons[0]!);
    expect(onSelect).toHaveBeenCalledWith("TB_300_980_33197");

    // Pagination advances to page 2
    fireEvent.click(screen.getByRole("button", { name: "Berikutnya" }));
    expect(screen.getAllByRole("button", { name: "Pilih Unit" })).toHaveLength(5);
  });
});
