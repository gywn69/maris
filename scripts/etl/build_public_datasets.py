"""Deterministic offline ETL pipeline for SMR GEOSAC 2027 (Phase 1).

Reads immutable research datasets from `data/research/` and `GEOSAC_SMR_STAGE6B_V2/`
(or `data/research/SMR6B/`), verifies SHA-256 hashes, validates CRS/geometries/IDs/nulls,
and generates versioned web-ready datasets in `public/datasets/<dataset_version>/`.

Never mutates source files. Preserves null vs 0 semantics, authoritative EPSG:32749 areas,
and all scientific HOLD gates.
"""

from __future__ import annotations

import argparse
import csv
import gzip
import hashlib
import json
import math
import os
import shutil
from pathlib import Path
from typing import Any

import pyproj

# Ensure PROJ uses pyproj's bundled proj.db rather than any stale system PostGIS PROJ_LIB
_PROJ_DIR = pyproj.datadir.get_data_dir()
os.environ["PROJ_DATA"] = _PROJ_DIR
os.environ["PROJ_LIB"] = _PROJ_DIR

import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.warp import calculate_default_transform, reproject
from shapely.geometry import mapping

ROOT = Path(__file__).resolve().parents[2]
MANIFEST_PATH = ROOT / "data" / "manifest.json"
DEFAULT_OUTPUT_VERSION = "research-snapshot-2026-11-27-r2"

STAGE6B_EXPECTED_TIFS = {
    "SMR6B_V2_2025_Evidence_10m.tif": {
        "bytes": 79_728_607,
        "sha256": "eba9c0468756f113c64995832d8aaaacc78f26999977d9697a5a163a4fbce031",
    },
    "SMR6B_V2_2026_Evidence_10m.tif": {
        "bytes": 79_854_877,
        "sha256": "c80b6b9975317438ba7003fce131147d6d96f2e925874b13667bb568bcf8ce41",
    },
    "SMR6B_V2_2025_2026_Comparison_10m.tif": {
        "bytes": 5_123_266,
        "sha256": "feea3d291509949440b58aacea1620a59202999ebc2067b37d6d1c4b69645bd2",
    },
}

CATEGORY_LABELS_ID = {
    "ASSET_REVIEW": "Perlu pemeriksaan aset",
    "HABITAT_REVIEW": "Perlu pemeriksaan habitat",
    "WEAK_REVIEW": "Bukti belum kuat atau berbeda",
    "INSUFFICIENT": "Data belum cukup",
    "NO_SIGNAL": "Tidak ada indikasi dalam skrining",
}

PRIORITY_LABELS_ID = {
    "P1_ASSET_DISAGREEMENT": "P1 · Periksa tumpang tindih aset & perbedaan sumber",
    "P1B_ASSET_CONSENSUS": "P1B · Periksa tumpang tindih aset pada konsensus mangrove",
    "P3_HABITAT_REVIEW": "P3 · Periksa kandidat habitat mangrove",
    "P2_CONFLICT_OR_WEAK": "P2 · Bukti belum kuat atau berbeda antarsumber",
    "P2_INSUFFICIENT_DATA": "P2 · Dukungan piksel tidak mencukupi pada skala ini",
    "P4_NO_SCREEN_SIGNAL": "P4 · Tidak ada indikasi dalam cakupan skrining",
}

DECISION_REASON_ID_MAP = {
    "Mapped asset intersects product disagreement; resolve habitat and current use.": (
        "Aset produktif terpetakan beririsan dengan perbedaan produk mangrove 2023 (raster nominal); "
        "status habitat dan penggunaan lahan aktual perlu diperiksa."
    ),
    "Mapped asset intersects both 2023 mangrove products; resolve current use and tenure.": (
        "Aset produktif terpetakan beririsan dengan kedua produk mangrove 2023; "
        "penggunaan lahan aktual dan status tenurial perlu diperiksa."
    ),
    "Strong unit-level 2023 agreement and 2025 GMW presence; independent habitat check required.": (
        "Kesesuaian sumber mangrove 2023 kuat dan sinyal GMW 2025 terdeteksi pada tingkat unit; "
        "perlu verifikasi habitat independen."
    ),
    "Mixed or weak mapped evidence, temporal inconsistency, or productive reference within unit.": (
        "Bukti pemetaan lemah atau berbeda antarsumber, ketidakkonsistenan temporal, "
        "atau terdapat referensi lahan produktif di dalam unit."
    ),
    "Insufficient valid pixel support or coverage at screening scale.": (
        "Dukungan jumlah piksel valid atau cakupan pengamatan belum memenuhi ambang skrining pada skala ini."
    ),
    "No mapped mangrove or pond signal under available scope proxy; not proven outside coastal influence.": (
        "Tidak terdeteksi sinyal mangrove atau tambak terpetakan pada proksi cakupan saat ini; "
        "bukan bukti aman atau bebas pengaruh pesisir."
    ),
}

VERIFICATION_NEEDED_ID_MAP = {
    "Review dated imagery and reference polygons; verify active use and tenure.": (
        "Tinjau citra bertanggal dan poligon referensi; verifikasi penggunaan lahan aktif serta status tenurial di lapangan."
    ),
    "Verify habitat, mapped asset use and tenure; no land-use change authorization.": (
        "Verifikasi kondisi habitat, penggunaan aset terpetakan, dan tenurial; belum ada otorisasi perubahan penggunaan lahan."
    ),
    "Independently verify habitat extent/current condition and tenure; check spatial persistence.": (
        "Verifikasi luasan serta kondisi habitat saat ini dan tenurial secara independen; periksa persistensi spasial."
    ),
    "Review dated imagery, product disagreement and hydrological setting; verify asset use if present.": (
        "Tinjau citra bertanggal, perbedaan produk mangrove, dan kondisi hidrologi; periksa penggunaan aset bila ada."
    ),
    "Acquire independent imagery or inspect adjacent context; check clipped fragment.": (
        "Peroleh citra independen atau periksa konteks unit di sekitarnya; periksa fragmen batas unit."
    ),
    "Confirm coastal/hydrological scope if additional evidence becomes available.": (
        "Konfirmasi cakupan pesisir dan hidrologi apabila bukti tambahan tersedia; tidak ada indikasi bukan berarti aman."
    ),
}

PRODUCTIVE_LAYER_META = {
    "lbs_big": {
        "label_id": "Lahan Baku Sawah terpetakan (BIG)",
        "caveat_id": "Referensi LBS BIG skala minimal 1:50.000; belum terkonfirmasi sebagai sawah aktif saat ini.",
    },
    "tambak_rbi": {
        "label_id": "Tambak terpetakan (RBI)",
        "caveat_id": "Referensi poligon tambak RBI; kondisi budidaya aktif dan hidrologi belum terverifikasi.",
    },
    "perkebunan_rbi": {
        "label_id": "Perkebunan terpetakan (RBI)",
        "caveat_id": "Referensi poligon perkebunan RBI; bukan bukti penggunaan aktif atau kepemilikan persil.",
    },
    "permukiman_rbi": {
        "label_id": "Permukiman terpetakan (RBI)",
        "caveat_id": "Referensi area permukiman RBI untuk konteks spasial.",
    },
    "sungai_rbi": {
        "label_id": "Sungai terpetakan (RBI)",
        "caveat_id": "Referensi badan sungai RBI untuk konteks hidrologi indikatif.",
    },
}


def sha256_file(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def clean_val(val: Any, float_digits: int | None = None) -> Any:
    """Convert pandas/numpy scalars to JSON-safe Python primitives while preserving None/null and authoritative precision."""
    if val is None or val is pd.NA:
        return None
    if isinstance(val, (bool, np.bool_)):
        return bool(val)
    if isinstance(val, (int, np.integer)):
        return int(val)
    if isinstance(val, (float, np.floating)):
        if math.isnan(float(val)) or math.isinf(float(val)):
            return None
        return float(val)
    if isinstance(val, str):
        s = val.strip()
        return s if s != "" else None
    return val


def round_coords(coords: Any, precision: int = 6) -> Any:
    if isinstance(coords, (list, tuple)):
        if len(coords) >= 2 and isinstance(coords[0], (int, float, np.number)):
            return [round(float(c), precision) for c in coords]
        return [round_coords(c, precision) for c in coords]
    return coords


def geom_to_geojson_dict(geom: Any, precision: int = 6) -> dict[str, Any]:
    m = mapping(geom)
    return {"type": m["type"], "coordinates": round_coords(m["coordinates"], precision)}


def write_json(path: Path, payload: Any, indent: int | None = None) -> dict[str, Any]:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, ensure_ascii=False, indent=indent, allow_nan=False)
    path.write_text(text, encoding="utf-8")
    return {
        "path": path.relative_to(ROOT).as_posix(),
        "bytes": path.stat().st_size,
        "sha256": sha256_file(path),
    }


