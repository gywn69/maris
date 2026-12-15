import * as React from "react";
import { formatNumberId } from "@/lib/formatters";

export interface NdviObservationCardProps {
  unitId: string;
  reviewId: string;
  ndviMedian2025: number;
  ndviMedian2026: number;
  ndviMedianDifference: number;
  ndviMean26Stage6d: number;
  ndviDeltaMeanStage6d: number;
  commonValidPx: number;
  unitPixelCenters: number;
}

function toChartX(val: number): number {
  const clamped = Math.max(-0.2, Math.min(1.0, val));
  // Map [-0.2, 1.0] -> [32, 328]
  return 32 + ((clamped + 0.2) / 1.2) * 296;
}

/**
 * Displays two discrete annual composite NDVI median observations (2025 vs 2026,
 * Stage 6E.5) cleanly separated from Stage 6D unit mean NDVI, without implying
 * continuous monitoring or confirmed mangrove loss.
 */
export function NdviObservationCard({
  unitId,
  reviewId,
  ndviMedian2025,
  ndviMedian2026,
  ndviMedianDifference,
  ndviMean26Stage6d,
  ndviDeltaMeanStage6d,
  commonValidPx,
  unitPixelCenters,
}: NdviObservationCardProps) {
  const x2025 = toChartX(ndviMedian2025);
  const x2026 = toChartX(ndviMedian2026);
  const xZero = toChartX(0);

  return (
    <div
      data-testid="ndvi-observation-card"
      className="space-y-3 rounded-md border border-ocean/[0.12] bg-white p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-support font-bold text-ink">
          6. Perbandingan NDVI Komposit Tahunan ({reviewId})
        </h3>
        <span className="font-mono text-[11.5px] text-ink-secondary smr-tabular">
          {formatNumberId(commonValidPx)} / {formatNumberId(unitPixelCenters)} piksel valid bersama
        </span>
      </div>

      {/* Two-point discrete annual observation SVG chart (no continuous trend line) */}
      <div className="rounded-sm border border-ocean/10 bg-cloud p-3">
        <svg
          viewBox="0 0 360 94"
          role="img"
          aria-label={`Dua pengamatan komposit tahunan median NDVI Stage 6E.5 untuk ${unitId}: tahun 2025 sebesar ${formatNumberId(ndviMedian2025, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} dan tahun 2026 sebesar ${formatNumberId(ndviMedian2026, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}`}
          className="h-auto w-full max-w-[440px]"
        >
          {/* Baseline scale ticks */}
          <line x1="32" y1="68" x2="328" y2="68" stroke="#102F3A" strokeOpacity="0.2" strokeWidth="1" />
          {[0, 0.25, 0.5, 0.75, 1.0].map((tick) => {
            const tx = toChartX(tick);
            return (
              <g key={tick}>
                <line x1={tx} y1="65" x2={tx} y2="71" stroke="#102F3A" strokeOpacity="0.35" strokeWidth="1" />
                <text x={tx} y="84" textAnchor="middle" fontSize="9.5" fill="#3A5C66" fontFamily="monospace">
                  {formatNumberId(tick, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </text>
              </g>
            );
          })}
          <line x1={xZero} y1="16" x2={xZero} y2="68" stroke="#102F3A" strokeOpacity="0.18" strokeDasharray="2 2" />

          {/* Discrete interval connector (dashed difference indicator, not a continuous curve) */}
          <line
            x1={x2025}
            y1="26"
            x2={x2026}
            y2="46"
            stroke="#8F6414"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />

          {/* 2025 Annual Composite Point */}
          <line x1={x2025} y1="26" x2={x2025} y2="68" stroke="#2D806C" strokeOpacity="0.25" strokeWidth="1" />
          <circle cx={x2025} cy="26" r="5" fill="#2D806C" stroke="#FFFFFF" strokeWidth="1.5" />
          <text x={x2025 + (x2025 > 270 ? -8 : 8)} y="29" textAnchor={x2025 > 270 ? "end" : "start"} fontSize="10" fontWeight="700" fill="#195446" fontFamily="monospace">
            2025: {formatNumberId(ndviMedian2025, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
          </text>

          {/* 2026 Annual Composite Point */}
          <line x1={x2026} y1="46" x2={x2026} y2="68" stroke="#A94343" strokeOpacity="0.25" strokeWidth="1" />
          <circle cx={x2026} cy="46" r="5" fill="#A94343" stroke="#FFFFFF" strokeWidth="1.5" />
          <text x={x2026 + (x2026 < 120 ? 8 : -8)} y="49" textAnchor={x2026 < 120 ? "start" : "end"} fontSize="10" fontWeight="700" fill="#732424" fontFamily="monospace">
            2026: {formatNumberId(ndviMedian2026, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
          </text>
        </svg>

        <dl className="mt-2 grid grid-cols-3 gap-2 border-t border-ocean/10 pt-2.5 text-caption">
          <div>
            <dt className="text-ink-muted">Median NDVI 2025</dt>
            <dd className="font-mono text-support font-semibold text-[#195446] smr-tabular">
              {formatNumberId(ndviMedian2025, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
            </dd>
            <dd className="font-mono text-[11px] text-ink-muted smr-tabular">
              ({formatNumberId(ndviMedian2025, { minimumFractionDigits: 6, maximumFractionDigits: 6 })})
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Median NDVI 2026</dt>
            <dd className="font-mono text-support font-semibold text-[#732424] smr-tabular">
              {formatNumberId(ndviMedian2026, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
            </dd>
            <dd className="font-mono text-[11px] text-ink-muted smr-tabular">
              ({formatNumberId(ndviMedian2026, { minimumFractionDigits: 6, maximumFractionDigits: 6 })})
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Selisih Median</dt>
            <dd className="font-mono text-support font-semibold text-ink smr-tabular">
              {formatNumberId(ndviMedianDifference, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
            </dd>
            <dd className="text-[11px] text-ink-muted">2 komposit tahunan</dd>
          </div>
        </dl>
      </div>

      {/* Distinct Stage 6D Mean NDVI (never mixed with 6E.5 Median) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-ocean/10 bg-cloud px-3 py-2 text-[12px]">
        <span className="font-semibold text-ink-secondary">
          Statistik terpisah Rata-rata NDVI (Stage 6D):
        </span>
        <span className="font-mono font-semibold text-ink smr-tabular">
          2026: {formatNumberId(ndviMean26Stage6d, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}{" "}
          (Delta {formatNumberId(ndviDeltaMeanStage6d, { minimumFractionDigits: 3, maximumFractionDigits: 3 })})
        </span>
      </div>

      <p className="text-[11.5px] leading-snug text-ink-secondary">
        Median Stage 6E.5 dihitung pada piksel valid bersama komposit tahunan, berbeda definisi dengan rata-rata unit Stage 6D.{" "}
        <strong className="text-ink">
          Selisih nilai antara dua komposit tahunan tidak membuktikan kehilangan mangrove ataupun tren pemantauan kontinu.
        </strong>
      </p>
    </div>
  );
}
