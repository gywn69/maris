"use client";

import * as React from "react";
import { ChevronDown, Crosshair, Download, Share2, X } from "lucide-react";
import {
  formatAreaHa,
  formatNumberId,
  formatPercentId,
} from "@/lib/formatters";
import {
  MODEL_LABELS_ID,
  SCREENING_CATEGORIES,
  type ProtocolType,
  type ScaleMeters,
  type ScreeningCategory,
  type ScreeningModel,
} from "@/lib/schemas";

interface LocationInspectorProps {
  unitId: string;
  scale: ScaleMeters;
  protocol: ProtocolType;
  activeModel: ScreeningModel;
  unitDetail: Record<string, unknown> | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onFocusUnit: () => void;
  onClose?: () => void;
  compactHeader?: boolean;
}

function CategoryMark({ category }: { category: ScreeningCategory }) {
  const meta = SCREENING_CATEGORIES[category];
  if (category === "ASSET_REVIEW") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px]"
        style={{ backgroundColor: meta.swatchHex }}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-white" />
      </span>
    );
  }
  if (category === "HABITAT_REVIEW") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px]"
        style={{ backgroundColor: meta.swatchHex }}
      >
        <span className="h-2.5 w-0.5 rounded-full bg-white" />
      </span>
    );
  }
  if (category === "WEAK_REVIEW") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px]"
        style={{ backgroundColor: meta.swatchHex }}
      >
        <span className="h-0.5 w-2.5 rounded-full bg-white" />
      </span>
    );
  }
  if (category === "INSUFFICIENT") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px]"
        style={{ backgroundColor: meta.swatchHex }}
      >
        <span className="h-1.5 w-1.5 rotate-45 bg-white" />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border"
      style={{ backgroundColor: meta.swatchHex, borderColor: meta.borderHex ?? "#6E827E" }}
    />
  );
}

function toPlainReason(category: ScreeningCategory, rawReason: string | null): string {
  if (rawReason && rawReason.trim().length > 0) {
    return rawReason
      .replace(/Stage\s+\d+[A-Z0-9.]*/gi, "analisis rujukan")
      .replace(/\s*—\s*/g, ", ");
  }
  return SCREENING_CATEGORIES[category].descriptionId;
}

function toPlainVerification(category: ScreeningCategory, rawNeed: string | null): string {
  if (rawNeed && rawNeed.trim().length > 0) {
    return rawNeed.replace(/\s*—\s*/g, ", ");
  }
  if (category === "ASSET_REVIEW") {
    return "Periksa peta persil warga, batas lahan garapan, serta kondisi vegetasi sebelum rencana kegiatan.";
  }
  return "Lakukan pengecekan lapangan independen sebelum mengambil keputusan pengelolaan.";
}

