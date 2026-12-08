"""Assemble, sanitize, and checksum-seal the portable local SMR release.

Evaluated Next.js `output: "standalone"` on Windows + pnpm: `next build` failed
with Windows `EPERM` during standalone trace symlinking. Therefore this script
builds an equally self-contained `dist/SMR-GEOSAC2027-v1.0.0-rc.1-local/` using:
  - `.next/` production build (pruned `.next/cache`)
  - pruned production `node_modules/` closure (`package.json['dependencies']` only, 0 symlinks, 0 devDependencies)
  - `package.json` & `next.config.mjs`
  - active snapshot `research-snapshot-2026-11-27-r2` only, plus static assets & Phase 8B docs/review kit.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ETL_DIR = ROOT / "scripts" / "etl"
sys.path.insert(0, str(ETL_DIR))

from generate_mobile_hero_derivative import verify_derivative  # noqa: E402
from prepare_active_snapshot_dist import stage_active_snapshot  # noqa: E402

DEFAULT_RELEASE_NAME = "SMR-GEOSAC2027-v1.0.0-rc.2.1-local"


def win_long(path: Path) -> str:
    s = str(path.resolve())
    if os.name == "nt" and not s.startswith("\\\\?\\"):
        return f"\\\\?\\{s}"
    return s


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(win_long(path), "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def copy_dereferenced_dir(src: Path, dst: Path) -> None:
    """Copy a directory resolving symlinks cleanly with Windows long-path support."""
    shutil.copytree(win_long(src), win_long(dst), symlinks=False, dirs_exist_ok=True)


def stage_prod_node_modules(app_dir: Path) -> int:
    """Copy only runtime dependencies (transitive closure of `dependencies`) without devDependencies."""
    pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    src_nm = ROOT / "node_modules"
    dst_nm = app_dir / "node_modules"
    dst_nm.mkdir(parents=True, exist_ok=True)

    queue: list[tuple[str, Path]] = [
        (name, src_nm / name) for name in pkg.get("dependencies", {})
    ]
    visited_real: set[str] = set()
    copied_pkgs = 0

    while queue:
        name, pkg_path = queue.pop(0)
        real = pkg_path.resolve()
        key = f"{name}::{real}"
        if key in visited_real or not real.is_dir():
            continue
        pj = real / "package.json"
        if not pj.is_file():
            continue
        visited_real.add(key)

        target_pkg_dir = dst_nm / name
        if not target_pkg_dir.exists():
            copy_dereferenced_dir(real, target_pkg_dir)
            copied_pkgs += 1

        meta = json.loads(pj.read_text(encoding="utf-8"))
        # In pnpm layout, package sibling dependencies live in `real.parent` (or `real.parent.parent` for `@scope/name`)
        sibling_nm = real.parent.parent if real.parent.name.startswith("@") else real.parent
        for dep_map in (meta.get("dependencies", {}), meta.get("optionalDependencies", {})):
            for dep in dep_map:
                cand = sibling_nm / dep
                if cand.exists():
                    queue.append((dep, cand))

    return copied_pkgs


def git_short_head() -> str:
    try:
        res = subprocess.run(
            ["git", "rev-parse", "--short", "HEAD"],
            cwd=ROOT,
            check=True,
            capture_output=True,
            text=True,
        )
        return res.stdout.strip()
    except Exception:
        return "unknown"


def verify_release_hygiene(release_dir: Path, active_version: str) -> dict[str, object]:
    symlinks: list[str] = []
    forbidden: list[str] = []
    file_entries: list[dict[str, object]] = []

    forbidden_substrings = (
        "/.venv/",
        "/data/research/",
        "/source-archives/",
        "GEOSAC_SMR_STAGE6B_V2",
        "node_modules/playwright",
        "node_modules/vitest",
        "node_modules/eslint",
        ".env",
    )

    for p in sorted(release_dir.rglob("*")):
        if p.is_symlink() or (p.is_dir() and os.path.islink(p)):
            symlinks.append(str(p.relative_to(release_dir)).replace("\\", "/"))
        if p.is_file():
            rel = str(p.relative_to(release_dir)).replace("\\", "/")
            if rel in ("CHECKSUMS.sha256", "RELEASE_MANIFEST.json"):
                continue
            norm = f"/{rel}"
            if any(m in norm for m in forbidden_substrings):
                forbidden.append(rel)
            if "research-snapshot-2026-11-27/" in rel and "research-snapshot-2026-11-27-r2" not in rel:
                forbidden.append(rel)
            file_entries.append(
                {
                    "path": rel,
                    "bytes": p.stat().st_size,
                    "sha256": sha256_file(p),
                }
            )

    app_dir = release_dir / "app"
    worker_body = app_dir / ".next" / "server" / "app" / "vendor" / "maplibre-gl-worker.mjs.body"
    if not worker_body.is_file():
        raise FileNotFoundError(f"Missing prerendered MapLibre worker body: {worker_body}")

    pmtiles_pkg = app_dir / "node_modules" / "pmtiles" / "package.json"
    if not pmtiles_pkg.is_file():
        raise FileNotFoundError(f"Missing production runtime pmtiles package: {pmtiles_pkg}")

    basemap_dir = app_dir / "public" / "basemap"
    pmtiles_file = basemap_dir / "teluk-pakedai.pmtiles"
    basemap_manifest_file = basemap_dir / "manifest.json"
    basemap_license_file = basemap_dir / "LICENSE-BASEMAP.md"
    for req_file in (pmtiles_file, basemap_manifest_file, basemap_license_file):
        if not req_file.is_file():
            raise FileNotFoundError(f"Missing local basemap asset: {req_file}")
    basemap_manifest = json.loads(basemap_manifest_file.read_text(encoding="utf-8"))
    pmtiles_sha = sha256_file(pmtiles_file)
    if pmtiles_sha != basemap_manifest.get("sha256"):
        raise AssertionError(
            f"Basemap PMTiles SHA-256 mismatch: expected {basemap_manifest.get('sha256')}, got {pmtiles_sha}"
        )

    snap_dir = app_dir / "public" / "datasets" / active_version
    snap_manifest = json.loads((snap_dir / "dataset_manifest.json").read_text(encoding="utf-8"))
    gen_files = snap_manifest["generated_files"]
    prefix = f"public/datasets/{active_version}/"
    bad_snap = []
    for entry in gen_files:
        rel_snap = entry["path"][len(prefix) :] if entry["path"].startswith(prefix) else entry["path"]
        f_path = snap_dir / rel_snap
        if not f_path.is_file() or sha256_file(f_path) != entry["sha256"]:
            bad_snap.append(entry["path"])

    archived_dirs = [
        p.name for p in (app_dir / "public" / "datasets").iterdir() if p.is_dir() and p.name != active_version
    ]
    if symlinks or forbidden or bad_snap or archived_dirs:
        raise AssertionError(
            f"Release hygiene check failed: symlinks={symlinks}, forbidden={forbidden}, bad_snap={bad_snap}, archived={archived_dirs}"
        )

    return {
        "file_entries": file_entries,
        "dataset_files_verified": len(gen_files),
        "maplibre_worker_bytes": worker_body.stat().st_size,
        "basemap_pmtiles_bytes": pmtiles_file.stat().st_size,
        "basemap_pmtiles_sha256": pmtiles_sha,
        "symlinks_count": 0,
    }


def build_release(output_dir: Path, release_name: str) -> dict[str, object]:
    next_dir = ROOT / ".next"
    if not (next_dir / "BUILD_ID").is_file():
        raise FileNotFoundError(f"Missing production .next build at {next_dir}. Run pnpm run build first.")

    hero_check = verify_derivative(
        ROOT / "public" / "datasets" / "research-snapshot-2026-11-27-r2" / "imagery" / "s2_2026_rgb.webp",
        ROOT / "public" / "imagery" / "s2_2026_rgb_mobile.webp",
    )

    if output_dir.exists():
        shutil.rmtree(win_long(output_dir))
    output_dir.mkdir(parents=True, exist_ok=True)

    app_dir = output_dir / "app"
    app_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ROOT / "package.json", app_dir / "package.json")
    shutil.copy2(ROOT / "next.config.mjs", app_dir / "next.config.mjs")

    # Copy `.next` build omitting build cache & any partial standalone folder
    shutil.copytree(
        next_dir,
        app_dir / ".next",
        ignore=shutil.ignore_patterns("cache", "standalone"),
    )

    prod_pkg_count = stage_prod_node_modules(app_dir)

    pub_dir = app_dir / "public"
    shutil.copytree(ROOT / "public" / "basemap", pub_dir / "basemap")
    shutil.copytree(ROOT / "public" / "brand", pub_dir / "brand")
    shutil.copytree(ROOT / "public" / "fonts", pub_dir / "fonts")
    shutil.copytree(ROOT / "public" / "imagery", pub_dir / "imagery")
    ds_summary = stage_active_snapshot(
        ROOT / "public" / "datasets",
        ROOT / "src" / "lib" / "data" / "version.ts",
        pub_dir / "datasets",
    )
    active_version = str(ds_summary["active_version"])

    tmpl_dir = ROOT / "scripts" / "release" / "templates"
    shutil.copy2(tmpl_dir / "START_SMR.bat", output_dir / "START_SMR.bat")
    shutil.copy2(tmpl_dir / "STOP_SMR.bat", output_dir / "STOP_SMR.bat")
    shutil.copy2(tmpl_dir / "README.md", output_dir / "README.md")

    docs_out = output_dir / "docs"
    shutil.copytree(ROOT / "docs" / "release-kit", docs_out)

    rev_out = output_dir / "release-review"
    rev_out.mkdir(parents=True, exist_ok=True)
    ux7_dir = ROOT / "review-screenshots" / "ux7-rc2-1"
    ux7_assets = (
        "ux7_rc2_1_contact_sheet.png",
        "ux7_rc2_1_walkthrough.webm",
        "01-rc2-1-landing-mobile-390.png",
        "02-rc2-1-peta-pmtiles-1440.png",
        "03-rc2-1-peta-mobile-390.png",
        "04-rc2-1-verifikasi-1440.png",
        "05-rc2-1-verifikasi-mobile-390.png",
        "06-rc2-1-landing-1440.png",
    )
    for fname in ux7_assets:
        src_asset = ux7_dir / fname
        if not src_asset.is_file():
            raise FileNotFoundError(f"Missing RC2.1 visual artifact: {src_asset}")
        shutil.copy2(src_asset, rev_out / fname)
    reused_sheets = (
        ROOT / "review-screenshots" / "ux4" / "09_contact_sheet_ux4.png",
        ROOT / "review-screenshots" / "ux5" / "12-ux5-contact-sheet.png",
        ROOT / "review-screenshots" / "ux6" / "09-ux6-contact-sheet.png",
    )
    for sheet in reused_sheets:
        if sheet.is_file():
            shutil.copy2(sheet, rev_out / sheet.name)
    shutil.copy2(docs_out / "SCIENTIFIC_EVIDENCE_MATRIX.md", rev_out / "SCIENTIFIC_EVIDENCE_MATRIX.md")
    shutil.copy2(docs_out / "DEMO_RUNBOOK.md", rev_out / "DEMO_RUNBOOK.md")
    shutil.copy2(tmpl_dir / "BACKUP_DEMO_OFFLINE.md", rev_out / "BACKUP_DEMO_OFFLINE.md")

    hygiene = verify_release_hygiene(output_dir, active_version)
    entries = hygiene["file_entries"]
    total_bytes = sum(int(e["bytes"]) for e in entries)

    checksums_lines = [f"{e['sha256']}  {e['path']}" for e in entries]
    checksums_path = output_dir / "CHECKSUMS.sha256"
    checksums_path.write_text("\n".join(checksums_lines) + "\n", encoding="utf-8")

    manifest_payload = {
        "release_name": release_name,
        "git_head_base": git_short_head(),
        "active_dataset_version": active_version,
        "archived_snapshots_included": [],
        "runtime_architecture": "nextjs_15_pruned_prod_runtime_no_symlinks",
        "prod_node_packages_copied": prod_pkg_count,
        "node_prerequisite": ">=22.0.0",
        "bind_policy": "127.0.0.1 (local controlled demonstration only)",
        "total_files_checksummed": len(entries),
        "total_bytes": total_bytes,
        "total_mb": round(total_bytes / (1024 * 1024), 2),
        "checksums_sha256": sha256_file(checksums_path),
        "dataset_files_verified": hygiene["dataset_files_verified"],
        "mobile_hero_derivative": {
            "path": "app/public/imagery/s2_2026_rgb_mobile.webp",
            "dimensions": hero_check["dimensions"],
            "sha256": hero_check["output_sha256"],
        },
        "basemap_pmtiles": {
            "path": "app/public/basemap/teluk-pakedai.pmtiles",
            "bytes": hygiene["basemap_pmtiles_bytes"],
            "sha256": hygiene["basemap_pmtiles_sha256"],
            "license": "OpenStreetMap ODbL 1.0 + Protomaps BSD-3-Clause",
        },
        "esri_online_basemaps": "DISABLED_IN_RC2_CONTROLLED_RELEASE",
        "prototype_routes": "DISABLED_404_IN_RC2",
        "maplibre_worker_bytes": hygiene["maplibre_worker_bytes"],
        "symlinks_count": hygiene["symlinks_count"],
        "cross_device_physical_test": "UNTESTED_SINGLE_HOST_ONLY",
        "scientific_hold_gates": {
            "independent_validation": "HOLD",
            "intervention_authorized": "0 / 792 NOT_AUTHORIZED",
        },
        "public_deployment_status": "BLOCKED pending BIG/RBI redistribution permissions and GEOSAC 2027 originality clearance",
    }
    (output_dir / "RELEASE_MANIFEST.json").write_text(
        json.dumps(manifest_payload, indent=2),
        encoding="utf-8",
    )
    return manifest_payload


def main() -> int:
    parser = argparse.ArgumentParser(description="Build portable local SMR release package.")
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=ROOT / "dist" / DEFAULT_RELEASE_NAME,
        help="Destination directory for portable release.",
    )
    parser.add_argument(
        "--release-name",
        type=str,
        default=DEFAULT_RELEASE_NAME,
        help="Versioned release identifier.",
    )
    args = parser.parse_args()
    manifest = build_release(args.output_dir.resolve(), args.release_name)
    print(json.dumps(manifest, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
