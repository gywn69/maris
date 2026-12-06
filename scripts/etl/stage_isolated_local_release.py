"""Stage and verify an isolated local runtime release bundle of SMR.

Creates a self-contained runtime folder containing ONLY:
  - `.next/` production build output
  - `package.json` & `next.config.mjs`
  - `node_modules/` (junction on Windows or copy)
  - `public/brand/Logo_SMR.png`
  - `public/fonts/*` (WOFF2 + OFL licenses)
  - `public/imagery/s2_2026_rgb_mobile.webp`
  - `public/datasets/dataset_manifest.json` + active snapshot `research-snapshot-2026-11-27-r2/`

Explicitly EXCLUDES archived `research-snapshot-2026-11-27/`, raw `data/`,
`research/`, `src/`, `tests/`, and `docs/`, then verifies every asset checksum
and MapLibre worker build artifact inside the isolated directory.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
from pathlib import Path

from prepare_active_snapshot_dist import stage_active_snapshot

ROOT = Path(__file__).resolve().parents[2]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def link_node_modules(src_nm: Path, dst_nm: Path) -> str:
    if dst_nm.exists():
        return "existing"
    try:
        if os.name == "nt":
            subprocess.run(
                ["cmd", "/c", "mklink", "/J", str(dst_nm), str(src_nm)],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            return "junction"
        os.symlink(src_nm, dst_nm, target_is_directory=True)
        return "symlink"
    except (OSError, subprocess.CalledProcessError):
        return "external_script_resolution"


def verify_isolated_release(release_dir: Path) -> dict[str, object]:
    required_files = [
        release_dir / "package.json",
        release_dir / "next.config.mjs",
        release_dir / ".next" / "BUILD_ID",
        release_dir / "public" / "brand" / "Logo_SMR.png",
        release_dir / "public" / "imagery" / "s2_2026_rgb_mobile.webp",
        release_dir / "public" / "fonts" / "LICENSE-PlusJakartaSans-OFL.txt",
        release_dir / "public" / "fonts" / "LICENSE-IBMPlexMono-OFL.txt",
        release_dir / "public" / "fonts" / "plus-jakarta-sans-latin-400-normal.woff2",
        release_dir / "public" / "fonts" / "plus-jakarta-sans-latin-500-normal.woff2",
        release_dir / "public" / "fonts" / "plus-jakarta-sans-latin-600-normal.woff2",
        release_dir / "public" / "fonts" / "plus-jakarta-sans-latin-700-normal.woff2",
        release_dir / "public" / "fonts" / "ibm-plex-mono-latin-400-normal.woff2",
        release_dir / "public" / "fonts" / "ibm-plex-mono-latin-500-normal.woff2",
        release_dir / "public" / "datasets" / "dataset_manifest.json",
    ]
    missing = [str(p.relative_to(release_dir)) for p in required_files if not p.is_file()]
    if missing:
        raise FileNotFoundError(f"Missing required runtime assets: {missing}")

    # Verify MapLibre worker route was built cleanly inside `.next/server/app`
    worker_built = any(
        p.name == "route.js" and "maplibre-gl-worker" in str(p)
        for p in (release_dir / ".next" / "server" / "app").rglob("route.js")
    )
    if not worker_built:
        raise FileNotFoundError("Missing compiled MapLibre worker route in .next/server/app")

    root_manifest = json.loads(
        (release_dir / "public" / "datasets" / "dataset_manifest.json").read_text(encoding="utf-8")
    )
    active_version = str(root_manifest["dataset_version"])
    snap_dir = release_dir / "public" / "datasets" / active_version
    snap_manifest = json.loads((snap_dir / "dataset_manifest.json").read_text(encoding="utf-8"))
    gen_files = snap_manifest["generated_files"]

    bad_hashes = []
    prefix = f"public/datasets/{active_version}/"
    for entry in gen_files:
        rel = entry["path"][len(prefix) :] if entry["path"].startswith(prefix) else entry["path"]
        target = snap_dir / rel
        if not target.is_file() or sha256_file(target) != entry["sha256"]:
            bad_hashes.append(entry["path"])

    archived_present = [
        p.name for p in (release_dir / "public" / "datasets").iterdir() if p.is_dir() and p.name != active_version
    ]
    forbidden_dev_dirs = [
        name for name in ("data", "research", "src", "tests", "docs") if (release_dir / name).exists()
    ]

    if bad_hashes or archived_present or forbidden_dev_dirs:
        raise AssertionError(
            f"Validation failure: bad_hashes={bad_hashes}, archived={archived_present}, dev_dirs={forbidden_dev_dirs}"
        )

    return {
        "release_dir": str(release_dir),
        "active_version": active_version,
        "dataset_files_verified": len(gen_files),
        "dataset_hash_mismatches": len(bad_hashes),
        "archived_snapshots_present": archived_present,
        "forbidden_source_dirs_present": forbidden_dev_dirs,
        "maplibre_worker_built": worker_built,
        "fonts_and_licenses_verified": 8,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Stage and verify isolated local SMR runtime release.")
    parser.add_argument("--output-dir", type=Path, required=True, help="Target isolated staging directory.")
    args = parser.parse_args()

    out = args.output_dir.resolve()
    next_dir = ROOT / ".next"
    if not (next_dir / "BUILD_ID").is_file():
        raise FileNotFoundError("Missing `.next/BUILD_ID`; run `pnpm run build` before staging release.")

    if out.exists():
        # Remove junction safely before rmtree so workspace node_modules is never touched
        nm = out / "node_modules"
        if nm.exists():
            if os.name == "nt":
                subprocess.run(["cmd", "/c", "rmdir", str(nm)], check=False)
            elif nm.is_symlink():
                nm.unlink()
        shutil.rmtree(out)

    out.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ROOT / "package.json", out / "package.json")
    shutil.copy2(ROOT / "next.config.mjs", out / "next.config.mjs")
    shutil.copytree(next_dir, out / ".next")

    shutil.copytree(ROOT / "public" / "brand", out / "public" / "brand")
    shutil.copytree(ROOT / "public" / "fonts", out / "public" / "fonts")
    shutil.copytree(ROOT / "public" / "imagery", out / "public" / "imagery")

    stage_active_snapshot(ROOT / "public" / "datasets", ROOT / "src" / "lib" / "data" / "version.ts", out / "public" / "datasets")
    nm_mode = link_node_modules(ROOT / "node_modules", out / "node_modules")

    report = verify_isolated_release(out)
    report["node_modules_mode"] = nm_mode
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
