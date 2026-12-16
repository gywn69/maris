"use client";

import * as React from "react";
import { Eye, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  ATLAS_PANEL_META,
  computeCssCropStyle,
  FOUR_IMAGE_PAIR_ORDER,
  getAtlasRowIndex,
  type AtlasPanelKey,
} from "@/lib/geo/atlas-crop";
import { cn } from "@/lib/utils";

export interface FourImageEvidenceViewerProps {
  unitId: string;
  reviewId: string | null;
  desa: string;
  atlasPage: number;
  atlasUrl: string;
  imageryPeriod?: string;
  onOpenFullAtlas: () => void;
}

type BandFilterMode = "all" | "rgb" | "nir";

const VIEW_MODE_OPTIONS: ReadonlyArray<{ value: BandFilterMode; label: string }> = [
  { value: "all", label: "Semua (4)" },
  { value: "rgb", label: "RGB" },
  { value: "nir", label: "NIR-R-G" },
];

export function FourImageEvidenceViewer({
  unitId,
  reviewId,
  desa,
  atlasPage,
  atlasUrl,
  imageryPeriod = "Komposit tahunan Sentinel-2 2025 dan 2026 (Stage 6B V2, 10 m)",
  onOpenFullAtlas,
}: FourImageEvidenceViewerProps) {
  const [bandFilter, setBandFilter] = React.useState<BandFilterMode>("all");
  const [zoomModalOpen, setZoomModalOpen] = React.useState(false);
  const [activeZoomPanel, setActiveZoomPanel] = React.useState<AtlasPanelKey>("s2_2025_rgb");
  const [zoomScale, setZoomScale] = React.useState<1 | 1.5 | 2 | 3>(1.5);

  const verifiedRowIndex = React.useMemo(
    () => getAtlasRowIndex(reviewId, atlasPage),
    [reviewId, atlasPage]
  );

  const visiblePanels = React.useMemo(() => {
    if (bandFilter === "rgb") return ["s2_2025_rgb", "s2_2026_rgb"] as const;
    if (bandFilter === "nir") return ["s2_2025_nir", "s2_2026_nir"] as const;
    return FOUR_IMAGE_PAIR_ORDER;
  }, [bandFilter]);

  const openPanelZoom = (key: AtlasPanelKey) => {
    setActiveZoomPanel(key);
    setZoomScale(1.5);
    setZoomModalOpen(true);
  };

  if (verifiedRowIndex === null) {
    return (
      <div className="space-y-3 rounded-md border border-ocean/[0.12] bg-cloud p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-support font-bold text-ink">
              Pratinjau Lembar Atlas Komposit (Halaman {atlasPage})
            </h3>
            <p className="text-[12px] text-ink-secondary">
              Unit ini berada di luar daftar 44 potongan rekaman 6E.5; gunakan lembar atlas asli sebagai rujukan konteks.
            </p>
          </div>
          <Button type="button" variant="primary" size="sm" onClick={onOpenFullAtlas}>
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>Buka Lembar Atlas Penuh</span>
          </Button>
        </div>

        <button
          type="button"
          onClick={onOpenFullAtlas}
          aria-label={`Perbesar lembar atlas ${atlasPage} untuk unit ${unitId}`}
          className="block w-full overflow-hidden rounded-sm border border-ocean/15 bg-white focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal"
        >
          <img
            src={atlasUrl}
            alt={`Pratinjau lembar atlas ${atlasPage} untuk unit ${unitId}`}
            width={1375}
            height={1175}
            className="h-auto w-full object-cover"
          />
        </button>
      </div>
    );
  }

  const activeZoomMeta = ATLAS_PANEL_META[activeZoomPanel];
  const activeZoomCrop = computeCssCropStyle(verifiedRowIndex, activeZoomPanel);

  return (
    <div
      data-testid="four-image-evidence-viewer"
      className="space-y-3 border-t border-ocean/10 pt-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-support font-bold text-ink">
            5. Perbandingan 4 Citra Sentinel-2 10 m ({reviewId} · Atlas #{atlasPage})
          </h3>
          <p className="text-[12px] text-ink-secondary">
            Potongan non-destruktif dari lembar atlas asli untuk {unitId}. Ketuk panel mana pun untuk memperbesar.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenFullAtlas}
          className="min-h-[44px] shrink-0 whitespace-nowrap"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sr-only">Buka lembar atlas penuh </span>
          <span>Atlas #{atlasPage}</span>
        </Button>
      </div>

      <div
        role="radiogroup"
        aria-label="Pilih kombinasi band dan tahun citra"
        className="grid grid-cols-3 gap-1 rounded-md border border-ocean/14 bg-cloud/80 p-1"
      >
        {VIEW_MODE_OPTIONS.map((opt) => {
          const active = opt.value === bandFilter;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setBandFilter(opt.value)}
              className={cn(
                "flex min-h-[44px] items-center justify-center rounded-sm px-2 py-1.5 text-[12px] font-semibold transition-colors focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal sm:text-support",
                active
                  ? "bg-tidal text-white shadow-sm"
                  : "text-ink-secondary hover:bg-white/75 hover:text-ink"
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Maximized 2-column responsive image comparison grid */}
      <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
        {visiblePanels.map((panelKey) => {
          const meta = ATLAS_PANEL_META[panelKey];
          const crop = computeCssCropStyle(verifiedRowIndex, panelKey);
          if (!crop) return null;

          return (
            <div
              key={panelKey}
              className="group relative overflow-hidden rounded-sm border border-ocean/15 bg-[#DCEBE7]"
            >
              <button
                type="button"
                onClick={() => openPanelZoom(panelKey)}
                aria-label={`Perbesar ${meta.labelId}`}
                className="relative block w-full overflow-hidden focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-[-2px] focus-visible:outline-tidal"
                style={{ aspectRatio: crop.aspectRatio }}
              >
                <img
                  src={atlasUrl}
                  alt={`${meta.labelId} untuk unit ${unitId} (${reviewId}, lembar atlas ${atlasPage})`}
                  width={1375}
                  height={1175}
                  style={crop.imgStyle}
                  className="select-none"
                />
              </button>

              <div className="pointer-events-none absolute inset-x-1.5 top-1.5 flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1 rounded-xs bg-[#102F3A]/85 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-white backdrop-blur-xs">
                  <span>{meta.year}</span>
                  <span>{meta.band}</span>
                </span>
                <button
                  type="button"
                  onClick={() => openPanelZoom(panelKey)}
                  aria-label={`Perbesar citra ${meta.labelId} untuk ${unitId}`}
                  className="pointer-events-auto inline-flex h-9 w-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-xs bg-white/90 text-tidal-deep shadow-xs hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Explicit overlay legend & non-validation disclosure */}
      <div className="space-y-1.5 pt-1 text-[11.5px] text-ink-secondary">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-ink">Simbol panel asli:</span>
          <span className="inline-flex items-center gap-1" title="Kode lapisan: lbs_big">
            <span className="inline-block h-1 w-3 bg-[#00E5FF]" aria-hidden="true" />
            <span>Lahan baku sawah</span>
          </span>
          <span className="inline-flex items-center gap-1" title="Kode lapisan: tambak_rbi">
            <span className="inline-block h-1 w-3 bg-[#F4B942]" aria-hidden="true" />
            <span>Tambak</span>
          </span>
          <span className="inline-flex items-center gap-1" title="Kode lapisan: perkebunan_rbi">
            <span className="inline-block h-1 w-3 bg-[#E040FB]" aria-hidden="true" />
            <span>Perkebunan</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 border border-ink/40 bg-white" aria-hidden="true" />
            <span>Batas unit 300 m (konteks 540 m)</span>
          </span>
        </div>
        <p>
          {imageryPeriod}. Abu-abu = piksel tidak valid.{" "}
          <strong className="text-ink">
            Pemeriksaan silang visual komposit tahunan bukan validasi ekologi independen.
          </strong>
        </p>
      </div>

      {/* Focused Single-Panel Zoom Lightbox */}
      <Dialog open={zoomModalOpen} onOpenChange={setZoomModalOpen}>
        <DialogContent
          title={`${activeZoomMeta.labelId} · ${unitId}`}
          description={`Desa ${desa} (${reviewId}, Lembar Atlas ${atlasPage} dari 11). Potongan non-destruktif dari komposit Sentinel-2 10 m (Stage 6B V2).`}
          className="max-w-3xl"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-ocean/15 bg-cloud p-2.5">
              <div className="flex flex-wrap gap-1">
                {FOUR_IMAGE_PAIR_ORDER.map((k) => {
                  const m = ATLAS_PANEL_META[k];
                  const active = k === activeZoomPanel;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setActiveZoomPanel(k)}
                      aria-pressed={active}
                      className={cn(
                        "min-h-[34px] rounded-xs px-2.5 py-1 font-mono text-[12px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal",
                        active
                          ? "bg-tidal text-white"
                          : "bg-white text-ink-secondary hover:text-ink"
                      )}
                    >
                      {m.shortLabel}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1">
                {([1, 1.5, 2, 3] as const).map((factor) => (
                  <button
                    key={factor}
                    type="button"
                    onClick={() => setZoomScale(factor)}
                    aria-pressed={zoomScale === factor}
                    aria-label={`Perbesaran ${factor} kali`}
                    className={cn(
                      "inline-flex min-h-[34px] items-center gap-1 rounded-xs border px-2 py-1 font-mono text-[12px] font-semibold",
                      zoomScale === factor
                        ? "border-tidal bg-tidal text-white"
                        : "border-ocean/15 bg-white text-ink hover:border-tidal"
                    )}
                  >
                    {factor > 1 ? (
                      <ZoomIn className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <ZoomOut className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{factor}x</span>
                  </button>
                ))}
              </div>
            </div>

            {activeZoomCrop ? (
              <div
                tabIndex={0}
                role="region"
                aria-label={`Tampilan diperbesar ${activeZoomMeta.labelId}`}
                className="flex max-h-[58dvh] items-center justify-center overflow-auto rounded-md border border-ocean/20 bg-[#102F3A]/5 p-4 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-tidal"
              >
                <div
                  className="relative shrink-0 overflow-hidden rounded-xs border border-ocean/20 bg-white shadow-glass-sm"
                  style={{
                    width: `${Math.round(300 * zoomScale)}px`,
                    aspectRatio: activeZoomCrop.aspectRatio,
                  }}
                >
                  <img
                    src={atlasUrl}
                    alt={`${activeZoomMeta.labelId} diperbesar ${zoomScale}x untuk ${unitId}`}
                    width={1375}
                    height={1175}
                    style={activeZoomCrop.imgStyle}
                    className="select-none"
                  />
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ocean/10 pt-3 text-[12px] text-ink-secondary">
              <span>{activeZoomMeta.descriptionId}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setZoomModalOpen(false);
                  onOpenFullAtlas();
                }}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Buka Lembar Atlas Penuh (#{atlasPage})</span>
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
