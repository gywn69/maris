"""Prepare an active-snapshot-only public dataset bundle for future deployment.

Preserves historical snapshots in `public/datasets/` as immutable archives while
copying or dry-run verifying only the active snapshot referenced by
`src/lib/data/version.ts` and `public/datasets/dataset_manifest.json`.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
from pathlib import Path


def resolve_active_version(datasets_root: Path, version_ts: Path) -> str:
    if version_ts.exists():
        text = version_ts.read_text(encoding="utf-8")
        match = re.search(r'DEFAULT_DATASET_VERSION\s*=\s*"([^"]+)"', text)
        if match:
            return match.group(1)
    root_manifest = datasets_root / "dataset_manifest.json"
    if root_manifest.exists():
        data = json.loads(root_manifest.read_text(encoding="utf-8"))
        return str(data["dataset_version"])
    raise FileNotFoundError("Could not determine active dataset version from version.ts or dataset_manifest.json")


def inspect_active_snapshot(datasets_root: Path, version_ts: Path) -> dict[str, object]:
    active_version = resolve_active_version(datasets_root, version_ts)
    active_dir = datasets_root / active_version
    manifest_path = active_dir / "dataset_manifest.json"
    if not manifest_path.exists():
        raise FileNotFoundError(f"Missing dataset_manifest.json in {active_dir}")

    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("dataset_version") != active_version:
        raise ValueError(
            f"Manifest version mismatch: {manifest.get('dataset_version')} != {active_version}"
        )

    all_snapshots = sorted([p.name for p in datasets_root.iterdir() if p.is_dir()])
    archived_snapshots = [name for name in all_snapshots if name != active_version]

    active_files = [p for p in active_dir.rglob("*") if p.is_file()]
    active_bytes = sum(p.stat().st_size for p in active_files)

    archive_files = 0
    archive_bytes = 0
    for arch in archived_snapshots:
        for p in (datasets_root / arch).rglob("*"):
            if p.is_file():
                archive_files += 1
                archive_bytes += p.stat().st_size

    return {
        "active_version": active_version,
        "archived_snapshots_preserved": archived_snapshots,
        "active_files": len(active_files),
        "active_bytes": active_bytes,
        "active_mb": round(active_bytes / (1024 * 1024), 2),
        "archive_files_excluded": archive_files,
        "archive_mb_excluded": round(archive_bytes / (1024 * 1024), 2),
    }


def stage_active_snapshot(datasets_root: Path, version_ts: Path, output_dir: Path) -> dict[str, object]:
    summary = inspect_active_snapshot(datasets_root, version_ts)
    active_version = str(summary["active_version"])
    src_dir = datasets_root / active_version
    dst_dir = output_dir / active_version

    if output_dir.exists():
        shutil.rmtree(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    root_manifest = datasets_root / "dataset_manifest.json"
    if root_manifest.exists():
        shutil.copy2(root_manifest, output_dir / "dataset_manifest.json")
    shutil.copytree(src_dir, dst_dir)

    summary["staged_output_dir"] = str(output_dir)
    return summary


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Stage active SMR dataset snapshot without immutable historical archives."
    )
    parser.add_argument(
        "--datasets-root",
        type=Path,
        default=Path("public/datasets"),
        help="Root directory containing versioned public dataset snapshots.",
    )
    parser.add_argument(
        "--version-ts",
        type=Path,
        default=Path("src/lib/data/version.ts"),
        help="Source TypeScript file exporting DEFAULT_DATASET_VERSION.",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=None,
        help="Target staging directory for active-snapshot-only distribution.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Verify active pointer, manifest, and excluded archives without copying files.",
    )
    args = parser.parse_args()

    if args.dry_run or args.output_dir is None:
        result = inspect_active_snapshot(args.datasets_root, args.version_ts)
        result["mode"] = "dry_run"
    else:
        result = stage_active_snapshot(args.datasets_root, args.version_ts, args.output_dir)
        result["mode"] = "staged"

    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
