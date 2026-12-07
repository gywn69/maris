import type * as React from "react";

export const ATLAS_SHEET_WIDTH = 1375;
export const ATLAS_SHEET_HEIGHT = 1175;

export type AtlasPanelKey =
  | "s2_2025_rgb"
  | "s2_2026_rgb"
  | "s2_2025_nir"
  | "s2_2026_nir";

export interface AtlasPanelMeta {
  key: AtlasPanelKey;
  x: number;
  w: number;
  year: "2025" | "2026";
  band: "RGB" | "NIR-R-G";
  shortLabel: string;
  labelId: string;
  descriptionId: string;
}

export const ATLAS_ROW_BOUNDS: readonly { y: number; h: number }[] = [
  { y: 119, h: 222 },
  { y: 369, h: 223 },
  { y: 620, h: 222 },
  { y: 870, h: 223 },
];

export const ATLAS_PANEL_META: Record<AtlasPanelKey, AtlasPanelMeta> = {
  s2_2025_rgb: {
    key: "s2_2025_rgb",
    x: 256,
    w: 223,
    year: "2025",
    band: "RGB",
    shortLabel: "2025 RGB",
    labelId: "Sentinel-2 2025 · Warna Asli (RGB)",
    descriptionId: "Komposit tahunan 2025 kanal tampak (Merah-Hijau-Biru, 10 m).",
  },
  s2_2026_rgb: {
    key: "s2_2026_rgb",
    x: 821,
    w: 223,
    year: "2026",
    band: "RGB",
    shortLabel: "2026 RGB",
    labelId: "Sentinel-2 2026 · Warna Asli (RGB)",
    descriptionId: "Komposit tahunan 2026 kanal tampak (Merah-Hijau-Biru, 10 m).",
  },
  s2_2025_nir: {
    key: "s2_2025_nir",
    x: 539,
    w: 222,
    year: "2025",
    band: "NIR-R-G",
    shortLabel: "2025 NIR-R-G",
    labelId: "Sentinel-2 2025 · Inframerah Semu (NIR-R-G)",
    descriptionId: "Komposit tahunan 2025 inframerah dekat-merah-hijau untuk membaca kontras vegetasi.",
  },
  s2_2026_nir: {
    key: "s2_2026_nir",
    x: 1103,
    w: 223,
    year: "2026",
    band: "NIR-R-G",
    shortLabel: "2026 NIR-R-G",
    labelId: "Sentinel-2 2026 · Inframerah Semu (NIR-R-G)",
    descriptionId: "Komposit tahunan 2026 inframerah dekat-merah-hijau untuk pemeriksaan silang visual.",
  },
};

export const FOUR_IMAGE_PAIR_ORDER: readonly AtlasPanelKey[] = [
  "s2_2025_rgb",
  "s2_2026_rgb",
  "s2_2025_nir",
  "s2_2026_nir",
];

/**
 * Verifies exact 1-to-1 correspondence between Stage 6E.5 review ID (R01..R44)
 * and the 4 rows on atlas sheets 1..11. Returns null if unverified.
 */
export function getAtlasRowIndex(
  reviewId: string | null | undefined,
  atlasPage: number
): number | null {
  if (!reviewId || atlasPage < 1 || atlasPage > 11) return null;
  const match = /^R(\d{2})$/.exec(reviewId.trim());
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isInteger(num) || num < 1 || num > 44) return null;
  const expectedPage = Math.floor((num - 1) / 4) + 1;
  if (expectedPage !== atlasPage) return null;
  return (num - 1) % 4;
}

/**
 * Non-destructive CSS crop placement displaying only the exact verified panel
 * from the packaged 1375x1175 Stage 6E.5 atlas PNG without re-encoding or altering pixels.
 */
export function computeCssCropStyle(
  rowIndex: number,
  panelKey: AtlasPanelKey
): {
  aspectRatio: string;
  imgStyle: React.CSSProperties;
} | null {
  const row = ATLAS_ROW_BOUNDS[rowIndex];
  const col = ATLAS_PANEL_META[panelKey];
  if (!row || !col) return null;

  return {
    aspectRatio: `${col.w} / ${row.h}`,
    imgStyle: {
      position: "absolute",
      width: `${((ATLAS_SHEET_WIDTH / col.w) * 100).toFixed(4)}%`,
      height: `${((ATLAS_SHEET_HEIGHT / row.h) * 100).toFixed(4)}%`,
      left: `${(-(col.x / col.w) * 100).toFixed(4)}%`,
      top: `${(-(row.y / row.h) * 100).toFixed(4)}%`,
      maxWidth: "none",
      maxHeight: "none",
    },
  };
}
