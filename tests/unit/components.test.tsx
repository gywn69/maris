import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button, IconButton } from "@/components/ui/button";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import { GlassSurface } from "@/components/ui/glass-surface";
import { MapLegendItem } from "@/components/ui/map-legend-item";
import { Metric } from "@/components/ui/metric";
import { UnavailableDataState } from "@/components/ui/states";

describe("SMR Coastal Glass UI primitives", () => {
  it("renders GlassSurface with semantic variant attribute", () => {
    render(
      <GlassSurface as="aside" variant="inspector" data-testid="inspector-surface">
        Konten Inspektor
      </GlassSurface>
    );
    const el = screen.getByTestId("inspector-surface");
    expect(el.tagName).toBe("ASIDE");
    expect(el).toHaveAttribute("data-glass-variant", "inspector");
  });

  it("renders Metric with tabular numerals when present and honest fallback when null", () => {
    const { rerender } = render(
      <Metric label="Luas Kajian" value="6.181,68" unit="ha" />
    );
    expect(screen.getByText("6.181,68")).toBeInTheDocument();
    expect(screen.getByText("ha")).toBeInTheDocument();

    rerender(
      <Metric
        label="Nilai Bruto"
        value={null}
        nullFallback="Tanpa sawah baku pada cakupan ini (gunakan simulasi)"
      />
    );
    expect(screen.getByText("Tanpa sawah baku pada cakupan ini (gunakan simulasi)")).toBeInTheDocument();
  });

  it("enforces accessible names on IconButton, MapLegendItem, EvidenceStatus, and UnavailableDataState", () => {
    render(
      <div>
        <Button>Jelajahi Peta</Button>
        <IconButton ariaLabel="Tutup panel samping">X</IconButton>
        <MapLegendItem category="ASSET_REVIEW" count={28} />
        <EvidenceStatus tone="hold" label="Survei Lapangan: Menunggu Verifikasi" />
        <UnavailableDataState
          layerName="Catatan Cakupan Tambahan"
          reason="Informasi rinci tersedia pada simulasi skenario."
        />
      </div>
    );

    expect(screen.getByRole("button", { name: "Jelajahi Peta" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tutup panel samping" })).toBeInTheDocument();
    expect(screen.getByText("Perlu pemeriksaan aset")).toBeInTheDocument();
    expect(screen.getByText("28")).toBeInTheDocument();
    expect(screen.getByText("Survei Lapangan: Menunggu Verifikasi")).toBeInTheDocument();
    expect(screen.getByText("Catatan Cakupan Tambahan")).toBeInTheDocument();
    expect(screen.getByText("Catatan Cakupan")).toBeInTheDocument();
  });
});