export function LocationInspector({
  unitId,
  scale,
  protocol,
  activeModel,
  unitDetail,
  loading,
  error,
  onRetry,
  onFocusUnit,
  onClose,
  compactHeader = false,
}: LocationInspectorProps) {
  const [copied, setCopied] = React.useState(false);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Memuat detail lokasi">
        <div className="space-y-2">
          <div className="v2-skeleton h-5 w-44 rounded-xs" />
          <div className="v2-skeleton h-3.5 w-32 rounded-xs" />
        </div>
        <div className="v2-skeleton h-14 w-full rounded-sm" />
        <div className="space-y-2">
          <div className="v2-skeleton h-3.5 w-full rounded-xs" />
          <div className="v2-skeleton h-3.5 w-5/6 rounded-xs" />
        </div>
        <div className="text-[12px] text-ink-muted">Memuat bukti lokasi terpilih…</div>
      </div>
    );
  }

  if (error || !unitDetail) {
    return (
      <div className="space-y-3 rounded-sm border border-screening-asset/25 bg-screening-asset-bg p-3.5">
        <div className="text-[13px] font-bold text-screening-asset-ink">
          Detail lokasi belum dapat dimuat
        </div>
        <p className="text-[12px] text-ink-secondary">
          {error ?? "Data unit tidak ditemukan pada arsip aktif."}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[38px] items-center rounded-sm bg-tidal px-3 text-[12px] font-semibold text-white hover:bg-tidal-hover"
        >
          Muat ulang detail
        </button>
      </div>
    );
  }

  const desa = String(unitDetail.desa ?? "Wilayah kajian");
  const areaHa = typeof unitDetail.area_ha === "number" ? unitDetail.area_ha : null;
  const category = (unitDetail[activeModel] as ScreeningCategory) ?? "NO_SIGNAL";
  const categoryMeta = SCREENING_CATEGORIES[category] ?? SCREENING_CATEGORIES.NO_SIGNAL;

  const explanation = (unitDetail.explanation ?? {}) as Record<string, unknown>;
  const rawReason =
    typeof explanation.decision_reason_id === "string"
      ? explanation.decision_reason_id
      : null;
  const rawNeed =
    typeof explanation.verification_needed_id === "string"
      ? explanation.verification_needed_id
      : null;

  const gmwCat = (unitDetail.GMW23 as ScreeningCategory) ?? "NO_SIGNAL";
  const cgmdCat = (unitDetail.CGMD23 as ScreeningCategory) ?? "NO_SIGNAL";
  const smrCat = (unitDetail.SMR23 as ScreeningCategory) ?? "NO_SIGNAL";

  const visualReview = (unitDetail.stage6e5_visual_review ?? null) as Record<
    string,
    unknown
  > | null;
  const ndvi25 =
    visualReview && typeof visualReview.ndvi_median_2025 === "number"
      ? visualReview.ndvi_median_2025
      : null;
  const ndvi26 =
    visualReview && typeof visualReview.ndvi_median_2026 === "number"
      ? visualReview.ndvi_median_2026
      : null;
  const ndviMean26 =
    typeof unitDetail.ndvi_mean26 === "number" ? unitDetail.ndvi_mean26 : null;

  const lbsHa = typeof unitDetail.lbs_big_ha === "number" ? unitDetail.lbs_big_ha : null;
  const tambakHa =
    typeof unitDetail.tambak_rbi_ha === "number" ? unitDetail.tambak_rbi_ha : null;
  const perkebunanHa =
    typeof unitDetail.perkebunan_rbi_ha === "number" ? unitDetail.perkebunan_rbi_ha : null;

  const mappedAssets: Array<{ label: string; ha: number }> = [];
  if (lbsHa !== null && lbsHa > 0) mappedAssets.push({ label: "Sawah baku (LBS)", ha: lbsHa });
  if (tambakHa !== null && tambakHa > 0) mappedAssets.push({ label: "Tambak (RBI)", ha: tambakHa });
  if (perkebunanHa !== null && perkebunanHa > 0) {
    mappedAssets.push({ label: "Perkebunan (RBI)", ha: perkebunanHa });
  }

  const valid30Px =
    typeof unitDetail.mangrove_valid30_px === "number"
      ? unitDetail.mangrove_valid30_px
      : null;
  const grid30Px =
    typeof unitDetail.grid_30m_px === "number" ? unitDetail.grid_30m_px : null;
  const nominalUnionHa =
    typeof unitDetail.mang_union23_ha === "number" ? unitDetail.mang_union23_ha : null;
  const iou23 = typeof unitDetail.mang_iou23 === "number" ? unitDetail.mang_iou23 : null;
  const centroid = Array.isArray(unitDetail.centroid_wgs84)
    ? (unitDetail.centroid_wgs84 as [number, number])
    : null;

  const handleCopyLink = () => {
    if (typeof window !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="space-y-3.5 text-ink">
      {/* 1. Village / location name (human-first heading, never raw ID as H1) */}
      {!compactHeader ? (
        <div className="flex items-start justify-between gap-2 border-b border-ocean/10 pb-3">
          <div>
            <div className="text-[11px] font-semibold tracking-wide text-ink-muted">
              Detail lokasi · Skala {scale} m
            </div>
            <h2 className="mt-0.5 text-[18px] font-bold leading-snug text-ink">
              Desa {desa}
            </h2>
            <p className="text-[12px] text-ink-secondary">
              Luas petak daratan {areaHa !== null ? formatAreaHa(areaHa) : "Belum dapat dihitung"}
            </p>
          </div>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail lokasi"
              className="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-sm text-ink-secondary hover:bg-ocean/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}

      {/* 2. Screening category */}
      <div
        className="rounded-sm border px-3 py-2.5"
        style={{
          backgroundColor: categoryMeta.surfaceHex,
          borderColor: categoryMeta.borderHex ?? `${categoryMeta.swatchHex}55`,
        }}
      >
        <div className="flex items-center gap-2">
          <CategoryMark category={category} />
          <span
            className="text-[14px] font-bold leading-tight"
            style={{ color: categoryMeta.inkHex }}
          >
            {categoryMeta.labelId}
          </span>
        </div>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary">
          {category === "ASSET_REVIEW"
            ? "Prioritas tinggi untuk cek lapangan. Intervensi fisik belum diizinkan."
            : category === "HABITAT_REVIEW"
              ? "Sinyal mangrove konsisten. Memerlukan pemeriksaan lapangan independen."
              : "Status masih berupa indikasi skrining awal, bukan kesimpulan final."}
        </p>
      </div>

      {/* 3. Why this location requires examination */}
      <div className="space-y-1">
        <h3 className="text-[12px] font-bold text-ink">
          Mengapa lokasi ini perlu diperiksa
        </h3>
        <p className="text-[13px] leading-relaxed text-ink-secondary">
          {toPlainReason(category, rawReason)}
        </p>
      </div>

      {/* 4. What needs to be verified */}
      <div className="space-y-1 border-t border-ocean/10 pt-3">
        <h3 className="text-[12px] font-bold text-ink">Yang perlu diverifikasi di lapangan</h3>
        <p className="text-[13px] leading-relaxed text-ink-secondary">
          {toPlainVerification(category, rawNeed)}
        </p>
      </div>

      {/* 5. Supporting evidence */}
      <div className="space-y-2.5 border-t border-ocean/10 pt-3">
        <h3 className="text-[12px] font-bold text-ink">Ringkasan bukti pendukung</h3>

        {/* Model consensus strip */}
        <div className="grid grid-cols-3 gap-1.5 rounded-sm border border-ocean/10 bg-cloud/80 p-2">
          {[
            { name: "GMW 2023", cat: gmwCat },
            { name: "CGMD 2023", cat: cgmdCat },
            { name: "Gabungan SMR", cat: smrCat },
          ].map((item) => {
            const m = SCREENING_CATEGORIES[item.cat];
            return (
              <div key={item.name} className="min-w-0">
                <div className="text-[10px] font-medium text-ink-muted">{item.name}</div>
                <div className="mt-0.5 flex items-center gap-1">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: m.swatchHex }}
                  />
                  <span className="truncate text-[11px] font-semibold text-ink">
                    {m.shortLabelId}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Vegetation shift 2025 -> 2026 */}
        <div className="rounded-sm border border-ocean/10 bg-white/80 p-2.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-semibold text-ink">Sinyal vegetasi 2025 ke 2026</span>
            {ndvi25 !== null && ndvi26 !== null ? (
              <span className="font-mono text-[12px] font-medium text-ink smr-tabular">
                {formatNumberId(ndvi25, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}{" "}
                {"->"}{" "}
                {formatNumberId(ndvi26, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
              </span>
            ) : ndviMean26 !== null ? (
              <span className="font-mono text-[12px] font-medium text-ink smr-tabular">
                NDVI{" "}
                {formatNumberId(ndviMean26, { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
              </span>
            ) : (
              <span className="text-[12px] text-ink-muted">Belum dapat dihitung</span>
            )}
          </div>
          {ndvi25 !== null && ndvi26 !== null ? (
            <div className="mt-2 space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-ocean/10">
                <div
                  className="h-full rounded-full bg-mangrove"
                  style={{ width: `${Math.max(8, Math.min(100, Math.round(ndvi26 * 100)))}%` }}
                />
              </div>
              <p className="text-[11px] text-ink-muted">
                Perubahan indeks vegetasi komposit tahunan Sentinel-2 (bukan bukti perubahan penggunaan lahan final).
              </p>
            </div>
          ) : null}
        </div>

        {/* Mapped productive assets */}
        <div className="flex items-start justify-between gap-3 text-[12px]">
          <span className="font-medium text-ink-muted">Aset rujukan terpetakan</span>
          <div className="text-right font-semibold text-ink">
            {mappedAssets.length > 0 ? (
              mappedAssets.map((a) => (
                <div key={a.label} className="smr-tabular">
                  {a.label}: {formatAreaHa(a.ha)}
                </div>
              ))
            ) : (
              <span className="font-normal text-ink-secondary">Tidak ada aset terpetakan</span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 text-[12px]">
          <span className="font-medium text-ink-muted">Status otorisasi</span>
          <span className="font-semibold text-ink-secondary">
            Intervensi belum diizinkan
          </span>
        </div>

        {/* Quick actions */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          <button
            type="button"
            onClick={onFocusUnit}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-ocean/15 bg-white px-2.5 text-[12px] font-semibold text-ink hover:bg-cloud focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
          >
            <Crosshair className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
            Fokus peta
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-ocean/15 bg-white px-2.5 text-[12px] font-semibold text-ink hover:bg-cloud focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
          >
            <Share2 className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
            {copied ? "Tersalin" : "Salin tautan"}
          </button>
          <a
            href={`/api/v1/export?source=units&scale=${scale}&protocol=${protocol}&model=${activeModel}&unitId=${encodeURIComponent(unitId)}`}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-sm border border-ocean/15 bg-white px-2.5 text-[12px] font-semibold text-ink hover:bg-cloud focus-visible:outline focus-visible:outline-2 focus-visible:outline-tidal"
          >
            <Download className="h-3.5 w-3.5 text-tidal" aria-hidden="true" />
            Unduh CSV
          </a>
        </div>
      </div>

      {/* 6. Optional technical details (collapsed by default) */}
      <details className="rounded-sm border border-ocean/15 bg-cloud/80 px-3 py-2">
        <summary className="flex list-none items-center justify-between gap-2 text-[12px] font-semibold text-ink-secondary">
          <span>Detail teknis & sumber data</span>
          <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
        </summary>
        <dl className="mt-2.5 space-y-1.5 border-t border-ocean/10 pt-2.5 text-[12px]">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-muted">ID unit kanonik</dt>
            <dd className="font-mono text-[11.5px] font-medium text-ink">{unitId}</dd>
          </div>
          {centroid ? (
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-muted">Titik tengah (WGS84)</dt>
              <dd className="font-mono text-[11.5px] text-ink smr-tabular">
                {formatNumberId(centroid[1], { minimumFractionDigits: 4, maximumFractionDigits: 4 })},{" "}
                {formatNumberId(centroid[0], { minimumFractionDigits: 4, maximumFractionDigits: 4 })}
              </dd>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-muted">Piksel valid 30 m</dt>
            <dd className="font-mono text-[11.5px] text-ink smr-tabular">
              {valid30Px !== null && grid30Px !== null
                ? `${formatNumberId(valid30Px)} / ${formatNumberId(grid30Px)}`
                : "Belum dapat dihitung"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-muted">Luas raster mangrove nominal</dt>
            <dd className="font-mono text-[11.5px] text-ink smr-tabular">
              {nominalUnionHa !== null ? formatAreaHa(nominalUnionHa) : "Belum dapat dihitung"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-muted">Kesamaan dua peta 2023 (IoU)</dt>
            <dd className="font-mono text-[11.5px] text-ink smr-tabular">
              {iou23 !== null ? formatPercentId(iou23 * 100, 1) : "Belum dapat dihitung"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-muted">Model aktif / protokol</dt>
            <dd className="font-mono text-[11.5px] text-ink">
              {MODEL_LABELS_ID[activeModel].label} · {protocol === "absolute" ? "Absolut" : "Relatif"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-ink-muted">Validasi & otorisasi</dt>
            <dd className="font-mono text-[11.5px] text-ink">HOLD · NOT_AUTHORIZED</dd>
          </div>
        </dl>
      </details>
    </div>
  );
}