def resolve_stage6b_tifs() -> dict[str, Path]:
    """Locate Stage 6B GeoTIFFs in data/research/SMR6B or GEOSAC_SMR_STAGE6B_V2 and verify SHA-256."""
    candidate_dirs = [
        ROOT / "data" / "research" / "SMR6B",
        ROOT / "GEOSAC_SMR_STAGE6B_V2",
    ]
    resolved: dict[str, Path] = {}
    for fname, meta in STAGE6B_EXPECTED_TIFS.items():
        found: Path | None = None
        for d in candidate_dirs:
            if not d.exists():
                continue
            matches = list(d.rglob(fname))
            if matches:
                found = matches[0]
                break
        if found is None or not found.is_file():
            raise FileNotFoundError(f"Missing required Stage 6B GeoTIFF: {fname}")
        actual_bytes = found.stat().st_size
        actual_sha = sha256_file(found)
        if actual_bytes != meta["bytes"] or actual_sha != meta["sha256"]:
            raise ValueError(
                f"Stage 6B hash/size mismatch for {found}: "
                f"expected ({meta['bytes']}, {meta['sha256']}), got ({actual_bytes}, {actual_sha})"
            )
        resolved[fname] = found
    return resolved


def verify_source_manifest() -> dict[str, Any]:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    errors: list[str] = []
    for entry in manifest["bundled"]:
        p = ROOT / entry["path"]
        if not p.is_file():
            errors.append(f"MISSING {entry['path']}")
            continue
        if p.stat().st_size != entry["bytes"] or sha256_file(p) != entry["sha256"]:
            errors.append(f"MISMATCH {entry['path']}")
    if errors:
        raise RuntimeError(f"Source manifest verification failed: {errors}")
    return manifest


