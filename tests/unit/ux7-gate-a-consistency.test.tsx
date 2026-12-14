import React from "react";
import { NextRequest } from "next/server";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getExport } from "@/app/api/v1/export/route";
import {
  buildLandingRegionalMapStyle,
  buildUnifiedMapStyle,
  getDefaultBasemapId,
  hasAuthorizedEsriBasemap,
  isOnlineEsriEnabled,
} from "@/components/map/basemap-config";
import { BasemapGallery } from "@/components/map/basemap-gallery";
import { EvidenceInspector } from "@/components/map/evidence-inspector";
import { ScenarioBanner } from "@/components/map/scenario-banner";
import { getVerificationRegister } from "@/lib/data/repository";
import {
  computeCssCropStyle,
  FOUR_IMAGE_PAIR_ORDER,
  getAtlasRowIndex,
} from "@/lib/geo/atlas-crop";
import {
  parseWorkspaceSearchParams,
  serializeWorkspaceSearchParams,
} from "@/lib/geo/workspace-state";

describe("UX.7 Gate A — Model/Scenario Semantics, Basemap Default & 44-Record Atlas Mapping", () => {
  const originalArcGisKey = process.env.NEXT_PUBLIC_ARCGIS_API_KEY;
  const originalEnableEsriOnline = process.env.NEXT_PUBLIC_SMR_ENABLE_ESRI_ONLINE;
  const originalOfflineDefault = process.env.NEXT_PUBLIC_SMR_OFFLINE_DEFAULT;
  const originalDisableOnlineBasemaps = process.env.NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS;

  afterEach(() => {
    if (originalArcGisKey === undefined) {
      delete process.env.NEXT_PUBLIC_ARCGIS_API_KEY;
    } else {
      process.env.NEXT_PUBLIC_ARCGIS_API_KEY = originalArcGisKey;
    }
    if (originalEnableEsriOnline === undefined) {
      delete process.env.NEXT_PUBLIC_SMR_ENABLE_ESRI_ONLINE;
    } else {
      process.env.NEXT_PUBLIC_SMR_ENABLE_ESRI_ONLINE = originalEnableEsriOnline;
    }
    if (originalOfflineDefault === undefined) {
      delete process.env.NEXT_PUBLIC_SMR_OFFLINE_DEFAULT;
    } else {
      process.env.NEXT_PUBLIC_SMR_OFFLINE_DEFAULT = originalOfflineDefault;
    }
    if (originalDisableOnlineBasemaps === undefined) {
      delete process.env.NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS;
    } else {
      process.env.NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS = originalDisableOnlineBasemaps;
    }
  });

  it("defaults to online Satelit basemap on web and falls back cleanly to Peta vektor (luring) under explicit offline flags", () => {
    delete process.env.NEXT_PUBLIC_ARCGIS_API_KEY;
    delete process.env.NEXT_PUBLIC_SMR_ENABLE_ESRI_ONLINE;
    delete process.env.NEXT_PUBLIC_SMR_OFFLINE_DEFAULT;
    delete process.env.NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS;

    expect(isOnlineEsriEnabled()).toBe(true);
    expect(hasAuthorizedEsriBasemap()).toBe(true);
    expect(getDefaultBasemapId()).toBe("satelit");

    const defaultParsed = parseWorkspaceSearchParams(new URLSearchParams(""));
    expect(defaultParsed.state.basemap).toBe("satelit");
    expect(serializeWorkspaceSearchParams(defaultParsed.state)).toBe("");

    const explicitTerang = parseWorkspaceSearchParams(
      new URLSearchParams("basemap=terang")
    );
    expect(explicitTerang.state.basemap).toBe("terang");
    expect(serializeWorkspaceSearchParams(explicitTerang.state)).toBe("basemap=terang");

    const explicitOffline = parseWorkspaceSearchParams(
      new URLSearchParams("offline=1")
    );
    expect(explicitOffline.state.basemap).toBe("luring");
    expect(serializeWorkspaceSearchParams(explicitOffline.state)).toBe("basemap=luring");

    // Explicit offline default switches default basemap to local Peta vektor ("luring")
    process.env.NEXT_PUBLIC_SMR_OFFLINE_DEFAULT = "1";
    expect(isOnlineEsriEnabled()).toBe(false);
    expect(hasAuthorizedEsriBasemap()).toBe(false);
    expect(getDefaultBasemapId()).toBe("luring");

    // Lockdown flag overrides even explicit online query parameters back to local PMTiles
    delete process.env.NEXT_PUBLIC_SMR_OFFLINE_DEFAULT;
    process.env.NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS = "1";
    expect(isOnlineEsriEnabled()).toBe(false);
    expect(getDefaultBasemapId()).toBe("luring");
    const safeStyle = buildUnifiedMapStyle("satelit");
    expect(Object.keys(safeStyle.sources)).toEqual(["src-luring-pmtiles"]);
    const lockedParsed = parseWorkspaceSearchParams(new URLSearchParams("basemap=satelit"));
    expect(lockedParsed.state.basemap).toBe("luring");
  });

  it("does not misrepresent SMR scenario changes (S118: 47 units) as GMW23 changes when model=GMW23 is active", () => {
    const onSwitchToSmr = vi.fn();
    const onReset = vi.fn();

    const gmwOverlay = {
      effectiveUnitsGeoJson: null,
      scenarioParams: {
        min_pixels: 10,
        coverage: 0.8,
        fraction: 0.2,
        agreement: 0.6,
        temporal: "REQUIRED_2025",
        is_baseline: false,
        parameters_changed: 1,
      },
      scenarioChangedCount: 0,
      scenarioChangedAreaHa: 0,
      smrChangedCount: 47,
      smrChangedAreaHa: 372.7804944449589,
      scenarioLoading: false,
      isScenarioPending: false,
      loadedScenarioId: "S118",
      scenarioError: null,
    };

    const { rerender } = render(
      <ScenarioBanner
        scenarioId="S118"
        activeModel="GMW23"
        overlay={gmwOverlay}
        onResetBaseline={onReset}
        onSwitchToSmr={onSwitchToSmr}
      />
    );

    const banner = screen.getByTestId("scenario-active-banner");
    expect(banner).toHaveTextContent(/0 unit GMW 2023 berubah/i);
    expect(banner).toHaveTextContent(/pembanding SMR: 47 unit berubah/i);
    expect(banner).toHaveTextContent(
      /Parameter kesepakatan antarmodel hanya memengaruhi SMR/i
    );
    expect(banner).not.toHaveTextContent(/47 unit GMW 2023 berubah/i);

    fireEvent.click(screen.getByRole("button", { name: /Lihat di SMR/i }));
    expect(onSwitchToSmr).toHaveBeenCalledTimes(1);

    rerender(
      <ScenarioBanner
        scenarioId="S118"
        activeModel="SMR23"
        overlay={{
          ...gmwOverlay,
          scenarioChangedCount: 47,
          scenarioChangedAreaHa: 372.7804944449589,
        }}
        onResetBaseline={onReset}
      />
    );
    expect(screen.getByTestId("scenario-active-banner")).toHaveTextContent(
      /47 unit SMR berubah/i
    );
  });

  it("exports human-first Indonesian category labels and exact GMW23/CGMD23/SMR23 calls for ?model=GMW23&scenario=S118", async () => {
    const res = await getExport(
      new NextRequest(
        "http://localhost:3000/api/v1/export?source=units&scale=300&protocol=absolute&model=GMW23&scenario=S118&unitId=TB_300_980_33197"
      )
    );
    expect(res.status).toBe(200);
    const csv = await res.text();
    const lines = csv.trim().split(/\r?\n/);
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("TB_300_980_33197");
    expect(lines[1]).toContain("GMW23");
    expect(lines[1]).toContain("Perlu pemeriksaan aset");
    expect(lines[1]).toContain(",ASSET_REVIEW,Perlu pemeriksaan aset,");
    expect(lines[1]).toContain("NOT_AUTHORIZED");
  });

  it("programmatically verifies all 44 atlas record-to-row mappings and all 176 image panels", async () => {
    const reg = await getVerificationRegister();
    const records = (reg.visual_crosscheck_44 ?? []) as Array<{
      review_id: string;
      atlas_page: number;
    }>;
    expect(records).toHaveLength(44);

    let panelCount = 0;
    for (const rec of records) {
      const rowIdx = getAtlasRowIndex(rec.review_id, rec.atlas_page);
      expect(rowIdx).not.toBeNull();
      expect(rowIdx).toBeGreaterThanOrEqual(0);
      expect(rowIdx).toBeLessThanOrEqual(3);

      for (const key of FOUR_IMAGE_PAIR_ORDER) {
        const crop = computeCssCropStyle(rowIdx!, key);
        expect(crop).not.toBeNull();
        expect(crop?.imgStyle.position).toBe("absolute");
        panelCount += 1;
      }
    }
    expect(panelCount).toBe(176);
  });

  it("separates PMTiles Polygon ocean from LineString waterways and builds offline Landing regional style cleanly", () => {
    const style = buildUnifiedMapStyle("luring", { hasLocalPmtiles: true });
    const waterPoly = style.layers.find((l) => l.id === "bm-luring-water") as
      | { filter?: unknown; type?: string }
      | undefined;
    const waterways = style.layers.find((l) => l.id === "bm-luring-waterways") as
      | { filter?: unknown; type?: string }
      | undefined;

    expect(waterPoly?.type).toBe("fill");
    expect(waterPoly?.filter).toEqual(["==", ["geometry-type"], "Polygon"]);
    expect(waterways?.type).toBe("line");
    expect(waterways?.filter).toEqual(["==", ["geometry-type"], "LineString"]);

    const landingStyle = buildLandingRegionalMapStyle(
      "/datasets/research-snapshot-2026-11-27-r2/imagery/s2_2026_rgb.webp",
      [
        [109.09, -0.34],
        [109.17, -0.34],
        [109.17, -0.49],
        [109.09, -0.49],
      ],
      "research-snapshot-2026-11-27-r2"
    );
    expect(Object.keys(landingStyle.sources)).toEqual([
      "src-landing-pmtiles",
      "src-landing-aoi",
      "src-landing-s2",
    ]);
  });

  it("never shows false not-found or error state before unit detail fetch completes", () => {
    const noop = () => {};
    const { rerender } = render(
      <EvidenceInspector
        datasetVersion="research-snapshot-2026-11-27-r2"
        releaseDate="2026-11-27"
        selectedUnitId="TB_300_980_33197"
        scale={300}
        protocol="absolute"
        activeModel="SMR23"
        unitDetail={null}
        loading={false}
        error={null}
        filteredExportHref="/api/v1/export"
        onRetry={noop}
        onSelectUnit={noop}
        onClearSelection={noop}
      />
    );

    expect(document.body.textContent).toContain("Memuat bukti lokasi TB_300_980_33197");
    expect(document.body.textContent).not.toContain("Gagal memuat");
    expect(document.body.textContent).not.toContain("tidak ditemukan");

    rerender(
      <EvidenceInspector
        datasetVersion="research-snapshot-2026-11-27-r2"
        releaseDate="2026-11-27"
        selectedUnitId="TB_300_999_99999"
        scale={300}
        protocol="absolute"
        activeModel="SMR23"
        unitDetail={null}
        loading={false}
        status="not_found"
        error="Lokasi tidak tersedia pada skala ini."
        filteredExportHref="/api/v1/export"
        onRetry={noop}
        onSelectUnit={noop}
        onClearSelection={noop}
      />
    );
    expect(document.body.textContent).toContain("Lokasi tidak ditemukan");
  });

  it("renders all 5 enabled basemaps by default and locks online options only under explicit offline disablement", () => {
    delete process.env.NEXT_PUBLIC_SMR_OFFLINE_DEFAULT;
    delete process.env.NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS;

    const { rerender } = render(
      <BasemapGallery
        variant="mobile"
        activeBasemap="satelit"
        onSelectBasemap={vi.fn()}
      />
    );

    const enabledRadios = document.querySelectorAll(
      '[aria-label="Pilihan peta dasar"] button[role="radio"]:not([disabled])'
    );
    expect(enabledRadios).toHaveLength(5);
    expect(screen.getByText("Satelit")).toBeInTheDocument();
    expect(screen.getByText("Peta vektor")).toBeInTheDocument();

    process.env.NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS = "1";
    rerender(
      <BasemapGallery
        variant="mobile"
        activeBasemap="luring"
        onSelectBasemap={vi.fn()}
      />
    );

    expect(screen.getByText(/Peta vektor \(Protomaps \/ OSM\)/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Peta dasar daring sedang dinonaktifkan \(4 opsi\)/i)
    ).toBeInTheDocument();
    const disabledRadios = document.querySelectorAll(
      '[aria-label="Pilihan peta dasar"] button[aria-disabled="true"]'
    );
    expect(disabledRadios).toHaveLength(4);
  });
});
