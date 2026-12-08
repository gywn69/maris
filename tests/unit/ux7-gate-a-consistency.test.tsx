import React from "react";
import { NextRequest } from "next/server";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getExport } from "@/app/api/v1/export/route";
import {
  buildUnifiedMapStyle,
  getDefaultBasemapId,
  hasAuthorizedEsriBasemap,
  isOnlineEsriEnabled,
} from "@/components/map/basemap-config";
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

  it("defaults to permitted offline basemap (luring) and rejects API-key-only Esri activation in release safeguard", () => {
    delete process.env.NEXT_PUBLIC_ARCGIS_API_KEY;
    delete process.env.NEXT_PUBLIC_SMR_ENABLE_ESRI_ONLINE;
    delete process.env.NEXT_PUBLIC_SMR_OFFLINE_DEFAULT;
    delete process.env.NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS;

    expect(isOnlineEsriEnabled()).toBe(false);
    expect(hasAuthorizedEsriBasemap()).toBe(false);
    expect(getDefaultBasemapId()).toBe("luring");

    const safeStyle = buildUnifiedMapStyle("satelit");
    expect(Object.keys(safeStyle.sources)).toEqual(["src-luring-pmtiles"]);

    const defaultParsed = parseWorkspaceSearchParams(new URLSearchParams(""));
    expect(defaultParsed.state.basemap).toBe("luring");
    expect(serializeWorkspaceSearchParams(defaultParsed.state)).toBe("");

    // API key alone must NOT enable unauthorized Esri online tiles
    process.env.NEXT_PUBLIC_ARCGIS_API_KEY = "test-arcgis-token";
    expect(isOnlineEsriEnabled()).toBe(false);
    expect(hasAuthorizedEsriBasemap()).toBe(false);
    expect(getDefaultBasemapId()).toBe("luring");

    // Only when BOTH token and explicit service-permission confirmation are present
    process.env.NEXT_PUBLIC_SMR_ENABLE_ESRI_ONLINE = "1";
    expect(isOnlineEsriEnabled()).toBe(true);
    expect(hasAuthorizedEsriBasemap()).toBe(true);
    expect(getDefaultBasemapId()).toBe("satelit");

    const explicitSatelit = parseWorkspaceSearchParams(
      new URLSearchParams("basemap=satelit")
    );
    expect(explicitSatelit.state.basemap).toBe("satelit");
    expect(serializeWorkspaceSearchParams(explicitSatelit.state)).toBe("");

    const explicitTerang = parseWorkspaceSearchParams(
      new URLSearchParams("basemap=terang")
    );
    expect(explicitTerang.state.basemap).toBe("terang");
    expect(serializeWorkspaceSearchParams(explicitTerang.state)).toBe("basemap=terang");

    // Controlled RC2 lockdown overrides everything back to local PMTiles
    process.env.NEXT_PUBLIC_SMR_DISABLE_ONLINE_BASEMAPS = "1";
    expect(isOnlineEsriEnabled()).toBe(false);
    expect(getDefaultBasemapId()).toBe("luring");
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
});
