"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { formatAreaHa, formatNumberId } from "@/lib/formatters";
import {
  MODEL_LABELS_ID,
  SCREENING_CATEGORIES,
  type ScreeningCategory,
  type ScreeningModel,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";

export interface FallbackUnitRow {
  unit_id: string;
  desa: string;
  area_ha: number;
  adequate: boolean;
  GMW23: ScreeningCategory;
  CGMD23: ScreeningCategory;
  SMR23: ScreeningCategory;
  verification_priority?: string;
}

export interface NoWebglFallbackProps {
  reason: "webgl_unsupported" | "user_selected";
  units: readonly FallbackUnitRow[];
  model: ScreeningModel;
  scale: number;
  selectedUnitId: string | null;
  loading?: boolean;
  imageryPreviewUrl?: string;
  errorDetail?: string | null;
  onSelectUnit: (unitId: string) => void;
  onResetFilters: () => void;
  onExitFallback?: () => void;
  onRetryMap?: () => void;
}

const PAGE_SIZE = 25;

const ORDERED_CATEGORIES: readonly ScreeningCategory[] = [
  "ASSET_REVIEW",
  "HABITAT_REVIEW",
  "WEAK_REVIEW",
  "INSUFFICIENT",
  "NO_SIGNAL",
];

export function NoWebglFallback({
  reason,
  units,
  model,
  scale,
  selectedUnitId,
  loading = false,
  imageryPreviewUrl = "/datasets/research-snapshot-2026-11-27-r2/imagery/s2_2026_rgb_mobile.webp",
  errorDetail,
  onSelectUnit,
  onResetFilters,
  onExitFallback,
  onRetryMap,
}: NoWebglFallbackProps) {
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    setPage(1);
  }, [units.length, model, scale]);

  const categoryCounts = React.useMemo(() => {
    const counts: Record<ScreeningCategory, number> = {
      ASSET_REVIEW: 0,
      HABITAT_REVIEW: 0,
      WEAK_REVIEW: 0,
      INSUFFICIENT: 0,
      NO_SIGNAL: 0,
    };
    for (const u of units) {
      counts[u[model]] = (counts[u[model]] ?? 0) + 1;
    }
    return counts;
  }, [units, model]);

  const totalPages = Math.max(1, Math.ceil(units.length / PAGE_SIZE));
  const slice = units.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div
      data-testid="no-webgl-fallback"
      className="pointer-events-auto mx-auto w-full"
    >
      <section className="space-y-4 rounded-xl border border-ocean/15 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ocean/15 pb-3.5">
          <div className="min-w-0 flex-1">
            <span className="text-support font-semibold text-tidal-deep">
              {reason === "webgl_unsupported"
                ? "Fallback Aksesibel · WebGL Tidak Didukung pada Perangkat Ini"
                : "Mode Daftar Tabel Aksesibel (Alternatif Non-WebGL)"}
            </span>
            <h2 className="mt-0.5 text-panel font-bold text-ink">
              Daftar Petak Analisis Spasial ({scale} m · {MODEL_LABELS_ID[model].label})
            </h2>
            <p className="mt-1 text-support text-ink-secondary">
              {loading
                ? "Sedang memuat daftar petak analisis dan ringkasan wilayah kajian..."
                : `Menampilkan ${formatNumberId(units.length)} petak sesuai filter aktif. Pilih baris mana pun untuk membuka detail lokasi, citra, dan ekspor data.`}
            </p>
            {errorDetail ? (
              <p className="mt-1 text-caption text-[#732424]">
                Catatan teknis peramban: {errorDetail}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {reason === "webgl_unsupported" && onRetryMap ? (
              <Button variant="outline" size="sm" onClick={onRetryMap}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Coba Muat Ulang Peta</span>
              </Button>
            ) : null}
            {reason === "user_selected" && onExitFallback ? (
              <Button variant="outline" size="sm" onClick={onExitFallback}>
                Kembali ke Peta Interaktif
              </Button>
            ) : null}
          </div>
        </div>

        {/* Lightweight Authorized Geographic Overview */}
        <div className="grid grid-cols-1 gap-4 rounded-lg border border-ocean/12 bg-cloud/85 p-3.5 sm:grid-cols-[140px_1fr] sm:items-center">
          <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-md bg-[#0E2730] p-2">
            <img
              src={imageryPreviewUrl}
              alt="Pratinjau geografis komposit Sentinel-2 2026 wilayah Teluk Pakedai"
              width={360}
              height={748}
              className="h-28 w-auto object-contain"
            />
            <span className="mt-1 text-[11px] font-medium text-[#CFE3DC]">
              Tanjung Bunga · Kuala Karang
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="text-caption font-semibold text-ink-secondary">
              Ringkasan distribusi kategori aktif ({MODEL_LABELS_ID[model].label}):
            </div>
            {loading ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ORDERED_CATEGORIES.map((cat) => (
                  <div key={cat} className="smr-v2-skeleton h-8 rounded-xs" />
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {ORDERED_CATEGORIES.map((cat) => {
                  const meta = SCREENING_CATEGORIES[cat];
                  return (
                    <span
                      key={cat}
                      className="inline-flex items-center gap-1.5 rounded-full border border-ocean/12 bg-white px-2.5 py-1 text-caption font-medium text-ink smr-tabular"
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: meta.swatchHex }}
                        className="h-2.5 w-2.5 rounded-[2px] border border-ocean/25"
                      />
                      <span>{meta.shortLabelId}:</span>
                      <strong className="font-bold">{formatNumberId(categoryCounts[cat])}</strong>
                    </span>
                  );
                })}
              </div>
            )}
            <p className="text-caption leading-relaxed text-ink-muted">
              Komposit Sentinel-2 10 m disajikan sebagai orientasi geografis ketika kanvas WebGL tidak aktif. Seluruh data lokasi tetap dapat diakses dari tabel di bawah ini.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="space-y-2" aria-busy="true" aria-label="Memuat tabel petak analisis">
            <div className="smr-v2-skeleton h-10 w-full rounded-sm" />
            <div className="smr-v2-skeleton h-10 w-full rounded-sm" />
            <div className="smr-v2-skeleton h-10 w-full rounded-sm" />
          </div>
        ) : units.length === 0 ? (
          <EmptyState
            title="Tidak ada unit sesuai filter"
            description="Kombinasi desa, kategori, atau kata kunci pencarian tidak menemukan unit spasial."
            actionLabel="Atur Ulang Filter"
            onAction={onResetFilters}
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-md border border-ocean/15 bg-white">
              <table className="w-full border-collapse text-left text-support">
                <thead>
                  <tr className="border-b border-ocean/15 bg-cloud text-ink">
                    <th scope="col" className="px-3 py-2.5 font-bold">
                      ID Unit
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-bold">
                      Desa
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-bold">
                      Luas Unit
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-bold">
                      Kategori ({MODEL_LABELS_ID[model].label})
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-bold">
                      Data Cukup
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-bold">
                      Tindakan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ocean/10">
                  {slice.map((u) => {
                    const cat = u[model];
                    const meta = SCREENING_CATEGORIES[cat];
                    const isSelected = u.unit_id === selectedUnitId;
                    return (
                      <tr
                        key={u.unit_id}
                        className={cn(
                          isSelected ? "bg-tidal/12 font-semibold" : "hover:bg-cloud/70"
                        )}
                      >
                        <td className="px-3 py-2 font-mono text-ink">{u.unit_id}</td>
                        <td className="px-3 py-2 text-ink">{u.desa}</td>
                        <td className="px-3 py-2 font-mono text-ink smr-tabular">
                          {formatAreaHa(u.area_ha)}
                        </td>
                        <td className="px-3 py-2 text-ink">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              aria-hidden="true"
                              style={{ backgroundColor: meta.swatchHex }}
                              className="inline-block h-2.5 w-2.5 rounded-[2px] border border-ocean/25"
                            />
                            <span>{meta.labelId}</span>
                          </span>
                        </td>
                        <td className="px-3 py-2 text-ink-secondary">
                          {u.adequate ? "Memenuhi" : "Belum cukup"}
                        </td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => onSelectUnit(u.unit_id)}
                            className="min-h-[44px] cursor-pointer rounded-xs border border-tidal px-3 py-1 font-semibold text-tidal-deep hover:bg-tidal hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal sm:min-h-[38px]"
                          >
                            {isSelected ? "Sedang Dibuka" : "Pilih Unit"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-support">
              <span className="text-ink-secondary">
                Halaman <strong className="font-mono text-ink">{page}</strong> dari{" "}
                <strong className="font-mono text-ink">{totalPages}</strong>
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
