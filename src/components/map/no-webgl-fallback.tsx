"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { GlassSurface } from "@/components/ui/glass-surface";
import { EmptyState } from "@/components/ui/states";
import { formatAreaHa, formatNumberId } from "@/lib/formatters";
import {
  MODEL_LABELS_ID,
  SCREENING_CATEGORIES,
  type ScreeningCategory,
  type ScreeningModel,
} from "@/lib/schemas";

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
  onSelectUnit: (unitId: string) => void;
  onResetFilters: () => void;
  onExitFallback?: () => void;
}

const PAGE_SIZE = 25;

export function NoWebglFallback({
  reason,
  units,
  model,
  scale,
  selectedUnitId,
  onSelectUnit,
  onResetFilters,
  onExitFallback,
}: NoWebglFallbackProps) {
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    setPage(1);
  }, [units.length, model, scale]);

  const totalPages = Math.max(1, Math.ceil(units.length / PAGE_SIZE));
  const slice = units.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div
      data-testid="no-webgl-fallback"
      className="pointer-events-auto mx-auto w-full max-w-4xl py-2"
    >
      <GlassSurface variant="inspector" radius="lg" padded className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ocean/15 pb-3">
          <div>
            <span className="text-support font-semibold text-tidal-deep">
              {reason === "webgl_unsupported"
                ? "Fallback Aksesibel · WebGL Tidak Tersedia pada Perangkat Ini"
                : "Mode Daftar Tabel Aksesibel (Alternatif Non-WebGL)"}
            </span>
            <h2 className="mt-0.5 text-panel font-bold text-ink">
              Daftar Unit Keputusan Spasial ({scale} m · {MODEL_LABELS_ID[model].label})
            </h2>
            <p className="mt-1 text-support text-ink-secondary">
              Menampilkan {formatNumberId(units.length)} unit sesuai filter aktif. Pilih baris mana pun untuk membuka Detail Lokasi dan bukti lengkap.
            </p>
          </div>
          {reason === "user_selected" && onExitFallback ? (
            <Button variant="outline" size="sm" onClick={onExitFallback}>
              Kembali ke Peta WebGL
            </Button>
          ) : null}
        </div>

        {units.length === 0 ? (
          <EmptyState
            title="Tidak ada unit sesuai filter"
            description="Kombinasi desa, kategori, atau kata kunci pencarian tidak menemukan unit spasial."
            actionLabel="Atur Ulang Filter"
            onAction={onResetFilters}
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-md border border-ocean/15 bg-white/92">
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
                        className={
                          isSelected ? "bg-tidal/12 font-semibold" : "hover:bg-cloud/70"
                        }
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
                            className="min-h-[36px] rounded-xs border border-tidal px-2.5 py-1 font-semibold text-tidal-deep hover:bg-tidal hover:text-white"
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
      </GlassSurface>
    </div>
  );
}