def build_imagery_overlays(tifs: dict[str, Path], out_dir: Path) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Reproject Stage 6B composites from EPSG:32749 to EPSG:4326 and generate nodata-masked RGBA PNG/WebP."""
    img_dir = out_dir / "imagery"
    img_dir.mkdir(parents=True, exist_ok=True)
    generated_files: list[dict[str, Any]] = []
    layers_meta: dict[str, Any] = {}

    def reproject_bands(src: rasterio.DatasetReader, band_indices: list[int]) -> tuple[np.ndarray, list[float], int, int]:
        dst_crs = "EPSG:4326"
        transform, width, height = calculate_default_transform(
            src.crs, dst_crs, src.width, src.height, *src.bounds
        )
        out = np.full((len(band_indices), height, width), -9999.0, dtype=np.float32)
        for i, b_idx in enumerate(band_indices):
            reproject(
                source=rasterio.band(src, b_idx),
                destination=out[i],
                src_transform=src.transform,
                src_crs=src.crs,
                src_nodata=-9999.0,
                dst_transform=transform,
                dst_crs=dst_crs,
                dst_nodata=-9999.0,
                resampling=Resampling.nearest,
            )
        west = float(transform.c)
        north = float(transform.f)
        east = float(west + width * transform.a)
        south = float(north + height * transform.e)
        return out, [round(west, 6), round(south, 6), round(east, 6), round(north, 6)], width, height

    def stretch_rgb(bands: np.ndarray, valid_mask: np.ndarray, vmax: float, gamma: float = 0.7) -> np.ndarray:
        _, h, w = bands.shape
        rgba = np.zeros((h, w, 4), dtype=np.uint8)
        for c in range(3):
            channel = np.clip(bands[c], 0.0, vmax) / vmax
            channel = np.power(channel, gamma)
            rgba[:, :, c] = np.where(valid_mask, np.round(channel * 255.0), 0).astype(np.uint8)
        rgba[:, :, 3] = np.where(valid_mask, 255, 0).astype(np.uint8)
        return rgba

    def save_overlay(key: str, rgba: np.ndarray, bounds: list[float], meta_extra: dict[str, Any]) -> None:
        west, south, east, north = bounds
        coords = [
            [west, north],
            [east, north],
            [east, south],
            [west, south],
        ]
        pil_img = Image.fromarray(rgba, mode="RGBA")
        webp_path = img_dir / f"{key}.webp"
        png_path = img_dir / f"{key}.png"
        pil_img.save(webp_path, format="WEBP", quality=92, method=6)
        pil_img.save(png_path, format="PNG", optimize=True)
        for p in (webp_path, png_path):
            generated_files.append(
                {
                    "path": p.relative_to(ROOT).as_posix(),
                    "bytes": p.stat().st_size,
                    "sha256": sha256_file(p),
                }
            )
        layers_meta[key] = {
            "id": key,
            "webp_url": f"/datasets/{out_dir.name}/imagery/{key}.webp",
            "png_url": f"/datasets/{out_dir.name}/imagery/{key}.png",
            "crs": "EPSG:4326",
            "bounds": bounds,
            "maplibre_coordinates": coords,
            "width": int(rgba.shape[1]),
            "height": int(rgba.shape[0]),
            "valid_pixels": int((rgba[:, :, 3] > 0).sum()),
            **meta_extra,
        }

    for year in ("2026", "2025"):
        tif_path = tifs[f"SMR6B_V2_{year}_Evidence_10m.tif"]
        with rasterio.open(tif_path) as src:
            # Bands (1-based in rasterio): 1=B2, 2=B3, 3=B4, 4=B8, 11=s2_valid
            arr, bounds, _, _ = reproject_bands(src, [3, 2, 1, 4, 11])
            b4, b3, b2, b8, s2_valid = arr[0], arr[1], arr[2], arr[3], arr[4]
            valid_rgb = (s2_valid > 0) & (b4 > -9990) & (b3 > -9990) & (b2 > -9990)
            rgba_true = stretch_rgb(np.stack([b4, b3, b2]), valid_rgb, vmax=0.14, gamma=0.7)
            save_overlay(
                f"s2_{year}_rgb",
                rgba_true,
                bounds,
                {
                    "label_id": f"Citra Sentinel-2 {year} (Warna Asli B4/B3/B2)",
                    "year": int(year),
                    "bands": ["B4", "B3", "B2"],
                    "stretch": "0.00-0.14, gamma 0.7 (sesuai Stage 6E.5)",
                    "source_file": tif_path.name,
                    "attribution_id": f"Sentinel-2 {year} komposit tahunan 10 m (Stage 6B V2, dipotong pada AOI)",
                    "caveat_id": "Komposit tahunan wilayah kajian; bukan citra tanggal tunggal dan bukan batas pesisir penuh.",
                },
            )
            valid_nir = (s2_valid > 0) & (b8 > -9990) & (b4 > -9990) & (b3 > -9990)
            rgba_nir = stretch_rgb(np.stack([b8, b4, b3]), valid_nir, vmax=0.50, gamma=0.7)
            save_overlay(
                f"s2_{year}_nir",
                rgba_nir,
                bounds,
                {
                    "label_id": f"Citra Sentinel-2 {year} (Inframerah Semu B8/B4/B3)",
                    "year": int(year),
                    "bands": ["B8", "B4", "B3"],
                    "stretch": "0.00-0.50, gamma 0.7 (sesuai Stage 6E.5)",
                    "source_file": tif_path.name,
                    "attribution_id": f"Sentinel-2 {year} komposit NIR 10 m (Stage 6B V2, dipotong pada AOI)",
                    "caveat_id": "Warna merah menunjukkan sinyal vegetasi pada komposit tahunan, bukan verifikasi spesies mangrove.",
                },
            )

    comp_path = tifs["SMR6B_V2_2025_2026_Comparison_10m.tif"]
    with rasterio.open(comp_path) as src:
        # Bands: 1=delta_ndvi_2026_2025, 3=common_s2
        arr, bounds, _, _ = reproject_bands(src, [1, 3])
        delta_ndvi, common_s2 = arr[0], arr[1]
        valid = (common_s2 > 0) & (delta_ndvi > -9990)
        h, w = delta_ndvi.shape
        rgba_diff = np.zeros((h, w, 4), dtype=np.uint8)
        # Diverging ramp across [-0.30, +0.30]: #A94343 (decrease) -> #F4F7F6 (neutral) -> #2D806C (increase)
        norm = np.clip(delta_ndvi / 0.30, -1.0, 1.0)
        neg = np.clip(-norm, 0.0, 1.0)
        pos = np.clip(norm, 0.0, 1.0)
        r = 244.0 - neg * (244.0 - 169.0) - pos * (244.0 - 45.0)
        g = 247.0 - neg * (247.0 - 67.0) - pos * (247.0 - 128.0)
        b = 246.0 - neg * (246.0 - 67.0) - pos * (246.0 - 108.0)
        rgba_diff[:, :, 0] = np.where(valid, np.round(r), 0).astype(np.uint8)
        rgba_diff[:, :, 1] = np.where(valid, np.round(g), 0).astype(np.uint8)
        rgba_diff[:, :, 2] = np.where(valid, np.round(b), 0).astype(np.uint8)
        rgba_diff[:, :, 3] = np.where(valid, 230, 0).astype(np.uint8)
        save_overlay(
            "s2_delta_ndvi_2025_2026",
            rgba_diff,
            bounds,
            {
                "label_id": "Selisih NDVI Tahunan 2025 ke 2026 (10 m)",
                "bands": ["delta_ndvi_2026_2025", "common_s2"],
                "stretch": "Diverging [-0.30, +0.30] pada piksel valid bersama 2025-2026",
                "source_file": comp_path.name,
                "attribution_id": "Stage 6B V2 Selisih NDVI 2025-2026 (10 m)",
                "caveat_id": "Perubahan NDVI komposit tahunan bersifat deskriptif; penyebab perubahan belum terverifikasi.",
            },
        )

    return layers_meta, generated_files


def csv_to_records(path: Path) -> list[dict[str, Any]]:
    df = pd.read_csv(path)
    return [
        {k: clean_val(v, 6) for k, v in rec.items()}
        for rec in df.to_dict(orient="records")
    ]


def build_demo_unit_from_canonical(
    uid: str,
    map_6e: dict[str, dict[str, Any]],
    map_6f1: dict[str, dict[str, Any]],
    map_6e5: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """Derive baseline_300m.demo_unit strictly from canonical Stage 6E, 6F.1, and 6E.5 tables."""
    r6e = map_6e[uid]
    r6f1 = map_6f1[uid]
    r6e5 = map_6e5[uid]

    if str(r6e["verification_priority"]) != str(r6f1["verification_priority"]):
        raise ValueError(
            f"verification_priority mismatch for {uid}: 6E={r6e['verification_priority']} vs 6F1={r6f1['verification_priority']}"
        )
    if uid == "TB_300_980_33197":
        assert str(r6f1["GMW23"]) == "ASSET_REVIEW", f"Unexpected GMW23: {r6f1['GMW23']}"
        assert str(r6f1["CGMD23"]) == "WEAK_REVIEW", f"Unexpected CGMD23: {r6f1['CGMD23']}"
        assert str(r6f1["SMR23"]) == "ASSET_REVIEW", f"Unexpected SMR23: {r6f1['SMR23']}"

    return {
        "unit_id": uid,
        "review_id": str(r6e5["review_id"]),
        "desa": str(r6f1["desa"]),
        "area_ha": clean_val(r6f1["area_ha"], 6),
        "verification_priority": str(r6e["verification_priority"]),
        "SMR23": str(r6f1["SMR23"]),
        "GMW23": str(r6f1["GMW23"]),
        "CGMD23": str(r6f1["CGMD23"]),
        "mang_gmw23_ha": clean_val(r6f1["mang_gmw23_ha"], 4),
        "mang_cgmd23_ha": clean_val(r6f1["mang_cgmd23_ha"], 4),
        "perkebunan_rbi_ha": clean_val(r6f1["perkebunan_rbi_ha"], 6),
        "perkebunan_rbi_mang_conflict23_ha": clean_val(r6f1["perkebunan_rbi_mang_conflict23_ha"], 4),
        "mangrove_valid30_px": int(r6f1["mangrove_valid30_px"]),
        "grid_30m_px": int(r6f1["grid_30m_px"]),
        "ndvi_median_2025_6e5": clean_val(r6e5["ndvi_median_2025"], 6),
        "ndvi_median_2026_6e5": clean_val(r6e5["ndvi_median_2026"], 6),
        "ndvi_median_diff_6e5": clean_val(r6e5["ndvi_median_difference"], 6),
        "ndvi_mean26_6d": clean_val(r6e["ndvi_mean26"], 6),
        "ndvi_delta_mean_6d": clean_val(r6e["ndvi_delta_mean"], 6),
        "atlas_page": int(r6e5["atlas_page"]),
    }


def build_summary_payload(
    dataset_version: str,
    map_6e: dict[str, dict[str, Any]],
    map_6f1: dict[str, dict[str, Any]],
    map_6e5: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    return {
        "dataset_version": dataset_version,
        "pilot_scope": {
            "kecamatan": "Teluk Pakedai",
            "kabupaten": "Kubu Raya",
            "provinsi": "Kalimantan Barat",
            "villages": [
                {
                    "desa": "Kuala Karang",
                    "desa_id": "61.12.08.2004",
                    "area_ha": 2235.172501,
                    "units_by_scale": {"150": 1086, "300": 291, "600": 83},
                },
                {
                    "desa": "Tanjung Bunga",
                    "desa_id": "61.12.08.2011",
                    "area_ha": 3946.504962,
                    "units_by_scale": {"150": 1876, "300": 501, "600": 142},
                },
            ],
            "total_area_ha": 6181.677464,
            "units_by_scale": {"150": 2962, "300": 792, "600": 225},
        },
        "baseline_300m": {
            "total_units": 792,
            "adequate_units": 756,
            "adequate_area_ha": 6172.248480,
            "insufficient_units": 36,
            "insufficient_area_ha": 9.428984,
            "categories_smr23": {
                "ASSET_REVIEW": 28,
                "HABITAT_REVIEW": 144,
                "WEAK_REVIEW": 260,
                "INSUFFICIENT": 36,
                "NO_SIGNAL": 324,
            },
            "priorities_stage6e": {
                "P1_ASSET_DISAGREEMENT": 27,
                "P1B_ASSET_CONSENSUS": 1,
                "P3_HABITAT_REVIEW": 144,
                "P2_CONFLICT_OR_WEAK": 260,
                "P2_INSUFFICIENT_DATA": 36,
                "P4_NO_SCREEN_SIGNAL": 324,
            },
            "decision_routes": {
                "DEFER_VERIFY": 468,
                "NOT_SCREENED_SCOPE_PROXY": 324,
            },
            "intervention_status": {
                "NOT_AUTHORIZED": 792,
            },
            "demo_unit": build_demo_unit_from_canonical("TB_300_980_33197", map_6e, map_6f1, map_6e5),
        },
        "stage6f1_benchmark": {
            "models_all_792": {
                "GMW23": {"ASSET_REVIEW": 20, "HABITAT_REVIEW": 234, "WEAK_REVIEW": 99, "INSUFFICIENT": 36, "NO_SIGNAL": 403},
                "CGMD23": {"ASSET_REVIEW": 22, "HABITAT_REVIEW": 274, "WEAK_REVIEW": 136, "INSUFFICIENT": 36, "NO_SIGNAL": 324},
                "SMR23": {"ASSET_REVIEW": 28, "HABITAT_REVIEW": 144, "WEAK_REVIEW": 260, "INSUFFICIENT": 36, "NO_SIGNAL": 324},
            },
            "common_adequate_756_comparisons": {
                "GMW23_vs_SMR23": {"changed_units": 172, "changed_area_ha": 1404.298259, "changed_unit_pct": 22.751323},
                "CGMD23_vs_SMR23": {"changed_units": 136, "changed_area_ha": 1105.371888, "changed_unit_pct": 17.989418},
                "GMW23_vs_CGMD23": {"changed_units": 148, "changed_area_ha": 1256.516761, "changed_unit_pct": 19.576720},
                "all_three_agree_adequate_units": 528,
                "any_model_differs_adequate_units": 228,
                "all_three_agree_total_units": 564,
            },
            "asset_review_union": {
                "smr_total": 28,
                "both_gmw_and_cgmd": 14,
                "cgmd_only_not_flagged_by_gmw": 8,
                "gmw_only_not_flagged_by_cgmd": 6,
            },
            "category_summary": csv_to_records(ROOT / "data/research/SMR6F1/category_summary.csv"),
            "change_summary": csv_to_records(ROOT / "data/research/SMR6F1/change_summary.csv"),
            "transition_matrix": csv_to_records(ROOT / "data/research/SMR6F1/transition_matrix.csv"),
        },
        "stage6f2_sensitivity": {
            "total_scenarios": 243,
            "effective_combinations": 81,
            "fixed_adequate_units": 733,
            "fixed_adequate_area_ha": 6145.942836,
            "invariant_units": 637,
            "invariant_unit_pct": 86.903138,
            "invariant_area_ha": 5373.227432,
            "invariant_area_pct": 87.427228,
            "match_ge75_units": 9,
            "match_lt75_units": 87,
            "not_fixed_adequate_units": 59,
        },
        "stage6f3_multiscale": {
            "total_mangrove_disagreement_nominal_ha_all_scales": 1080.0,
            "total_mangrove_disagreement_pixels_30m": 12000,
            "absolute_all_scales_adequate": {
                "denominator_ha": 6127.584222,
                "smr23_stable_ha": 4278.911729,
                "smr23_stable_pct": 69.830321,
                "smr23_changed_ha": 1848.672493,
            },
            "relative_all_scales_adequate": {
                "denominator_ha": 6152.986105,
                "smr23_stable_ha": 4285.013207,
                "smr23_stable_pct": 69.641198,
                "smr23_changed_ha": 1867.972898,
            },
            "category_summary": csv_to_records(ROOT / "data/research/SMR6F3/category_summary.csv"),
            "model_benchmark_by_scale": csv_to_records(ROOT / "data/research/SMR6F3/model_benchmark_by_scale.csv"),
            "pairwise_area_agreement": csv_to_records(ROOT / "data/research/SMR6F3/pairwise_area_agreement.csv"),
            "area_transition_matrix": csv_to_records(ROOT / "data/research/SMR6F3/area_transition_matrix.csv"),
            "category_iou": csv_to_records(ROOT / "data/research/SMR6F3/category_iou.csv"),
            "three_scale_stability": csv_to_records(ROOT / "data/research/SMR6F3/three_scale_stability.csv"),
            "asset_footprint": csv_to_records(ROOT / "data/research/SMR6F3/asset_footprint.csv"),
            "data_support": csv_to_records(ROOT / "data/research/SMR6F3/data_support.csv"),
            "protocol_comparison": csv_to_records(ROOT / "data/research/SMR6F3/protocol_comparison.csv"),
        },
        "stage6b_village_statistics": {
            "comparison_qc": csv_to_records(ROOT / "data/research/SMR6B/SMR6B_V2_Comparison_QC.csv"),
            "village_statistics": csv_to_records(ROOT / "data/research/SMR6B/SMR6B_V2_Village_Statistics.csv"),
        },
    }


def _rewrite_url_prefix(obj: Any, old_prefix: str, new_prefix: str) -> Any:
    if isinstance(obj, str):
        return obj.replace(old_prefix, new_prefix)
    if isinstance(obj, list):
        return [_rewrite_url_prefix(item, old_prefix, new_prefix) for item in obj]
    if isinstance(obj, dict):
        return {k: _rewrite_url_prefix(v, old_prefix, new_prefix) for k, v in obj.items()}
    return obj


def run_targeted_revision(prev_version: str, output_version: str) -> None:
    """Create a reproducible targeted revision preserving the previous snapshot & avoiding raster rebuild."""
    if prev_version == output_version:
        raise ValueError("Output revision version must differ from preserved snapshot version.")

    print(f"1. Verifying immutable source manifest for targeted revision ({prev_version} -> {output_version})...")
    verify_source_manifest()

    prev_dir = ROOT / "public" / "datasets" / prev_version
    prev_manifest_path = prev_dir / "dataset_manifest.json"
    if not prev_dir.is_dir() or not prev_manifest_path.is_file():
        raise FileNotFoundError(f"Previous snapshot not found: {prev_dir}")

    out_dir = ROOT / "public" / "datasets" / output_version
    if out_dir.exists():
        shutil.rmtree(out_dir)

    print(f"2. Copying unchanged derived artifacts from {prev_version} (preserving original snapshot)...")
    shutil.copytree(prev_dir, out_dir)
    manifest_copy = out_dir / "dataset_manifest.json"
    if manifest_copy.exists():
        manifest_copy.unlink()

    print("3. Loading canonical Stage 6E / 6F.1 / 6E.5 tables...")
    gdf_6e = gpd.read_file(ROOT / "data/research/SMR6E/SMR6E_Decisions.gpkg", layer="units_300m")
    gdf_6f1 = gpd.read_file(ROOT / "data/research/SMR6F1/SMR6F1_Benchmark.gpkg", layer="benchmark_300m")
    df_6e5 = pd.read_csv(ROOT / "data/research/SMR6E5/SMR6E5_Review_Register.csv")

    map_6e = gdf_6e.drop(columns=["geometry"]).set_index("unit_id").to_dict(orient="index")
    map_6f1 = gdf_6f1.drop(columns=["geometry"]).set_index("unit_id").to_dict(orient="index")
    map_6e5 = df_6e5.set_index("unit_id").to_dict(orient="index")

    print("4. Regenerating summary.json canonically & updating versioned internal URLs...")
    summary_payload = build_summary_payload(output_version, map_6e, map_6f1, map_6e5)
    write_json(out_dir / "summary.json", summary_payload)

    old_prefix = f"/datasets/{prev_version}/"
    new_prefix = f"/datasets/{output_version}/"
    for rel_json in (
        "verification/register.json",
        "details/units_300m_absolute.json",
        "details/units_300m_relative.json",
    ):
        p = out_dir / rel_json
        payload = json.loads(p.read_text(encoding="utf-8"))
        write_json(p, _rewrite_url_prefix(payload, old_prefix, new_prefix))

    print("5. Recomputing SHA-256 digests and writing revised dataset_manifest.json...")
    prev_manifest = json.loads(prev_manifest_path.read_text(encoding="utf-8"))
    generated_files = []
    for p in sorted(out_dir.rglob("*")):
        if not p.is_file():
            continue
        generated_files.append(
            {
                "path": p.relative_to(ROOT).as_posix(),
                "bytes": p.stat().st_size,
                "sha256": sha256_file(p),
            }
        )

    revised_manifest = _rewrite_url_prefix(prev_manifest, old_prefix, new_prefix)
    revised_manifest["dataset_version"] = output_version
    revised_manifest["revision_of"] = prev_version
    revised_manifest["revision_note_id"] = (
        "Revisi terarah: menurunkan summary.json -> baseline_300m.demo_unit (TB_300_980_33197) "
        "langsung dari sumber kanonis Stage 6F.1/6E/6E.5 dan menyelaraskan tautan versi aset tanpa "
        "mengubah hasil ilmiah maupun mengolah ulang raster Stage 6B."
    )
    preserved = list(prev_manifest.get("preserved_snapshots", []))
    if prev_version not in preserved:
        preserved.append(prev_version)
    revised_manifest["preserved_snapshots"] = preserved
    revised_manifest["generated_files_count"] = len(generated_files)
    revised_manifest["manifest_files_paths"] = [
        f"public/datasets/{output_version}/dataset_manifest.json",
        "public/datasets/dataset_manifest.json",
    ]
    revised_manifest["version_dir_total_files"] = len(generated_files) + 1
    revised_manifest["generated_files_total_bytes"] = sum(f["bytes"] for f in generated_files)
    revised_manifest["generated_files"] = generated_files

    write_json(out_dir / "dataset_manifest.json", revised_manifest, indent=2)
    root_manifest_path = ROOT / "public" / "datasets" / "dataset_manifest.json"
    all_ds_files = len([p for p in (ROOT / "public" / "datasets").rglob("*") if p.is_file()])
    if not root_manifest_path.exists():
        all_ds_files += 1
    revised_manifest["public_datasets_total_files"] = all_ds_files
    write_json(out_dir / "dataset_manifest.json", revised_manifest, indent=2)
    write_json(root_manifest_path, revised_manifest, indent=2)

    print(
        f"Targeted revision complete: {len(generated_files)} files in {out_dir.relative_to(ROOT)} "
        f"(preserved {prev_version}; public_datasets_total_files={all_ds_files})."
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="SMR deterministic public dataset builder")
    parser.add_argument(
        "--output-version",
        default=DEFAULT_OUTPUT_VERSION,
        help=f"Target public dataset version (default: {DEFAULT_OUTPUT_VERSION})",
    )
    parser.add_argument(
        "--targeted-revision-from",
        default=None,
        help="Optional preserved snapshot version to copy unchanged layers from without reprocessing rasters.",
    )
    args = parser.parse_args()

    if args.targeted_revision_from:
        run_targeted_revision(args.targeted_revision_from, args.output_version)
        return

    print("1. Verifying immutable source manifest & Stage 6B GeoTIFF hashes...")
    verify_source_manifest()
    tifs = resolve_stage6b_tifs()
    dataset_version = args.output_version
    out_dir = ROOT / "public" / "datasets" / dataset_version
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    generated_files: list[dict[str, Any]] = []

    print("2. Building georeferenced Sentinel-2 imagery overlays...")
    imagery_meta, img_files = build_imagery_overlays(tifs, out_dir)
    generated_files.extend(img_files)

    print("3. Loading canonical vector, screening, benchmark, sensitivity, multiscale & economy tables...")
    gpkg_6c2 = ROOT / "data/research/SMR6C2/SMR6C2_productive_landscape.gpkg"
    gpkg_6d = ROOT / "data/research/SMR6D/SMR6D_Decision_Units.gpkg"
    gpkg_6e = ROOT / "data/research/SMR6E/SMR6E_Decisions.gpkg"
    gpkg_6f1 = ROOT / "data/research/SMR6F1/SMR6F1_Benchmark.gpkg"
    gpkg_6f3 = ROOT / "data/research/SMR6F3/SMR6F3_Multiscale.gpkg"
    gpkg_6g = ROOT / "data/research/SMR6G/SMR6G_Economic_Context.gpkg"

    gdf_6e = gpd.read_file(gpkg_6e, layer="units_300m")
    gdf_6f1 = gpd.read_file(gpkg_6f1, layer="benchmark_300m")
    gdf_6g = gpd.read_file(gpkg_6g, layer="economy_300m")
    df_6e5 = pd.read_csv(ROOT / "data/research/SMR6E5/SMR6E5_Review_Register.csv")
    df_6f2_stab = pd.read_csv(ROOT / "data/research/SMR6F2/unit_stability.csv")

    econ_by_scale = {
        150: pd.read_csv(ROOT / "data/research/SMR6C3/unit_economy_proxy_150m.csv").set_index("unit_id"),
        300: pd.read_csv(ROOT / "data/research/SMR6C3/unit_economy_proxy_300m.csv").set_index("unit_id"),
        600: pd.read_csv(ROOT / "data/research/SMR6C3/unit_economy_proxy_600m.csv").set_index("unit_id"),
    }

    # Index 300m lookups by unit_id
    map_6e = gdf_6e.drop(columns=["geometry"]).set_index("unit_id").to_dict(orient="index")
    map_6f1 = gdf_6f1.drop(columns=["geometry"]).set_index("unit_id").to_dict(orient="index")
    map_6g = gdf_6g.drop(columns=["geometry"]).set_index("unit_id").to_dict(orient="index")
    map_6e5 = df_6e5.set_index("unit_id").to_dict(orient="index")
    map_6f2_stab = df_6f2_stab.set_index("unit_id").to_dict(orient="index")

    # Build parent/child multiscale hierarchy lookup from 6F3 overlay_150m
    df_ov_abs = pd.read_csv(ROOT / "data/research/SMR6F3/absolute_overlay_150m.csv")
    parent_map_150: dict[str, dict[str, str]] = {}
    children_300_to_150: dict[str, list[str]] = {}
    parent_300_to_600: dict[str, str] = {}
    children_600_to_300: dict[str, set[str]] = {}
    children_600_to_150: dict[str, list[str]] = {}

    for row in df_ov_abs.to_dict(orient="records"):
        u150 = str(row["unit_150"])
        u300 = str(row["unit_300"])
        u600 = str(row["unit_600"])
        parent_map_150[u150] = {"unit_300": u300, "unit_600": u600}
        children_300_to_150.setdefault(u300, []).append(u150)
        parent_300_to_600[u300] = u600
        children_600_to_300.setdefault(u600, set()).add(u300)
        children_600_to_150.setdefault(u600, []).append(u150)

    print("4. Exporting reference layers (pilot_aoi & productive_assets) in EPSG:4326...")
    gdf_aoi = gpd.read_file(gpkg_6c2, layer="pilot_aoi")
    aoi_areas = gdf_aoi.geometry.area / 10000.0
    gdf_aoi_4326 = gdf_aoi.to_crs("EPSG:4326")
    aoi_features = []
    for idx, row in gdf_aoi_4326.iterrows():
        aoi_features.append(
            {
                "type": "Feature",
                "id": str(row["smr_desa_id"]),
                "properties": {
                    "desa": str(row["smr_desa"]),
                    "desa_id": str(row["smr_desa_id"]),
                    "area_ha": round(float(aoi_areas.loc[idx]), 6),
                    "crs_authoritative": "EPSG:32749",
                },
                "geometry": geom_to_geojson_dict(row.geometry),
            }
        )
    generated_files.append(
        write_json(
            out_dir / "reference" / "pilot_aoi.geojson",
            {"type": "FeatureCollection", "features": aoi_features},
        )
    )

    prod_features = []
    for lyr_name, lmeta in PRODUCTIVE_LAYER_META.items():
        gdf_lyr = gpd.read_file(gpkg_6c2, layer=lyr_name)
        gdf_lyr_4326 = gdf_lyr.to_crs("EPSG:4326")
        for _, row in gdf_lyr_4326.iterrows():
            feat_id = f"{lyr_name}_{row['smr_src_oid']}_{row['smr_desa_id']}"
            prod_features.append(
                {
                    "type": "Feature",
                    "id": feat_id,
                    "properties": {
                        "feature_id": feat_id,
                        "layer": lyr_name,
                        "label_id": lmeta["label_id"],
                        "smr_source": str(row["smr_source"]),
                        "smr_src_oid": str(row["smr_src_oid"]),
                        "desa": str(row["smr_desa"]),
                        "desa_id": str(row["smr_desa_id"]),
                        "area_ha": clean_val(row["smr_area_ha"], 6),
                        "status": "UNVERIFIED_REFERENCE",
                        "caveat_id": lmeta["caveat_id"],
                    },
                    "geometry": geom_to_geojson_dict(row.geometry),
                }
            )
    generated_files.append(
        write_json(
            out_dir / "reference" / "productive_assets.geojson",
            {"type": "FeatureCollection", "features": prod_features},
        )
    )

    print("5. Exporting multiscale GeoJSON layers and separated per-unit detail records...")
    for protocol in ("absolute", "relative"):
        for scale_m in (150, 300, 600):
            layer_name = f"{protocol}_{scale_m}m"
            gdf_src = gpd.read_file(gpkg_6f3, layer=layer_name)
            if str(gdf_src.crs) != "EPSG:32749":
                raise ValueError(f"Expected EPSG:32749 for {layer_name}, got {gdf_src.crs}")
            if (~gdf_src.geometry.is_valid).any():
                raise ValueError(f"Invalid geometry detected in {layer_name}")
            if gdf_src["unit_id"].duplicated().any():
                raise ValueError(f"Duplicate unit_id detected in {layer_name}")

            # Verify stored planar area_ha against EPSG:32749 polygon area before reprojection
            planar_diff = ((gdf_src.geometry.area / 10000.0) - gdf_src["area_ha"]).abs().max()
            if float(planar_diff) > 1e-5:
                raise ValueError(f"Area mismatch in {layer_name}: max diff {planar_diff}")

            gdf_4326 = gdf_src.to_crs("EPSG:4326")
            if (~gdf_4326.geometry.is_valid).any():
                raise ValueError(f"Invalid WGS84 geometry after CRS transform in {layer_name}")

            econ_df = econ_by_scale[scale_m]
            features: list[dict[str, Any]] = []
            details_by_id: dict[str, Any] = {}

            for idx, row in gdf_src.iterrows():
                uid = str(row["unit_id"])
                geom_wgs84 = gdf_4326.geometry.loc[idx]
                b = geom_wgs84.bounds
                centroid = geom_wgs84.centroid

                econ_row = econ_df.loc[uid].to_dict() if uid in econ_df.index else {}
                lbs_ha = clean_val(row["lbs_big_ha"], 6) or 0.0
                has_lbs = lbs_ha > 0.0

                gmw_cat = str(row["GMW23"])
                cgmd_cat = str(row["CGMD23"])
                smr_cat = str(row["SMR23"])

                map_props: dict[str, Any] = {
                    "unit_id": uid,
                    "desa": str(row["desa"]),
                    "desa_id": str(row["desa_id"]),
                    "grid_m": int(row["grid_m"]),
                    "grid_x": int(row["grid_x"]),
                    "grid_y": int(row["grid_y"]),
                    "area_ha": clean_val(row["area_ha"], 6),
                    "partial_cell_pct": clean_val(row["partial_cell_pct"], 4),
                    "protocol": str(row["protocol"]).lower(),
                    "min_pixels": int(row["min_pixels"]),
                    "adequate": bool(row["adequate"]),
                    "GMW23": gmw_cat,
                    "CGMD23": cgmd_cat,
                    "SMR23": smr_cat,
                    "category_label_id": CATEGORY_LABELS_ID[smr_cat],
                    "lbs_big_ha": clean_val(row["lbs_big_ha"], 6),
                    "tambak_rbi_ha": clean_val(row["tambak_rbi_ha"], 6),
                    "perkebunan_rbi_ha": clean_val(row["perkebunan_rbi_ha"], 6),
                    "productive_union_ha": clean_val(row["productive_union_ha"], 6),
                    "mangrove_valid30_px": int(row["mangrove_valid30_px"]),
                    "grid_30m_px": int(row["grid_30m_px"]),
                    "mang_gmw23_ha": clean_val(row["mang_gmw23_ha"], 4),
                    "mang_cgmd23_ha": clean_val(row["mang_cgmd23_ha"], 4),
                    "mang_both23_ha": clean_val(row["mang_both23_ha"], 4),
                    "mang_disagree23_ha": clean_val(row["mang_disagree23_ha"], 4),
                    "gross_idr_50": clean_val(econ_row.get("gkg_gross_1harvest_active50_idr"), 2) if has_lbs else None,
                    "intervention_status": str(row["intervention_status"]),
                }

                # Build full detail record without geometry duplication
                detail_rec: dict[str, Any] = {
                    col: clean_val(row[col], 6)
                    for col in gdf_src.columns
                    if col != "geometry"
                }
                detail_rec["bbox_wgs84"] = [round(float(x), 6) for x in b]
                detail_rec["centroid_wgs84"] = [round(float(centroid.x), 6), round(float(centroid.y), 6)]
                detail_rec["category_labels_id"] = {
                    "GMW23": CATEGORY_LABELS_ID[gmw_cat],
                    "CGMD23": CATEGORY_LABELS_ID[cgmd_cat],
                    "SMR23": CATEGORY_LABELS_ID[smr_cat],
                }
                detail_rec["economy_proxy"] = {
                    "asset_current_status": clean_val(econ_row.get("asset_current_status")),
                    "rice_value_status": clean_val(econ_row.get("rice_value_status")),
                    "monetary_status": clean_val(econ_row.get("monetary_status")),
                    "yield_proxy_kg_gkg_ha": clean_val(econ_row.get("yield_proxy_kg_gkg_ha"), 2) if has_lbs else None,
                    "price_proxy_idr_kg_gkg_mill": clean_val(econ_row.get("price_proxy_idr_kg_gkg_mill"), 2) if has_lbs else None,
                    "gross_idr_25": clean_val(econ_row.get("gkg_gross_1harvest_active25_idr"), 2) if has_lbs else None,
                    "gross_idr_50": clean_val(econ_row.get("gkg_gross_1harvest_active50_idr"), 2) if has_lbs else None,
                    "gross_idr_100": clean_val(econ_row.get("gkg_gross_1harvest_active100_idr"), 2) if has_lbs else None,
                    "net_income_idr": None,
                    "local_npv_idr": None,
                    "avoided_loss_idr": None,
                }

                if scale_m == 150:
                    p_info = parent_map_150.get(uid, {})
                    map_props["parent_300m"] = p_info.get("unit_300")
                    map_props["parent_600m"] = p_info.get("unit_600")
                    detail_rec["hierarchy"] = {
                        "parent_300m": p_info.get("unit_300"),
                        "parent_600m": p_info.get("unit_600"),
                    }
                elif scale_m == 600:
                    c300 = sorted(children_600_to_300.get(uid, set()))
                    c150 = sorted(children_600_to_150.get(uid, []))
                    map_props["child_300m_count"] = len(c300)
                    detail_rec["hierarchy"] = {
                        "child_300m_ids": c300,
                        "child_150m_ids": c150,
                    }
                elif scale_m == 300:
                    r6e = map_6e[uid]
                    r6f1 = map_6f1[uid]
                    r6g = map_6g[uid]
                    r6f2 = map_6f2_stab[uid]
                    r6e5 = map_6e5.get(uid)

                    v_prio = str(r6e["verification_priority"])
                    dec_reason_en = str(r6e["decision_reason"])
                    ver_needed_en = str(r6e["verification_needed"])

                    map_props.update(
                        {
                            "verification_priority": v_prio,
                            "priority_label_id": PRIORITY_LABELS_ID[v_prio],
                            "decision_route": str(r6e["decision_route"]),
                            "changed_vs_GMW23": int(r6f1["changed_vs_GMW23"]),
                            "changed_vs_CGMD23": int(r6f1["changed_vs_CGMD23"]),
                            "asset_not_flagged_GMW23": int(r6f1["asset_not_flagged_GMW23"]),
                            "asset_not_flagged_CGMD23": int(r6f1["asset_not_flagged_CGMD23"]),
                            "all_same": int(r6f1["all_same"]),
                            "stability_class": str(r6f2["stability_class"]),
                            "base_match_pct": clean_val(r6f2["base_match_pct"], 4),
                            "has_visual_review": r6e5 is not None,
                            "review_id": str(r6e5["review_id"]) if r6e5 is not None else None,
                            "parent_600m": parent_300_to_600.get(uid),
                        }
                    )

                    detail_rec["stage6e"] = {
                        "rule_version": str(r6e["rule_version"]),
                        "rule_date": str(r6e["rule_date"]),
                        "scope_status": str(r6e["scope_status"]),
                        "data_gate": str(r6e["data_gate"]),
                        "habitat_screen_gate": str(r6e["habitat_screen_gate"]),
                        "habitat_verified_gate": str(r6e["habitat_verified_gate"]),
                        "hydrology_gate": str(r6e["hydrology_gate"]),
                        "tenure_gate": str(r6e["tenure_gate"]),
                        "asset_overlap_gate": str(r6e["asset_overlap_gate"]),
                        "verification_priority": v_prio,
                        "priority_label_id": PRIORITY_LABELS_ID[v_prio],
                        "decision_route": str(r6e["decision_route"]),
                        "intervention_status": str(r6e["intervention_status"]),
                        "decision_reason_en": dec_reason_en,
                        "decision_reason_id": DECISION_REASON_ID_MAP[dec_reason_en],
                        "verification_needed_en": ver_needed_en,
                        "verification_needed_id": VERIFICATION_NEEDED_ID_MAP[ver_needed_en],
                        "source_evidence": str(r6e["source_evidence"]),
                        "restoration_review_signal": str(r6e["restoration_review_signal"]),
                    }
                    detail_rec["stage6f1_benchmark"] = {
                        "common_adequate": int(r6f1["common_adequate"]),
                        "changed_vs_GMW23": int(r6f1["changed_vs_GMW23"]),
                        "asset_not_flagged_GMW23": int(r6f1["asset_not_flagged_GMW23"]),
                        "changed_vs_CGMD23": int(r6f1["changed_vs_CGMD23"]),
                        "asset_not_flagged_CGMD23": int(r6f1["asset_not_flagged_CGMD23"]),
                        "all_same": int(r6f1["all_same"]),
                        "independent_validation": str(r6f1["independent_validation"]),
                    }
                    detail_rec["stage6f2_stability"] = {
                        "fixed_adequate": int(r6f2["fixed_adequate"]),
                        "adequate_scenarios": int(r6f2["adequate_scenarios"]),
                        "base_match_scenarios": int(r6f2["base_match_scenarios"]),
                        "base_match_pct": clean_val(r6f2["base_match_pct"], 4),
                        "category_count": int(r6f2["category_count"]),
                        "distinct_sensitivity_cases": int(r6f2["distinct_sensitivity_cases"]),
                        "asset_review_n": int(r6f2["asset_review_n"]),
                        "habitat_review_n": int(r6f2["habitat_review_n"]),
                        "weak_review_n": int(r6f2["weak_review_n"]),
                        "insufficient_n": int(r6f2["insufficient_n"]),
                        "no_signal_n": int(r6f2["no_signal_n"]),
                        "stability_class": str(r6f2["stability_class"]),
                    }
                    detail_rec["stage6e5_visual_review"] = (
                        {
                            "review_id": str(r6e5["review_id"]),
                            "sample_role": str(r6e5["sample_role"]),
                            "unit_pixel_centers_10m": int(r6e5["unit_pixel_centers"]),
                            "valid_px_2025": int(r6e5["valid_px_2025"]),
                            "ndvi_median_2025": clean_val(r6e5["ndvi_median_2025"], 6),
                            "valid_px_2026": int(r6e5["valid_px_2026"]),
                            "ndvi_median_2026": clean_val(r6e5["ndvi_median_2026"], 6),
                            "ndvi_median_difference": clean_val(r6e5["ndvi_median_difference"], 6),
                            "common_valid_px": int(r6e5["common_valid_px"]),
                            "common_fraction": clean_val(r6e5["common_fraction"], 4),
                            "atlas_page": int(r6e5["atlas_page"]),
                            "atlas_url": f"/datasets/{dataset_version}/verification/atlas/atlas_{int(r6e5['atlas_page']):02d}.png",
                            "visual_review_status": str(r6e5["visual_review_status"]),
                            "visual_notes": str(r6e5["visual_notes"]),
                            "imagery_period": str(r6e5["imagery_period"]),
                            "acquisition_dates": str(r6e5["acquisition_dates"]),
                            "independent_label": str(r6e5["independent_label"]),
                            "independent_verification": str(r6e5["independent_verification"]),
                            "decision_route_changed": bool(r6e5["decision_route_changed"]),
                            "followup": str(r6e5["followup"]),
                            "ndvi_metric_note_id": (
                                "Median NDVI 2025/2026 dihitung khusus pada piksel valid unit dalam audit visual Stage 6E.5; "
                                "berbeda dari rata-rata NDVI 2026 (ndvi_mean26) dan selisih rata-rata (ndvi_delta_mean) pada Stage 6D."
                            ),
                        }
                        if r6e5 is not None
                        else None
                    )
                    detail_rec["stage6g_economy"] = {
                        "mapped_lbs_status": str(r6g["mapped_lbs_status"]),
                        "value_status": str(r6g["value_status"]),
                        "gross_idr_25": clean_val(r6g["gross_idr_25"], 2),
                        "gross_idr_50": clean_val(r6g["gross_idr_50"], 2),
                        "gross_idr_100": clean_val(r6g["gross_idr_100"], 2),
                        "avoided_loss_idr": clean_val(r6g["avoided_loss_idr"], 2),
                        "local_npv_idr": clean_val(r6g["local_npv_idr"], 2),
                        "net_income_idr": clean_val(r6g["net_income_idr"], 2),
                    }
                    detail_rec["hierarchy"] = {
                        "parent_600m": parent_300_to_600.get(uid),
                        "child_150m_ids": sorted(children_300_to_150.get(uid, [])),
                    }

                features.append(
                    {
                        "type": "Feature",
                        "id": uid,
                        "properties": map_props,
                        "geometry": geom_to_geojson_dict(geom_wgs84),
                    }
                )
                details_by_id[uid] = detail_rec

            generated_files.append(
                write_json(
                    out_dir / "units" / f"{scale_m}m" / f"{protocol}.geojson",
                    {"type": "FeatureCollection", "features": features},
                )
            )
            generated_files.append(
                write_json(
                    out_dir / "details" / f"units_{scale_m}m_{protocol}.json",
                    details_by_id,
                )
            )

        # Export 150m cross-scale overlay GeoJSON for multiscale MAUP inspection
        ov_layer = f"{protocol}_overlay_150m"
        gdf_ov = gpd.read_file(gpkg_6f3, layer=ov_layer).to_crs("EPSG:4326")
        ov_features = []
        for _, row in gdf_ov.iterrows():
            u150 = str(row["unit_150"])
            ov_features.append(
                {
                    "type": "Feature",
                    "id": u150,
                    "properties": {
                        "unit_150": u150,
                        "unit_300": str(row["unit_300"]),
                        "unit_600": str(row["unit_600"]),
                        "desa": str(row["desa"]),
                        "area_ha": clean_val(row["area_ha"], 6),
                        "adequate_150": bool(row["adequate_150"]),
                        "adequate_300": bool(row["adequate_300"]),
                        "adequate_600": bool(row["adequate_600"]),
                        "all_scales_adequate": bool(row["all_scales_adequate"]),
                        "SMR23_150": str(row["SMR23_150"]),
                        "SMR23_300": str(row["SMR23_300"]),
                        "SMR23_600": str(row["SMR23_600"]),
                        "GMW23_150": str(row["GMW23_150"]),
                        "GMW23_300": str(row["GMW23_300"]),
                        "GMW23_600": str(row["GMW23_600"]),
                        "CGMD23_150": str(row["CGMD23_150"]),
                        "CGMD23_300": str(row["CGMD23_300"]),
                        "CGMD23_600": str(row["CGMD23_600"]),
                        "smr_stability": str(row["smr_stability"]),
                    },
                    "geometry": geom_to_geojson_dict(row.geometry),
                }
            )
        generated_files.append(
            write_json(
                out_dir / "units" / "150m" / f"{protocol}_overlay.geojson",
                {"type": "FeatureCollection", "features": ov_features},
            )
        )

    print("6. Exporting Stage 6F.2 sensitivity index and per-scenario lookup shards...")

    scenarios_index = {
        "experiment_design": {
            "total_parameter_combinations": 243,
            "effective_combinations_observed": 81,
            "coverage_inert_reason_id": (
                "Faktor cakupan valid (0,60 / 0,80 / 0,95) bersifat inert pada data observasi karena jumlah piksel valid "
                "2023 dan 2025 pada setiap unit sama dengan jumlah pusat grid 30 m (100% atau 0% pada fragmen kecil), "
                "sehingga 243 kombinasi menghasilkan 81 kombinasi faktor efektif."
            ),
            "factors": {
                "min_pixels": [5, 10, 20],
                "coverage": [0.60, 0.80, 0.95],
                "fraction": [0.10, 0.20, 0.30],
                "agreement": [0.60, 0.80, 0.90],
                "temporal": ["REQUIRED_2025", "OPTIONAL_2025_PRESENCE", "2023_ONLY"],
            },
            "baseline_setting": {
                "min_pixels": 10,
                "coverage": 0.80,
                "fraction": 0.20,
                "agreement": 0.80,
                "temporal": "REQUIRED_2025",
            },
            "denominators": {
                "ALL": {"units": 792, "area_ha": 6181.677464},
                "BASE_ADEQUATE": {"units": 756, "area_ha": 6172.248480},
                "FIXED_ADEQUATE": {"units": 733, "area_ha": 6145.942836},
                "SCENARIO_ADEQUATE": {"note_id": "Bervariasi menurut ambang min_pixels dan mode temporal; gunakan FIXED_ADEQUATE untuk perbandingan lintas skenario yang setara."},
            },
        },
        "scenario_summary": csv_to_records(ROOT / "data/research/SMR6F2/scenario_summary.csv"),
        "one_at_a_time": csv_to_records(ROOT / "data/research/SMR6F2/one_at_a_time.csv"),
        "fixed_scope_ranges": csv_to_records(ROOT / "data/research/SMR6F2/fixed_scope_ranges.csv"),
        "stability_summary": csv_to_records(ROOT / "data/research/SMR6F2/stability_summary.csv"),
        "village_fixed_scope": csv_to_records(ROOT / "data/research/SMR6F2/village_fixed_scope.csv"),
        "unit_stability": csv_to_records(ROOT / "data/research/SMR6F2/unit_stability.csv"),
    }
    generated_files.append(write_json(out_dir / "scenarios" / "index.json", scenarios_index))

    # Shard scenario_unit_decisions.csv.gz into per-scenario JSON files (S001..S243)
    by_scenario: dict[str, dict[str, dict[str, Any]]] = {}
    gz_path = ROOT / "data/research/SMR6F2/scenario_unit_decisions.csv.gz"
    with gzip.open(gz_path, "rt", encoding="utf-8", newline="") as gz_file:
        reader = csv.DictReader(gz_file)
        for row in reader:
            sid = row["scenario_id"]
            uid = row["unit_id"]
            mdl = row["model"]
            cat = row["category"]
            adeq = row["adequate"].strip().lower() == "true"
            scen_units = by_scenario.setdefault(sid, {})
            u_entry = scen_units.get(uid)
            if u_entry is None:
                u_entry = {"adequate": adeq}
                scen_units[uid] = u_entry
            u_entry[mdl] = cat

    scen_meta_by_id: dict[str, list[dict[str, Any]]] = {}
    for row in scenarios_index["scenario_summary"]:
        scen_meta_by_id.setdefault(str(row["scenario_id"]), []).append(row)

    for sid, units_dict in sorted(by_scenario.items()):
        meta_rows = scen_meta_by_id[sid]
        first = meta_rows[0]
        payload = {
            "scenario_id": sid,
            "parameters": {
                "min_pixels": first["min_pixels"],
                "coverage": first["coverage"],
                "fraction": first["fraction"],
                "agreement": first["agreement"],
                "temporal": first["temporal"],
                "is_baseline": first["is_baseline"],
                "parameters_changed": first["parameters_changed"],
            },
            "summaries_by_scope": {str(r["scope"]): r for r in meta_rows},
            "units": units_dict,
        }
        generated_files.append(
            write_json(out_dir / "scenarios" / "by_id" / f"{sid}.json", payload)
        )

    print("7. Exporting Stage 6E / 6E.5 verification queues and copying evidence atlas PNGs...")
    atlas_out_dir = out_dir / "verification" / "atlas"
    atlas_out_dir.mkdir(parents=True, exist_ok=True)
    for png in sorted((ROOT / "data/research/SMR6E5").glob("atlas_*.png")):
        dst = atlas_out_dir / png.name
        shutil.copy2(png, dst)
        generated_files.append(
            {
                "path": dst.relative_to(ROOT).as_posix(),
                "bytes": dst.stat().st_size,
                "sha256": sha256_file(dst),
            }
        )

    asset_28_records = []
    for row in csv_to_records(ROOT / "data/research/SMR6F1/asset_review_comparison.csv"):
        uid = str(row["unit_id"])
        r6e = map_6e[uid]
        r6e5 = map_6e5.get(uid)
        asset_28_records.append(
            {
                **row,
                "priority_label_id": PRIORITY_LABELS_ID[str(row["verification_priority"])],
                "lbs_big_ha": clean_val(r6e["lbs_big_ha"], 6),
                "tambak_rbi_ha": clean_val(r6e["tambak_rbi_ha"], 6),
                "perkebunan_rbi_ha": clean_val(r6e["perkebunan_rbi_ha"], 6),
                "lbs_big_mang_conflict23_ha": clean_val(r6e["lbs_big_mang_conflict23_ha"], 4),
                "tambak_rbi_mang_conflict23_ha": clean_val(r6e["tambak_rbi_mang_conflict23_ha"], 4),
                "perkebunan_rbi_mang_conflict23_ha": clean_val(r6e["perkebunan_rbi_mang_conflict23_ha"], 4),
                "decision_route": str(r6e["decision_route"]),
                "intervention_status": str(r6e["intervention_status"]),
                "decision_reason_en": str(r6e["decision_reason"]),
                "decision_reason_id": DECISION_REASON_ID_MAP[str(r6e["decision_reason"])],
                "verification_needed_en": str(r6e["verification_needed"]),
                "verification_needed_id": VERIFICATION_NEEDED_ID_MAP[str(r6e["verification_needed"])],
                "in_visual_crosscheck_44": r6e5 is not None,
                "review_id": str(r6e5["review_id"]) if r6e5 is not None else None,
                "sample_role": str(r6e5["sample_role"]) if r6e5 is not None else None,
                "atlas_page": int(r6e5["atlas_page"]) if r6e5 is not None else None,
            }
        )

    visual_44_records = []
    for row in csv_to_records(ROOT / "data/research/SMR6E5/SMR6E5_Review_Register.csv"):
        uid = str(row["unit_id"])
        r6e = map_6e[uid]
        page = int(row["atlas_page"])
        visual_44_records.append(
            {
                **row,
                "priority_label_id": PRIORITY_LABELS_ID[str(row["priority"])],
                "atlas_url": f"/datasets/{dataset_version}/verification/atlas/atlas_{page:02d}.png",
                "ndvi_mean26_stage6d": clean_val(r6e["ndvi_mean26"], 6),
                "ndvi_delta_mean_stage6d": clean_val(r6e["ndvi_delta_mean"], 6),
                "decision_reason_id": DECISION_REASON_ID_MAP[str(r6e["decision_reason"])],
                "verification_needed_id": VERIFICATION_NEEDED_ID_MAP[str(r6e["verification_needed"])],
            }
        )

    verification_payload = {
        "scope_separation_note_id": (
            "Daftar 28 unit Perlu Pemeriksaan Aset (27 P1 ketidaksepakatan + 1 P1B konsensus) adalah hasil skrining "
            "Stage 6E/6F.1 pada skala 300 m. Sampel 44 unit Stage 6E.5 adalah pemeriksaan silang visual komposit "
            "berketergantungan (27 P1 seluruh aset-ketidaksepakatan + 17 pembanding deskriptif lintas strata, "
            "termasuk 1 P1B dan masing-masing 4 unit pada P2 lemah, P2 data kurang, P3 habitat, dan P4 tanpa sinyal). "
            "Seluruh 44 unit berstatus verifikasi independen PENDING dan tidak mengubah rute keputusan."
        ),
        "counts": {
            "baseline_asset_review_total": 28,
            "baseline_p1_asset_disagreement": 27,
            "baseline_p1b_asset_consensus": 1,
            "visual_crosscheck_total": 44,
            "visual_crosscheck_p1_all_mapped_disagreement": 27,
            "visual_crosscheck_descriptive_comparators": 17,
            "atlas_pages": 11,
        },
        "baseline_asset_review_28": asset_28_records,
        "visual_crosscheck_44": visual_44_records,
    }
    generated_files.append(
        write_json(out_dir / "verification" / "register.json", verification_payload)
    )

    print("8. Exporting Stage 6G conditional economic context...")
    economy_payload = {
        "formula_contract": {
            "expression": "A * f * Y * P * H",
            "variables": {
                "A": "Luas LBS BIG terpetakan di dalam unit (ha, EPSG:32749)",
                "f": "Asumsi fraksi lahan aktif [0.25, 0.50, 1.00]",
                "Y": 2894,
                "Y_unit": "kg GKG / ha panen (proksi rata-rata Kabupaten Kubu Raya 2023, BPS)",
                "P": 7831,
                "P_unit": "IDR / kg GKG tingkat penggilingan (proksi Provinsi Kalimantan Barat Januari 2026, Bapanas)",
                "H": 1,
                "H_unit": "panen / tahun (asumsi skenario tunggal)",
            },
            "break_even_formula": {
                "expression": "(extra_units * marginal_cost_idr) / k",
                "k_domain": "bilangan bulat 1..extra_units",
                "k_zero_behavior": "UNDEFINED_NULL",
                "k_zero_note_id": "Jika k = 0 (tidak ada temuan yang dapat ditindaklanjuti), titik impas tidak terdefinisi (null); jangan dibagi nol.",
            },
            "scientific_limitations_id": [
                "Nilai bruto setara penggilingan lintas periode (produktivitas 2023 x harga penggilingan Januari 2026) adalah ilustrasi skala ekonomi bersyarat, bukan pendapatan bersih petani, laba usaha, nilai aset, kerugian abrasi, atau manfaat intervensi NbS.",
                "Unit dengan luas LBS terpetakan = 0 ha memiliki nilai moneter null (bukan Rp0 produksi aktual di lapangan).",
                "Perbedaan luasan LBS terpetakan pada unit berflag aset lintas skala (150 m: 1,97 ha; 300 m: 9,02 ha; 600 m: 63,11 ha; rasio ~31,98x) adalah efek agregasi sel penuh, sedangkan irisan piksel raster ketidaksepakatan mangrove pada LBS tetap 0,18 ha nominal pada semua skala.",
                "Pendapatan bersih (net_income_idr), NPV lokal (local_npv_idr), BCR, dan kerugian yang dihindari (avoided_loss_idr) berstatus HOLD (null).",
            ],
        },
        "total_mapped_lbs_ha": 231.218842,
        "conditional_gross_totals_idr": {
            "active_25_pct": round(231.218842 * 0.25 * 2894 * 7831 * 1, 2),
            "active_50_pct": round(231.218842 * 0.50 * 2894 * 7831 * 1, 2),
            "active_100_pct": round(231.218842 * 1.00 * 2894 * 7831 * 1, 2),
        },
        "rice_scenario_summary_6c3": csv_to_records(ROOT / "data/research/SMR6C3/rice_scenario_summary.csv"),
        "economy_by_village_category": csv_to_records(ROOT / "data/research/SMR6G/economy_by_village_category.csv"),
        "model_economy_comparison": csv_to_records(ROOT / "data/research/SMR6G/model_economy_comparison.csv"),
        "additional_asset_review_economy": csv_to_records(ROOT / "data/research/SMR6G/additional_asset_review_economy.csv"),
        "scale_economy_context": csv_to_records(ROOT / "data/research/SMR6G/scale_economy_context.csv"),
        "incremental_verification_break_even": csv_to_records(ROOT / "data/research/SMR6G/incremental_verification_break_even.csv"),
        "baseline_parameters_frozen": csv_to_records(ROOT / "data/research/SMR6G/baseline_parameters_frozen.csv"),
        "source_manifest_frozen": csv_to_records(ROOT / "data/research/SMR6G/source_manifest_frozen.csv"),
    }
    generated_files.append(write_json(out_dir / "economy" / "context.json", economy_payload))

    print("9. Exporting comprehensive summary.json...")
    summary_payload = build_summary_payload(dataset_version, map_6e, map_6f1, map_6e5)
    generated_files.append(write_json(out_dir / "summary.json", summary_payload))

    print("10. Writing dataset_manifest.json...")
    dataset_manifest = {
        "dataset_version": dataset_version,
        "release_date": "2026-11-27",
        "crs": {
            "authoritative_planar_crs": "EPSG:32749",
            "web_geojson_crs": "EPSG:4326",
            "axis_order": "longitude_latitude",
            "area_policy": "Semua nilai area_ha berasal dari perhitungan planar EPSG:32749 yang tersimpan; tidak pernah dihitung ulang dalam derajat geografis atau Web Mercator.",
        },
        "source_periods": {
            "mangrove_2023": "Global Mangrove Watch (GMW v4) 2023 & CGMD 2023 pada masker piksel valid bersama 30 m",
            "temporal_support_2025": "GMW 2025 (gerbang dukungan temporal bersama tingkat unit; bukan bukti persistensi piksel tunggal)",
            "sentinel2_composites": "Stage 6B V2 komposit tahunan Sentinel-2 & Dynamic World 10 m tahun 2025 dan 2026",
            "productive_references": "BIG Lahan Baku Sawah (LBS) & Rupabumi Indonesia (RBI) diambil melalui REST 2026-11-27 (tahun pemetaan sumber dan penggunaan aktif saat ini belum terverifikasi)",
            "economic_proxies": "Produktivitas padi Kab. Kubu Raya 2023 (2.894 kg GKG/ha, BPS) & harga GKG tingkat penggilingan Prov. Kalbar Januari 2026 (Rp7.831/kg, Bapanas)",
        },
        "available_layers": {
            "decision_units": {
                "150m": {
                    "absolute": f"/datasets/{dataset_version}/units/150m/absolute.geojson",
                    "relative": f"/datasets/{dataset_version}/units/150m/relative.geojson",
                    "absolute_overlay": f"/datasets/{dataset_version}/units/150m/absolute_overlay.geojson",
                    "relative_overlay": f"/datasets/{dataset_version}/units/150m/relative_overlay.geojson",
                    "units_count": 2962,
                },
                "300m": {
                    "absolute": f"/datasets/{dataset_version}/units/300m/absolute.geojson",
                    "relative": f"/datasets/{dataset_version}/units/300m/relative.geojson",
                    "units_count": 792,
                },
                "600m": {
                    "absolute": f"/datasets/{dataset_version}/units/600m/absolute.geojson",
                    "relative": f"/datasets/{dataset_version}/units/600m/relative.geojson",
                    "units_count": 225,
                },
            },
            "reference_vectors": {
                "pilot_aoi": f"/datasets/{dataset_version}/reference/pilot_aoi.geojson",
                "productive_assets": f"/datasets/{dataset_version}/reference/productive_assets.geojson",
            },
            "imagery_overlays": imagery_meta,
            "unavailable_layers": [
                {
                    "id": "raw_mangrove_30m_stage5",
                    "label_id": "Raster Mangrove Mentah 30 m (GMW / CGMD Stage 5)",
                    "available": False,
                    "reason_id": "Raster mentah 30 m Stage 5 tidak dibundel dalam paket ini; gunakan perbandingan hasil skrining per unit (Model GMW 2023, Model CGMD 2023, dan SMR).",
                },
                {
                    "id": "validated_shoreline_stage5c",
                    "label_id": "Laju Perubahan Garis Pantai Tervalidasi (Stage 5C)",
                    "available": False,
                    "reason_id": "Diagnostik pasangan garis air Stage 5C belum tervalidasi (HOLD); tidak ditampilkan sebagai laju erosi/akresi terkonfirmasi.",
                },
            ],
        },
        "scientific_hold_gates": {
            "technical_qc": "PASS",
            "independent_accuracy_validation": "HOLD",
            "field_habitat_verification": "HOLD",
            "hydrological_feasibility": "HOLD",
            "tenure_and_active_land_use": "HOLD",
            "shoreline_rate_diagnostics": "HOLD",
            "local_economic_valuation_and_npv": "HOLD",
            "intervention_authorization": "NOT_AUTHORIZED (0/792 unit disetujui untuk intervensi fisik)",
        },
        "source_stage6b_tifs": {
            name: {
                "resolved_path": path.relative_to(ROOT).as_posix(),
                "bytes": path.stat().st_size,
                "sha256": STAGE6B_EXPECTED_TIFS[name]["sha256"],
            }
            for name, path in tifs.items()
        },
        "generated_files_count": len(generated_files),
        "manifest_files_paths": [
            f"public/datasets/{dataset_version}/dataset_manifest.json",
            "public/datasets/dataset_manifest.json",
        ],
        "version_dir_total_files": len(generated_files) + 1,
        "public_datasets_total_files": len(generated_files) + 2,
        "generated_files_total_bytes": sum(f["bytes"] for f in generated_files),
        "generated_files": generated_files,
    }

    write_json(out_dir / "dataset_manifest.json", dataset_manifest, indent=2)
    write_json(ROOT / "public" / "datasets" / "dataset_manifest.json", dataset_manifest, indent=2)
    print(
        f"ETL complete: {len(generated_files)} files written to {out_dir.relative_to(ROOT)} "
        f"({dataset_manifest['generated_files_total_bytes'] / (1024 * 1024):.2f} MB)."
    )


if __name__ == "__main__":
    main()
