import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MultiscaleRobustnessPanel } from "@/components/analisis/multiscale-robustness-panel";
import { SensitivityExplorer } from "@/components/analisis/sensitivity-explorer";
import { EkonomiView } from "@/components/ekonomi/ekonomi-view";
import {
  loadAnalisisData,
  loadEkonomiData,
  type AnalisisPageData,
  type EkonomiPageData,
} from "@/lib/data/analytical";
import { getScenarioById } from "@/lib/data/repository";
import {
  computeConditionalRiceGross,
  computeScaleInflationRatio,
  computeVerificationBreakEven,
} from "@/lib/economy/calculations";

describe("Phase 6 Stage 6F.2 Sensitivity, 6F.3 Multiscale & 6G Economy", () => {
  let analisisData: AnalisisPageData;
  let ekonomiData: EkonomiPageData;
  let s118Shard: Record<string, unknown>;

  beforeAll(async () => {
    [analisisData, ekonomiData, s118Shard] = await Promise.all([
      loadAnalisisData(),
      loadEkonomiData(),
      getScenarioById("S118"),
    ]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("preserves exact Stage 6G floating precision, null LBS semantics, k=0 undefined break-even, and ~31.98x scale inflation", () => {
    const gross100 = computeConditionalRiceGross(9.021485097656052, 1.0);
    expect(gross100.status).toBe("CONDITIONAL_MILL_EQUIVALENT");
    expect(gross100.grossIdr).toBeCloseTo(204453140.92046073, 5);

    const nullCalc = computeConditionalRiceGross(0, 0.5);
    expect(nullCalc.status).toBe("NO_MAPPED_LBS_NOT_ZERO_PRODUCTION");
    expect(nullCalc.grossIdr).toBeNull();
    expect(nullCalc.gkgTon).toBeNull();

    const kZero = computeVerificationBreakEven(8, 250000, 0);
    expect(kZero.status).toBe("UNDEFINED_NULL");
    expect(kZero.requiredNetValuePerFindingIdr).toBeNull();
    expect(kZero.totalIncrementalCostIdr).toBe(2000000);

    const kFour = computeVerificationBreakEven(8, 250000, 4);
    expect(kFour.status).toBe("ILLUSTRATIVE_ASSUMPTION_NOT_LOCAL_QUOTE");
    expect(kFour.requiredNetValuePerFindingIdr).toBe(500000);

    const ratio = computeScaleInflationRatio(63.107773477514264, 1.9731705469029932);
    expect(ratio).not.toBeNull();
    expect(ratio!).toBeCloseTo(31.9829, 3);
  });

  it("SensitivityExplorer reconciles 243/81/972, FIXED_ADEQUATE 733, INVARIANT 637, 28/28 asset invariance, and lazy S118 shard fetch", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const u = new URL(url, "http://localhost:3000");
        const scope = u.searchParams.get("scope") ?? "FIXED_ADEQUATE";
        const summaries = (s118Shard.summaries_by_scope ?? {}) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            scenario_id: "S118",
            requested_scope: scope,
            scope_summary: summaries[scope] ?? null,
            ...s118Shard,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      })
    );

    render(<SensitivityExplorer meta={analisisData.sensitivityMeta} />);

    const text = document.body.textContent ?? "";
    expect(text).toContain("243 Kombinasi Parameter");
    expect(text).toContain("81 Efektif");
    expect(text).toContain("972 baris ringkasan");
    expect(text).toContain("733");
    expect(text).toContain("637");
    expect(text).toContain("86,90%");
    expect(text).toContain("5.373,23");
    expect(text).toContain("87,43%");
    expect(text).toContain("28 / 28");
    expect(screen.getByTestId("resolved-scenario-id").textContent).toContain("S121");
    expect(text).toContain("bukan validasi lapangan");

    // Click OAT S118 (agreement 60%) to trigger lazy shard resolution without loading all 243
    fireEvent.click(screen.getByRole("button", { name: /S118/i }));

    await waitFor(() => {
      expect(screen.getByTestId("resolved-scenario-id").textContent).toContain("S118");
    });
    expect(screen.getByTestId("scenario-smr-changed-units").textContent).toContain("47 unit");

    const mapLink = screen.getByRole("link", { name: /Buka S118 di Peta/i });
    expect(mapLink.getAttribute("href")).toBe("/peta?scale=300&protocol=absolute&scenario=S118");
  });

  it("MultiscaleRobustnessPanel renders golden 2.962/792/225 counts, 47/28/20 assets, 69,83% / 69,64% stability, and overlay links", () => {
    render(<MultiscaleRobustnessPanel data={analisisData.multiscaleData} />);

    const text = document.body.textContent ?? "";
    expect(text).toContain("2.962 / 792 / 225");
    expect(text).toContain("47 / 28 / 20");
    expect(text).toContain("6.127,58");
    expect(text).toContain("69,83%");
    expect(text).toContain("4.278,91 ha");
    expect(text).toContain("69,64%");
    expect(text).toContain("6.152,99 ha");
    expect(text).toContain("tidak mengklaim ukuran 300 m paling optimal secara objektif");

    const overlayLink = screen.getByRole("link", { name: /Peta Overlay Atom 150 m/i });
    expect(overlayLink.getAttribute("href")).toBe("/peta?scale=150&protocol=absolute&overlay=1");
  });

  it("EkonomiView renders 231,22 ha, Rp204.453.140,92 at 100%, k=0 undefined null state, HOLD blocks, and map links", () => {
    render(<EkonomiView data={ekonomiData} />);

    const text = document.body.textContent ?? "";
    expect(text).toContain("231,22");
    expect(text).toContain("9,021485");
    expect(screen.getByTestId("economy-gross-idr-value").textContent).toContain("204.453.140,92");
    expect(screen.getByTestId("economy-scenario-simulator")).toBeInTheDocument();
    expect(text).toContain("Moderat (Demo)");

    // Switch scenario preset -> values update cleanly
    fireEvent.click(screen.getByRole("radio", { name: /Optimis/i }));
    expect(screen.getByTestId("economy-scenario-simulator").textContent).toContain("BCR");

    // Switch fraction to 50%
    fireEvent.click(screen.getByRole("radio", { name: /50% Aktif/i }));
    expect(screen.getByTestId("economy-gross-idr-value").textContent).toContain("102.226.570,46");

    // Switch break-even k to 0 -> must display undefined null without dividing by zero
    fireEvent.click(screen.getByRole("button", { name: "k=0" }));
    expect(screen.getByTestId("breakeven-undefined-state").textContent).toContain(
      "Tidak dapat dibagi (k = 0 · belum ada temuan)"
    );

    // Export CSV link & map links present
    expect(
      screen.getByRole("link", { name: /Unduh CSV Konteks Ekonomi/i }).getAttribute("href")
    ).toBe("/api/v1/export?source=economy_context");
    expect(
      screen.getByRole("link", { name: /Buka 28 Unit Aset di Peta/i }).getAttribute("href")
    ).toBe("/peta?scale=300&model=SMR23&category=ASSET_REVIEW&assets=1");
  });
});
