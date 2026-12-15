"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { EvidenceStatus } from "@/components/ui/evidence-status";
import type { VisualCrosscheck44Record } from "@/lib/data/analytical";
import { formatNumberId } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface EvidenceAtlasDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  datasetVersion: string;
  activePage: number;
  totalPages: number;
  allCrosscheckRecords: readonly VisualCrosscheck44Record[];
  selectedUnitId: string | null;
  onChangePage: (page: number) => void;
  onSelectUnit: (unitId: string) => void;
}

function getAtlasImageUrl(page: number, datasetVersion: string): string {
  const padded = String(Math.max(1, Math.min(11, page))).padStart(2, "0");
  return `/datasets/${datasetVersion}/verification/atlas/atlas_${padded}.png`;
}

export function EvidenceAtlasDialog({
  open,
  onOpenChange,
  datasetVersion,
  activePage,
  totalPages,
  allCrosscheckRecords,
  selectedUnitId,
  onChangePage,
  onSelectUnit,
}: EvidenceAtlasDialogProps) {
  const [zoomed, setZoomed] = React.useState(false);

  const pageRecords = React.useMemo(
    () => allCrosscheckRecords.filter((r) => r.atlas_page === activePage),
    [allCrosscheckRecords, activePage]
  );

  const atlasUrl = getAtlasImageUrl(activePage, datasetVersion);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={`Lembar Atlas Bukti Visual ${activePage} dari ${totalPages}`}
        description="Komposit tahunan Sentinel-2 2025 & 2026 (Stage 6B V2) untuk pemeriksaan silang visual deskriptif Stage 6E.5. Tanggal akuisisi tunggal: Belum diketahui (UNKNOWN)."
        className="max-w-5xl"
      >
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-ocean/15 bg-cloud px-3 py-2">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={activePage <= 1}
                onClick={() => onChangePage(Math.max(1, activePage - 1))}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Lembar Sebelumnya</span>
              </Button>
              <span className="font-mono text-support font-semibold text-ink smr-tabular">
                Lembar {activePage} / {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={activePage >= totalPages}
                onClick={() => onChangePage(Math.min(totalPages, activePage + 1))}
              >
                <span>Lembar Berikutnya</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <EvidenceStatus tone="pending" label="Verifikasi Independen: PENDING" />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setZoomed((z) => !z)}
                aria-pressed={zoomed}
              >
                {zoomed ? (
                  <>
                    <ZoomOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sesuaikan Layar</span>
                  </>
                ) : (
                  <>
                    <ZoomIn className="h-4 w-4" aria-hidden="true" />
                    <span>Perbesar 100%</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Atlas Sheet Image */}
          <div
            tabIndex={0}
            role="region"
            aria-label={`Area gulir gambar lembar atlas ${activePage}`}
            className="max-h-[54dvh] overflow-auto rounded-md border border-ocean/20 bg-white p-2 focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-tidal"
          >
            <img
              src={atlasUrl}
              alt={`Lembar atlas bukti visual ${activePage} berisi ${pageRecords.length} unit kajian Stage 6E.5`}
              width={1375}
              height={1175}
              className={cn(
                "mx-auto block rounded-xs",
                zoomed ? "w-[1375px] max-w-none" : "h-auto w-full max-w-[920px]"
              )}
            />
          </div>

          {/* Units listed on this sheet */}
          <div className="space-y-2">
            <h3 className="text-support font-bold text-ink">
              Unit pada Lembar Atlas {activePage} ({pageRecords.length} rekaman):
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {pageRecords.map((rec) => {
                const isSelected = rec.unit_id === selectedUnitId;
                return (
                  <button
                    key={rec.review_id}
                    type="button"
                    onClick={() => onSelectUnit(rec.unit_id)}
                    aria-pressed={isSelected}
                    className={cn(
                      "flex min-h-[44px] flex-col items-start rounded-sm border px-3 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-[2.5px] focus-visible:outline-offset-2 focus-visible:outline-tidal",
                      isSelected
                        ? "border-tidal bg-tidal/10"
                        : "border-ocean/15 bg-white hover:border-ocean/30"
                    )}
                  >
                    <span className="font-mono text-support font-semibold text-ink">
                      {rec.review_id} · {rec.unit_id}
                    </span>
                    <span className="text-[12px] text-ink-secondary">
                      Desa {rec.desa} · Δ Median NDVI{" "}
                      <span className="font-mono font-medium">
                        {formatNumberId(rec.ndvi_median_difference, {
                          minimumFractionDigits: 3,
                          maximumFractionDigits: 3,
                        })}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
