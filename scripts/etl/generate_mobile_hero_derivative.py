"""Generate and independently verify the responsive mobile WebP hero derivative.

Reads `public/datasets/research-snapshot-2026-11-27-r2/imagery/s2_2026_rgb.webp`
(776x1613) and resizes via LANCZOS to 360px wide at
`public/imagery/s2_2026_rgb_mobile.webp` without mutating any versioned
dataset snapshot or manifest checksum.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ACTIVE_VERSION = "research-snapshot-2026-11-27-r2"
TARGET_WIDTH = 360
WEBP_QUALITY = 82
WEBP_METHOD = 6


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def build_derivative_bytes(src_webp: Path) -> tuple[bytes, tuple[int, int], tuple[int, int]]:
    with Image.open(src_webp) as im:
        im = im.convert("RGBA")
        src_size = im.size
        target_h = max(1, round(src_size[1] * (TARGET_WIDTH / src_size[0])))
        resized = im.resize((TARGET_WIDTH, target_h), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        resized.save(buf, format="WEBP", quality=WEBP_QUALITY, method=WEBP_METHOD)
        return buf.getvalue(), src_size, (TARGET_WIDTH, target_h)


def verify_derivative(src_webp: Path, dst_webp: Path) -> dict[str, object]:
    if not src_webp.is_file():
        raise FileNotFoundError(f"Missing active snapshot hero imagery: {src_webp}")
    if not dst_webp.is_file():
        raise FileNotFoundError(f"Missing generated mobile hero derivative: {dst_webp}")

    expected_bytes, src_size, target_size = build_derivative_bytes(src_webp)
    actual_bytes = dst_webp.read_bytes()
    src_hash = sha256_file(src_webp)
    out_hash = sha256_bytes(actual_bytes)
    regen_hash = sha256_bytes(expected_bytes)

    with Image.open(dst_webp) as out_im:
        out_format = out_im.format
        out_mode = out_im.mode
        out_dims = out_im.size

    assert src_size == (776, 1613), f"Unexpected source dims: {src_size}"
    assert out_format == "WEBP", f"Unexpected output format: {out_format}"
    assert out_mode == "RGBA", f"Unexpected output mode: {out_mode}"
    assert out_dims == target_size == (360, 748), f"Unexpected output dims: {out_dims}"
    assert out_hash == regen_hash, (
        f"Deterministic regeneration mismatch: actual={out_hash} expected={regen_hash}"
    )

    return {
        "verified": True,
        "source": str(src_webp.relative_to(ROOT)),
        "source_dimensions": list(src_size),
        "source_sha256": src_hash,
        "mobile_webp": str(dst_webp.relative_to(ROOT)),
        "dimensions": list(out_dims),
        "format": out_format,
        "mode": out_mode,
        "bytes": len(actual_bytes),
        "output_sha256": out_hash,
        "params": {
            "resampling": "LANCZOS",
            "format": "WEBP",
            "quality": WEBP_QUALITY,
            "method": WEBP_METHOD,
            "target_width": TARGET_WIDTH,
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate or verify the mobile hero WebP derivative."
    )
    parser.add_argument(
        "--verify",
        action="store_true",
        help="Verify source hash, dimensions, generation parameters, and output SHA-256 without modifying files.",
    )
    args = parser.parse_args()

    src_webp = ROOT / "public" / "datasets" / ACTIVE_VERSION / "imagery" / "s2_2026_rgb.webp"
    dst_webp = ROOT / "public" / "imagery" / "s2_2026_rgb_mobile.webp"

    if args.verify:
        print(json.dumps(verify_derivative(src_webp, dst_webp), indent=2))
        return 0

    dst_webp.parent.mkdir(parents=True, exist_ok=True)
    payload, _, _ = build_derivative_bytes(src_webp)
    dst_webp.write_bytes(payload)
    print(json.dumps(verify_derivative(src_webp, dst_webp), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
