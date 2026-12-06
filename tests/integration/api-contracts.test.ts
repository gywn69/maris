// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";
import { GET as getEconomy } from "@/app/api/v1/economy/route";
import { GET as getExport } from "@/app/api/v1/export/route";
import { GET as getManifest } from "@/app/api/v1/manifest/route";
import { GET as getScenarioById } from "@/app/api/v1/scenarios/[id]/route";
import { GET as getSummary } from "@/app/api/v1/summary/route";
import { GET as getUnitDetail } from "@/app/api/v1/unit/[id]/route";
import { GET as getUnits } from "@/app/api/v1/units/route";
import { GET as getVerification } from "@/app/api/v1/verification/route";
import { clearDatasetCacheForTests } from "@/lib/data/repository";

describe("Read-only /api/v1/* contracts", () => {
  afterEach(() => {
    delete process.env.SMR_DATASET_VERSION;
    clearDatasetCacheForTests();
  });

  it("GET /api/v1/manifest returns dataset version header, HOLD gates, and unavailable Stage 5 notice", async () => {
    const res = await getManifest();
    expect(res.status).toBe(200);
    expect(res.headers.get("X-SMR-Dataset-Version")).toBe("research-snapshot-2026-11-27-r2");
    const body = await res.json();
    expect(body.scientific_hold_gates.independent_accuracy_validation).toBe("HOLD");
    expect(body.available_layers.unavailable_layers.length).toBeGreaterThanOrEqual(2);
  });

  it("GET /api/v1/summary returns golden pilot counts and areas", async () => {
    const res = await getSummary();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.pilot_scope.units_by_scale).toEqual({ "150": 2962, "300": 792, "600": 225 });
    expect(body.baseline_300m.categories_smr23).toEqual({
      ASSET_REVIEW: 28,
      HABITAT_REVIEW: 144,
      WEAK_REVIEW: 260,
      INSUFFICIENT: 36,
      NO_SIGNAL: 324,
    });
  });

  it("GET /api/v1/units filters deterministically and returns 400 on invalid scale", async () => {
    const okReq = new NextRequest("http://localhost:3000/api/v1/units?scale=300&desa=Kuala%20Karang&model=SMR23");
    const okRes = await getUnits(okReq);
    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.meta.unit_count).toBe(291);
    expect(okBody.features).toHaveLength(291);

    const badReq = new NextRequest("http://localhost:3000/api/v1/units?scale=999");
    const badRes = await getUnits(badReq);
    expect(badRes.status).toBe(400);
    const badBody = await badRes.json();
    expect(badBody.error.code).toBe("INVALID_PARAMETERS");
  });

  it("GET /api/v1/unit/[id] returns TB_300_980_33197 with null monetary proxy, 404 on missing ID, and 400 on traversal", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/unit/TB_300_980_33197?scale=300&protocol=absolute");
    const res = await getUnitDetail(req, { params: Promise.resolve({ id: "TB_300_980_33197" }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.unit.unit_id).toBe("TB_300_980_33197");
    expect(body.unit.economy_proxy.gross_idr_50).toBeNull();
    expect(body.unit.stage6e5_visual_review.review_id).toBe("R22");

    const missingRes = await getUnitDetail(req, { params: Promise.resolve({ id: "TB_300_999_99999" }) });
    expect(missingRes.status).toBe(404);

    const travRes = await getUnitDetail(req, { params: Promise.resolve({ id: "..%2Fmanifest" }) });
    expect(travRes.status).toBe(400);
  });

  it("GET /api/v1/scenarios/[id], /economy, /verification, and /export preserve contracts", async () => {
    const scenReq = new NextRequest("http://localhost:3000/api/v1/scenarios/S001?scope=FIXED_ADEQUATE");
    const scenRes = await getScenarioById(scenReq, { params: Promise.resolve({ id: "S001" }) });
    expect(scenRes.status).toBe(200);
    const scenBody = await scenRes.json();
    expect(scenBody.requested_scope).toBe("FIXED_ADEQUATE");
    expect(scenBody.scope_summary.denominator_units).toBe(733);

    const econRes = await getEconomy();
    expect(econRes.status).toBe(200);
    const econBody = await econRes.json();
    expect(econBody.formula_contract.break_even_formula.k_zero_behavior).toBe("UNDEFINED_NULL");

    const verReq = new NextRequest("http://localhost:3000/api/v1/verification?queue=all");
    const verRes = await getVerification(verReq);
    expect(verRes.status).toBe(200);
    const verBody = await verRes.json();
    expect(verBody.baseline_asset_review_28.total_filtered).toBe(28);
    expect(verBody.visual_crosscheck_44.total_filtered).toBe(44);

    const expReq = new NextRequest(
      "http://localhost:3000/api/v1/export?source=units&scale=300&category=ASSET_REVIEW"
    );
    const expRes = await getExport(expReq);
    expect(expRes.status).toBe(200);
    expect(expRes.headers.get("Content-Type")).toContain("text/csv");
    const csvText = await expRes.text();
    const lines = csvText.trim().split(/\r?\n/);
    expect(lines).toHaveLength(29); // 1 header + 28 asset-review rows
    expect(lines[0]).toContain("area_type");
    expect(csvText).toContain("clipped_unit_planar_epsg32749_ha");

    const singleUnitExpReq = new NextRequest(
      "http://localhost:3000/api/v1/export?source=units&scale=300&protocol=absolute&unitId=TB_300_980_33197"
    );
    const singleUnitExpRes = await getExport(singleUnitExpReq);
    expect(singleUnitExpRes.status).toBe(200);
    const singleCsvLines = (await singleUnitExpRes.text()).trim().split(/\r?\n/);
    expect(singleCsvLines).toHaveLength(2);
    expect(singleCsvLines[1]).toContain("TB_300_980_33197");

    const assetSingleReq = new NextRequest(
      "http://localhost:3000/api/v1/export?source=verification_asset28&unitId=TB_300_980_33197"
    );
    const assetSingleRes = await getExport(assetSingleReq);
    expect(assetSingleRes.status).toBe(200);
    const assetSingleLines = (await assetSingleRes.text()).trim().split(/\r?\n/);
    expect(assetSingleLines).toHaveLength(2);
    expect(assetSingleLines[1]).toContain("TB_300_980_33197");

    const crossSingleReq = new NextRequest(
      "http://localhost:3000/api/v1/export?source=verification_crosscheck44&unitId=TB_300_980_33197"
    );
    const crossSingleRes = await getExport(crossSingleReq);
    expect(crossSingleRes.status).toBe(200);
    const crossSingleLines = (await crossSingleRes.text()).trim().split(/\r?\n/);
    expect(crossSingleLines).toHaveLength(2);
    expect(crossSingleLines[1]).toContain("R22");
    expect(crossSingleLines[1]).toContain("PENDING");

    const kkAssetReq = new NextRequest(
      "http://localhost:3000/api/v1/export?source=verification_asset28&desa=Kuala%20Karang"
    );
    const kkAssetRes = await getExport(kkAssetReq);
    expect(kkAssetRes.status).toBe(200);
    const kkAssetLines = (await kkAssetRes.text()).trim().split(/\r?\n/);
    expect(kkAssetLines).toHaveLength(6);

    const econExpReq = new NextRequest(
      "http://localhost:3000/api/v1/export?source=economy_context"
    );
    const econExpRes = await getExport(econExpReq);
    expect(econExpRes.status).toBe(200);
    const econCsv = await econExpRes.text();
    expect(econCsv).toContain("research-snapshot-2026-11-27-r2");
    expect(econCsv).toContain("NO_MAPPED_LBS_NOT_ZERO_PRODUCTION");
    expect(econCsv).toContain("204453140.92046073");

    const s118Req = new NextRequest(
      "http://localhost:3000/api/v1/scenarios/S118?scope=FIXED_ADEQUATE"
    );
    const s118Res = await getScenarioById(s118Req, { params: Promise.resolve({ id: "S118" }) });
    expect(s118Res.status).toBe(200);
    const s118Body = await s118Res.json();
    expect(s118Body.scope_summary.SMR23_changed_vs_base_units).toBe(47);
  });

  it("returns 503 DATASET_UNAVAILABLE when dataset directory does not exist", async () => {
    process.env.SMR_DATASET_VERSION = "missing-snapshot-0000";
    clearDatasetCacheForTests();
    const res = await getManifest();
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error.code).toBe("DATASET_UNAVAILABLE");
  });
});
