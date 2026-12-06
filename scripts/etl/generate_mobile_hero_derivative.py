"""Generate responsive mobile WebP hero derivative for landing page performance.

Reads `public/datasets/research-snapshot-2026-11-27-r2/imagery/s2_2026_rgb.webp`
(776x1613) and resizes cleanly via LANCZOS to 360px wide at
`public/imagery/s2_2026_rgb_mobile.webp` without mutating any versioned
dataset snapshot or manifest checksum.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ACTIVE_VERSION = "research-snapshot-2026-11-27-r2"
TARGET_WIDTH = 360


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> int:
    src_webp = ROOT / "public" / "datasets" / ACTIVE_VERSION / "imagery" / "s2_2026_rgb.webp"
    dst_webp = ROOT / "public" / "imagery" / "s2_2026_rgb_mobile.webp"
    dst_webp.parent.mkdir(parents=True, exist_ok=True)

    if not src_webp.is_file():
        raise FileNotFoundError(f"Missing active snapshot hero imagery: {src_webp}")

    with Image.open(src_webp) as im:
        im = im.convert("RGBA")
        w, h = im.size
        target_h = max(1, round(h * (TARGET_WIDTH / w)))
        resized = im.resize((TARGET_WIDTH, target_h), Image.Resampling.LANCZOS)
        resized.save(dst_webp, format="WEBP", quality=82, method=6)

    print(
        json.dumps(
            {
                "source": str(src_webp.relative_to(ROOT)),
                "mobile_webp": str(dst_webp.relative_to(ROOT)),
                "dimensions": [TARGET_WIDTH, target_h],
                "bytes": dst_webp.stat().st_size,
                "sha256": sha256_file(dst_webp),
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
