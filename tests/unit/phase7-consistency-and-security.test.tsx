import React from "react";
import { NextRequest } from "next/server";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getExport } from "@/app/api/v1/export/route";
import { GET as getScenarioById } from "@/app/api/v1/scenarios/[id]/route";
import { GET as getUnitDetail } from "@/app/api/v1/unit/[id]/route";
import { GET as getUnits } from "@/app/api/v1/units/route";
import TentangPage from "@/app/tentang/page";
import { EvidenceInspector } from "@/components/map/evidence-inspector";
import { serializeCsv } from "@/lib/formatters";
import {
  clearDatasetCacheForTests,
  getScenarioById as loadScenarioShard,
  getScenariosIndex,
  getUnitsDetailMap,
} from "@/lib/data/repository";
import {
  parseWorkspaceSearchParams,
  serializeWorkspaceSearchParams,
} from "@/lib/geo/workspace-state";

vi.mock("next/navigation", () => ({
  usePathname: () => "/tentang",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const TB_CANONICAL_DETAIL: Record<string, unknown> = {
  unit_id: "TB_300_980_33197",
  desa: "Tanjung Bunga",
  area_ha: 9.0,
  adequate: true,
  GMW23: "ASSET_REVIEW",
  CGMD23: "WEAK_REVIEW",
  SMR23: "ASSET_REVIEW",
  intervention_status: "NOT_AUTHORIZED",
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

describe("Phase 7 cross-feature consistency, scientific audit & security", () => {
  afterEach(() => {
    delete process.env.SMR_DATASET_VERSION;
    clearDatasetCacheForTests();
  });

  it("reconciles all 243 scenario combinations (S001-S243), S121 baseline, S118 delta, and 792/792 NOT_AUTHORIZED", async () => {
    const scenariosIndex = await getScenariosIndex();
    const scenarioSummary = (scenariosIndex.scenario_summary ?? []) as Array<{
      scenario_id: string;
      scope: string;
      is_baseline: boolean;
      min_pixels: number;
      coverage: number;
      fraction: number;
      agreement: number;
      temporal: string;
      SMR23_changed_vs_base_units?: number;
    }>;

    expect(scenarioSummary).toHaveLength(972);
    const scenarios = scenarioSummary.filter((s) => s.scope === "ALL");
    expect(scenarios).toHaveLength(243);
    const seenCombos = new Set<string>();
    for (const s of scenarios) {
      expect(s.scenario_id).toMatch(/^S\d{3}$/);
      const key = `${s.min_pixels}|${s.coverage}|${s.fraction}|${s.agreement}|${s.temporal}`;
      seenCombos.add(key);
    }
    expect(seenCombos.size).toBe(243);

    const s121 = scenarios.find((s) => s.scenario_id === "S121");
    expect(s121?.is_baseline).toBe(true);
    expect(s121?.SMR23_changed_vs_base_units).toBe(0);

    const s118 = scenarios.find((s) => s.scenario_id === "S118");
    expect(s118?.is_baseline).toBe(false);
    expect((s118?.SMR23_changed_vs_base_units ?? 0) > 0).toBe(true);

    const units300 = await getUnitsDetailMap(300, "absolute");
    const values = Object.values(units300);
    expect(values).toHaveLength(792);
    const authorized = values.filter(
      (u) => String(u.intervention_status ?? "NOT_AUTHORIZED") !== "NOT_AUTHORIZED"
    );
    expect(authorized).toHaveLength(0);
  });

  it("drops incompatible scenario on non-300m URLs cleanly with scenarioScaleMismatch notice", () => {
    const parsed150 = parseWorkspaceSearchParams(
      new URLSearchParams("scale=150&scenario=S118")
    );
    expect(parsed150.state.scale).toBe(150);
    expect(parsed150.state.scenario).toBeNull();
    expect(parsed150.scenarioScaleMismatch).toBe("S118");

    const parsed300 = parseWorkspaceSearchParams(
      new URLSearchParams("scale=300&scenario=S118&model=SMR23")
    );
    expect(parsed300.state.scenario).toBe("S118");
    expect(parsed300.scenarioScaleMismatch).toBeNull();
    expect(serializeWorkspaceSearchParams(parsed300.state)).toContain("scenario=S118");
  });

  it("renders activeScenario overlay and explicit Baseline S121 context labels in EvidenceInspector", () => {
    render(
      <EvidenceInspector
        datasetVersion="research-snapshot-2026-11-27-r2"
        releaseDate="2026-11-27"
        selectedUnitId="TB_300_980_33197"
        scale={300}
        protocol="absolute"
        activeModel="SMR23"
        activeScenario={{
          id: "S118",
          GMW23: "ASSET_REVIEW",
          CGMD23: "HABITAT_REVIEW",
          SMR23: "HABITAT_REVIEW",
          adequate: true,
          changedVsBase: true,
        }}
        unitDetail={TB_CANONICAL_DETAIL}
        loading={false}
        error={null}
        filteredExportHref="/api/v1/export?source=units&scale=300&scenario=S118"
        onRetry={() => {}}
        onSelectUnit={() => {}}
        onClearSelection={() => {}}
      />
    );

    expect(screen.getByTestId("inspector-scenario-banner")).toBeInTheDocument();
    expect(screen.getAllByText(/S118/).length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText(/Berubah dari baseline S121/i)
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Konteks (?:Baseline|Dasar) \(S121\)/i).length).toBeGreaterThanOrEqual(2);

    const exportLink = screen.getByRole("link", {
      name: /Unduh Unit Ini \(CSV\)/i,
    });
    expect(exportLink).toHaveAttribute(
      "href",
      expect.stringContaining("scenario=S118")
    );
  });

  it("overlays ?scenario=S118 on /api/v1/export at 300 m, marks baseline_context_scope, and rejects non-300 m with 400", async () => {
    const okReq = new NextRequest(
      "http://localhost:3000/api/v1/export?source=units&scale=300&protocol=absolute&model=SMR23&category=HABITAT_REVIEW&scenario=S118"
    );
    const okRes = await getExport(okReq);
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Content-Disposition")).toContain("S118");

    const csvText = await okRes.text();
    const lines = csvText.trimEnd().split("\r\n");
    expect(lines).toHaveLength(192); // 1 header + 191 HABITAT_REVIEW rows in S118
    expect(lines[0]).toContain("scenario_id");
    expect(lines[0]).toContain("baseline_SMR23");
    expect(lines[0]).toContain("baseline_context_scope");
    expect(lines[1]).toContain("S118");
    expect(lines[1]).toContain("BASELINE_S121_ONLY");

    const badReq = new NextRequest(
      "http://localhost:3000/api/v1/export?source=units&scale=150&scenario=S118"
    );
    const badRes = await getExport(badReq);
    expect(badRes.status).toBe(400);
    const badJson = await badRes.json();
    expect(badJson.error.code).toBe("INVALID_PARAMETERS");
  });

  it("enforces traversal rejection (400), missing resources (404), missing dataset (503), and CSV formula escaping", async () => {
    // 400 traversal / invalid IDs
    const travUnit = await getUnitDetail(
      new NextRequest("http://localhost:3000/api/v1/unit/..%2F..%2Fmanifest?scale=300"),
      { params: Promise.resolve({ id: "../../manifest" }) }
    );
    expect(travUnit.status).toBe(400);

    const badScenario = await getScenarioById(
      new NextRequest("http://localhost:3000/api/v1/scenarios/S999"),
      { params: Promise.resolve({ id: "S999" }) }
    );
    expect([400, 404]).toContain(badScenario.status);

    const badExport = await getExport(
      new NextRequest("http://localhost:3000/api/v1/export?source=units&scale=999")
    );
    expect(badExport.status).toBe(400);

    // 404 missing unit
    const missUnit = await getUnitDetail(
      new NextRequest("http://localhost:3000/api/v1/unit/KK_300_999_99999?scale=300"),
      { params: Promise.resolve({ id: "KK_300_999_99999" }) }
    );
    expect(missUnit.status).toBe(404);

    // 503 missing dataset directory via safe env override
    process.env.SMR_DATASET_VERSION = "nonexistent-snapshot-test";
    clearDatasetCacheForTests();
    const unavailRes = await getUnits(
      new NextRequest("http://localhost:3000/api/v1/units?scale=300")
    );
    expect(unavailRes.status).toBe(503);
    const unavailJson = await unavailRes.json();
    expect(unavailJson.error.code).toBe("DATASET_UNAVAILABLE");

    // CSV formula injection escaping (preserves signed numeric strings while escaping formulas)
    const csv = serializeCsv(
      ["id", "note"],
      [
        { id: "=CMD()", note: "+1+1" },
        { id: "-CMD()", note: "@SUM(A1:A2)" },
        { id: "-2", note: "-2.5" },
      ]
    );
    expect(csv).toContain("'=CMD()");
    expect(csv).toContain("'+1+1");
    expect(csv).toContain("'-CMD()");
    expect(csv).toContain("'@SUM(A1:A2)");
    expect(csv).toContain("-2,-2.5");
  });

  it("renders all 9 scientific distinctions and 0/792 approved badge on /tentang", async () => {
    const view = await TentangPage();
    render(view);

    expect(
      screen.getByText(/Matriks 9 Batas Tafsir Ilmiah SMR/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/0 \/ 792 petak disetujui intervensi/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/1\. Skrining vs Validasi Lapangan/i)).toBeInTheDocument();
    expect(screen.getByText(/5\. Nilai Bruto Bersyarat vs Kerugian Aktual/i)).toBeInTheDocument();
    expect(
      screen.getByText(/9\. Cakupan Memadai Baseline \(756\) vs Sensitivitas Tetap \(733\)/i)
    ).toBeInTheDocument();
  });

  it("resolves all 243 scenario shards (S001-S243), serves lean ?summary_only=1, and rejects unsupported combinations", async () => {
    const scenariosIndex = await getScenariosIndex();
    const allRows = ((scenariosIndex.scenario_summary ?? []) as Array<{
      scenario_id: string;
      scope: string;
      min_pixels: number;
      coverage: number;
      fraction: number;
      agreement: number;
      temporal: string;
    }>).filter((r) => r.scope === "ALL");

    expect(allRows).toHaveLength(243);
    for (let i = 0; i < allRows.length; i += 24) {
      const batch = allRows.slice(i, i + 24);
      await Promise.all(
        batch.map(async (row) => {
          const shard = (await loadScenarioShard(row.scenario_id)) as {
            scenario_id: string;
            parameters: {
              min_pixels: number;
              coverage: number;
              fraction: number;
              agreement: number;
              temporal: string;
            };
            units?: Record<string, unknown>;
          };
          expect(shard.scenario_id).toBe(row.scenario_id);
          expect(shard.parameters.min_pixels).toBe(row.min_pixels);
          expect(shard.parameters.coverage).toBe(row.coverage);
          expect(shard.parameters.fraction).toBe(row.fraction);
          expect(shard.parameters.agreement).toBe(row.agreement);
          expect(shard.parameters.temporal).toBe(row.temporal);
          expect(Object.keys(shard.units ?? {})).toHaveLength(792);
        })
      );
    }

    const leanRes = await getScenarioById(
      new NextRequest("http://localhost:3000/api/v1/scenarios/S118?scope=FIXED_ADEQUATE&summary_only=1"),
      { params: Promise.resolve({ id: "S118" }) }
    );
    expect(leanRes.status).toBe(200);
    const leanBody = await leanRes.json();
    expect(leanBody.scenario_id).toBe("S118");
    expect(leanBody.scope_summary).toBeTruthy();
    expect(leanBody.units).toBeUndefined();

    // Unsupported URL combinations normalize cleanly with explicit mismatch reason
    const relScenario = parseWorkspaceSearchParams(
      new URLSearchParams("scale=300&protocol=relative&scenario=S118")
    );
    expect(relScenario.state.scenario).toBeNull();
    expect(relScenario.scenarioScaleMismatch).toBe("S118");
    expect(relScenario.scenarioMismatchReason).toBe("protocol");

    const s600Scenario = parseWorkspaceSearchParams(
      new URLSearchParams("scale=600&scenario=S118")
    );
    expect(s600Scenario.state.scenario).toBeNull();
    expect(s600Scenario.scenarioMismatchReason).toBe("scale");

    const invalidModelProto = parseWorkspaceSearchParams(
      new URLSearchParams("model=INVALID&protocol=INVALID&scenario=S000")
    );
    expect(invalidModelProto.state.model).toBe("SMR23");
    expect(invalidModelProto.state.protocol).toBe("absolute");
    expect(invalidModelProto.state.scenario).toBeNull();

    // Unsupported API combinations reject cleanly with HTTP 400
    for (const url of [
      "http://localhost:3000/api/v1/export?source=units&scale=300&protocol=relative&scenario=S118",
      "http://localhost:3000/api/v1/export?source=units&scale=600&protocol=absolute&scenario=S118",
      "http://localhost:3000/api/v1/export?source=units&scale=300&model=INVALID",
    ]) {
      const res = await getExport(new NextRequest(url));
      expect(res.status).toBe(400);
    }

    for (const badId of ["S000", "S244"]) {
      const res = await getScenarioById(
        new NextRequest(`http://localhost:3000/api/v1/scenarios/${badId}`),
        { params: Promise.resolve({ id: badId }) }
      );
      expect([400, 404]).toContain(res.status);
    }
  });
});
