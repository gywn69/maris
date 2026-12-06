"""Golden verification test suite for SMR GEOSAC 2027 Phase 1 ETL outputs.

Validates immutable source hashes, generated public dataset integrity, CRS & geometry
validity, exact unit counts (2962/792/225), exact study area (6,181.677464 ha),
baseline 300m classification (28/144/260/36/324 + P1/P1B split), Stage 6F.1 benchmark,
Stage 6F.2 243-scenario sensitivity & stability (637/733), Stage 6F.3 multiscale
robustness (69.8303%), Stage 6G conditional economics & null semantics, Stage 6E.5
visual crosscheck (44 records) & demo unit TB_300_980_33197, imagery overlays, and PII absence.

Numerical tolerances:
- Area sums (EPSG:32749 stored ha): 1e-5 ha
- Percentage shares: 1e-4 percentage points
- Monetary formula reconciliation (IDR): 1e-2 IDR
- NDVI metrics: 1e-5
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

import pytest
from PIL import Image
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parents[2]
DATASET_VERSION = "research-snapshot-2026-11-27-r2"
PREV_DATASET_VERSION = "research-snapshot-2026-11-27"
OUT_DIR = ROOT / "public" / "datasets" / DATASET_VERSION

AREA_TOL = 1e-5
PCT_TOL = 1e-4
IDR_TOL = 1e-2
NDVI_TOL = 1e-5


def load_json(rel_path: str):
    p = OUT_DIR / rel_path
    assert p.is_file(), f"Missing generated file: {p}"
    return json.loads(p.read_text(encoding="utf-8"))


def test_source_immutability_and_manifest_hashes():
    src_manifest = json.loads((ROOT / "data" / "manifest.json").read_text(encoding="utf-8"))
    assert len(src_manifest["bundled"]) == 189
    for entry in src_manifest["bundled"]:
        p = ROOT / entry["path"]
        assert p.is_file(), f"Missing bundled source file: {entry['path']}"
        assert p.stat().st_size == entry["bytes"], f"Size changed on immutable source: {entry['path']}"

    pub_manifest = load_json("dataset_manifest.json")
    assert pub_manifest["dataset_version"] == DATASET_VERSION
    assert pub_manifest["crs"]["authoritative_planar_crs"] == "EPSG:32749"
    assert pub_manifest["crs"]["web_geojson_crs"] == "EPSG:4326"
    assert pub_manifest["scientific_hold_gates"]["independent_accuracy_validation"] == "HOLD"
    assert len(pub_manifest["generated_files"]) == pub_manifest["generated_files_count"]

    for gf in pub_manifest["generated_files"]:
        fp = ROOT / gf["path"]
        assert fp.is_file(), f"Missing listed generated file: {gf['path']}"
        assert fp.stat().st_size == gf["bytes"]
        with fp.open("rb") as s:
            assert hashlib.file_digest(s, "sha256").hexdigest() == gf["sha256"]

    # Reconcile exact filesystem counts against manifest and verify preserved previous snapshot
    actual_ver_files = [p for p in OUT_DIR.rglob("*") if p.is_file()]
    actual_all_ds_files = [p for p in (ROOT / "public" / "datasets").rglob("*") if p.is_file()]
    assert len(pub_manifest["generated_files"]) == 284
    assert pub_manifest["version_dir_total_files"] == 285
    assert pub_manifest["public_datasets_total_files"] == 571
    assert len(actual_ver_files) == pub_manifest["version_dir_total_files"]
    assert len(actual_all_ds_files) == pub_manifest["public_datasets_total_files"]
    assert pub_manifest["revision_of"] == PREV_DATASET_VERSION
    assert PREV_DATASET_VERSION in pub_manifest["preserved_snapshots"]

    prev_manifest_path = ROOT / "public" / "datasets" / PREV_DATASET_VERSION / "dataset_manifest.json"
    assert prev_manifest_path.is_file()
    prev_manifest = json.loads(prev_manifest_path.read_text(encoding="utf-8"))
    assert prev_manifest["dataset_version"] == PREV_DATASET_VERSION
    assert prev_manifest["version_dir_total_files"] == 285


@pytest.mark.parametrize(
    "scale_m,expected_total,expected_kk,expected_tb",
    [
        (150, 2962, 1086, 1876),
        (300, 792, 291, 501),
        (600, 225, 83, 142),
    ],
)
@pytest.mark.parametrize("protocol", ["absolute", "relative"])
def test_multiscale_units_crs_geometry_ids_and_area(
    scale_m: int, expected_total: int, expected_kk: int, expected_tb: int, protocol: str
):
    fc = load_json(f"units/{scale_m}m/{protocol}.geojson")
    details = load_json(f"details/units_{scale_m}m_{protocol}.json")

    features = fc["features"]
    assert len(features) == expected_total
    assert len(details) == expected_total

    seen_ids = set()
    kk_count = 0
    tb_count = 0
    total_area_ha = 0.0
    kk_area_ha = 0.0
    tb_area_ha = 0.0

    for feat in features:
        uid = feat["id"]
        props = feat["properties"]
        assert uid == props["unit_id"]
        assert uid not in seen_ids, f"Duplicate unit_id {uid} in {scale_m}m {protocol}"
        seen_ids.add(uid)
        assert uid in details, f"Missing detail entry for {uid} in {scale_m}m {protocol}"
        assert "geometry" not in details[uid], "Detail record must not duplicate geometry"

        geom = shape(feat["geometry"])
        assert geom.is_valid and not geom.is_empty, f"Invalid WGS84 geometry for {uid}"
        minx, miny, maxx, maxy = geom.bounds
        # Verify WGS84 [lon, lat] axis order in Teluk Pakedai, West Kalimantan (~109.09..109.17 E, -0.49..-0.34 S)
        assert 109.05 < minx < maxx < 109.25, f"Longitude out of Teluk Pakedai bounds: {minx}..{maxx}"
        assert -0.55 < miny < maxy < -0.25, f"Latitude out of Teluk Pakedai bounds: {miny}..{maxy}"

        area = float(props["area_ha"])
        assert area > 0.0
        assert abs(area - float(details[uid]["area_ha"])) < 1e-9
        total_area_ha += area

        if props["desa"] == "Kuala Karang":
            kk_count += 1
            kk_area_ha += area
        elif props["desa"] == "Tanjung Bunga":
            tb_count += 1
            tb_area_ha += area
        else:
            pytest.fail(f"Unexpected village name: {props['desa']}")

        assert props["intervention_status"] == "NOT_AUTHORIZED"

    assert kk_count == expected_kk
    assert tb_count == expected_tb
    assert abs(total_area_ha - 6181.677464) < AREA_TOL
    assert abs(kk_area_ha - 2235.172501) < AREA_TOL
    assert abs(tb_area_ha - 3946.504962) < AREA_TOL


def test_baseline_300m_categories_priorities_and_edge_cases():
    fc = load_json("units/300m/absolute.geojson")
    details = load_json("details/units_300m_absolute.json")
    summary = load_json("summary.json")

    cat_counts = {"ASSET_REVIEW": 0, "HABITAT_REVIEW": 0, "WEAK_REVIEW": 0, "INSUFFICIENT": 0, "NO_SIGNAL": 0}
    prio_counts = {
        "P1_ASSET_DISAGREEMENT": 0,
        "P1B_ASSET_CONSENSUS": 0,
        "P3_HABITAT_REVIEW": 0,
        "P2_CONFLICT_OR_WEAK": 0,
        "P2_INSUFFICIENT_DATA": 0,
        "P4_NO_SCREEN_SIGNAL": 0,
    }
    route_counts = {"DEFER_VERIFY": 0, "NOT_SCREENED_SCOPE_PROXY": 0}
    zero_valid_30m_units = 0
    adequate_units = 0
    adequate_area_ha = 0.0

    for feat in fc["features"]:
        uid = feat["id"]
        p = feat["properties"]
        d = details[uid]
        cat_counts[p["SMR23"]] += 1
        prio_counts[p["verification_priority"]] += 1
        route_counts[p["decision_route"]] += 1

        if p["adequate"]:
            adequate_units += 1
            adequate_area_ha += float(p["area_ha"])
        else:
            assert d["stage6e"]["data_gate"] == "FAIL"

        if d["mangrove_valid30_px"] == 0:
            zero_valid_30m_units += 1
            assert d["mang_iou23"] is None, "Zero valid 30m pixels must keep mang_iou23 as null, not 0"
            assert not p["adequate"]

        # Verify both canonical English and Indonesian explanations exist
        assert d["stage6e"]["decision_reason_en"]
        assert d["stage6e"]["decision_reason_id"]
        assert d["stage6e"]["verification_needed_en"]
        assert d["stage6e"]["verification_needed_id"]
        assert d["stage6e"]["habitat_verified_gate"] == "UNKNOWN"
        assert d["stage6e"]["hydrology_gate"] == "UNKNOWN"
        assert d["stage6e"]["tenure_gate"] == "UNKNOWN"

    assert cat_counts == {
        "ASSET_REVIEW": 28,
        "HABITAT_REVIEW": 144,
        "WEAK_REVIEW": 260,
        "INSUFFICIENT": 36,
        "NO_SIGNAL": 324,
    }
    assert prio_counts == {
        "P1_ASSET_DISAGREEMENT": 27,
        "P1B_ASSET_CONSENSUS": 1,
        "P3_HABITAT_REVIEW": 144,
        "P2_CONFLICT_OR_WEAK": 260,
        "P2_INSUFFICIENT_DATA": 36,
        "P4_NO_SCREEN_SIGNAL": 324,
    }
    assert route_counts == {"DEFER_VERIFY": 468, "NOT_SCREENED_SCOPE_PROXY": 324}
    assert adequate_units == 756
    assert abs(adequate_area_ha - 6172.248480) < AREA_TOL
    assert zero_valid_30m_units == 12
    assert summary["baseline_300m"]["categories_smr23"] == cat_counts


def test_stage6f1_benchmark_reconciliation():
    fc = load_json("units/300m/absolute.geojson")
    summary = load_json("summary.json")

    gmw_counts = {"ASSET_REVIEW": 0, "HABITAT_REVIEW": 0, "WEAK_REVIEW": 0, "INSUFFICIENT": 0, "NO_SIGNAL": 0}
    cgmd_counts = {"ASSET_REVIEW": 0, "HABITAT_REVIEW": 0, "WEAK_REVIEW": 0, "INSUFFICIENT": 0, "NO_SIGNAL": 0}
    diff_gmw_smr = 0
    diff_cgmd_smr = 0
    diff_gmw_cgmd = 0
    all_same_adequate = 0

    for feat in fc["features"]:
        p = feat["properties"]
        gmw_counts[p["GMW23"]] += 1
        cgmd_counts[p["CGMD23"]] += 1
        if p["adequate"]:
            if p["GMW23"] != p["SMR23"]:
                diff_gmw_smr += 1
            if p["CGMD23"] != p["SMR23"]:
                diff_cgmd_smr += 1
            if p["GMW23"] != p["CGMD23"]:
                diff_gmw_cgmd += 1
            if p["GMW23"] == p["CGMD23"] == p["SMR23"]:
                all_same_adequate += 1

    assert gmw_counts == {"ASSET_REVIEW": 20, "HABITAT_REVIEW": 234, "WEAK_REVIEW": 99, "INSUFFICIENT": 36, "NO_SIGNAL": 403}
    assert cgmd_counts == {"ASSET_REVIEW": 22, "HABITAT_REVIEW": 274, "WEAK_REVIEW": 136, "INSUFFICIENT": 36, "NO_SIGNAL": 324}
    assert diff_gmw_smr == 172
    assert diff_cgmd_smr == 136
    assert diff_gmw_cgmd == 148
    assert all_same_adequate == 528
    assert summary["stage6f1_benchmark"]["asset_review_union"] == {
        "smr_total": 28,
        "both_gmw_and_cgmd": 14,
        "cgmd_only_not_flagged_by_gmw": 8,
        "gmw_only_not_flagged_by_cgmd": 6,
    }


def test_stage6f2_sensitivity_243_scenarios_and_stability():
    idx = load_json("scenarios/index.json")
    assert idx["experiment_design"]["total_parameter_combinations"] == 243
    assert idx["experiment_design"]["effective_combinations_observed"] == 81
    assert len(idx["scenario_summary"]) == 972  # 243 * 4 scopes

    scopes = {}
    baseline_sids = set()
    for row in idx["scenario_summary"]:
        scopes[row["scope"]] = scopes.get(row["scope"], 0) + 1
        assert row["ASSET_REVIEW"] == 28, "Asset review count must remain 28 across all 243 scenarios"
        if row["is_baseline"]:
            baseline_sids.add(row["scenario_id"])
    assert scopes == {"ALL": 243, "BASE_ADEQUATE": 243, "FIXED_ADEQUATE": 243, "SCENARIO_ADEQUATE": 243}
    assert len(baseline_sids) == 1
    base_sid = next(iter(baseline_sids))

    # Check stability counts (637/733 invariant = 86.9031%, 5,373.227432 ha = 87.4272%)
    stab_rows = idx["unit_stability"]
    assert len(stab_rows) == 792
    fixed_adeq = [r for r in stab_rows if r["fixed_adequate"] == 1]
    invariant = [r for r in stab_rows if r["stability_class"] == "INVARIANT"]
    assert len(fixed_adeq) == 733
    assert len(invariant) == 637
    inv_area = sum(float(r["area_ha"]) for r in invariant)
    fixed_area = sum(float(r["area_ha"]) for r in fixed_adeq)
    assert abs(inv_area - 5373.227432) < AREA_TOL
    assert abs(fixed_area - 6145.942836) < AREA_TOL
    assert abs((len(invariant) / len(fixed_adeq)) * 100.0 - 86.903138) < PCT_TOL
    assert abs((inv_area / fixed_area) * 100.0 - 87.427228) < PCT_TOL

    # Check all 243 shard files exist and baseline shard matches baseline 300m
    shard_dir = OUT_DIR / "scenarios" / "by_id"
    shards = list(shard_dir.glob("S*.json"))
    assert len(shards) == 243
    base_shard = load_json(f"scenarios/by_id/{base_sid}.json")
    assert len(base_shard["units"]) == 792
    assert base_shard["units"]["TB_300_980_33197"]["SMR23"] == "ASSET_REVIEW"


def test_stage6f3_multiscale_robustness_and_overlay():
    summary = load_json("summary.json")
    ms = summary["stage6f3_multiscale"]
    assert abs(ms["absolute_all_scales_adequate"]["denominator_ha"] - 6127.584222) < AREA_TOL
    assert abs(ms["absolute_all_scales_adequate"]["smr23_stable_ha"] - 4278.911729) < AREA_TOL
    assert abs(ms["absolute_all_scales_adequate"]["smr23_stable_pct"] - 69.830321) < PCT_TOL
    assert abs(ms["relative_all_scales_adequate"]["denominator_ha"] - 6152.986105) < AREA_TOL
    assert abs(ms["relative_all_scales_adequate"]["smr23_stable_pct"] - 69.641198) < PCT_TOL

    ov = load_json("units/150m/absolute_overlay.geojson")
    assert len(ov["features"]) == 2962
    ov_area = sum(float(f["properties"]["area_ha"]) for f in ov["features"])
    assert abs(ov_area - 6181.677464) < AREA_TOL


def test_stage6e5_visual_crosscheck_and_demo_unit():
    ver = load_json("verification/register.json")
    details = load_json("details/units_300m_absolute.json")

    assert len(ver["baseline_asset_review_28"]) == 28
    assert len(ver["visual_crosscheck_44"]) == 44

    p1_in_44 = [r for r in ver["visual_crosscheck_44"] if r["sample_role"] == "ALL_MAPPED_ASSET_DISAGREEMENT"]
    comp_in_44 = [r for r in ver["visual_crosscheck_44"] if r["sample_role"] == "DESCRIPTIVE_COMPARATOR"]
    assert len(p1_in_44) == 27
    assert len(comp_in_44) == 17

    for r in ver["visual_crosscheck_44"]:
        assert r["independent_verification"] == "PENDING"
        assert r["independent_label"] == "UNKNOWN"
        assert r["decision_route_changed"] is False
        atlas_file = OUT_DIR / "verification" / "atlas" / f"atlas_{int(r['atlas_page']):02d}.png"
        assert atlas_file.is_file()

    # Demo unit TB_300_980_33197 golden checks
    demo = details["TB_300_980_33197"]
    assert demo["desa"] == "Tanjung Bunga"
    assert abs(demo["area_ha"] - 9.0) < AREA_TOL
    assert demo["stage6e"]["verification_priority"] == "P1_ASSET_DISAGREEMENT"
    assert demo["stage6e"]["intervention_status"] == "NOT_AUTHORIZED"
    assert abs(demo["mang_gmw23_ha"] - 0.09) < AREA_TOL
    assert abs(demo["mang_cgmd23_ha"] - 0.0) < AREA_TOL
    assert demo["mangrove_valid30_px"] == 100
    assert demo["grid_30m_px"] == 100
    assert abs(demo["perkebunan_rbi_mang_conflict23_ha"] - 0.09) < AREA_TOL
    rev = demo["stage6e5_visual_review"]
    assert rev is not None
    assert rev["review_id"] == "R22"
    assert rev["atlas_page"] == 6
    assert abs(rev["ndvi_median_2025"] - 0.820323) < NDVI_TOL
    assert abs(rev["ndvi_median_2026"] - 0.553324) < NDVI_TOL
    assert abs(rev["ndvi_median_difference"] - (-0.267000)) < NDVI_TOL
    # Distinct from Stage 6D mean NDVI
    assert abs(demo["ndvi_mean26"] - 0.568341) < NDVI_TOL
    assert abs(demo["ndvi_delta_mean"] - (-0.152810)) < NDVI_TOL


def test_stage6g_economy_formulas_nulls_and_scale_effect():
    econ = load_json("economy/context.json")
    assert abs(econ["total_mapped_lbs_ha"] - 231.218842) < AREA_TOL
    assert econ["formula_contract"]["break_even_formula"]["k_zero_behavior"] == "UNDEFINED_NULL"
    assert len(econ["incremental_verification_break_even"]) == 18

    scale_rows = {int(r["scale_m"]): r for r in econ["scale_economy_context"]}
    assert abs(scale_rows[150]["lbs_big_ha"] - 1.973171) < AREA_TOL
    assert abs(scale_rows[300]["lbs_big_ha"] - 9.021485) < AREA_TOL
    assert abs(scale_rows[600]["lbs_big_ha"] - 63.107773) < AREA_TOL
    # Stored gross_idr_100 in Stage 6G uses unrounded lbs_big_ha (9.021484695559268 * 2894 * 7831 = 204,453,140.920461)
    assert abs(scale_rows[300]["gross_idr_100"] - 204453140.920461) < IDR_TOL
    assert abs(scale_rows[150]["lbs_big_mang_conflict23_ha"] - 0.18) < AREA_TOL
    assert abs(scale_rows[300]["lbs_big_mang_conflict23_ha"] - 0.18) < AREA_TOL
    assert abs(scale_rows[600]["lbs_big_mang_conflict23_ha"] - 0.18) < AREA_TOL

    for scale_m in (150, 300, 600):
        details = load_json(f"details/units_{scale_m}m_absolute.json")
        lbs_sum = 0.0
        for uid, d in details.items():
            lbs_ha = float(d["lbs_big_ha"])
            ep = d["economy_proxy"]
            assert ep["net_income_idr"] is None
            assert ep["local_npv_idr"] is None
            assert ep["avoided_loss_idr"] is None
            if lbs_ha == 0.0:
                assert ep["gross_idr_25"] is None, f"Unit {uid} with 0 LBS must have null gross_idr_25"
                assert ep["gross_idr_50"] is None, f"Unit {uid} with 0 LBS must have null gross_idr_50"
                assert ep["gross_idr_100"] is None, f"Unit {uid} with 0 LBS must have null gross_idr_100"
            else:
                lbs_sum += lbs_ha
                for frac, key in ((0.25, "gross_idr_25"), (0.50, "gross_idr_50"), (1.00, "gross_idr_100")):
                    expected = lbs_ha * frac * 2894.0 * 7831.0 * 1.0
                    assert abs(float(ep[key]) - expected) < IDR_TOL
        assert abs(lbs_sum - 231.218842) < AREA_TOL


def test_imagery_overlays_and_privacy_gate():
    import numpy as np
    from shapely.geometry import Point
    from shapely.ops import unary_union

    manifest = load_json("dataset_manifest.json")
    overlays = manifest["available_layers"]["imagery_overlays"]
    expected_keys = {"s2_2026_rgb", "s2_2026_nir", "s2_2025_rgb", "s2_2025_nir", "s2_delta_ndvi_2025_2026"}
    assert set(overlays.keys()) == expected_keys

    aoi_fc = load_json("reference/pilot_aoi.geojson")
    aoi_union = unary_union([shape(f["geometry"]) for f in aoi_fc["features"]])
    aoi_w, aoi_s, aoi_e, aoi_n = aoi_union.bounds

    for key, meta in overlays.items():
        west, south, east, north = meta["bounds"]
        assert 109.05 < west < east < 109.25
        assert -0.55 < south < north < -0.25
        # Verify raster-to-vector envelope alignment within 0.0002 deg (~22 m)
        assert abs(west - aoi_w) < 0.0002
        assert abs(south - aoi_s) < 0.0002
        assert abs(east - aoi_e) < 0.0002
        assert abs(north - aoi_n) < 0.0002
        # Verify MapLibre clockwise corner ordering: [TL, TR, BR, BL] = [[W,N], [E,N], [E,S], [W,S]]
        assert meta["maplibre_coordinates"] == [
            [west, north],
            [east, north],
            [east, south],
            [west, south],
        ]
        assert meta["valid_pixels"] > 500_000
        for ext in ("webp", "png"):
            img_path = OUT_DIR / "imagery" / f"{key}.{ext}"
            assert img_path.is_file()
            with Image.open(img_path) as im:
                assert im.mode == "RGBA"
                assert im.size == (meta["width"], meta["height"])
                if ext == "png" and key == "s2_2026_rgb":
                    arr = np.array(im)
                    h, w, _ = arr.shape
                    # Clean nodata transparency: exterior pixels have alpha == 0 and RGB == 0
                    assert int((arr[:, :, 3] == 0).sum()) > 600_000
                    assert int(((arr[:, :, 3] == 0) & (arr[:, :, :3].sum(axis=2) > 0)).sum()) == 0
                    # Check demo unit centroid hits valid opaque pixel
                    details_300 = load_json("details/units_300m_absolute.json")
                    lon, lat = details_300["TB_300_980_33197"]["centroid_wgs84"]
                    col = int((lon - west) / (east - west) * w)
                    row = int((north - lat) / (north - south) * h)
                    assert int(arr[row, col, 3]) == 255
                    # Check concave exterior point outside AOI hits alpha == 0
                    ext_lon, ext_lat = east - 0.002, south + 0.002
                    assert not aoi_union.contains(Point(ext_lon, ext_lat))
                    ecol = int((ext_lon - west) / (east - west) * w)
                    erow = int((north - ext_lat) / (north - south) * h)
                    assert int(arr[erow, ecol, 3]) == 0

    # PII check on productive_assets.geojson
    prod = load_json("reference/productive_assets.geojson")
    assert len(prod["features"]) == 32
    forbidden_keys = {"owner", "pemilik", "nik", "ktp", "nama_pemilik", "phone", "address"}
    for feat in prod["features"]:
        assert forbidden_keys.isdisjoint({k.lower() for k in feat["properties"].keys()})


def test_cross_artifact_demo_unit_consistency():
    """Verify TB_300_980_33197 matches across summary.json, details, GeoJSON, verification register, and canonical Stage 6F.1 GPKG."""
    import sqlite3

    uid = "TB_300_980_33197"
    summary = load_json("summary.json")
    details = load_json("details/units_300m_absolute.json")
    units_fc = load_json("units/300m/absolute.geojson")
    ver = load_json("verification/register.json")

    demo_summary = summary["baseline_300m"]["demo_unit"]
    demo_detail = details[uid]
    demo_feat = next(f for f in units_fc["features"] if f["id"] == uid)["properties"]
    demo_28 = next(r for r in ver["baseline_asset_review_28"] if r["unit_id"] == uid)
    demo_44 = next(r for r in ver["visual_crosscheck_44"] if r["unit_id"] == uid)

    con = sqlite3.connect(str(ROOT / "data/research/SMR6F1/SMR6F1_Benchmark.gpkg"))
    cur = con.cursor()
    cols = [c[1] for c in cur.execute("PRAGMA table_info(benchmark_300m)").fetchall()]
    row = cur.execute("SELECT * FROM benchmark_300m WHERE unit_id = ?", (uid,)).fetchone()
    con.close()
    canon = {k: v for k, v in zip(cols, row) if k != "geom"}

    # All artifacts must agree strictly on model categories & priority
    for src_name, rec in (
        ("summary.demo_unit", demo_summary),
        ("details_300m", demo_detail),
        ("geojson_300m", demo_feat),
        ("register_28", demo_28),
        ("gpkg_6f1", canon),
    ):
        assert rec["GMW23"] == "ASSET_REVIEW", f"{src_name} GMW23 mismatch: {rec['GMW23']}"
        assert rec["CGMD23"] == "WEAK_REVIEW", f"{src_name} CGMD23 mismatch: {rec['CGMD23']}"
        assert rec["SMR23"] == "ASSET_REVIEW", f"{src_name} SMR23 mismatch: {rec['SMR23']}"
        assert rec["desa"] == "Tanjung Bunga", f"{src_name} desa mismatch"
        assert abs(float(rec["area_ha"]) - 9.0) < AREA_TOL, f"{src_name} area_ha mismatch"

    assert demo_summary["verification_priority"] == canon["verification_priority"] == demo_28["verification_priority"] == demo_44["priority"] == "P1_ASSET_DISAGREEMENT"
    assert abs(float(demo_summary["mang_gmw23_ha"]) - float(canon["mang_gmw23_ha"])) < AREA_TOL
    assert abs(float(demo_summary["mang_cgmd23_ha"]) - float(canon["mang_cgmd23_ha"])) < AREA_TOL
    assert abs(float(demo_summary["perkebunan_rbi_ha"]) - float(canon["perkebunan_rbi_ha"])) < AREA_TOL
    assert abs(float(demo_summary["perkebunan_rbi_mang_conflict23_ha"]) - float(canon["perkebunan_rbi_mang_conflict23_ha"])) < AREA_TOL
    assert int(demo_summary["mangrove_valid30_px"]) == int(canon["mangrove_valid30_px"]) == 100
    assert int(demo_summary["grid_30m_px"]) == int(canon["grid_30m_px"]) == 100
    assert demo_summary["review_id"] == demo_28["review_id"] == demo_44["review_id"] == "R22"
    assert int(demo_summary["atlas_page"]) == int(demo_28["atlas_page"]) == int(demo_44["atlas_page"]) == 6
    assert abs(float(demo_summary["ndvi_median_2025_6e5"]) - float(demo_44["ndvi_median_2025"])) < NDVI_TOL
    assert abs(float(demo_summary["ndvi_median_2026_6e5"]) - float(demo_44["ndvi_median_2026"])) < NDVI_TOL
    assert abs(float(demo_summary["ndvi_median_diff_6e5"]) - float(demo_44["ndvi_median_difference"])) < NDVI_TOL
    assert abs(float(demo_summary["ndvi_mean26_6d"]) - float(canon["ndvi_mean26"])) < NDVI_TOL
    assert abs(float(demo_summary["ndvi_delta_mean_6d"]) - float(canon["ndvi_delta_mean"])) < NDVI_TOL
    assert f"/datasets/{DATASET_VERSION}/verification/atlas/atlas_06.png" == demo_44["atlas_url"]


def test_mobile_hero_derivative_integrity():
    from generate_mobile_hero_derivative import verify_derivative

    src_webp = ROOT / f"public/datasets/{DATASET_VERSION}/imagery/s2_2026_rgb.webp"
    dst_webp = ROOT / "public/imagery/s2_2026_rgb_mobile.webp"
    report = verify_derivative(src_webp, dst_webp)
    assert report["verified"] is True
    assert report["dimensions"] == [360, 748]
    assert report["source_dimensions"] == [776, 1613]
